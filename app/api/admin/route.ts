import { NextResponse } from 'next/server';
import { hasAdminAccess } from '../../../lib/admin-access';
import { adminRenamePlayer } from '../../../lib/admin-rename';
import { banScreenFrom } from '../../../lib/ban-screen';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { TRUST_MAX, TRUST_MIN } from '../../../lib/trust';
import { passwordProblem } from '../../../lib/password';

async function adminSession() {
  const sessionClient = await createClient();
  if (!sessionClient) return { error: NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 }) };
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Unauthenticated' }, { status: 401 }) };
  const supabase = createAdminClient();
  if (!supabase) return { error: NextResponse.json({ error: 'Admin server configuration is missing.' }, { status: 503 }) };
  if (!(await hasAdminAccess(supabase, user.id))) return { error: NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 }) };
  return { supabase, userId: user.id };
}

export async function GET() {
  const session = await adminSession();
  if ('error' in session) return session.error;
  // Every account, 1000 at a time (one request stops at 1000 rows, which left most players out of
  // the admin player search).
  const rows: any[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await session.supabase.from('profiles').select('id, username, is_banned, ban_reason, ban_expires_at').order('username').order('id').range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  const session = await adminSession();
  if ('error' in session) return session.error;
  const body = await request.json();
  if (body.action === 'ban') {
    const targetId = String(body.targetId || '');
    const reason = String(body.reason || '').trim().slice(0, 500);
    const permanent = Boolean(body.permanent);
    const hours = Math.floor(Number(body.durationHours) || 0);
    if (!targetId || !reason || (!permanent && (hours < 1 || hours > 8760))) {
      return NextResponse.json({ error: 'Choose a player, give a reason, and set a valid duration.' }, { status: 400 });
    }
    if (targetId === session.userId) return NextResponse.json({ error: 'You cannot ban your own account.' }, { status: 400 });
    const { data: target, error: targetError } = await session.supabase.from('profiles').select('id, stats').eq('id', targetId).maybeSingle();
    if (targetError || !target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
    // Optional Star Wars style ban screen (lib/ban-screen.ts), shown instead of the normal ban message.
    const banScreen = body.banScreen ? banScreenFrom({ banScreen: body.banScreen }) : null;
    const { error: banError } = await session.supabase.from('bans').insert({
      profile_id: targetId,
      reason,
      is_permanent: permanent,
      expires_at: permanent ? null : new Date(Date.now() + hours * 60 * 60 * 1000).toISOString(),
      created_by_admin_id: session.userId,
    });
    if (banError) return NextResponse.json({ error: banError.message }, { status: 400 });
    const { banScreen: _oldScreen, ...stats } = (target.stats || {}) as Record<string, unknown>;
    const expiresAt = permanent ? null : new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
    await session.supabase.from('profiles').update({ is_banned: true, ban_reason: reason, ban_expires_at: expiresAt, stats: banScreen ? { ...stats, banScreen } : stats }).eq('id', targetId);

    // Device and IP bans, chosen in the admin panel. Banning the profile already added the default
    // ones (devices for the whole ban, IPs for up to 7 days, migration 0052); replace them with the
    // admin's choice. They also apply when the player was already banned.
    const deviceBan = body.deviceBan !== false;
    const ipBan = ['none', 'week', 'full'].includes(body.ipBan) ? body.ipBan as 'none' | 'week' | 'full' : 'week';
    // fingerprint_hash comes with migration 0084.
    const withFingerprints = await session.supabase.from('account_devices').select('device_hash, ip_hash, fingerprint_hash').eq('profile_id', targetId);
    const seen: any[] | null = withFingerprints.error
      ? (await session.supabase.from('account_devices').select('device_hash, ip_hash').eq('profile_id', targetId)).data
      : withFingerprints.data;
    const devices = Array.from(new Set((seen || []).map((row: any) => row.device_hash).filter(Boolean)));
    const ips = Array.from(new Set((seen || []).map((row: any) => row.ip_hash).filter(Boolean)));
    const fingerprints = Array.from(new Set((seen || []).map((row: any) => row.fingerprint_hash).filter(Boolean)));
    const week = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const ipExpires = ipBan === 'full' ? expiresAt : (!expiresAt || expiresAt > week ? week : expiresAt);
    const rows = [
      ...(deviceBan ? devices.map((hash) => ({ kind: 'device', value_hash: hash, profile_id: targetId, expires_at: expiresAt })) : []),
      ...(deviceBan ? fingerprints.map((hash) => ({ kind: 'fingerprint', value_hash: hash, profile_id: targetId, expires_at: expiresAt })) : []),
      ...(ipBan !== 'none' ? ips.map((hash) => ({ kind: 'ip', value_hash: hash, profile_id: targetId, expires_at: ipExpires })) : []),
    ];
    await session.supabase.from('network_bans').delete().eq('profile_id', targetId);
    if (rows.length) {
      const { error: networkError } = await session.supabase.from('network_bans').insert(rows);
      if (networkError) return NextResponse.json({ error: `The account is banned, but its devices and IPs couldn't be: ${networkError.message}` }, { status: 500 });
    }
    return NextResponse.json({ ok: true, devices: deviceBan ? devices.length : 0, ips: ipBan !== 'none' ? ips.length : 0 });
  }

  // Mute from a player's profile: minutes > 0 mutes them in chat for that long, 0 unmutes.
  if (body.action === 'mute') {
    const targetId = String(body.targetId || '');
    const minutes = Math.floor(Number(body.minutes));
    if (!targetId || !Number.isFinite(minutes) || minutes < 0 || minutes > 60 * 24 * 365) return NextResponse.json({ error: 'Choose a player and a mute length.' }, { status: 400 });
    if (targetId === session.userId) return NextResponse.json({ error: 'You cannot mute yourself.' }, { status: 400 });
    const { data: target } = await session.supabase.from('profiles').select('id, stats').eq('id', targetId).maybeSingle();
    if (!target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
    const { chatMutedUntil: _old, ...stats } = (target.stats || {}) as Record<string, unknown>;
    const until = minutes > 0 ? new Date(Date.now() + minutes * 60000).toISOString() : null;
    const { error } = await session.supabase.from('profiles').update({ stats: until ? { ...stats, chatMutedUntil: until } : stats }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, until });
  }

  // Trust level (lib/trust.ts): -5 to 5, 0 is normal. -1 or lower limits chat and turns off trade
  // chat; -3 or lower turns chat off.
  if (body.action === 'trust') {
    const targetId = String(body.targetId || '');
    const level = Number(body.level);
    if (!targetId || !Number.isInteger(level) || level < TRUST_MIN || level > TRUST_MAX) return NextResponse.json({ error: `Choose a trust level from ${TRUST_MIN} to ${TRUST_MAX}.` }, { status: 400 });
    if (targetId === session.userId) return NextResponse.json({ error: 'You cannot change your own trust level.' }, { status: 400 });
    const { data: target } = await session.supabase.from('profiles').select('id, stats').eq('id', targetId).maybeSingle();
    if (!target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
    const { trustLevel: _old, ...stats } = (target.stats || {}) as Record<string, unknown>;
    const { error } = await session.supabase.from('profiles').update({ stats: level ? { ...stats, trustLevel: level } : stats }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, level });
  }

  // Account recovery: the device that last logged into this account gets 30 minutes to choose a
  // new password from the login screen (app/api/auth/device-recovery). allow: false takes it back.
  if (body.action === 'recovery') {
    const targetId = String(body.targetId || '');
    const { data: target } = await session.supabase.from('profiles').select('id, stats').eq('id', targetId).maybeSingle();
    if (!target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
    const { recovery: _old, ...stats } = (target.stats || {}) as Record<string, unknown>;
    if (body.allow === false) {
      await session.supabase.from('profiles').update({ stats }).eq('id', targetId);
      return NextResponse.json({ ok: true });
    }
    const { data: last } = await session.supabase.from('account_devices').select('device_hash, last_seen_at')
      .eq('profile_id', targetId).neq('device_hash', '').order('last_seen_at', { ascending: false }).limit(1).maybeSingle();
    if (!last?.device_hash) return NextResponse.json({ error: "We don't know which device last logged into this account." }, { status: 404 });
    const expiresAt = new Date(Date.now() + 30 * 60000).toISOString();
    const { error } = await session.supabase.from('profiles').update({
      stats: { ...stats, recovery: { deviceHash: last.device_hash, expiresAt, lastSeenAt: last.last_seen_at, grantedBy: session.userId } },
    }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, expiresAt, lastSeenAt: last.last_seen_at });
  }

  // Admin sets a new password for a player straight from their profile (no device needed). The admin
  // then tells the player the new password. Other admins' passwords can't be changed this way.
  if (body.action === 'setPassword') {
    const targetId = String(body.targetId || '');
    const password = String(body.password || '');
    if (passwordProblem(password)) return NextResponse.json({ error: passwordProblem(password) }, { status: 400 });
    if (targetId === session.userId) return NextResponse.json({ error: 'Change your own password from your settings.' }, { status: 400 });
    const { data: target } = await session.supabase.from('profiles').select('id, username, stats').eq('id', targetId).maybeSingle();
    if (!target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
    const { data: targetAdminRole } = await session.supabase.from('admin_roles').select('role').eq('profile_id', targetId).limit(1).maybeSingle();
    if (targetAdminRole) return NextResponse.json({ error: "Admin accounts' passwords can't be changed from this panel." }, { status: 403 });
    const { error } = await session.supabase.auth.admin.updateUserById(targetId, { password });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    // Any open device recovery isn't needed any more.
    const { recovery: _old, ...stats } = (target.stats || {}) as Record<string, unknown>;
    if (_old) await session.supabase.from('profiles').update({ stats }).eq('id', targetId);
    return NextResponse.json({ ok: true, username: target.username });
  }

  if (body.action === 'rename') {
    const result = await adminRenamePlayer(session.supabase, String(body.targetId || ''), String(body.username || ''));
    return 'error' in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result);
  }

  if (body.action === 'unban') {
    // Same as approving an appeal: end every active ban (unbanning the profile also lifts its
    // device/IP bans, migration 0052), and altAppealApproved keeps the alt auto-ban off them.
    const targetId = String(body.targetId || '');
    const { data: target } = await session.supabase.from('profiles').select('id, stats').eq('id', targetId).maybeSingle();
    if (!target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
    const now = new Date().toISOString();
    await session.supabase.from('bans').update({ is_permanent: false, expires_at: now }).eq('profile_id', targetId).or(`is_permanent.eq.true,expires_at.is.null,expires_at.gt.${now}`);
    const { banScreen: _oldScreen, ...stats } = (target.stats || {}) as Record<string, unknown>;
    const { error } = await session.supabase.from('profiles').update({ is_banned: false, ban_reason: null, ban_expires_at: null, stats: { ...stats, altAppealApproved: true } }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await session.supabase.from('network_bans').delete().eq('profile_id', targetId);
    return NextResponse.json({ ok: true });
  }

  const targetId = String(body.targetId || '');
  const operation = body.operation === 'remove' ? 'remove' : 'add';
  const tokens = Math.max(0, Math.floor(Number(body.tokens) || 0));
  const candy = Number(body.candy || 0);
  if (!Number.isSafeInteger(candy) || candy < 0 || candy > 1000000) {
    return NextResponse.json({ error: 'Candy amount must be a whole number between 0 and 1,000,000.' }, { status: 400 });
  }
  const blookName = String(body.blookName || '').trim().slice(0, 80);
  const badge = String(body.badge || '').trim().slice(0, 40);
  const material = String(body.material || '').trim();
  const materialAmount = Math.max(0, Math.floor(Number(body.materialAmount) || 0));
  const materialNames = ['Gold', 'Cloth', 'Gem', 'Sugar', 'Flower', 'Metal'];
  if (!targetId || (!tokens && !candy && !blookName && !badge && !(material && materialAmount))) {
    return NextResponse.json({ error: 'Choose a player and at least one resource.' }, { status: 400 });
  }
  if (material && !materialNames.includes(material)) {
    return NextResponse.json({ error: 'That material is not valid.' }, { status: 400 });
  }
  const { data: target, error: targetError } = await session.supabase.from('profiles').select('tokens, stats, materials').eq('id', targetId).single();
  if (targetError || !target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
  if (tokens) {
    const nextTokens = operation === 'remove' ? Math.max(0, target.tokens - tokens) : target.tokens + tokens;
    const { error } = await session.supabase.from('profiles').update({ tokens: nextTokens }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (badge || candy) {
    const currentBadges = Array.isArray(target.stats?.badges) ? target.stats.badges : [];
    const stats = { ...(target.stats || {}) };
    if (badge) stats.badges = operation === 'remove'
      ? currentBadges.filter((currentBadge: string) => currentBadge !== badge)
      : Array.from(new Set([...currentBadges, badge]));
    if (candy) {
      const balance = Math.max(0, Math.floor(Number(stats.candy) || 0));
      stats.candy = operation === 'remove' ? Math.max(0, balance - candy) : balance + candy;
    }
    const { error } = await session.supabase.from('profiles').update({ stats }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (blookName) {
    const { data: blook, error: blookError } = await session.supabase.from('blooks').select('id').eq('name', blookName.replace(/^Shiny /, '')).single();
    if (blookError || !blook) return NextResponse.json({ error: 'That Bread is not in the canonical catalog.' }, { status: 400 });
    const shiny = blookName.startsWith('Shiny ');
    const { data: owned } = await session.supabase.from('inventory').select('id, quantity').eq('profile_id', targetId).eq('blook_id', blook.id).eq('shiny', shiny).maybeSingle();
    if (operation === 'remove' && !owned) return NextResponse.json({ error: 'That player does not own this Bread.' }, { status: 400 });
    const { error } = operation === 'remove'
      ? owned!.quantity > 1
        ? await session.supabase.from('inventory').update({ quantity: owned!.quantity - 1 }).eq('id', owned!.id)
        : await session.supabase.from('inventory').delete().eq('id', owned!.id)
      : owned
        ? await session.supabase.from('inventory').update({ quantity: owned.quantity + 1 }).eq('id', owned.id)
        : await session.supabase.from('inventory').insert({ profile_id: targetId, blook_id: blook.id, quantity: 1, shiny });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (material && materialAmount) {
    const materials = { ...(target.materials || {}) } as Record<string, number>;
    const currentAmount = Math.max(0, Math.floor(Number(materials[material]) || 0));
    materials[material] = operation === 'remove' ? Math.max(0, currentAmount - materialAmount) : currentAmount + materialAmount;
    const { error } = await session.supabase.from('profiles').update({ materials }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (operation === 'add' && body.notification && typeof body.notification === 'object') {
    const title = String(body.notification.title || '').slice(0, 80);
    const message = String(body.notification.message || '').slice(0, 300);
    if (title || message) {
      await session.supabase.from('notifications').insert({ profile_id: targetId, type: 'admin_gift', payload: { title, message } });
    }
  }
  return NextResponse.json({ ok: true, operation });
}

export async function DELETE(request: Request) {
  const session = await adminSession();
  if ('error' in session) return session.error;
  const targetId = new URL(request.url).searchParams.get('targetId') || '';
  if (!targetId) return NextResponse.json({ error: 'Choose an account to delete.' }, { status: 400 });
  if (targetId === session.userId) return NextResponse.json({ error: 'You cannot delete your own admin account.' }, { status: 400 });

  const { data: target, error: targetError } = await session.supabase.from('profiles').select('id, username').eq('id', targetId).maybeSingle();
  if (targetError || !target) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
  const { data: targetAdminRole, error: roleError } = await session.supabase.from('admin_roles').select('role').eq('profile_id', targetId).limit(1).maybeSingle();
  if (roleError) return NextResponse.json({ error: roleError.message }, { status: 500 });
  if (targetAdminRole) return NextResponse.json({ error: 'Admin accounts cannot be deleted from this panel.' }, { status: 403 });

  const { error: deleteError } = await session.supabase.auth.admin.deleteUser(targetId);
  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 400 });
  return NextResponse.json({ ok: true, username: target.username });
}