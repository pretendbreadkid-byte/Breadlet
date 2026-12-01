import { NextResponse } from 'next/server';
import { settleAuctionsSoon } from '../../../lib/auction-settle';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { isNameAllowed } from '../../../lib/chat-filter';
import { NETWORK_BANNED_MESSAGE, isNetworkBanned, recordAccountDevice } from '../../../lib/network-identity';
import { autoBanDeviceAlts } from '../../../lib/alt-bans';
import { banScreenFrom } from '../../../lib/ban-screen';
import { birthdayBadges, ogBadges } from '../../../lib/og-badge';
import { isProtectedFromMute, isStaffLookalike, moderatorBadges } from '../../../lib/admin-access';

const materialNames = ['Gold', 'Cloth', 'Gem', 'Sugar', 'Flower', 'Metal'];

function emptyMaterials() {
  return Object.fromEntries(materialNames.map((name) => [name, 0]));
}

export async function GET(request: Request) {
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  const inventoryAdmin = createAdminClient();
  if (!inventoryAdmin) return NextResponse.json({ error: 'Server inventory saving is not configured.' }, { status: 503 });
  // Finish any Bazaar auctions that have run out, so an unsold Breadlet is back before we read the
  // inventory (it used to wait until someone opened the Auctions tab).
  await settleAuctionsSoon(inventoryAdmin);
  // Only re-check for alts when the device record was actually (re)written.
  void recordAccountDevice(inventoryAdmin, request, user.id).then((recorded) => recorded ? autoBanDeviceAlts(inventoryAdmin, request) : undefined).catch(() => undefined);

  // The profile counts and Bazaar listings are the heavy part and change slowly, so they are only
  // loaded with ?full=1 (startup and opening your profile). Calls after a pack opening, sale or
  // trade skip them and the client keeps its last values.
  const full = new URL(request.url).searchParams.get('full') === '1';
  const skipped = Promise.resolve({ data: null, count: null } as any);
  const [{ data: profile, error: profileError }, { data: inventory }, { data: mine }, { data: listings }, capsuleCount, messageCount, tradeCount] = await Promise.all([
    supabase.from('profiles').select('*, equipped:blooks!profiles_equipped_blook_fk(name)').eq('id', user.id).single(),
    inventoryAdmin.from('inventory').select('quantity, shiny, blooks(name)').eq('profile_id', user.id),
    supabase.from('mine_progress').select('*').eq('profile_id', user.id).maybeSingle(),
    full ? supabase.from('marketplace_listings').select('id, price, status, blooks(name), profiles(username)').eq('status', 'active').order('created_at', { ascending: false }).limit(100) : skipped,
    full ? inventoryAdmin.from('chest_rolls').select('id', { count: 'exact', head: true }).eq('profile_id', user.id) : skipped,
    full ? inventoryAdmin.from('global_chat_messages').select('id', { count: 'exact', head: true }).eq('profile_id', user.id).eq('is_breadlet_bot', false).is('deleted_at', null) : skipped,
    full ? inventoryAdmin.from('trades').select('id', { count: 'exact', head: true }).or(`sender_profile_id.eq.${user.id},receiver_profile_id.eq.${user.id}`).eq('status', 'completed') : skipped,
  ]);
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });
  // A player with a custom ban screen sees it instead of the game, even while still logged in.
  const banScreen = profile.is_banned ? banScreenFrom(profile.stats) : null;
  if (banScreen) return NextResponse.json({ error: 'Sorry, your account is banned.', banScreen }, { status: 403 });
  // A banned device or network can't keep playing on an account that was already logged in
  // (login and signup check this too). Staff skip it, like at login.
  if (!isProtectedFromMute(profile.username) && await isNetworkBanned(inventoryAdmin, request)) {
    return NextResponse.json({ error: NETWORK_BANNED_MESSAGE, canAppeal: true, signOut: true }, { status: 403 });
  }
  const { equipped: equippedRow, ...profileFields } = profile as any;
  const equipped = (Array.isArray(equippedRow) ? equippedRow[0] : equippedRow) as { name: string } | null;

  const inventoryRows = (inventory || []) as unknown as Array<{ quantity: number; shiny: boolean; blooks: { name: string } | null }>;

  const wheelSpunAt = profile.stats?.wheelSpunAt;
  const wheelSpunToday = typeof wheelSpunAt === 'string' && Date.now() - new Date(wheelSpunAt).getTime() < 60 * 60 * 1000;

  return NextResponse.json({
    profile: {
      ...profileFields,
      equipped_blook_name: equipped?.name || null,
      badges: Array.from(new Set([...(profile.stats?.badges || []).filter((badge: string) => badge !== 'OG'), ...ogBadges(profile.created_at), ...birthdayBadges(profile.stats), ...moderatorBadges(profile.username)])),
      clan_tag: profile.stats?.clanTag || '',
      wheel_spun: Boolean(profile.stats?.wheelSpun) && wheelSpunToday,
      wheel_spun_at: typeof wheelSpunAt === 'string' ? wheelSpunAt : null,
    },
    inventory: inventoryRows.flatMap((entry) =>
      Array.from({ length: entry.quantity }, () => entry.blooks?.name ? `${entry.shiny ? 'Shiny ' : ''}${entry.blooks.name}` : null).filter(Boolean),
    ),
    materials: { ...emptyMaterials(), ...(profile.materials || {}) },
    mine,
    activity: full ? {
      capsulesOpened: (capsuleCount.count || 0) + (Number(profile.stats?.capsulesOpened) || 0),
      messagesSent: messageCount.count || 0,
      completedTrades: tradeCount.count || 0,
    } : null,
    listings: full ? (listings || []).map((listing: any) => ({
      id: listing.id,
      seller: listing.profiles?.username || 'Player',
      blook: listing.blooks?.name || 'Bread Blook',
      price: listing.price,
    })) : null,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  const inventoryAdmin = createAdminClient();
  if (!inventoryAdmin) return NextResponse.json({ error: 'Server inventory saving is not configured.' }, { status: 503 });

  const body = await request.json().catch(() => ({}));
  const player = body.player || {};
  if (!player || typeof player !== 'object' || Array.isArray(player)) return NextResponse.json({ error: 'Invalid player update.' }, { status: 400 });
  const protectedFields = ['tokens', 'inventory', 'materials', 'badges', 'candy', 'wheelSpun', 'mined', 'pickaxe', 'listings', 'account_status', 'stats'];
  if (protectedFields.some((field) => field in player) || body.candyEarned != null) {
    return NextResponse.json({ error: 'Economy changes must use verified gameplay actions.' }, { status: 403 });
  }
  const { data: profile, error: readError } = await inventoryAdmin.from('profiles').select('id, stats, is_banned, account_status').eq('id', user.id).single();
  if (readError || !profile) return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
  if (profile.is_banned || profile.account_status !== 'active') return NextResponse.json({ error: 'This account cannot play.' }, { status: 403 });
  let equippedId: string | null = null;
  if (player.equipped) {
    const name = String(player.equipped).replace(/^Shiny /, '');
    const { data: blook } = await inventoryAdmin.from('blooks').select('id').eq('name', name).maybeSingle();
    if (!blook) return NextResponse.json({ error: 'Unknown Breadlet.' }, { status: 400 });
    const { data: owned } = await inventoryAdmin.from('inventory').select('quantity').eq('profile_id', user.id).eq('blook_id', blook.id).gt('quantity', 0).limit(1).maybeSingle();
    if (!owned) return NextResponse.json({ error: 'You do not own that Breadlet.' }, { status: 403 });
    equippedId = blook.id;
  }
  const { error } = await inventoryAdmin.from('profiles').update({ equipped_blook_id: equippedId }).eq('id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return GET(request);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  const body = await request.json();
  const username = String(body.username || user.user_metadata?.username || user.email?.split('@')[0] || 'BreadletPlayer').trim().slice(0, 20);
  if (!isNameAllowed(username) || isStaffLookalike(username)) return NextResponse.json({ error: 'That username is not allowed. Please pick a different one.' }, { status: 400 });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: 'Player setup is not configured.' }, { status: 503 });
  const { error } = await admin.from('profiles').upsert({
    id: user.id,
    username,
    tokens: 1000,
    luck: 0,
    stats: { wheelSpun: false },
    materials: emptyMaterials(),
    account_status: 'active',
  }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return GET(request);
}
