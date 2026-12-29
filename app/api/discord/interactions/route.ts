import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { DISCORD_COLOR, formatNumber, verifyDiscordRequest } from '../../../../lib/discord-bot';
import { liveCapsules, sellValueForBlook } from '../../../../lib/gameplay-catalog';
import { isMarketPackInStock } from '../../../../lib/market-stock';
import { CASINO_ENDS_AT, CHIP_NAME } from '../../../../lib/casino-event';

export const dynamic = 'force-dynamic';

// Discord slash commands (lib/discord-bot.ts). Discord POSTs every command here, signed with the
// app's key; anything unsigned gets a 401 (Discord checks that too when you save the URL).
const SITE = 'https://breadlet-1.onrender.com';
const PING = 1, COMMAND = 2, AUTOCOMPLETE = 4;

type Message = Record<string, unknown>;
const reply = (embed: Record<string, unknown>): Message => ({ embeds: [{ color: DISCORD_COLOR, ...embed }], allowed_mentions: { parse: [] } });
const oops = (text: string): Message => ({ content: text, allowed_mentions: { parse: [] } });
const now = () => new Date().toISOString();

// What the last request looked like, shown by GET so problems can be checked without server logs.
const status = { lastRequestAt: null as string | null, lastSignatureOk: null as boolean | null, lastCommand: null as string | null, lastReplyAt: null as string | null, lastError: null as string | null };

export async function GET() {
  const key = process.env.DISCORD_PUBLIC_KEY?.trim() || '';
  return NextResponse.json({
    publicKeySet: Boolean(key),
    publicKeyLooksRight: /^[0-9a-f]{64}$/i.test(key),
    appIdSet: Boolean(process.env.DISCORD_APP_ID?.trim()),
    botTokenSet: Boolean(process.env.DISCORD_BOT_TOKEN?.trim()),
    ...status,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

// Fills in the "Breadlet is thinking..." message once the answer is ready.
async function sendFollowUp(interaction: any, message: Message) {
  const response = await fetch(`https://discord.com/api/v10/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message),
  });
  if (!response.ok) throw new Error(`Discord follow-up failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
  status.lastReplyAt = now();
}
const optionOf = (interaction: any, name: string) => String(interaction.data?.options?.find((option: any) => option.name === name)?.value ?? '').trim();
// Escapes for ilike patterns, so "%" or "_" in a name don't act as wildcards.
const literal = (text: string) => text.replace(/[\\%_]/g, (match) => `\\${match}`);

export async function POST(request: Request) {
  const body = await request.text();
  const signed = request.headers.has('x-signature-ed25519');
  const ok = verifyDiscordRequest(body, request.headers.get('x-signature-ed25519'), request.headers.get('x-signature-timestamp'));
  // Only Discord sends signatures; don't let random visitors overwrite the status.
  if (signed) { status.lastRequestAt = now(); status.lastSignatureOk = ok; }
  if (!ok) return new NextResponse('Bad request signature.', { status: 401 });
  const interaction = JSON.parse(body);
  if (interaction.type === PING) return NextResponse.json({ type: 1 });

  const database = createAdminClient();
  if (interaction.type === AUTOCOMPLETE) {
    if (!database) return NextResponse.json({ type: 8, data: { choices: [] } });
    return autocomplete(database, interaction).catch(() => NextResponse.json({ type: 8, data: { choices: [] } }));
  }
  if (interaction.type !== COMMAND) return NextResponse.json({ type: 4, data: oops('Unknown interaction.') });
  status.lastCommand = String(interaction.data?.name || '');

  // Answer straight away with "Breadlet is thinking..." (Discord only waits 3 seconds), then
  // look it up and edit that message. The server keeps running the lookup after this returns.
  void (async () => {
    let message: Message;
    try {
      message = database ? await runCommand(database, interaction) : oops('Breadlet is having trouble right now. Try again later.');
    } catch (reason) {
      console.error('[DISCORD] command failed:', reason);
      status.lastError = `${now()} ${String(reason).slice(0, 200)}`;
      message = oops('Something went wrong looking that up. Try again in a moment.');
    }
    await sendFollowUp(interaction, message).catch((reason) => {
      console.error('[DISCORD] follow-up failed:', reason);
      status.lastError = `${now()} ${String(reason).slice(0, 200)}`;
    });
  })();
  return NextResponse.json({ type: 5 });
}

async function runCommand(database: any, interaction: any): Promise<Message> {
  switch (interaction.data?.name) {
    case 'quantity': return quantity(database, optionOf(interaction, 'breadlet'));
    case 'price': return price(database, optionOf(interaction, 'breadlet'));
    case 'profile': return profile(database, optionOf(interaction, 'player'));
    case 'leaderboard': return leaderboard(database);
    case 'casino': return casino(database);
    case 'stock': return stock();
    default: return oops('That command does not exist.');
  }
}

// Suggestions while typing a Breadlet or player name (up to 25).
async function autocomplete(database: any, interaction: any) {
  const focused = interaction.data?.options?.find((option: any) => option.focused);
  const typed = String(focused?.value || '').trim().slice(0, 40);
  let names: string[] = [];
  if (focused?.name === 'breadlet') {
    const shiny = /^shiny\s+/i.test(typed);
    const search = typed.replace(/^shiny\s*/i, '');
    const { data } = await database.from('blooks').select('name').ilike('name', `%${literal(search)}%`).order('name').limit(25);
    names = (data || []).map((row: any) => `${shiny ? 'Shiny ' : ''}${row.name}`);
  } else if (focused?.name === 'player' && typed) {
    const { data } = await database.from('profiles').select('username').ilike('username', `${literal(typed)}%`).eq('is_banned', false).order('username').limit(25);
    names = (data || []).map((row: any) => row.username);
  }
  return NextResponse.json({ type: 8, data: { choices: names.slice(0, 25).map((name) => ({ name, value: name })) } });
}

async function findBlook(database: any, input: string) {
  const shiny = /^shiny\s+/i.test(input);
  const name = input.replace(/^shiny\s+/i, '').trim();
  if (!name) return null;
  const { data } = await database.from('blooks').select('id, name, rarity').ilike('name', literal(name)).limit(1).maybeSingle();
  return data ? { ...data, shiny, label: `${shiny ? 'Shiny ' : ''}${data.name}` } : null;
}

async function quantity(database: any, input: string) {
  const blook = await findBlook(database, input);
  if (!blook) return oops(`No Breadlet called "${input}".`);
  // Everything in inventories plus copies sitting in active Bazaar listings (held in escrow).
  const rows: any[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data } = await database.from('inventory').select('profile_id, quantity, shiny').eq('blook_id', blook.id).range(from, from + 999);
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const { data: listed } = await database.from('marketplace_listings').select('quantity, shiny').eq('blook_id', blook.id).eq('status', 'active');
  const count = (list: any[], shiny: boolean) => list.filter((row) => Boolean(row.shiny) === shiny).reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
  const normal = count(rows, false) + count(listed || [], false);
  const shinies = count(rows, true) + count(listed || [], true);
  const owners = new Set(rows.filter((row) => Boolean(row.shiny) === blook.shiny && Number(row.quantity) > 0).map((row) => row.profile_id)).size;
  return reply({
    title: `${blook.label} · ${blook.rarity}`,
    description: `There ${(blook.shiny ? shinies : normal) === 1 ? 'is' : 'are'} **${formatNumber(blook.shiny ? shinies : normal)}** ${blook.label} in Breadlet.`,
    fields: [
      { name: 'Owners', value: formatNumber(owners), inline: true },
      { name: blook.shiny ? 'Normal copies' : 'Shiny copies', value: formatNumber(blook.shiny ? normal : shinies), inline: true },
      { name: 'On the Bazaar', value: formatNumber(count(listed || [], blook.shiny)), inline: true },
    ],
  });
}

async function price(database: any, input: string) {
  const blook = await findBlook(database, input);
  if (!blook) return oops(`No Breadlet called "${input}".`);
  const [{ data: sold }, { data: listings }] = await Promise.all([
    database.from('marketplace_listings').select('price, quantity, sold_at, shiny').eq('blook_id', blook.id).eq('status', 'sold').not('sold_at', 'is', null).order('sold_at', { ascending: false }).limit(40),
    database.from('marketplace_listings').select('price, quantity, shiny').eq('blook_id', blook.id).eq('status', 'active').order('price', { ascending: true }).limit(40),
  ]);
  const sales = (sold || []).filter((row: any) => Boolean(row.shiny) === blook.shiny).slice(0, 10);
  const cheapest = (listings || []).find((row: any) => Boolean(row.shiny) === blook.shiny);
  const rap = sales.length ? sales.reduce((sum: number, row: any) => sum + (Number(row.price) || 0), 0) / sales.length : null;
  const last = sales[0];
  return reply({
    title: `${blook.label} · ${blook.rarity}`,
    fields: [
      { name: 'Sells to Ted for', value: `${formatNumber(sellValueForBlook(blook.name, blook.rarity))} Tokens`, inline: true },
      { name: 'Average price (last 10 sales)', value: rap === null ? 'Never sold' : `${formatNumber(rap)} Tokens`, inline: true },
      { name: 'Last sale', value: last ? `${formatNumber(last.price)} Tokens <t:${Math.floor(Date.parse(last.sold_at) / 1000)}:R>` : 'Never sold', inline: true },
      { name: 'Cheapest on the Bazaar', value: cheapest ? `${formatNumber(cheapest.price)} Tokens` : 'None listed', inline: true },
    ],
  });
}

async function profile(database: any, input: string) {
  if (!input) return oops('Type a username.');
  const { data: player } = await database.from('profiles').select('id, username, tokens, stats, created_at, is_banned, account_status, equipped_blook_id').ilike('username', literal(input)).limit(1).maybeSingle();
  if (!player || player.account_status !== 'active') return oops(`No player called "${input}".`);
  if (player.is_banned) return oops(`${player.username} is banned.`);
  // Kid accounts stay private outside the game.
  if (player.stats?.kidMode === true) return oops(`${player.username}'s profile is private.`);
  const [{ data: items }, { data: equipped }, { data: member }] = await Promise.all([
    database.from('inventory').select('blook_id, quantity').eq('profile_id', player.id).limit(5000),
    player.equipped_blook_id ? database.from('blooks').select('name').eq('id', player.equipped_blook_id).maybeSingle() : Promise.resolve({ data: null }),
    database.from('clan_members').select('clans(name)').eq('profile_id', player.id).maybeSingle(),
  ]);
  const owned = (items || []).filter((row: any) => Number(row.quantity) > 0);
  const total = owned.reduce((sum: number, row: any) => sum + Number(row.quantity), 0);
  const unique = new Set(owned.map((row: any) => row.blook_id)).size;
  const badges: string[] = Array.isArray(player.stats?.badges) ? player.stats.badges : [];
  const clan = Array.isArray(member?.clans) ? member?.clans[0]?.name : member?.clans?.name;
  return reply({
    title: player.username,
    fields: [
      { name: 'Tokens', value: formatNumber(Number(player.tokens) || 0), inline: true },
      { name: 'Breadlets', value: `${formatNumber(total)} (${formatNumber(unique)} different)`, inline: true },
      { name: 'Equipped', value: equipped?.name || 'Nothing', inline: true },
      { name: 'Clan', value: clan || 'None', inline: true },
      { name: 'Joined', value: `<t:${Math.floor(Date.parse(player.created_at) / 1000)}:D>`, inline: true },
      { name: `Badges (${badges.length})`, value: badges.length ? badges.slice(0, 20).join(', ') + (badges.length > 20 ? ` +${badges.length - 20} more` : '') : 'None yet' },
    ],
  });
}

async function leaderboard(database: any) {
  const { data } = await database.from('profiles').select('username, tokens, stats')
    .eq('is_banned', false).eq('account_status', 'active').not('username', 'ilike', 'breadblook')
    .order('tokens', { ascending: false }).limit(15);
  const rows = (data || []).filter((row: any) => row.stats?.kidMode !== true).slice(0, 10);
  return reply({
    title: 'Most Tokens',
    description: rows.map((row: any, index: number) => `**${index + 1}.** ${row.username} · ${formatNumber(Number(row.tokens) || 0)}`).join('\n') || 'Nobody yet.',
  });
}

async function casino(database: any) {
  const { data } = await database.from('casino_scores').select('chips, profiles!inner(username, is_banned, account_status)')
    .gt('chips', 0).eq('profiles.is_banned', false).eq('profiles.account_status', 'active')
    .order('chips', { ascending: false }).order('updated_at', { ascending: true }).limit(10);
  const over = Date.now() >= CASINO_ENDS_AT;
  return reply({
    title: `Breadlet Casino · ${CHIP_NAME}`,
    description: (data || []).map((row: any, index: number) => {
      const who = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return `**${index + 1}.** ${who?.username || 'Player'} · ${formatNumber(row.chips)}`;
    }).join('\n') || 'Nobody has chips yet.',
    footer: { text: over ? 'The casino has closed.' : 'Ends at midnight Central on New Year\'s Eve.' },
    url: SITE,
  });
}

function stock() {
  const now = new Date();
  const bags = liveCapsules.filter((capsule) => isMarketPackInStock(capsule.name, now));
  return reply({
    title: "Ted's Shop",
    description: bags.map((bag) => `**${bag.name}** · ${formatNumber(bag.price)} Tokens`).join('\n') || 'Nothing in stock.',
    url: SITE,
  });
}
