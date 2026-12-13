import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { addSeedsToPouch } from '../../../lib/garden-pouch';
import { ROBLOX_PROMO_TOKENS, robloxPromoLive, rollPromoSeeds } from '../../../lib/roblox-promo';

export const dynamic = 'force-dynamic';

// GET: whether the reward can be given yet (migration 0127 applied, promo not over). The pop-up only
// shows when it can. Asks for a 0-Token reward, which the function always refuses without changing
// anything, so "Invalid reward." means it's there.
export async function GET() {
  if (!robloxPromoLive()) return NextResponse.json({ ready: false });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ready: false });
  const { error } = await admin.rpc('claim_roblox_promo', { p_profile_id: '00000000-0000-0000-0000-000000000000', p_tokens: 0 });
  const ready = Boolean(error) && /Invalid reward/.test(error?.message || '');
  return NextResponse.json({ ready }, { headers: { 'Cache-Control': 'public, s-maxage=60' } });
}

// POST: the player followed the Gardens Reborn link from the pop-up. Gives 3,000 Tokens and 5 random
// garden seeds, once per player, until the promo ends (lib/roblox-promo.ts, migration 0127).
export async function POST() {
  if (!robloxPromoLive()) return NextResponse.json({ error: 'This reward has ended.' }, { status: 410 });
  const client = await createClient();
  if (!client) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const { data: { user } } = await client.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Log in to get the reward.' }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: 'Rewards are unavailable.' }, { status: 503 });
  const { data: tokens, error } = await admin.rpc('claim_roblox_promo', { p_profile_id: user.id, p_tokens: ROBLOX_PROMO_TOKENS });
  if (error) {
    const missing = error.code === 'PGRST202' || error.code === '42883';
    return NextResponse.json({ error: missing ? "This reward isn't switched on yet. Try again later!" : error.message }, { status: missing ? 503 : 409 });
  }
  const seeds = rollPromoSeeds(() => randomInt(0, 1000000000) / 1000000000);
  const seedsSaved = await addSeedsToPouch(admin, user.id, seeds);
  if (!seedsSaved) console.error('[ROBLOX PROMO] seeds not saved for', user.id);
  return NextResponse.json({ ok: true, tokens: Number(tokens) || 0, amount: ROBLOX_PROMO_TOKENS, seeds: seedsSaved ? seeds : {} });
}
