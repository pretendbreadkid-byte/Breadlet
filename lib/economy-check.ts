// /checkeconomy (admins): a bot looks over the whole economy and writes a report.
// The numbers and red flags come from fixed checks below (so they're always right); the AI bot
// then reads them and writes a short plain-English summary on top.
//
// What it checks:
//  - supply: Tokens held by players vs the bank, and how much the richest players hold;
//  - growth: what each account is worth (Tokens + what its Breadlets sell for) per day of account
//    age, and how much that grew since the last /checkeconomy (a snapshot is saved each run, 0124).
//    Total spent isn't used for this: opening bags and selling re-spends the same Tokens over and over;
//  - Bazaar sales far above what that Breadlet normally sells for (Tokens moved between accounts);
//  - one-sided trades (lots of Tokens or Breadlets for nothing back), and if both sides share a device;
//  - other accounts on the richest players' devices (alts);
//  - mining points above what's possible, bags that pay back too much, broken balances.
import { callAiModel } from './chat-ai';
import { liveCapsules, packPaybackFor, MAX_PACK_RESALE_RATE, sellValueFor } from './gameplay-catalog';
import { CHUNKS_PER_RUSH, GOLD_PER_RUSH, GOLD_POINTS, MINING_ENDS_AT, MINING_STARTS_AT, SILVER_POINTS } from './mining-event';

const DAY = 24 * 3600 * 1000;
const fmt = (value: number) => Math.round(value).toLocaleString('en-US');

type Profile = { id: string; username: string; tokens: number; created_at: string; is_banned: boolean };

// Every row of a table (Supabase returns at most 1,000 at a time).
async function allRows(database: any, table: string, select: string, filter?: (query: any) => any) {
  const rows: any[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    let query = database.from(table).select(select).range(from, from + 999);
    if (filter) query = filter(query);
    const { data, error } = await query;
    if (error) return { rows, error };
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { rows, error: null };
}

const offerTokens = (offer: any) => Math.max(0, Number(offer?.tokens) || 0);
const offerBreadlets = (offer: any) => (Array.isArray(offer?.blooks) ? offer.blooks.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 0), 0) : 0);

export async function runEconomyCheck(database: any) {
  const now = Date.now();
  const flags: string[] = [];
  const lines: string[] = [];

  const [{ rows: profiles, error: profileError }, { rows: spending }, sales, trades, mining, codes, lastSnapshot, inventoryValues] = await Promise.all([
    allRows(database, 'profiles', 'id, username, tokens, created_at, is_banned'),
    allRows(database, 'token_spending_summary', 'profile_id, historical_estimate, tracked_spent'),
    allRows(database, 'marketplace_listings', 'profile_id, blook_id, quantity, price, sold_at, shiny', (query) => query.not('sold_at', 'is', null).gt('sold_at', new Date(now - 7 * DAY).toISOString())),
    allRows(database, 'trades', 'sender_profile_id, receiver_profile_id, sender_offer_json, receiver_offer_json, updated_at', (query) => query.eq('status', 'completed').gt('updated_at', new Date(now - 7 * DAY).toISOString())),
    database.from('mining_scores').select('profile_id, points').order('points', { ascending: false }).limit(5),
    database.from('referral_codes').select('code, profile_id, purchases, earned').order('earned', { ascending: false }).limit(5),
    database.from('economy_snapshots').select('taken_at').order('taken_at', { ascending: false }).limit(1),
    database.rpc('economy_inventory_value', { p_values: Object.fromEntries(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Secret', 'Unique', 'Breadled'].map((rarity) => [rarity, sellValueFor(rarity)])) }),
  ]);
  if (profileError) throw new Error('Could not read the players.');

  const byId = new Map<string, Profile>(profiles.map((row: Profile) => [row.id, row]));
  const name = (id: string) => byId.get(id)?.username || 'unknown';
  const bank = profiles.find((row: Profile) => row.username.toLowerCase() === 'breadblook');
  const players = profiles.filter((row: Profile) => row !== bank);
  const spent = new Map<string, number>(spending.map((row: any) => [row.profile_id, (Number(row.historical_estimate) || 0) + (Number(row.tracked_spent) || 0)]));
  // What each player's Breadlets sell for (needs migration 0124; without it, worth is just Tokens).
  const haveValues = !inventoryValues.error && Array.isArray(inventoryValues.data);
  const inventoryValue = new Map<string, number>(haveValues ? inventoryValues.data.map((row: any) => [row.profile_id, Number(row.inventory_value) || 0]) : []);
  const worthOf = (row: Profile) => Math.max(0, row.tokens) + (inventoryValue.get(row.id) || 0);

  // Supply.
  const supply = players.reduce((sum: number, row: Profile) => sum + Math.max(0, row.tokens), 0);
  const richest = [...players].sort((a, b) => b.tokens - a.tokens);
  const topTenShare = supply ? richest.slice(0, 10).reduce((sum, row) => sum + row.tokens, 0) / supply : 0;
  lines.push('SUPPLY');
  lines.push(`- ${fmt(players.length)} players hold ${fmt(supply)} Tokens; the bank holds ${fmt(bank?.tokens || 0)}.`);
  lines.push(`- Richest: ${richest.slice(0, 5).map((row) => `${row.username} ${fmt(row.tokens)}`).join(', ')}. The top 10 hold ${(topTenShare * 100).toFixed(0)}% of player Tokens.`);
  if (topTenShare > 0.5) flags.push(`The top 10 players hold ${(topTenShare * 100).toFixed(0)}% of all player Tokens.`);

  // Broken balances.
  const broken = players.filter((row: Profile) => row.tokens < 0 || row.tokens > 1_000_000_000);
  if (broken.length) flags.push(`Broken balances (negative or over a billion): ${broken.map((row) => `${row.username} ${fmt(row.tokens)}`).join(', ')}.`);

  // Growth: what an account is worth (Tokens + Breadlets' sell value) per day of account age.
  const growers = players
    .filter((row: Profile) => !row.is_banned && now - Date.parse(row.created_at) > DAY)
    .map((row: Profile) => {
      const days = Math.max(1, (now - Date.parse(row.created_at)) / DAY);
      const worth = worthOf(row);
      return { row, days, worth, perDay: worth / days };
    })
    .sort((a, b) => b.perDay - a.perDay);
  // "Typical" is the middle of the active players (worth 2,000+), so the many quiet accounts don't
  // make every regular player look suspicious; then the busiest of them (the top tenth) for scale.
  const perDays = growers.filter((entry) => entry.worth >= 2000).map((entry) => entry.perDay).sort((a, b) => a - b);
  const typical = perDays[Math.floor(perDays.length / 2)] || 0;
  const busy = perDays[Math.floor(perDays.length * 0.9)] || 0;
  lines.push('', `GROWTH (what each account is worth${haveValues ? ': Tokens + what its Breadlets sell for' : ' in Tokens (run migration 0124 to count Breadlets too)'}, per day of account age)`);
  lines.push(`- ${fmt(perDays.length)} active players. The typical one grows about ${fmt(typical)} a day; the top tenth ${fmt(busy)}+ a day.`);
  lines.push(`- Fastest: ${growers.slice(0, 8).map((entry) => `${entry.row.username} ${fmt(entry.perDay)}/day (worth ${fmt(entry.worth)} after ${entry.days.toFixed(0)}d)`).join('; ')}.`);
  const fast = growers.filter((entry) => busy > 0 && entry.perDay > busy * 5 && entry.worth > 100000).slice(0, 8);
  if (fast.length) flags.push(`Growing far faster than even the busiest players (5x+ the top tenth): ${fast.map((entry) => `${entry.row.username} (${fmt(entry.perDay)}/day, worth ${fmt(entry.worth)})`).join(', ')}.`);
  const spenders = players.map((row: Profile) => ({ row, spent: spent.get(row.id) || 0 })).sort((a, b) => b.spent - a.spent).slice(0, 5);
  lines.push(`- Spent the most Tokens ever (includes re-spending what they sold, so it's activity, not earnings): ${spenders.map((entry) => `${entry.row.username} ${fmt(entry.spent)}`).join(', ')}.`);
  const newRich = players.filter((row: Profile) => !row.is_banned && now - Date.parse(row.created_at) < 3 * DAY && row.tokens > 50000);
  if (newRich.length) flags.push(`New accounts (under 3 days) with over 50,000 Tokens: ${newRich.map((row) => `${row.username} ${fmt(row.tokens)}`).join(', ')}.`);

  // Since the last check: how much each account's worth (Tokens + Breadlets) went up.
  const lastAt = lastSnapshot.data?.[0]?.taken_at as string | undefined;
  if (lastAt) {
    const { rows: before } = await allRows(database, 'economy_snapshots', 'profile_id, tokens, inventory_value', (query) => query.eq('taken_at', lastAt));
    const thenById = new Map<string, any>(before.map((row: any) => [row.profile_id, row]));
    const hours = (now - Date.parse(lastAt)) / 3600000;
    const gains = players.map((row: Profile) => {
      const then = thenById.get(row.id);
      const gained = then ? worthOf(row) - (Number(then.tokens) + Number(then.inventory_value || 0)) : 0;
      return { row, gained };
    }).filter((entry) => entry.gained > 0).sort((a, b) => b.gained - a.gained);
    lines.push('', `SINCE THE LAST CHECK (${hours.toFixed(1)} hours ago)`);
    lines.push(`- Biggest gains in worth: ${gains.slice(0, 8).map((entry) => `${entry.row.username} +${fmt(entry.gained)}`).join(', ') || 'nobody went up'}.`);
    const perHourLimit = 10000;
    const spikes = gains.filter((entry) => entry.gained / Math.max(1, hours) > perHourLimit).slice(0, 8);
    if (spikes.length) flags.push(`Worth went up over ${fmt(perHourLimit)} Tokens an hour since the last check: ${spikes.map((entry) => `${entry.row.username} +${fmt(entry.gained)}`).join(', ')}.`);
  } else {
    lines.push('', 'SINCE THE LAST CHECK', '- This is the first check, so there is nothing to compare with yet. Run it again later to see who gained the most in between.');
  }

  // Bazaar: sales far above that Breadlet's usual price.
  if (!sales.error) {
    const perBlook = new Map<string, number[]>();
    for (const sale of sales.rows) {
      const each = Number(sale.price) / Math.max(1, Number(sale.quantity) || 1);
      const key = `${sale.blook_id}:${sale.shiny ? 1 : 0}`;
      perBlook.set(key, [...(perBlook.get(key) || []), each]);
    }
    const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] || 0;
    const odd = sales.rows.filter((sale: any) => {
      const list = perBlook.get(`${sale.blook_id}:${sale.shiny ? 1 : 0}`) || [];
      const each = Number(sale.price) / Math.max(1, Number(sale.quantity) || 1);
      return list.length >= 3 && each >= median(list) * 10 && Number(sale.price) >= 5000;
    });
    const sellers = new Map<string, number>();
    for (const sale of sales.rows) sellers.set(sale.profile_id, (sellers.get(sale.profile_id) || 0) + Number(sale.price));
    const topSellers = Array.from(sellers).sort((a, b) => b[1] - a[1]).slice(0, 5);
    lines.push('', 'BAZAAR (last 7 days)');
    lines.push(`- ${fmt(sales.rows.length)} sales. Top sellers: ${topSellers.map(([id, total]) => `${name(id)} ${fmt(total)}`).join(', ') || 'none'}.`);
    if (odd.length) flags.push(`Bazaar sales at 10x+ the usual price (could be moving Tokens between accounts): ${odd.slice(0, 8).map((sale: any) => `${name(sale.profile_id)} sold for ${fmt(sale.price)}`).join(', ')}.`);
  }

  // One-sided trades, and whether the two players share a device.
  if (!trades.error) {
    const oneSided = trades.rows.map((trade: any) => {
      const a = { tokens: offerTokens(trade.sender_offer_json), blooks: offerBreadlets(trade.sender_offer_json) };
      const b = { tokens: offerTokens(trade.receiver_offer_json), blooks: offerBreadlets(trade.receiver_offer_json) };
      const giverIsSender = a.tokens + a.blooks * 100 >= b.tokens + b.blooks * 100;
      const gave = giverIsSender ? a : b;
      const got = giverIsSender ? b : a;
      return { from: giverIsSender ? trade.sender_profile_id : trade.receiver_profile_id, to: giverIsSender ? trade.receiver_profile_id : trade.sender_profile_id, gave, got };
    }).filter((entry: any) => (entry.gave.tokens >= 5000 || entry.gave.blooks >= 10) && entry.got.tokens === 0 && entry.got.blooks === 0);
    const pairIds = Array.from(new Set(oneSided.flatMap((entry: any) => [entry.from, entry.to]))).slice(0, 200);
    const { data: devices } = pairIds.length ? await database.from('account_devices').select('profile_id, device_hash').in('profile_id', pairIds) : { data: [] };
    const devicesOf = new Map<string, Set<string>>();
    for (const row of devices || []) devicesOf.set(row.profile_id, new Set(Array.from(devicesOf.get(row.profile_id) || []).concat(row.device_hash)));
    const shares = (a: string, b: string) => Array.from(devicesOf.get(a) || []).some((hash) => devicesOf.get(b)?.has(hash));
    lines.push('', 'TRADES (last 7 days)');
    lines.push(`- ${fmt(trades.rows.length)} completed trades, ${oneSided.length} of them one-sided (one player gave a lot and got nothing back).`);
    const sameDevice = oneSided.filter((entry: any) => shares(entry.from, entry.to));
    if (sameDevice.length) flags.push(`One-sided trades between accounts on the same device (likely alts feeding a main): ${sameDevice.slice(0, 8).map((entry: any) => `${name(entry.from)} -> ${name(entry.to)} (${fmt(entry.gave.tokens)} Tokens, ${entry.gave.blooks} Breadlets)`).join(', ')}.`);
    const received = new Map<string, number>();
    for (const entry of oneSided) received.set(entry.to, (received.get(entry.to) || 0) + 1);
    const funnels = Array.from(received).filter(([, count]) => count >= 3).sort((a, b) => b[1] - a[1]);
    if (funnels.length) flags.push(`Got 3+ one-sided trades this week: ${funnels.slice(0, 8).map(([id, count]) => `${name(id)} (${count})`).join(', ')}.`);
  }

  // Other accounts on the richest players' devices.
  const top = richest.slice(0, 15).map((row) => row.id);
  const { data: topDevices } = await database.from('account_devices').select('profile_id, device_hash').in('profile_id', top);
  const hashes = Array.from(new Set((topDevices || []).map((row: any) => row.device_hash))).slice(0, 300);
  if (hashes.length) {
    const { data: shared } = await database.from('account_devices').select('profile_id, device_hash').in('device_hash', hashes);
    const others = new Map<string, Set<string>>();
    for (const row of topDevices || []) {
      const alts = (shared || []).filter((other: any) => other.device_hash === row.device_hash && other.profile_id !== row.profile_id).map((other: any) => other.profile_id);
      if (alts.length) others.set(row.profile_id, new Set(Array.from(others.get(row.profile_id) || []).concat(alts)));
    }
    const altLines = Array.from(others).filter(([, set]) => set.size >= 2).map(([id, set]) => `${name(id)} (${set.size} other accounts: ${Array.from(set).slice(0, 4).map(name).join(', ')})`);
    if (altLines.length) flags.push(`Rich players sharing a device with 2+ other accounts: ${altLines.slice(0, 6).join('; ')}.`);
  }

  // Mining: more points than the rushes so far allow (3 gold + 12 silver per hourly rush, plus Gold Rushes).
  if (!mining.error && mining.data?.length) {
    const rushes = Math.max(0, Math.floor((Math.min(now, MINING_ENDS_AT) - MINING_STARTS_AT) / 3600000) + 1);
    const { count: adminRushes } = await database.from('admin_events').select('id', { count: 'exact', head: true }).in('kind', ['mining_rush', 'gold_rush']);
    const maxPoints = rushes * (GOLD_PER_RUSH * GOLD_POINTS + (CHUNKS_PER_RUSH - GOLD_PER_RUSH) * SILVER_POINTS) + (adminRushes || 0) * CHUNKS_PER_RUSH * GOLD_POINTS;
    const over = mining.data.filter((row: any) => row.points > maxPoints);
    lines.push('', 'MINING EVENT');
    lines.push(`- Top: ${mining.data.map((row: any) => `${name(row.profile_id)} ${fmt(row.points)}`).join(', ')} (most possible so far: ${fmt(maxPoints)}).`);
    if (over.length) flags.push(`Mining points above what's possible (${fmt(maxPoints)}): ${over.map((row: any) => `${name(row.profile_id)} ${fmt(row.points)}`).join(', ')}.`);
  }

  // Bags that pay back too much (open-and-sell profit).
  const risky = liveCapsules.filter((capsule) => capsule.price > 0 && packPaybackFor(capsule) >= capsule.price * MAX_PACK_RESALE_RATE);
  lines.push('', 'BAGS');
  lines.push(`- ${liveCapsules.length} bags checked; ${risky.length ? `${risky.length} pay back too much` : 'none pay back more than they should'}.`);
  if (risky.length) flags.push(`Bags you can profit from by opening and selling: ${risky.map((capsule) => `${capsule.name} (pays back ${fmt(packPaybackFor(capsule))} of ${capsule.price})`).join(', ')}.`);

  if (!codes.error && codes.data?.length) {
    lines.push('', 'REFERRAL CODES');
    lines.push(`- ${codes.data.map((row: any) => `${row.code} (${name(row.profile_id)}): ${fmt(row.purchases)} bags, ${fmt(row.earned)} Tokens`).join('; ')}.`);
  }

  // Save this check's snapshot for next time, keeping the last 10.
  const takenAt = new Date(now).toISOString();
  const snapshot = players.filter((row: Profile) => worthOf(row) > 0 || spent.get(row.id)).map((row: Profile) => ({ taken_at: takenAt, profile_id: row.id, tokens: row.tokens, inventory_value: inventoryValue.get(row.id) || 0, spent: spent.get(row.id) || 0 }));
  let saved = true;
  for (let index = 0; index < snapshot.length; index += 500) {
    const { error } = await database.from('economy_snapshots').insert(snapshot.slice(index, index + 500));
    if (error) { saved = false; break; }
  }
  if (saved) {
    const { data: times } = await database.from('economy_snapshots').select('taken_at').order('taken_at', { ascending: false }).limit(5000);
    const distinct = Array.from(new Set((times || []).map((row: any) => row.taken_at)));
    if (distinct.length > 10) await database.from('economy_snapshots').delete().lt('taken_at', distinct[9]);
  }

  const facts = [...lines, '', 'RED FLAGS', ...(flags.length ? flags.map((flag) => `- ${flag}`) : ['- None found.'])].join('\n');
  const summary = await callAiModel({
    system: 'You are the economy auditor bot for Breadlet, a kids collectible game where players earn Tokens and open bags of Breadlets. You get a report of numbers and red flags from automatic checks. Write a short summary for the game owner: is the economy healthy, which players (by name) look like they are gaining Tokens unfairly or using an exploit, and what to look at first. Only use names and numbers from the report; never invent any. If there are no red flags, say the economy looks healthy. 4-7 short sentences or bullet points, plain words, no markdown headings.',
    user: facts,
    maxTokens: 450,
    temperature: 0.2,
    waitForSlot: true,
  }).catch(() => null);

  return {
    flags: flags.length,
    snapshotSaved: saved,
    report: `${summary ? `BOT SUMMARY\n${summary}\n\n` : ''}${facts}${saved ? '' : '\n\n(Run migration 0124 so the next check can compare against this one.)'}`,
  };
}
