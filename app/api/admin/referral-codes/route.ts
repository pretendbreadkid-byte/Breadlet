import { NextResponse } from 'next/server';
import { hasAdminAccess } from '../../../../lib/admin-access';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { createClient } from '../../../../lib/supabase/server';
import { cleanReferralCode } from '../../../../lib/referral-codes';
import { notify } from '../../../../lib/inbox';

export const dynamic = 'force-dynamic';

// Admins give a player a referral code (lib/referral-codes.ts, migration 0123).
// GET ?targetId: the player's code. POST { targetId, code }: set or change it. POST { targetId, remove: true }: take it away.
async function adminSession() {
  const client = await createClient();
  const admin = createAdminClient();
  if (!client || !admin) return { error: NextResponse.json({ error: 'Unavailable.' }, { status: 503 }) };
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Unauthenticated' }, { status: 401 }) };
  if (!(await hasAdminAccess(admin, user.id))) return { error: NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 }) };
  return { admin, userId: user.id };
}

const isId = (value: unknown) => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);

export async function GET(request: Request) {
  const session = await adminSession();
  if ('error' in session) return session.error;
  const targetId = new URL(request.url).searchParams.get('targetId');
  if (!isId(targetId)) return NextResponse.json({ error: 'Choose a player.' }, { status: 400 });
  const { data, error } = await session.admin.from('referral_codes').select('code, purchases, earned').eq('profile_id', targetId).maybeSingle();
  if (error) return NextResponse.json({ error: 'Run migration 0123 to use referral codes.' }, { status: 503 });
  return NextResponse.json({ code: data || null });
}

export async function POST(request: Request) {
  const session = await adminSession();
  if ('error' in session) return session.error;
  const { admin, userId } = session;
  const body = await request.json().catch(() => ({}));
  if (!isId(body.targetId)) return NextResponse.json({ error: 'Choose a player.' }, { status: 400 });
  if (body.remove === true) {
    const { error } = await admin.from('referral_codes').delete().eq('profile_id', body.targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, code: null });
  }
  const code = cleanReferralCode(body.code);
  if (!code) return NextResponse.json({ error: 'Use 3-20 letters, numbers or underscores.' }, { status: 400 });
  const { data: existing } = await admin.from('referral_codes').select('code').eq('profile_id', body.targetId).maybeSingle();
  // Changing a code keeps what it earned so far.
  const { error } = existing
    ? await admin.from('referral_codes').update({ code, created_by: userId }).eq('profile_id', body.targetId)
    : await admin.from('referral_codes').insert({ code, profile_id: body.targetId, created_by: userId });
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'Someone already has that code.' : error.code === '42P01' || error.code === 'PGRST205' ? 'Run migration 0123 to use referral codes.' : error.message }, { status: 409 });
  // Players using the old code keep supporting this player under the new one.
  if (existing && existing.code !== code) {
    const { data: users } = await admin.from('profiles').select('id, stats').eq('stats->>referralCodeUsed', existing.code);
    for (const row of users || []) await admin.from('profiles').update({ stats: { ...(row.stats || {}), referralCodeUsed: code } }).eq('id', row.id);
  }
  await notify(admin, body.targetId, 'referral', {
    title: `Your referral code is ${code}`,
    message: `Share it! When players enter ${code} on the Market, you get 3 Tokens for every 25 they spend on bags.`,
  });
  return NextResponse.json({ ok: true, code: { code } });
}
