import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { CHIP_RAIN_MAX, CHIP_RAIN_VALUE } from '../../../../lib/casino-event';

// Catch one bread during a Bread Rain (+10 Tokens, max 5 per player per rain), or with
// { kind: 'chip' } one chip during a Chip Rain (Lucky Chips, migration 0130).
export async function POST(request: Request) {
  const supabase = await createClient();
  const database = createAdminClient();
  if (!supabase || !database) return NextResponse.json({ error: 'Events are unavailable.' }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Log in to catch breads.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const eventId = String(body.eventId || '');
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return NextResponse.json({ error: 'Bad event.' }, { status: 400 });
  if (body.kind === 'chip') {
    const { data, error } = await database.rpc('catch_admin_event_chip', { p_event_id: eventId, p_profile_id: user.id, p_limit: CHIP_RAIN_MAX, p_value: CHIP_RAIN_VALUE });
    if (error) return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json({ catches: data, reward: CHIP_RAIN_VALUE });
  }
  const { data, error } = await database.rpc('catch_admin_event_bread', { p_event_id: eventId, p_profile_id: user.id });
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  return NextResponse.json({ catches: data, reward: 10 });
}
