import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { notify } from '../../../../lib/inbox';
import { CASINO_ENDS_AT, CASINO_STARTS_AT, CHIPS_PER_DOT, casinoOver, casinoPrizesFor, rollHourOf } from '../../../../lib/casino-event';

export const dynamic = 'force-dynamic';

// Breadlet Casino (lib/casino-event.ts, migration 0128).
// GET: your Lucky Chips, place and this hour's roll, plus the top 100. POST { action: 'roll' }.
const NOT_INSTALLED = new Set(['PGRST202', 'PGRST205', '42883', '42P01']);
const STARTS = new Date(CASINO_STARTS_AT).toISOString();
const ENDS = new Date(CASINO_ENDS_AT).toISOString();

const signedIn = async () => {
  const supabase = await createClient();
  const database = createAdminClient();
  if (!supabase || !database) return null;
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { user, database } : null;
};

// After the event: hand out the prizes once (the database makes sure it's only once) and tell the winners.
let awardChecked = false;
async function awardOnce(database: any) {
  if (awardChecked || !casinoOver()) return;
  awardChecked = true;
  const { data, error } = await database.rpc('award_casino_prizes', { p_ends_at: ENDS });
  if (error || !Array.isArray(data)) return;
  for (const winner of data) {
    const prizes = casinoPrizesFor(Number(winner.place));
    await notify(database, winner.id, 'event_prize', {
      title: `You finished #${winner.place} in Breadlet Casino!`,
      message: `Your prize${prizes.length === 1 ? '' : 's'}: ${prizes.join(', ')}. Breadlets are in your collection and the badge is on your profile.`,
    });
  }
}

export async function GET() {
  const session = await signedIn();
  if (!session) return NextResponse.json({ error: 'Log in to join Breadlet Casino.' }, { status: 401 });
  const { user, database } = session;
  await awardOnce(database);
  const hour = new Date(rollHourOf(Date.now())).toISOString();
  const [mine, top, thisHour] = await Promise.all([
    database.from('casino_scores').select('chips, rolls, updated_at').eq('profile_id', user.id).maybeSingle(),
    database.from('casino_scores').select('profile_id, chips').gt('chips', 0).order('chips', { ascending: false }).order('updated_at').limit(100),
    database.from('casino_rolls').select('face, chips').eq('profile_id', user.id).eq('roll_hour', hour).maybeSingle(),
  ]);
  if (mine.error || top.error) {
    if (NOT_INSTALLED.has(mine.error?.code || '') || NOT_INSTALLED.has(top.error?.code || '')) return NextResponse.json({ ready: false });
    return NextResponse.json({ error: 'Could not load the casino event.' }, { status: 503 });
  }
  const chips = mine.data?.chips || 0;
  // Your place: everyone with more chips, plus those tied who got there first.
  let rank: number | null = null;
  if (chips > 0) {
    const [{ count: ahead }, { count: tiedFirst }] = await Promise.all([
      database.from('casino_scores').select('profile_id', { count: 'exact', head: true }).gt('chips', chips),
      database.from('casino_scores').select('profile_id', { count: 'exact', head: true }).eq('chips', chips).lt('updated_at', mine.data!.updated_at),
    ]);
    rank = (ahead || 0) + (tiedFirst || 0) + 1;
  }
  const ids = (top.data || []).map((row: any) => row.profile_id);
  const { data: people } = ids.length ? await database.from('profiles').select('id, username, is_banned').in('id', ids) : { data: [] };
  const names = new Map((people || []).filter((row: any) => !row.is_banned).map((row: any) => [row.id, row.username]));
  const leaderboard = (top.data || []).filter((row: any) => names.has(row.profile_id)).map((row: any, index: number) => ({
    place: index + 1, username: names.get(row.profile_id), chips: row.chips, you: row.profile_id === user.id,
  }));
  return NextResponse.json({ ready: true, chips, rolls: mine.data?.rolls || 0, rank, rolledThisHour: thisHour.data ? { face: thisHour.data.face, won: thisHour.data.chips } : null, leaderboard });
}

export async function POST(request: Request) {
  const session = await signedIn();
  if (!session) return NextResponse.json({ error: 'Log in to roll.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  if (body.action !== 'roll') return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  const { data, error } = await session.database.rpc('roll_casino_dice', {
    p_profile_id: session.user.id, p_starts_at: STARTS, p_ends_at: ENDS, p_chips_per_dot: CHIPS_PER_DOT,
  });
  if (error) {
    if (NOT_INSTALLED.has(error.code || '')) return NextResponse.json({ error: 'The casino is still being set up. Check back soon!' }, { status: 503 });
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  return NextResponse.json(data);
}
