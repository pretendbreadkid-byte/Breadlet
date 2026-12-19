import { NextResponse } from 'next/server';
import { kidModeBlock } from '../../../lib/kid-mode';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { newWordGame } from '../../../lib/chat-games';

export const dynamic = 'force-dynamic';

const START_COOLDOWN_MS = 60 * 1000;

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

export async function GET() {
  const state = await session();
  if ('error' in state) return state.error;
  const { admin, user } = state;
  await expireUnpickedFlips(admin);
  const since =new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data } = await admin
    .from('chat_games')
    .select('id, kind, status, host_id, opponent_id, bet, result, updated_at')
    .eq('kind', 'coinflip')
    .or(`host_id.eq.${user.id},opponent_id.eq.${user.id}`)
    .in('status', ['active', 'done'])
    .gte('updated_at', since)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return NextResponse.json({ game: null });
  const { data: names } = await admin.from('profiles').select('id, username').in('id', [data.host_id, data.opponent_id].filter(Boolean));
  const nameOf = (id: string | null) => names?.find((entry) => entry.id === id)?.username || 'Player';
  return NextResponse.json({ game: { ...data, hostName: nameOf(data.host_id), opponentName: nameOf(data.opponent_id), isHost: data.host_id === user.id } });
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

  // Coin Flip was retired in v1.7 (Breadlet Casino is its memorial event). Flips that were
  // already going can still be picked or cancelled so nobody's bet gets stuck.
  if (action === 'coinflip_start' || action === 'coinflip_accept') {
    return NextResponse.json({ error: 'Coin Flip has been retired. Roll the dice in Breadlet Casino on the Event tab instead!' }, { status: 410 });
  } else if (action === 'coinflip_pick') {
    args.p_choice = String(body.choice || '');
  } else if (action === 'wordrace_start' || action === 'unscramble_start') {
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
