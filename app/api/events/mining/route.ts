import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { notify } from '../../../../lib/inbox';
import { CHUNKS_PER_RUSH, GOLD_CHANCE, GOLD_POINTS, MINING_ENDS_AT, RUSH_MINUTES, RUSH_OFFSET_MINUTES, SILVER_POINTS, miningOver, prizesFor, rushAt } from '../../../../lib/mining-event';

export const dynamic = 'force-dynamic';

// Breadlet Goes Mining (lib/mining-event.ts, migration 0118).
// GET: your score, rank and rocks broken this rush, plus the top 100. POST { action: 'mine' }.
const NOT_INSTALLED = new Set(['PGRST202', 'PGRST205', '42883', '42P01']);
const ENDS = new Date(MINING_ENDS_AT).toISOString();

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
  if (awardChecked || !miningOver()) return;
  awardChecked = true;
  const { data, error } = await database.rpc('award_mining_prizes', { p_ends_at: ENDS });
  if (error || !Array.isArray(data)) return;
  for (const winner of data) {
    const prizes = prizesFor(Number(winner.place));
    await notify(database, winner.id, 'event_prize', {
      title: `You finished #${winner.place} in Breadlet Goes Mining!`,
      message: `Your prize${prizes.length === 1 ? '' : 's'}: ${prizes.join(', ')}. Breadlets are in your collection and the badge is on your profile.`,
    });
  }
}

export async function GET() {
  const session = await signedIn();
  if (!session) return NextResponse.json({ error: 'Log in to join Breadlet Goes Mining.' }, { status: 401 });
  const { user, database } = session;
  await awardOnce(database);
  const rush = rushAt(Date.now());
  const [mine, top, thisRush] = await Promise.all([
    database.from('mining_scores').select('points, gold, silver, updated_at').eq('profile_id', user.id).maybeSingle(),
    database.from('mining_scores').select('profile_id, points, gold, silver').gt('points', 0).order('points', { ascending: false }).order('updated_at').limit(100),
    database.from('mining_rushes').select('chunks').eq('profile_id', user.id).eq('rush_at', new Date(rush.startsAt).toISOString()).maybeSingle(),
  ]);
  if (mine.error || top.error) {
    if (NOT_INSTALLED.has(mine.error?.code || '') || NOT_INSTALLED.has(top.error?.code || '')) return NextResponse.json({ ready: false });
    return NextResponse.json({ error: 'Could not load the mining event.' }, { status: 503 });
  }
  const points = mine.data?.points || 0;
  // Your place: everyone with more points, plus those tied who got there first.
  let rank: number | null = null;
  if (points > 0) {
    const [{ count: ahead }, { count: tiedFirst }] = await Promise.all([
      database.from('mining_scores').select('profile_id', { count: 'exact', head: true }).gt('points', points),
      database.from('mining_scores').select('profile_id', { count: 'exact', head: true }).eq('points', points).lt('updated_at', mine.data!.updated_at),
    ]);
    rank = (ahead || 0) + (tiedFirst || 0) + 1;
  }
  const ids = (top.data || []).map((row: any) => row.profile_id);
  const { data: people } = ids.length ? await database.from('profiles').select('id, username, is_banned').in('id', ids) : { data: [] };
  const names = new Map((people || []).filter((row: any) => !row.is_banned).map((row: any) => [row.id, row.username]));
  const leaderboard = (top.data || []).filter((row: any) => names.has(row.profile_id)).map((row: any, index: number) => ({
    place: index + 1, username: names.get(row.profile_id), points: row.points, gold: row.gold, silver: row.silver, you: row.profile_id === user.id,
  }));
  return NextResponse.json({ ready: true, points, gold: mine.data?.gold || 0, silver: mine.data?.silver || 0, rank, rushChunks: thisRush.data?.chunks || 0, leaderboard });
}

export async function POST(request: Request) {
  const session = await signedIn();
  if (!session) return NextResponse.json({ error: 'Log in to mine.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  if (body.action !== 'mine') return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  const { data, error } = await session.database.rpc('mine_chunk', {
    p_profile_id: session.user.id, p_offset: RUSH_OFFSET_MINUTES, p_minutes: RUSH_MINUTES, p_limit: CHUNKS_PER_RUSH,
    p_gold_chance: GOLD_CHANCE, p_gold_points: GOLD_POINTS, p_silver_points: SILVER_POINTS, p_ends_at: ENDS,
  });
  if (error) {
    if (NOT_INSTALLED.has(error.code || '')) return NextResponse.json({ error: 'The mining event is still being set up.' }, { status: 503 });
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  return NextResponse.json(data);
}
