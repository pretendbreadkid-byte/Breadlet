import { NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { createClient } from '../../../../lib/supabase/server';
import { REFERRAL_GOAL } from '../../../../lib/referral-signup';

export const dynamic = 'force-dynamic';

// Refer a Friend (lib/referral-signup.ts): GET your sign-up code (made the first time) and how
// many players have signed up with it.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from({ length: 7 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export async function GET() {
  const client = await createClient();
  const admin = createAdminClient();
  if (!client || !admin) return NextResponse.json({ error: 'Referrals are unavailable.' }, { status: 503 });
  const { data: { user } } = await client.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Log in to get your referral code.' }, { status: 401 });
  const { data: profile } = await admin.from('profiles').select('stats').eq('id', user.id).maybeSingle();
  const stats = profile?.stats || {};
  const summary = (code: string, count: number) => NextResponse.json({ code, count, goal: REFERRAL_GOAL, recruiter: stats.recruiterGiven === true || count >= REFERRAL_GOAL });
  if (stats.referralCode) return summary(String(stats.referralCode), Number(stats.referralCount) || 0);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await admin.rpc('referral_ensure_code', { p_profile_id: user.id, p_code: randomCode(), p_custom: false });
    if (!error) return summary(String(data.code), Number(data.count) || 0);
    if (error.code !== '23505') return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ error: 'Could not make a referral code. Try again.' }, { status: 500 });
}
