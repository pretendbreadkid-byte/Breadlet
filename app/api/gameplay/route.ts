import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { depositBankSpend } from '../../../lib/bank';
import { planGameplay } from '../../../lib/gameplay-actions';
import { luckPotionLive } from '../../../lib/gameplay-catalog';
import { referralPayoutFor } from '../../../lib/referral-codes';
import { addSeedsToPouch } from '../../../lib/garden-pouch';
import { loadSiteEdits } from '../../../lib/site-edits-server';
import type { GameplaySnapshot } from '../../../lib/gameplay-actions';
import { GET as getPlayer } from '../player/route';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const client = await createClient();
  if (!client) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  const { data: { user } } = await client.auth.getUser(token);
  if (!user) return NextResponse.json({ error: 'Sign in again to continue playing.' }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: 'Gameplay server is not configured.' }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Invalid gameplay request.' }, { status: 400 });
  const [{ data: profile, error: profileError }, { data: inventory, error: inventoryError }, { data: catalog, error: catalogError }, { data: forcedRows }, { data: potion }] = await Promise.all([
    admin.from('profiles').select('tokens, materials, stats, is_banned, account_status').eq('id', user.id).single(),
    admin.from('inventory').select('quantity, shiny, blooks(id, name, rarity)').eq('profile_id', user.id),
    admin.from('blooks').select('id, name'),
    // Packs an admin put in stock with /stock (empty if migration 0069 isn't applied).
    admin.from('market_stock_overrides').select('pack_name, ends_at').gt('ends_at', new Date().toISOString()),
    // The Luck Potion someone bought (empty if migration 0125 isn't applied).
    admin.from('luck_potion').select('ends_at').eq('id', 1).maybeSingle(),
  ]);
  if (profileError || inventoryError || catalogError || !profile) return NextResponse.json({ error: 'Could not load your current game state.' }, { status: 503 });
  if (profile.is_banned || profile.account_status !== 'active') return NextResponse.json({ error: 'This account cannot play.' }, { status: 403 });
  const snapshot: GameplaySnapshot = {
    tokens: profile.tokens,
    materials: profile.materials || {},
    inventory: {},
    wheelSpun: typeof profile.stats?.wheelSpunAt === 'string' && Date.now() - new Date(profile.stats.wheelSpunAt).getTime() < 60 * 60 * 1000,
  };
  for (const row of inventory || []) {
    const blook = row.blooks as unknown as { id: string; name: string; rarity: string } | null;
    if (blook) snapshot.inventory[`${row.shiny ? 'Shiny ' : ''}${blook.name}`] = { quantity: row.quantity, rarity: blook.rarity };
  }
  // Packs and odds changed in edit mode (migration 0076).
  await loadSiteEdits(admin);
  try {
    const forcedStock =Object.fromEntries((forcedRows || []).map((row) => [row.pack_name, row.ends_at]));
    const plan = planGameplay(body, snapshot, () => randomInt(0, 1000000000) / 1000000000, new Date(), forcedStock, luckPotionLive(potion?.ends_at));
    const ids = new Map((catalog || []).map((entry) => [entry.name, entry.id]));
    const deltas = Object.entries(plan.inventoryDelta).map(([name, quantity]) => {
      const id = ids.get(name.replace(/^Shiny /, ''));
      if (!id) throw new Error(`${name} is missing from the server catalog. Apply the latest catalog migration.`);
      return { blook_id: id, quantity, shiny: name.startsWith('Shiny ') };
    });
    const { error } = await admin.rpc('apply_gameplay_action', {
      p_profile_id: user.id,
      p_revision: Number(profile.stats?.gameplayRevision) || 0,
      p_action: plan.action,
      p_token_delta: plan.tokenDelta,
      p_inventory_delta: deltas,
      p_material_delta: plan.materialDelta,
      p_candy_delta: plan.candyDelta,
      p_capsules_opened: plan.capsulesOpened,
    });
    if (error) {
      const missing = error.code === 'PGRST202' || error.code === '42883';
      return NextResponse.json({ error: missing ? 'Apply supabase/migrations/0015_secure_gameplay.sql to enable protected gameplay.' : error.message }, { status: missing ? 503 : 409 });
    }
    // Bags bought with someone's referral code entered (lib/referral-codes.ts): the code's owner
    // gets 3/25 of the price, taken out of what would have gone to the bank.
    let referralPaid = 0;
    const referralCode = typeof profile.stats?.referralCodeUsed === 'string' ? profile.stats.referralCodeUsed : '';
    if (plan.action === 'open' && plan.tokenDelta < 0 && referralCode) {
      const { data: paid, error: referralError } = await admin.rpc('referral_code_payout', { p_code: referralCode, p_buyer: user.id, p_amount: referralPayoutFor(-plan.tokenDelta) });
      if (referralError) console.error('[REFERRAL] payout failed:', referralError.message);
      else referralPaid = Number(paid) || 0;
    }
    if (plan.tokenDelta < 0) await depositBankSpend(admin, user.id, -plan.tokenDelta - referralPaid);
    // Bonus garden seeds from the bags go into the seed pouch. If that save fails, the seeds are
    // dropped from the results so the reveal doesn't show a seed the player didn't get.
    const seedsSaved = Object.keys(plan.seeds).length ? await addSeedsToPouch(admin, user.id, plan.seeds) : true;
    const results = seedsSaved ? plan.results : plan.results.map(({ seed: _seed, ...result }) => result);
    const state = await getPlayer(request);
    if (!state.ok) return state;
    const player = await state.json();
    return NextResponse.json({ player, results, crateReward: plan.crateReward, sold: plan.sold, tokensEarned: plan.tokensEarned, tokens: player.profile.tokens });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid gameplay action.' }, { status: 400 });
  }
}