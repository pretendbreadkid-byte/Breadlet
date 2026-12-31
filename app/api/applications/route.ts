import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { ADMIN_USERNAME, hasAdminAccess } from '../../../lib/admin-access';
import { notify } from '../../../lib/inbox';
import { APPLICATION_IMAGE_MAX, APPLICATION_IMAGES, OPEN_POSITIONS } from '../../../lib/applications';

export const dynamic = 'force-dynamic';

// Applications (migration 0133, app/components/applications-tab.tsx).
//   GET                      your own applications; the owner also gets every application with its pictures.
//   POST { action: 'apply', position, discord, message, images }   sends one to the owner.
//   POST { action: 'status', id, status }                          owner only: accept or decline.
const NOT_INSTALLED = new Set(['PGRST202', 'PGRST205', '42883', '42P01']);
const IMAGE_PATTERN = /^data:image\/(png|gif|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const DISCORD_PATTERN = /^[a-zA-Z0-9_.]{2,32}$/;
const PENDING_LIMIT = 1;

async function signedIn() {
  const supabase = await createClient();
  const database = createAdminClient();
  if (!supabase || !database) return null;
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { user, database } : null;
}

export async function GET() {
  const session = await signedIn();
  if (!session) return NextResponse.json({ error: 'Log in to see applications.' }, { status: 401 });
  const { user, database } = session;
  const owner = await hasAdminAccess(database, user.id);
  const mine = await database.from('staff_applications').select('id, position, status, created_at')
    .eq('profile_id', user.id).order('created_at', { ascending: false }).limit(10);
  if (mine.error) {
    if (NOT_INSTALLED.has(mine.error.code || '')) return NextResponse.json({ ready: false, owner, mine: [], received: [] });
    return NextResponse.json({ error: 'Could not load applications.' }, { status: 503 });
  }
  let received: any[] = [];
  if (owner) {
    const { data } = await database.from('staff_applications').select('id, profile_id, position, discord, message, images, status, created_at')
      .order('created_at', { ascending: false }).limit(50);
    const ids = Array.from(new Set((data || []).map((row: any) => row.profile_id)));
    const { data: people } = ids.length ? await database.from('profiles').select('id, username').in('id', ids) : { data: [] };
    const names = new Map((people || []).map((row: any) => [row.id, row.username]));
    received = (data || []).map((row: any) => ({
      id: row.id, username: names.get(row.profile_id) || 'Unknown player', position: row.position, discord: row.discord,
      message: row.message, images: row.images || [], status: row.status, createdAt: row.created_at,
    }));
  }
  return NextResponse.json({
    ready: true, owner,
    mine: (mine.data || []).map((row: any) => ({ id: row.id, position: row.position, status: row.status, createdAt: row.created_at })),
    received,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const session = await signedIn();
  if (!session) return NextResponse.json({ error: 'Log in to apply.' }, { status: 401 });
  const { user, database } = session;
  const body = await request.json().catch(() => ({}));

  if (body.action === 'status') {
    if (!(await hasAdminAccess(database, user.id))) return NextResponse.json({ error: 'Only the owner can do that.' }, { status: 403 });
    const status = body.status === 'accepted' || body.status === 'declined' || body.status === 'pending' ? body.status : null;
    if (!status || typeof body.id !== 'string') return NextResponse.json({ error: 'Pick accept or decline.' }, { status: 400 });
    const { data: row, error } = await database.from('staff_applications').update({ status }).eq('id', body.id).select('profile_id, position').maybeSingle();
    if (error || !row) return NextResponse.json({ error: 'Could not update that application.' }, { status: 409 });
    if (status !== 'pending') {
      await notify(database, row.profile_id, 'application', {
        title: status === 'accepted' ? `Your ${row.position} application was accepted!` : `Your ${row.position} application was declined`,
        message: status === 'accepted' ? 'The owner will contact you on Discord.' : 'Thanks for applying. You can apply again later.',
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action !== 'apply') return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  const position = OPEN_POSITIONS.find((item) => item.id === body.position);
  if (!position) return NextResponse.json({ error: 'That position is not open.' }, { status: 400 });
  const discord = String(body.discord || '').trim().replace(/^@/, '');
  const message = String(body.message || '').trim();
  const images = Array.isArray(body.images) ? body.images.filter((item: unknown) => typeof item === 'string') as string[] : [];
  if (!DISCORD_PATTERN.test(discord)) return NextResponse.json({ error: 'Type your Discord username (2-32 letters, numbers, dots or underscores).' }, { status: 400 });
  if (message.length < 20) return NextResponse.json({ error: 'Write a message of at least 20 characters about yourself and your art.' }, { status: 400 });
  if (message.length > 1500) return NextResponse.json({ error: 'Keep your message under 1500 characters.' }, { status: 400 });
  if (!images.length) return NextResponse.json({ error: 'Add at least one picture of your past artwork.' }, { status: 400 });
  if (images.length > APPLICATION_IMAGES) return NextResponse.json({ error: `Add at most ${APPLICATION_IMAGES} pictures.` }, { status: 400 });
  if (images.some((image) => image.length > APPLICATION_IMAGE_MAX || !IMAGE_PATTERN.test(image))) {
    return NextResponse.json({ error: 'Each picture must be a PNG, GIF, JPEG or WebP image under the size limit.' }, { status: 400 });
  }

  const pending = await database.from('staff_applications').select('id', { count: 'exact', head: true })
    .eq('profile_id', user.id).eq('status', 'pending');
  if (pending.error) {
    if (NOT_INSTALLED.has(pending.error.code || '')) return NextResponse.json({ error: 'Applications are still being set up. Check back soon!' }, { status: 503 });
    return NextResponse.json({ error: 'Could not send your application.' }, { status: 503 });
  }
  if ((pending.count || 0) >= PENDING_LIMIT) return NextResponse.json({ error: 'You already have an application waiting. The owner will look at it soon.' }, { status: 409 });

  const { error } = await database.from('staff_applications').insert({ profile_id: user.id, position: position.name, discord, message, images });
  if (error) return NextResponse.json({ error: 'Could not send your application.' }, { status: 503 });

  const [{ data: me }, { data: owner }] = await Promise.all([
    database.from('profiles').select('username').eq('id', user.id).maybeSingle(),
    database.from('profiles').select('id').ilike('username', ADMIN_USERNAME).maybeSingle(),
  ]);
  if (owner?.id) {
    await notify(database, owner.id, 'application', {
      title: `New ${position.name} application from ${me?.username || 'a player'}`,
      message: `Discord: ${discord}. ${images.length} picture${images.length === 1 ? '' : 's'}. Open Applications in your account menu to see it.`,
    });
  }
  return NextResponse.json({ ok: true });
}
