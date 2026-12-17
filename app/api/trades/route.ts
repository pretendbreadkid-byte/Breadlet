import { BLOCKED_MESSAGE, isBlockedBetween } from '../../../lib/blocks';
import { NextResponse } from 'next/server';
import { isLowTrust, trustLevelOf } from '../../../lib/trust';
import { kidModeBlock, isKidAccount, KID_TARGET_MESSAGE } from '../../../lib/kid-mode';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { notify } from '../../../lib/inbox';
import { isUntradableBreadlet, untradableReason } from '../../../lib/gameplay-catalog';
import { loadSiteEdits } from '../../../lib/site-edits-server';

type OfferedBlook = { name: string; quantity: number };
type TradeOffer = { tokens: number; blooks: OfferedBlook[] };

const parseOffer = (value: unknown): TradeOffer => {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const tokens = Math.floor(Number(input.tokens) || 0);
  const parsedBlooks = Array.isArray(input.blooks)
    ? input.blooks.map((item) => {
        const entry = item && typeof item === 'object' ? item as Record<string, unknown> : {};
        return { name: String(entry.name || '').trim(), quantity: Math.floor(Number(entry.quantity) || 0) };
      }).filter((item) => item.name && item.quantity > 0)
    : [];
  const blookCounts = new Map<string, number>();
  parsedBlooks.forEach((item) => blookCounts.set(item.name, (blookCounts.get(item.name) || 0) + item.quantity));
  const blooks = Array.from(blookCounts, ([name, quantity]) => ({ name, quantity }));
  return { tokens, blooks };
};

async function auth(request: Request) {
  const sessionClient = await createClient();
  if (!sessionClient) return { response: NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 }) };
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  const { data: { user } } = await sessionClient.auth.getUser(token);
  if (!user) return { response: NextResponse.json({ error: 'Your login session has expired or could not be verified. Log out and sign in again to trade.' }, { status: 401 }) };
  const admin = createAdminClient();
  if (!admin) return { response: NextResponse.json({ error: 'Server trading is not configured.' }, { status: 503 }) };
  if (await isKidAccount(user.id, admin)) return { response: await kidModeBlock(user.id, admin) as NextResponse };
  await loadSiteEdits(admin);
  return { admin, userId: user.id };
}

async function validateOffer(admin: ReturnType<typeof createAdminClient> & {}, profileId: string, offer: TradeOffer) {
  if (offer.tokens < 0 || offer.tokens > 100000000) return 'Token amount is invalid.';
  const { data: profile, error: profileError } = await admin.from('profiles').select('tokens').eq('id', profileId).single();
  if (profileError || !profile) return 'Player profile was not found.';
  if (offer.tokens > profile.tokens) return 'You do not have enough Tokens for this offer.';
  if (offer.blooks.length > 20) return 'You can include at most 20 Bread types in one offer.';
  const names = offer.blooks.map((item) => item.name.replace(/^Shiny /, ''));
  const { data: blooks, error: blookError } = names.length
    ? await admin.from('blooks').select('id, name, rarity').in('name', names)
    : { data: [], error: null };
  if (blookError) return 'Could not validate the Bread offer.';
  const ids = new Map((blooks || []).map((blook) => [blook.name, blook.id]));
  const locked = offer.blooks.map((item) => item.name).find((name) => isUntradableBreadlet(name));
  if (locked) return `${untradableReason(locked)} and can't be traded.`;
  for (const item of offer.blooks) {
    if (item.quantity < 1 || item.quantity > 100) return 'Bread quantities must be between 1 and 100.';
    const blookId = ids.get(item.name.replace(/^Shiny /, ''));
    if (!blookId) return `${item.name} is not tradeable.`;
    const shiny = item.name.startsWith('Shiny ');
    const { data: owned, error } = await admin.from('inventory').select('quantity').eq('profile_id', profileId).eq('blook_id', blookId).eq('shiny', shiny).maybeSingle();
    if (error) return 'Could not verify your collection.';
    if ((owned?.quantity || 0) < item.quantity) return `You do not own ${item.quantity} ${item.name}.`;
  }
  return null;
}

const offerKey = (value: unknown) => {
  const offer = parseOffer(value);
  return JSON.stringify({ tokens: offer.tokens, blooks: [...offer.blooks].sort((a, b) => a.name.localeCompare(b.name)) });
};

export async function GET(request: Request) {
  const session = await auth(request);
  if ('response' in session) return session.response;
  const now = Date.now();
  await session.admin.from('trades').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('status', 'pending').eq('room_open', false).lt('updated_at', new Date(now - 2 * 60 * 1000).toISOString());
  await session.admin.from('trades').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('status', 'pending').eq('room_open', true).lt('updated_at', new Date(now - 20 * 60 * 1000).toISOString());
  const { data: trades, error } = await session.admin.from('trades').select('*')
    .or(`sender_profile_id.eq.${session.userId},receiver_profile_id.eq.${session.userId}`)
    .order('updated_at', { ascending: false }).limit(50);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const participantIds = Array.from(new Set((trades || []).flatMap((trade) => [trade.sender_profile_id, trade.receiver_profile_id])));
  const { data: profiles } = participantIds.length
    ? await session.admin.from('profiles').select('id, username, stats').in('id', participantIds)
    : { data: [] };
  const usernames = new Map((profiles || []).map((profile) => [profile.id, profile.username]));
  // Only whether a player's trust is low is shared (to warn their trade partner), not the number.
  const lowTrust = new Set((profiles || []).filter((profile) => isLowTrust(trustLevelOf(profile.stats))).map((profile) => profile.id));
  return NextResponse.json((trades || []).map((trade) => ({
    ...trade,
    sender_username: usernames.get(trade.sender_profile_id) || 'Player',
    receiver_username: usernames.get(trade.receiver_profile_id) || 'Player',
    sender_low_trust: lowTrust.has(trade.sender_profile_id),
    receiver_low_trust: lowTrust.has(trade.receiver_profile_id),
  })));
}

export async function POST(request: Request) {
  const session = await auth(request);
  if ('response' in session) return session.response;
  const body = await request.json().catch(() => ({}));
  const action = String(body.action || '');

  if (action === 'create') {
    const receiverUsername = String(body.receiverUsername || '').trim();
    if (!receiverUsername || receiverUsername.length > 20) return NextResponse.json({ error: 'Choose a player to trade with.' }, { status: 400 });
    const { data: receiver, error: receiverError } = await session.admin.from('profiles').select('id, username').ilike('username', receiverUsername).maybeSingle();
    if (receiverError || !receiver) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
    if (receiver.id === session.userId) return NextResponse.json({ error: 'You cannot trade with yourself.' }, { status: 400 });
    if (await isKidAccount(receiver.id, session.admin)) return NextResponse.json({ error: KID_TARGET_MESSAGE }, { status: 403 });
    if (await isBlockedBetween(session.admin, session.userId, receiver.id)) return NextResponse.json({ error: BLOCKED_MESSAGE }, { status: 403 });
    const { data: busyTrades } = await session.admin.from('trades').select('id').eq('status', 'pending').or(`sender_profile_id.in.(${session.userId},${receiver.id}),receiver_profile_id.in.(${session.userId},${receiver.id})`).limit(1);
    if (busyTrades?.length) return NextResponse.json({ error: 'One of you is already in a trade. Finish or cancel it first.' }, { status: 409 });
    const offer = parseOffer(body.offer);
    const invalid = await validateOffer(session.admin, session.userId, offer);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
    const { data: trade, error } = await session.admin.from('trades').insert({
      sender_profile_id: session.userId,
      receiver_profile_id: receiver.id,
      sender_offer_json: { tokens: 0, blooks: [] },
      receiver_offer_json: { tokens: 0, blooks: [] },
      status: 'pending',
    }).select('*').single();
    if (error || !trade) return NextResponse.json({ error: error?.message || 'Could not create trade.' }, { status: 400 });
    const { data: updated, error: offerError } = await session.admin.rpc('respond_to_trade', {
      p_trade_id: trade.id,
      p_profile_id: session.userId,
      p_action: 'offer',
      p_offer: offer,
    });
    if (offerError) {
      await session.admin.from('trades').delete().eq('id', trade.id);
      return NextResponse.json({ error: offerError.message }, { status: 400 });
    }
    return NextResponse.json({ ...updated, receiver_username: receiver.username }, { status: 201 });
  }

  const tradeId = String(body.tradeId || '');
  if (!tradeId) return NextResponse.json({ error: 'Trade id is required.' }, { status: 400 });
  const { data: trade, error: tradeError } = await session.admin.from('trades').select('*').eq('id', tradeId).maybeSingle();
  if (tradeError || !trade) return NextResponse.json({ error: 'Trade not found.' }, { status: 404 });
  if (![trade.sender_profile_id, trade.receiver_profile_id].includes(session.userId)) return NextResponse.json({ error: 'You are not part of this trade.' }, { status: 403 });

  if (action === 'accept') {
    if (trade.receiver_profile_id !== session.userId) return NextResponse.json({ error: 'Only the invited player can accept the request.' }, { status: 403 });
    if (trade.status !== 'pending') return NextResponse.json({ error: 'This trade request is no longer available.' }, { status: 409 });
    const { data: opened, error: openError } = await session.admin.from('trades').update({ room_open: true, updated_at: new Date().toISOString() }).eq('id', tradeId).eq('status', 'pending').select('*').single();
    if (openError) return NextResponse.json({ error: openError.code === '42703' ? 'Apply migration 0038_live_trading_and_emojis.sql to enable live trading.' : openError.message }, { status: 400 });
    return NextResponse.json(opened);
  }
  if ((action === 'offer' || action === 'confirm') && !trade.room_open) return NextResponse.json({ error: 'Wait for the other player to accept the trade request.' }, { status: 409 });
  if (action === 'confirm' && body.seen) {
    const seen = body.seen as { sender?: unknown; receiver?: unknown };
    if (offerKey(seen.sender) !== offerKey(trade.sender_offer_json) || offerKey(seen.receiver) !== offerKey(trade.receiver_offer_json)) {
      return NextResponse.json({ error: 'The offer just changed. Review it and accept again.' }, { status: 409 });
    }
  }

  // An offer made before a Breadlet became untradable can't be completed.
  if (action === 'confirm') {
    const locked = [...parseOffer(trade.sender_offer_json).blooks, ...parseOffer(trade.receiver_offer_json).blooks].map((item) => item.name).find((name) => isUntradableBreadlet(name));
    if (locked) return NextResponse.json({ error: `${untradableReason(locked)} and can't be traded. Take it out of the offer.` }, { status: 409 });
  }

  let offer: TradeOffer | null = null;
  if (action === 'offer') {
    offer = parseOffer(body.offer);
    const invalid = await validateOffer(session.admin, session.userId, offer);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
  }
  const { data, error } = await session.admin.rpc('respond_to_trade', {
    p_trade_id: tradeId,
    p_profile_id: session.userId,
    p_action: action,
    p_offer: offer,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (data?.status === 'completed') {
    const { error: candyError } = await session.admin.rpc('award_trade_candy', { p_trade_id: tradeId });
    if (candyError) console.error('Trade Candy award failed:', candyError.code);
    // Both players get the finished trade in their inbox.
    const { data: names } = await session.admin.from('profiles').select('id, username').in('id', [trade.sender_profile_id, trade.receiver_profile_id]);
    const nameOf = (id: string) => (names || []).find((row: any) => row.id === id)?.username || 'a player';
    for (const [me, other] of [[trade.sender_profile_id, trade.receiver_profile_id], [trade.receiver_profile_id, trade.sender_profile_id]]) {
      await notify(session.admin, me, 'trade_completed', { title: `Trade with ${nameOf(other)} completed`, message: 'Your Breadlets and Tokens were swapped. Check your collection.', from: nameOf(other) });
    }
  }
  return NextResponse.json(data);
}