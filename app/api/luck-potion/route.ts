import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { depositBankSpend } from '../../../lib/bank';
import { LUCK_POTION_HOURS, LUCK_POTION_PRICE, luckPotionLive } from '../../../lib/gameplay-catalog';

export const dynamic = 'force-dynamic';

const missing = (code?: string) => code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || code === '42883';

// GET: is a Luck Potion going, until when, and who bought the last one.
export async function GET() {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ endsAt: null, live: false });
  const { data, error } = await admin.from('luck_potion').select('ends_at, bought_by_name').eq('id', 1).maybeSingle();
  if (error) return NextResponse.json({ endsAt: null, live: false, unavailable: missing(error.code) });
  const live = luckPotionLive(data?.ends_at);
  return NextResponse.json({ endsAt: live ? data?.ends_at : null, live, boughtBy: live ? data?.bought_by_name || null : null }, { headers: { 'Cache-Control': 'no-store' } });
}

// POST: buy a Luck Potion for everyone (15,000 Tokens, 3 hours; more time if one is going).
export async function POST(request: Request) {
  const client = await createClient();
  if (!client) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  const { data: { user } } = await client.auth.getUser(token);
  if (!user) return NextResponse.json({ error: 'Sign in to buy a Luck Potion.' }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: 'The shop is unavailable.' }, { status: 503 });
  const { data: endsAt, error } = await admin.rpc('buy_luck_potion', { p_profile_id: user.id, p_price: LUCK_POTION_PRICE, p_hours: LUCK_POTION_HOURS });
  if (error) {
    if (missing(error.code)) return NextResponse.json({ error: 'Apply migration 0125_luck_potion.sql to turn on Luck Potions.' }, { status: 503 });
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  await depositBankSpend(admin, user.id, LUCK_POTION_PRICE);
  const { data: profile } = await admin.from('profiles').select('tokens').eq('id', user.id).maybeSingle();
  return NextResponse.json({ endsAt, live: true, tokens: Number(profile?.tokens) || 0 });
}
