import { NextResponse } from 'next/server';
import { hasAdminAccess } from '../../../../lib/admin-access';
import { DISCORD_COMMANDS } from '../../../../lib/discord-bot';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';

export const dynamic = 'force-dynamic';

// Registers (or updates) the bot's slash commands with Discord. The owner opens this page while
// logged in to Breadlet: /api/discord/register. Run it again after the commands change.
export async function GET() {
  const client = await createClient();
  const database = createAdminClient();
  if (!client || !database) return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const { data: { user } } = await client.auth.getUser();
  if (!user || !(await hasAdminAccess(database, user.id))) return NextResponse.json({ error: 'Log in to Breadlet as the owner first.' }, { status: 403 });

  const appId = process.env.DISCORD_APP_ID?.trim();
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!appId || !token) return NextResponse.json({ error: 'Add DISCORD_APP_ID and DISCORD_BOT_TOKEN on Render first.' }, { status: 503 });

  const response = await fetch(`https://discord.com/api/v10/applications/${appId}/commands`, {
    method: 'PUT',
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(DISCORD_COMMANDS),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) return NextResponse.json({ error: 'Discord said no.', status: response.status, details: result }, { status: 502 });
  return NextResponse.json({
    ok: true,
    registered: (result || []).map((command: any) => `/${command.name}`),
    invite: `https://discord.com/oauth2/authorize?client_id=${appId}&scope=applications.commands+bot&permissions=0`,
  });
}
