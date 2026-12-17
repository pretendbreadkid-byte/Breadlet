import { NextResponse } from 'next/server';
import { autoReplyFor } from '../../../lib/chat-auto-replies';
import { kidModeBlock } from '../../../lib/kid-mode';
import { publicBadges } from '../../../lib/badges';
import { chatModerationRole, isChatModerator, isProtectedFromMute, isStaffLookalike, moderatorBadges } from '../../../lib/admin-access';
import { answerQuestion } from '../../../lib/chat-ai';
import { gameKnowledge } from '../../../lib/game-knowledge';
import { isEvilActive, isEvilFor } from '../../../lib/evil-ai';
import { birthdayBadges, ogBadges } from '../../../lib/og-badge';
import { mentionedNames, notify } from '../../../lib/inbox';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { tagGardenLinks } from '../../../lib/garden-link';
import { blockedContentError, filterProfanity, hasSevereSlur, hasSexualContent, isNameAllowed, isPastedChatLog } from '../../../lib/chat-filter';
import { moderateChat } from '../../../lib/chat-moderation';
import { NETWORK_BANNED_MESSAGE, isNetworkBanned } from '../../../lib/network-identity';

import { NO_CHAT_MESSAGE, canChat, isLowTrust, lowTrustChatError, trustLevelOf } from '../../../lib/trust';
import { KLIPY_PAGE_HELP, gifMessage, isKlipyPageLink, klipyGifUrl } from '../../../lib/chat-gifs';

export const dynamic = 'force-dynamic';

// Images and Klipy GIFs aren't text, so the word filters skip them.
const isImage = (message: string) => message.startsWith('[img]') || message.startsWith('[gif]');
const hideSlurs = (message: string) => !isImage(message) && (hasSevereSlur(message) || hasSexualContent(message)) ? '[message removed]' : message;

// Rows from the light select (migration 0055) carry text_body/is_image instead of the full
// message, so embedded images are served once from /api/chat/image (cached) instead of
// being downloaded from the database on every chat refresh.
const PASTED_CHAT_ERROR = "Please don't paste the chat back into the chat.";
const LIGHT_SELECT = 'id, text_body, is_image, created_at, profile_id, reply_to_message_id, is_breadlet_bot';
const FULL_SELECT = 'id, message, created_at, profile_id, reply_to_message_id, is_breadlet_bot';
const imageLink = (id: string) => `[img]/api/chat/image?id=${id}[/img]`;
const messageText = (row: any) => (row.is_image === undefined ? String(row.message || '') : row.is_image ? imageLink(row.id) : String(row.text_body || ''));

async function isChatAdmin(database: any, userId: string) {
  return isChatModerator(database, userId);
}

export async function GET() {
  const supabase = await createClient();

  if (!supabase) {
    console.log('[CHAT_GET] Supabase not configured');
    return NextResponse.json(
      { error: 'Supabase is not configured on the server.' },
      { status: 503 },
    );
  }
  const database = createAdminClient() || supabase;
  const recent = (select: string) => database.from('global_chat_messages').select(select).is('deleted_at', null).order('created_at', { ascending: false }).limit(35);
  // Auth and the message query are independent, so run them together.
  const [{ data: { user: viewer } }, firstTry] = await Promise.all([
    supabase.auth.getUser(),
    recent(LIGHT_SELECT),
  ]);
  let { data, error } = firstTry as { data: any[] | null; error: any };
  const usedLight = !error;

  // Before migration 0055 the light columns don't exist; fall back to the full message.
  if (error) ({ data, error } = (await recent(FULL_SELECT)) as { data: any[] | null; error: any });

  // If deleted_at is causing the query to fail, try without that filter.
  if (error) {
    const plain = await database.from('global_chat_messages').select(FULL_SELECT).order('created_at', { ascending: false }).limit(35);
    if (plain.error) {
      console.error('[CHAT_GET] Plain SELECT error:', plain.error);
      return NextResponse.json({ error: plain.error.message }, { status: 500 });
    }
    data = plain.data;
  }

  const messages = [...(data || [])].reverse();
  const profileIds = Array.from(new Set(messages.map((row: any) => row.profile_id).filter(Boolean)));
  const replyIds = Array.from(new Set(messages.map((row: any) => row.reply_to_message_id).filter(Boolean)));

  // Profiles (with equipped blook), replies and the admin check are independent: fetch them together.
  const [profileResult, replyResult, viewerRole] = await Promise.all([
    profileIds.length > 0
      ? database.from('profiles').select('id, username, tokens, stats, created_at, equipped_blook_id, blooks:equipped_blook_id(name)').in('id', profileIds)
      : Promise.resolve({ data: [] as any[], error: null }),
    replyIds.length > 0
      ? database.from('global_chat_messages').select(usedLight ? 'id, text_body, is_image, profile_id, is_breadlet_bot' : 'id, message, profile_id, is_breadlet_bot').in('id', replyIds)
      : Promise.resolve({ data: [] as any[], error: null }),
    viewer ? chatModerationRole(database, viewer.id) : Promise.resolve(null),
  ]);
  // Full moderators can delete and time out; limited moderators can only time out.
  const viewerIsAdmin = viewerRole === 'full';
  const viewerCanMute = viewerRole !== null;

  const profiles: any[] = !profileResult.error && profileResult.data ? profileResult.data : [];
  const replyRows: any[] = !replyResult.error && replyResult.data ? replyResult.data : [];
  const profileMap = new Map(profiles.map((profile: any) => [profile.id, profile]));
  const blookMap = new Map(profiles.map((profile: any) => [profile.equipped_blook_id, profile.blooks?.name || '']));

  // Only look up reply authors that were not already loaded above.
  const missingReplyProfileIds = Array.from(new Set(replyRows.map((row: any) => row.profile_id).filter((id: string) => id && !profileMap.has(id))));
  let extraProfiles: any[] = [];
  if (missingReplyProfileIds.length > 0) {
    const extra = await database.from('profiles').select('id, username').in('id', missingReplyProfileIds);
    if (!extra.error && extra.data) extraProfiles = extra.data;
  }
  const replyUsernameMap = new Map([...profiles, ...extraProfiles].map((profile: any) => [profile.id, profile.username]));
  const replies = new Map(
    replyRows.map((row: any) => [
      row.id,
      {
        id: row.id,
        message: hideSlurs(messageText(row)),
        user:
          row.is_breadlet_bot
            ? 'Breadlet'
            : replyUsernameMap.get(row.profile_id) || 'Player'
      }
    ])
  );

  // Each chatter's clan, for the clan tag by their name. Never blocks chat if it fails.
  const clanByProfile = new Map<string, { name: string; members: number; capacity: number; treasury: number; owner: string; blook: string }>();
  try {
    if (profileIds.length > 0) {
      const { data: memberRows } = await database.from('clan_members').select('profile_id, clan_id').in('profile_id', profileIds);
      const clanIds = Array.from(new Set((memberRows || []).map((row: any) => row.clan_id).filter(Boolean)));
      if (clanIds.length > 0) {
        const { data: clanRows } = await database.from('clans').select('id, name, treasury, member_count, member_capacity, owner_profile_id, profile_blook').in('id', clanIds);
        const ownerIds = Array.from(new Set((clanRows || []).map((clan: any) => clan.owner_profile_id).filter(Boolean)));
        const { data: ownerRows } = ownerIds.length > 0 ? await database.from('profiles').select('id, username').in('id', ownerIds) : { data: [] as any[] };
        const ownerNames = new Map((ownerRows || []).map((owner: any) => [owner.id, owner.username]));
        const clans = new Map((clanRows || []).map((clan: any) => [clan.id, {
          name: String(clan.name || 'Clan'),
          members: Number(clan.member_count) || 1,
          capacity: Number(clan.member_capacity) || 0,
          treasury: Number(clan.treasury) || 0,
          owner: String(ownerNames.get(clan.owner_profile_id) || ''),
          blook: typeof clan.profile_blook === 'string' ? clan.profile_blook : '',
        }]));
        for (const row of memberRows || []) {
          const clan = clans.get(row.clan_id);
          if (clan && !clanByProfile.has(row.profile_id)) clanByProfile.set(row.profile_id, clan);
        }
      }
    }
  } catch (clanError) {
    console.error('[CHAT_GET] Clan lookup failed:', clanError);
  }

  // Format the messages for the game.
  const normalized = messages.map((row: any) => {
    const profile = profileMap.get(row.profile_id);

    const isBreadletBot = row.is_breadlet_bot === true;
    const username = isBreadletBot
      ? 'Breadlet'
      : profile?.username || 'Player';

    const tokens = Number(
      profile?.tokens || 0
    );

    const badges = publicBadges(Array.from(
      new Set([
      ...(profile?.stats?.badges || []).filter((badge: string) => badge !== 'OG'),
        ...ogBadges(profile?.created_at),
        ...birthdayBadges(profile?.stats),
        ...moderatorBadges(profile?.username),

        ...(tokens >= 10000
          ? ['10K Tokens']
          : []),

        ...(tokens >= 100000
          ? ['100K Tokens']
          : []),

        ...(tokens >= 1000000
          ? ['1M Tokens']
          : [])
      ])
    ), profile?.stats);

    let equippedBlook = '';

    if (!isBreadletBot && profile?.equipped_blook_id) {
      const blookName =
        blookMap.get(
          profile.equipped_blook_id
        ) || '';

      equippedBlook =
        blookName === 'Surgeon'
          ? 'Doctor'
          : blookName;
    }

    return {
      id: row.id,
      message: hideSlurs(messageText(row)),
      created_at: row.created_at,
      profile_id: row.profile_id,

      replyTo:
        row.reply_to_message_id
          ? replies.get(
              row.reply_to_message_id
            ) || null
          : null,

      user: username,
      equippedBlook,
      clan: isBreadletBot ? null : clanByProfile.get(row.profile_id) || null,
      badges: isBreadletBot ? [] : badges,
      isBreadletBot,
      canMute: viewerCanMute &&!isBreadletBot && Boolean(profile) && row.profile_id !== viewer?.id && !isProtectedFromMute(profile?.username),
      evilAi: !isBreadletBot && isEvilActive(profile?.stats),
      canDelete: Boolean(viewer) && (viewerIsAdmin || row.profile_id === viewer?.id || (!isBreadletBot && !profile)),

      profiles: {
        username
      }
    };
  });

  return NextResponse.json(normalized);
}

export async function POST(request: Request) {
  console.log('[CHAT_POST] Starting POST /api/chat');

  const supabase = await createClient();

  if (!supabase) {
    return NextResponse.json(
      {
        error:
          'Supabase is not configured.'
      },
      { status: 503 }
    );
  }
  const database = createAdminClient();
  if (!database) return NextResponse.json({ error: 'Chat moderation is not configured.' }, { status: 503 });

  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser();
  if (user) { const kid = await kidModeBlock(user.id); if (kid) return kid; }

  console.log(
    '[CHAT_POST] User:',
    user?.id,
    'Auth error:',
    authError
  );

  if (!user) {
    return NextResponse.json(
      {
        error: 'Unauthenticated'
      },
      { status: 401 }
    );
  }

  // These lookups are independent, so run them together instead of one after another.
  const [{ data: sender, error: senderError }, networkBanned, body] = await Promise.all([
    database.from('profiles').select('username, is_banned, account_status, stats').eq('id', user.id).maybeSingle(),
    isNetworkBanned(database, request),
    request.json().catch(() => ({})),
  ]);
  if (senderError || !sender) return NextResponse.json({ error: 'Could not verify your account.' }, { status: 503 });
  if (networkBanned && !isProtectedFromMute(sender?.username || '')) return NextResponse.json({ error: NETWORK_BANNED_MESSAGE }, { status: 403 });
  // Accounts named to look like staff (e.g. breadbIook) can't chat, so they can't impersonate.
  if (sender?.username && isStaffLookalike(sender.username)) {
    return NextResponse.json({ error: 'Your username looks like a staff account, so you cannot chat. Ask a moderator to help you change it.' }, { status: 403 });
  }
  if (sender?.username && !isNameAllowed(sender.username)) {
    return NextResponse.json({ error: 'Your username is not allowed, so you cannot chat. Ask a moderator for help.' }, { status: 403 });
  }
  // Trust levels (lib/trust.ts): -3 or lower can't chat; -1 or lower get tighter rules below.
  const trust = isProtectedFromMute(sender.username || '') ? 0 : trustLevelOf(sender.stats);
  if (!canChat(trust)) return NextResponse.json({ error: NO_CHAT_MESSAGE }, { status: 403 });

  const typed = String(body.message || '').trim();
  // Garden invite links become a "Name's Garden" button (and so don't count as links).
  // A Klipy GIF link (lib/chat-gifs.ts) is posted as a GIF, not as a link.
  const gifUrl = klipyGifUrl(typed);
  if (!gifUrl && isKlipyPageLink(typed)) return NextResponse.json({ error: KLIPY_PAGE_HELP }, { status: 400 });
  const isGif = Boolean(gifUrl);
  const rawMessage = gifUrl ? gifMessage(gifUrl) : typed.startsWith('[img]') ? typed : await tagGardenLinks(typed, database);
  // Image messages carry a base64 data URL (png, jpeg, gif, webp or svg) and need a larger limit.
  const isImageMessage = /^\[img\]data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+\/=]+\[\/img\]$/.test(rawMessage) && rawMessage.length <= 600000;
  // A rejected image must not fall through and get posted as a chopped-up text message.
  if (rawMessage.startsWith('[img]') && !isImageMessage) return NextResponse.json({ error: 'That image could not be sent. Try a PNG or JPEG.' }, { status: 400 });
  if (isImageMessage && !(Array.isArray(sender.stats?.badges) && sender.stats.badges.includes('Verified'))) {
    return NextResponse.json({ error: 'Only verified players can upload chat images.' }, { status: 403 });
  }
  const notText = isImageMessage || isGif;
  const text = notText ? rawMessage : rawMessage.slice(0, 500);
  if (!notText && isPastedChatLog(text)) return NextResponse.json({ error: PASTED_CHAT_ERROR }, { status: 400 });
  const message = notText ? text : filterProfanity(text);
  if (isLowTrust(trust)) {
    const { data: last } = await database.from('global_chat_messages').select('created_at').eq('profile_id', user.id).eq('is_breadlet_bot', false)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    const since = last?.created_at ? (Date.now() - Date.parse(last.created_at)) / 1000 : Infinity;
    const limited = lowTrustChatError(typed, notText, since);
    if (limited) return NextResponse.json({ error: limited }, { status: 403 });
  }

  if (!message) {
    return NextResponse.json(
      {
        error: 'Message is required.'
      },
      { status: 400 }
    );
  }

  const replyToMessageId =
    String(
      body.replyToMessageId || ''
    ).trim() || null;

  let replyTo: {
    id: string;
    message: string;
    user: string;
  } | null = null;

  if (replyToMessageId) {
    const { data: target } =
      await database
        .from('global_chat_messages')
        .select(
          'id, message, profile_id, is_breadlet_bot'
        )
        .eq(
          'id',
          replyToMessageId
        )
        .maybeSingle();

    if (!target) {
      return NextResponse.json(
        {
          error:
            'The message you are replying to is no longer available.'
        },
        { status: 404 }
      );
    }

    const { data: targetProfile } = target.is_breadlet_bot
      ? { data: null }
      : await database
          .from('profiles')
          .select('username')
          .eq('id', target.profile_id)
          .maybeSingle();

    replyTo = {
      id: target.id,
      message: target.message,
      user: target.is_breadlet_bot
        ? 'Breadlet'
        : targetProfile?.username || 'Player'
    };
  }

  const blocked = notText ? '' : blockedContentError(text, isProtectedFromMute(sender.username || ''));
  if (blocked) return NextResponse.json({ error: blocked }, { status: 400 });
  const moderationResponse = await moderateChat(database, user.id, text, notText);
  if (moderationResponse) return moderationResponse;

  const { data, error } =
    await database
      .from('global_chat_messages')
      .insert({
        profile_id: user.id,
        message,
        reply_to_message_id:
          replyToMessageId
      })
      .select(
        'id, created_at, profile_id, reply_to_message_id, is_breadlet_bot'
      )
      .maybeSingle();

  if (error) {
    console.error(
      '[CHAT_POST] Insert error:',
      error
    );

    return NextResponse.json(
      {
        error: error.message
      },
      { status: 400 }
    );
  }

  // Keep only the newest 35 messages; older ones are deleted in the background so sending never waits.
  if (Math.random() < 0.2) {
    void (async () => {
      const { data: stale } = await database.from('global_chat_messages').select('id').order('created_at', { ascending: false }).range(35, 300);
      if (stale?.length) await database.from('global_chat_messages').delete().in('id', stale.map((row: { id: string }) => row.id));
    })().catch(() => undefined);
  }

  // @mentions go to the mentioned players' inboxes (with a toast and chime in their game).
  const mentions = notText ? [] : mentionedNames(message).filter((name) => name !== String(sender?.username || '').toLowerCase());
  if (mentions.length) {
    void (async () => {
      const { data: targets } = await database.from('profiles').select('id, username').or(mentions.map((name) => `username.ilike.${name}`).join(','));
      const ids = (targets || []).filter((target: any) => mentions.includes(String(target.username).toLowerCase()) && target.id !== user.id).map((target: any) => target.id);
      await notify(database, ids, 'mention', { title: `${sender?.username || 'Someone'} mentioned you in chat`, message: message.slice(0, 200), from: sender?.username || '', messageId: data?.id ? String(data.id) : undefined });
    })().catch(() => undefined);
  }

  // Let word games (word race / unscramble) react to the message.
  if (!notText) {
    const { error: gameError } = await database.rpc('chat_game_action', { p_profile_id: user.id, p_action: 'check_answer', p_message: message });
    if (gameError) console.error('[CHAT_POST] Game check failed:', gameError.message);
  }

  // The bot answers "chat is dead" and begging on its own (lib/chat-auto-replies.ts).
  const autoReply = !notText ? autoReplyFor(message) : null;
  if (autoReply) {
    void (async () => {
      const { error: sayError } = await database.rpc('chat_game_bot_say', { p_profile_id: user.id, p_message: autoReply });
      if (sayError) console.error('[CHAT_POST] Auto reply failed:', sayError.message);
    })();
  }

  // /ai replies in the background so posting never waits on the model.
  const aiMatch = !notText ? message.match(/^\/ai\b\s*([\s\S]*)$/i) : null;
  if (aiMatch) {
    const question = aiMatch[1];
    void (async () => {
      const [knowledge, evil] = await Promise.all([
        gameKnowledge(database).catch(() => ''),
        isEvilFor(database, user.id).catch(() => false),
      ]);
      const reply = await answerQuestion(question, knowledge, evil);
      const { error: sayError } = await database.rpc('chat_game_bot_say', { p_profile_id: user.id, p_message: reply });
      if (sayError) console.error('[CHAT_POST] AI reply failed:', sayError.message);
    })();
  }

  const username =
    sender?.username ||
    user.user_metadata?.username ||
    'Player';

  const responsePayload = {
    id: data?.id,
    message:
      isImageMessage && data?.id ? imageLink(data.id) : message,
    created_at:
      data?.created_at ||
      new Date().toISOString(),
    profile_id:
      data?.profile_id ||
      user.id,
    replyTo,
    user: username,
    profiles: {
      username
    },
    isBreadletBot: data?.is_breadlet_bot === true,
  };


  return NextResponse.json(
    responsePayload,
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const supabase = await createClient();

  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503 }
    );
  }
  const database = createAdminClient();
  if (!database) return NextResponse.json({ error: 'Chat moderation is not configured.' }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) { const kid = await kidModeBlock(user.id, database); if (kid) return kid; }

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthenticated' },
      { status: 401 }
    );
  }

  let body: { id?: unknown; message?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body.' },
      { status: 400 }
    );
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  const rawMessage = typeof body.message === 'string' && !body.message.trim().startsWith('[img]')
    ? (await tagGardenLinks(body.message.trim(), database)).slice(0, 500)
    : typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';

  // Only an author may submit an edit to moderation.
  if (await isNetworkBanned(database, request)) return NextResponse.json({ error: NETWORK_BANNED_MESSAGE }, { status: 403 });
  if (!id || !rawMessage) {
    return NextResponse.json(
      { error: 'A message ID and non-empty message are required.' },
      { status: 400 }
    );
  }
  if (rawMessage.startsWith('[img]')) {
    return NextResponse.json({ error: 'Chat images cannot be uploaded through message edits.' }, { status: 400 });
  }
  if (isPastedChatLog(rawMessage)) return NextResponse.json({ error: PASTED_CHAT_ERROR }, { status: 400 });
  const { data: existing, error: existingError } = await database.from('global_chat_messages')
    .select('id').eq('id', id).eq('profile_id', user.id).eq('is_breadlet_bot', false).is('deleted_at', null).maybeSingle();
  if (existingError) return NextResponse.json({ error: 'Could not verify the message.' }, { status: 500 });
  if (!existing) return NextResponse.json({ error: 'Message not found or you do not have permission to edit it.' }, { status: 404 });
  const { data: editor } = await database.from('profiles').select('username, stats').eq('id', user.id).maybeSingle();
  const editorTrust = isProtectedFromMute(editor?.username || '') ? 0 : trustLevelOf(editor?.stats);
  if (!canChat(editorTrust)) return NextResponse.json({ error: NO_CHAT_MESSAGE }, { status: 403 });
  if (isLowTrust(editorTrust)) {
    const limited = lowTrustChatError(typeof body.message === 'string' ? body.message.trim() : '', false, Infinity);
    if (limited) return NextResponse.json({ error: limited }, { status: 403 });
  }
  const blocked = blockedContentError(rawMessage, isProtectedFromMute(editor?.username || ''));
  if (blocked) return NextResponse.json({ error: blocked }, { status: 400 });
  const moderationResponse = await moderateChat(database, user.id, rawMessage);
  if (moderationResponse) return moderationResponse;
  const message = filterProfanity(rawMessage);

  const { data, error } = await database
    .from('global_chat_messages')
    .update({ message })
    .eq('id', id)
    .eq('profile_id', user.id)
    .eq('is_breadlet_bot', false)
    .is('deleted_at', null)
    .select('id, message')
    .maybeSingle();

  if (error) {
    console.error('[CHAT_PATCH] Update error:', error);
    return NextResponse.json(
      { error: 'Could not edit this message.' },
      { status: 500 }
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: 'Message not found or you do not have permission to edit it.' },
      { status: 404 }
    );
  }

  return NextResponse.json(data);
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }
  const database = createAdminClient() || supabase;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  }

  const url = new URL(request.url);
  let id = url.searchParams.get('id')?.trim() || '';
  if (!id) {
    const body = await request.json().catch(() => ({}));
    id = typeof body.id === 'string' ? body.id.trim() : '';
  }
  if (!id) {
    return NextResponse.json({ error: 'A message ID is required.' }, { status: 400 });
  }

  const { data: target, error: readError } = await database
    .from('global_chat_messages')
    .select('id, profile_id, is_breadlet_bot')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (readError) {
    return NextResponse.json({ error: 'Could not delete this message.' }, { status: 500 });
  }
  if (!target) {
    return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
  }

  let allowed = target.profile_id === user.id || (await isChatAdmin(database, user.id));
  if (!allowed && !target.is_breadlet_bot) {
    // Anyone may clear messages left behind by deleted accounts.
    const { data: author } = await database.from('profiles').select('id').eq('id', target.profile_id).maybeSingle();
    allowed = !author;
  }
  if (!allowed) {
    return NextResponse.json({ error: 'You do not have permission to delete this message.' }, { status: 403 });
  }

  const { error } = await database
    .from('global_chat_messages')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    console.error('[CHAT_DELETE] Delete error:', error);
    return NextResponse.json({ error: 'Could not delete this message.' }, { status: 500 });
  }

  return NextResponse.json({ id });
}