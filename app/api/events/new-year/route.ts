import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { NEW_YEAR_AT, NEW_YEAR_BADGE } from '../../../../lib/new-year';

export const dynamic = 'force-dynamic';

// POST: after midnight Eastern on January 1, 2027, gives every active player the 2026 badge. The
// database makes sure it only happens once (migration 0135), so every player's page can call it.
let done = false;
export async function POST() {
  if (Date.now() < NEW_YEAR_AT) return NextResponse.json({ error: 'Not yet!' }, { status: 400 });
  if (done) return NextResponse.json({ ok: true });
  const database = createAdminClient();
  if (!database) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const { data, error } = await database.rpc('award_new_year_badge', { p_at: new Date(NEW_YEAR_AT).toISOString(), p_badge: NEW_YEAR_BADGE });
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  done = true;
  return NextResponse.json({ ok: true, given: data });
}
