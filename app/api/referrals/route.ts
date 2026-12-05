import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { createClient } from '../../../lib/supabase/server';
import { cleanReferralCode } from '../../../lib/referral-codes';

export const dynamic = 'force-dynamic';

// Referral codes (lib/referral-codes.ts, migration 0123).
// GET: the code you entered, and your own code (if an admin gave you one) with what it earned.
// POST { code }: use someone's code. DELETE: stop using it.
const NOT_INSTALLED = new Set(['PGRST205', '42P01']);

async function session() {
  const client = await createClient();
  const admin = createAdminClient();
  if (!client || !admin) return { error: NextResponse.json({ error: 'Referral codes are unavailable.' }, { status: 503 }) };
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Log in to use a referral code.' }, { status: 401 }) };
  return { admin, user };
}

const saveUsedCode = async (admin: any, userId: string, code: string | null) => {
  const { data: profile } = await admin.from('profiles').select('stats').eq('id', userId).maybeSingle();
  if (!profile) return 'Player not found.';
  const stats = { ...(profile.stats || {}) };
  if (code) stats.referralCodeUsed = code;
  else delete stats.referralCodeUsed;
  const { error } = await admin.from('profiles').update({ stats }).eq('id', userId);
  return error?.message || '';
};

export async function GET() {
  const state = await session();
  if ('error' in state) return state.error;
  const { admin, user } = state;
  const [{ data: profile }, mine] = await Promise.all([
    admin.from('profiles').select('stats').eq('id', user.id).maybeSingle(),
    admin.from('referral_codes').select('code, purchases, earned').eq('profile_id', user.id).maybeSingle(),
  ]);
  if (mine.error && NOT_INSTALLED.has(mine.error.code || '')) return NextResponse.json({ ready: false, used: null, mine: null });
  return NextResponse.json({ ready: true, used: profile?.stats?.referralCodeUsed || null, mine: mine.data || null });
}

export async function POST(request: Request) {
  const state = await session();
  if ('error' in state) return state.error;
  const { admin, user } = state;
  const body = await request.json().catch(() => ({}));
  const code = cleanReferralCode(body.code);
  if (!code) return NextResponse.json({ error: 'That code does not exist.' }, { status: 404 });
  const { data: row, error } = await admin.from('referral_codes').select('code, profile_id').eq('code', code).maybeSingle();
  if (error) return NextResponse.json({ error: NOT_INSTALLED.has(error.code || '') ? 'Referral codes are not switched on yet.' : error.message }, { status: 503 });
  if (!row) return NextResponse.json({ error: 'That code does not exist.' }, { status: 404 });
  if (row.profile_id === user.id) return NextResponse.json({ error: "You can't use your own code." }, { status: 400 });
  const problem = await saveUsedCode(admin, user.id, code);
  if (problem) return NextResponse.json({ error: problem }, { status: 500 });
  return NextResponse.json({ ok: true, used: code });
}

export async function DELETE() {
  const state = await session();
  if ('error' in state) return state.error;
  const problem = await saveUsedCode(state.admin, state.user.id, null);
  if (problem) return NextResponse.json({ error: problem }, { status: 500 });
  return NextResponse.json({ ok: true, used: null });
}
