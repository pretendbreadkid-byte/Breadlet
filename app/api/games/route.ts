import { NextResponse } from 'next/server';
import { kidModeBlock } from '../../../lib/kid-mode';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { newWordGame } from '../../../lib/chat-games';
import { casinoRunning } from '../../../lib/casino-event';

export const dynamic = 'force-dynamic';

const START_COOLDOWN_MS = 60 * 1000;
// Coin Flip v2 (migration 0129). Missing function = migration not applied yet.
const NOT_INSTALLED = new Set(['PGRST202', '42883', '42703']);
const notInstalled = () => NextResponse.json({ error: 'Coin Flip is still being set up. Check back soon!' }, { status: 503 });
// While Breadlet Casino runs, coin flips use Lucky Chips instead of Tokens.
const flipCurrency = () => (casinoRunning() ? 'chips' : 'tokens');

// Cancels and refunds coin flips whose host didn't pick heads or tails within 30 seconds of
// someone joining (migration 0062). Best effort: skipped if that migration isn't applied yet.
const expireUnpickedFlips = (admin: any) => admin.rpc('chat_game_expire_flips').then(() => undefined, () => undefined);

async function session() {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { error: NextResponse.json({ error: 'Games are unavailable.' }, { status: 503 }) };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Unauthenticated' }, { status: 401 }) };
  return { admin, user };
}

// Flips waiting for someone to press Accept.
async function listOpenFlips(admin: any, userId: string) {
  const { data } = await admin.from('chat_games').select('*').eq('kind', 'coinflip').eq('status', 'open')
    .gte('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString()).order('created_at', { ascending: false }).limit(20);
  const rows = data || [];
  if (!rows.length) return [];
  const { data: names } = await admin.from('profiles').select('id, username').in('id', rows.map((row: any) => row.host_id));
  return rows.map((row: any) => ({ id: row.id, hostId: row.host_id, hostName: names?.find((entry: any) => entry.id === row.host_id)?.username || 'Player', bet: row.bet, currency: row.currency || 'tokens', mine: row.host_id === userId }));
}

export async function GET() {
  const state = await session();
  if ('error' in state) return state.error;
  const { admin, user } = state;
  await expireUnpickedFlips(admin);
  const since =new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data } = await admin
    .from('chat_games')
    .select('*')
    .eq('kind', 'coinflip')
    .or(`host_id.eq.${user.id},opponent_id.eq.${user.id}`)
    .in('status', ['active', 'done'])
    .gte('updated_at', since)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const openFlips = await listOpenFlips(admin, user.id);
  const currency = flipCurrency();
  if (!data) return NextResponse.json({ game: null, openFlips, currency });
  const { data: names } = await admin.from('profiles').select('id, username').in('id', [data.host_id, data.opponent_id].filter(Boolean));
  const nameOf = (id: string | null) => names?.find((entry) => entry.id === id)?.username || 'Player';
  return NextResponse.json({ openFlips, currency, game: { id: data.id, status: data.status, bet: data.bet, result: data.result, updated_at: data.updated_at, currency: data.currency || 'tokens', hostName: nameOf(data.host_id), opponentName: nameOf(data.opponent_id), isHost: data.host_id === user.id } });
}

export async function POST(request: Request) {
  const state = await session();
  if ('error' in state) return state.error;
  const { admin, user } = state;
  { const kid = await kidModeBlock(user.id, admin); if (kid) return kid; }
  const body = await request.json().catch(() => ({}));
  const action = String(body.action || '');
  const args: Record<string, unknown> = { p_profile_id: user.id, p_action: action };
  await expireUnpickedFlips(admin);

  if (action === 'coinflip_start' || action === 'coinflip_accept' || action === 'coinflip_pick') {
    if (action === 'coinflip_start') {
      const { data: last } = await admin.from('chat_games').select('created_at').eq('host_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      const wait = last ? START_COOLDOWN_MS - (Date.now() - new Date(last.created_at).getTime()) : 0;
      if (wait > 0) return NextResponse.json({ error: `Slow down! You can start another game in ${Math.ceil(wait / 1000)}s.` }, { status: 429 });
    }
    const call = action === 'coinflip_start'
      ? admin.rpc('coinflip_start', { p_profile_id: user.id, p_bet: Math.floor(Number(body.bet) || 0), p_currency: flipCurrency() })
      : action === 'coinflip_accept'
        ? admin.rpc('coinflip_accept', { p_profile_id: user.id, p_game_id: String(body.gameId || '') })
        : admin.rpc('coinflip_pick', { p_profile_id: user.id, p_choice: String(body.choice || '') });
    const { data, error } = await call;
    if (error) return NOT_INSTALLED.has(error.code || '') ? notInstalled() : NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, result: data });
  }
  if (action === 'wordrace_start' || action === 'unscramble_start') {
    const game = newWordGame(action === 'wordrace_start' ? 'wordrace' : 'unscramble');
    args.p_answer = game.answer;
    args.p_display = game.display;
    args.p_hint = game.hint;
  } else if (action !== 'cancel') {
    return NextResponse.json({ error: 'Unknown game action.' }, { status: 400 });
  }

  // Every new game posts a bot message in chat, so starting (and cancelling) over and over
  // would flood it. One new game per player every START_COOLDOWN_MS.
  if (action.endsWith('_start')) {
    const { data: last } = await admin.from('chat_games').select('created_at').eq('host_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    const wait = last ? START_COOLDOWN_MS - (Date.now() - new Date(last.created_at).getTime()) : 0;
    if (wait > 0) return NextResponse.json({ error: `Slow down! You can start another game in ${Math.ceil(wait / 1000)}s.` }, { status: 429 });
  }

  if (action === 'cancel') {
    const { data: cancelled, error: cancelError } = await admin.rpc('chat_game_cancel', { p_profile_id: user.id });
    if (cancelError) return NextResponse.json({ error: cancelError.message }, { status: 400 });
    return NextResponse.json({ ok: true, result: cancelled });
  }

  const { data, error } = await admin.rpc('chat_game_action', args);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, result: data });
}
