import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { isNameAllowed } from '../../../../lib/chat-filter';
import { isStaffLookalike } from '../../../../lib/admin-access';
import { NETWORK_BANNED_MESSAGE, deviceHasAccount, isFingerprintBanned, isNetworkBanned, networkIdentity, recordAccountDevice } from '../../../../lib/network-identity';
import { deviceBanScreen } from '../../../../lib/ban-screen';
import { isPin, turnOnKidMode } from '../../../../lib/kid-mode';
import { cleanBirthday } from '../../../../lib/og-badge';
import { notify } from '../../../../lib/inbox';
import { REFERRAL_BREADLET, REFERRAL_GOAL, cleanSignupCode } from '../../../../lib/referral-signup';
import { passwordProblem } from '../../../../lib/password';

export async function POST(request: Request) {
  const body = await request.json();
  const username = String(body.username || '').trim();
  const suppliedEmail = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const admin = createAdminClient();

  if (body.acceptedTerms !== true) return NextResponse.json({ error: 'Please agree to the Terms of Service to make an account.' }, { status: 400 });
  if (!admin) {
    return NextResponse.json(
      { error: 'Server auth is not configured. Add SUPABASE_SERVICE_ROLE_KEY to .env.local, then restart the dev server.' },
      { status: 503 },
    );
  }
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return NextResponse.json({ error: 'Use a 3-20 character username (letters, numbers, underscores).' }, { status: 400 });
  }
  if (passwordProblem(password)) return NextResponse.json({ error: passwordProblem(password) }, { status: 400 });
  if (isStaffLookalike(username)) {
    return NextResponse.json({ error: 'That username looks too much like a staff account. Please pick a different one.' }, { status: 400 });
  }
  if (!isNameAllowed(username)) {
    return NextResponse.json({ error: 'That username is not allowed. Please pick a different one.' }, { status: 400 });
  }
  // Kid accounts need a 4-digit grown-up PIN, which is what turns kid mode off later.
  const kidAccount = body.kidAccount === true;
  if (kidAccount && !isPin(String(body.parentPin || ''))) return NextResponse.json({ error: 'Kid accounts need a 4-number grown-up PIN.' }, { status: 400 });
  // Birthday (month and day only) for the Birthday badge. Optional.
  const birthday = body.birthday ? cleanBirthday(body.birthday) : null;
  if (body.birthday && !birthday) return NextResponse.json({ error: 'Pick a real birthday (month and day).' }, { status: 400 });
  if (suppliedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(suppliedEmail)) {
    return NextResponse.json({ error: 'Enter a valid email address or leave it blank.' }, { status: 400 });
  }

  // Optional friend's code (lib/referral-signup.ts). A wrong code stops the sign-up so typos get fixed.
  const referralInput = String(body.referralCode || '').trim();
  const referralCode = kidAccount ? null : cleanSignupCode(referralInput);
  let referrer: { id: string } | null = null;
  if (referralInput && !kidAccount) {
    if (referralCode) {
      const { data } = await admin.from('profiles').select('id').eq('stats->>referralCode', referralCode).eq('is_banned', false).maybeSingle();
      referrer = data || null;
    }
    if (!referrer) return NextResponse.json({ error: "That referral code doesn't exist. Check it, or leave it blank." }, { status: 400 });
  }

  if (['admin', 'adminxd2', 'breadblook'].includes(username.toLowerCase())) return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });
  const { data: existingProfile, error: lookupError } = await admin
    .from('profiles')
    .select('id')
    .ilike('username', username)
    .maybeSingle();
  if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
  if (existingProfile) return NextResponse.json({ error: 'That username is already taken.' }, { status: 409 });

  if (await isNetworkBanned(admin, request)) return NextResponse.json({ error: NETWORK_BANNED_MESSAGE, banScreen: await deviceBanScreen(admin, request) }, { status: 403 });
  // A private window or cleared cookies gives a new device ID, but not a new fingerprint.
  if (await isFingerprintBanned(admin, request)) return NextResponse.json({ error: NETWORK_BANNED_MESSAGE, canAppeal: true }, { status: 403 });
  if (await deviceHasAccount(admin, request)) {
    return NextResponse.json({ error: 'This device already has a Breadlet account. Log in to it instead.' }, { status: 409 });
  }

  const { ipHash } = networkIdentity(request);
  const { data: allowed, error: limitError } = await admin.rpc('allow_signup_attempt', { p_ip_hash: ipHash });
  if (limitError) {
    return NextResponse.json({ error: 'Account protection is not installed yet. Apply the latest Supabase migration and retry.' }, { status: 503 });
  }
  if (!allowed) return NextResponse.json({ error: 'Too many account signups from this network. Try again in 24 hours.' }, { status: 429 });

  const email = suppliedEmail || `breadlet-${randomUUID()}@accounts.breadlet.com`;

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, emailProvided: Boolean(suppliedEmail) },
  });

  if (error) {
    const message = error.message.toLowerCase().includes('already')
      ? 'That email address is already registered. Log in with your username and password.'
      : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (created?.user) await recordAccountDevice(admin, request, created.user.id);
  if (created?.user && birthday) {
    const { data: fresh } = await admin.from('profiles').select('stats').eq('id', created.user.id).maybeSingle();
    if (fresh) await admin.from('profiles').update({ stats: { ...(fresh.stats || {}), birthday } }).eq('id', created.user.id);
  }
  if (created?.user && kidAccount) {
    const problem = await turnOnKidMode(admin, created.user.id, String(body.parentPin));
    if (problem) console.error('[KID_MODE] signup failed:', problem);
  }

  if (created?.user && referrer && referralCode) await creditReferral(admin, request, referrer.id, referralCode, created.user.id, username);

  return NextResponse.json({ ok: true });
}

// Counts a sign-up for the code's owner. Not counted when the new account is on a network the
// owner has played from (making your own extra accounts at home doesn't count).
async function creditReferral(admin: any, request: Request, ownerId: string, code: string, newId: string, username: string) {
  try {
    const { ipHash, fingerprintHash } = networkIdentity(request);
    const { data: shared } = await admin.from('account_devices').select('profile_id').eq('profile_id', ownerId).eq('ip_hash', ipHash).limit(1);
    let sameDevice = Boolean(shared?.length);
    if (!sameDevice && fingerprintHash) {
      const { data: print } = await admin.from('account_devices').select('profile_id').eq('profile_id', ownerId).eq('fingerprint_hash', fingerprintHash).limit(1);
      sameDevice = Boolean(print?.length);
    }
    if (sameDevice) return;
    const { data, error } = await admin.rpc('referral_signup', { p_code: code, p_new_profile_id: newId });
    if (error) { console.error('[REFERRAL] signup credit failed:', error.message); return; }
    if (!data?.rewarded) return;
    const count = Number(data.count) || 0;
    const paid = Number(data.tokens) || 0;
    const tokens = paid ? `+${paid} Tokens. ` : '';
    await notify(admin, ownerId, 'referral', data.recruiter
      ? { title: `You got the ${REFERRAL_BREADLET}!`, message: `${tokens}${username} signed up with your code. That's ${count} players: the ${REFERRAL_BREADLET} Breadlet is yours!`, from: username }
      : { title: `${username} used your referral code`, message: `${tokens}${Math.min(count, REFERRAL_GOAL)}/${REFERRAL_GOAL} players toward the ${REFERRAL_BREADLET}.`, from: username });
  } catch (reason) {
    console.error('[REFERRAL] signup credit failed:', reason);
  }
}
