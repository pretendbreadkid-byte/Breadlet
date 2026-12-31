import { ADMIN_USERNAME, MODERATOR_USERNAMES } from './admin-access';
import { CHAT_COMMANDS } from './chat-commands';
import { FIESTA_SHOP, LEAVES_PER_SHOWER, SHOWER_MINUTES, showerAt } from './fall-fiesta';
import { CASINO_ENDS_AT, CASINO_PRIZES, CHIP_NAME, HOURLY_CHIPS, casinoRunning } from './casino-event';
import { DAILY_EARN_LIMIT, PROPS, SEEDS } from './fields';
import { CRAFTED_SELL_RATE, LUCK_POTION_HOURS, LUCK_POTION_LUCK, LUCK_POTION_PRICE, chanceFor, craftRecipes, liveCapsules, sellValueFor, wheelRewards } from './gameplay-catalog';
import { limitedItemsOnSale } from './limited-shop';
import { isMarketPackInStock, isSeasonalPackLocked, marketPackStock, nextMarketRefreshAt, seasonalPackOpensAt } from './market-stock';

const minutesUntil = (time: number, now: number) => Math.max(0, Math.round((time - now) / 60000));

// A compact, up-to-date summary of the game that the /ai bot answers from.
let cached: { text: string; at: number } | null = null;
const CACHE_MS = 60 * 1000;

export async function gameKnowledge(database: any): Promise<string> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.text;
  const now = new Date();

  const [{ data: leaders }, { data: clans }] = await Promise.all([
    database.from('profiles').select('username, tokens')
      .eq('is_banned', false).eq('account_status', 'active').not('username', 'ilike', ADMIN_USERNAME)
      .order('tokens', { ascending: false }).limit(10),
    database.from('clans').select('name, treasury, member_count').order('treasury', { ascending: false }).limit(5),
  ]);

  const packs = liveCapsules.map((capsule) => {
    const items = capsule.pool.map((reward) => `${reward.name} (${reward.rarity}, ${+chanceFor(capsule, reward).toFixed(3)}%)`).join(', ');
    return `- ${capsule.name}: ${capsule.price} Tokens, ${isMarketPackInStock(capsule.name, now) ? 'IN STOCK now' : 'out of stock now'}. Items: ${items}`;
  });
  const minutesToRestock = Math.max(0, Math.round((nextMarketRefreshAt(now).getTime() - now.getTime()) / 60000));
  const nowMs = now.getTime();
  const shower = showerAt(nowMs);
  const stockChances = marketPackStock.map(({ name, chance }) => `${name} ${Math.round(chance * 100)}%`).join(', ');
  const seasonal = Object.entries(seasonalPackOpensAt).map(([name, at]) => `${name} ${isSeasonalPackLocked(name, now) ? `opens ${at.slice(0, 10)} (shown in the shop early, can't be opened yet)` : 'is open and always in stock'}`).join('; ');
  const limited = limitedItemsOnSale(nowMs).map((item) => `${item.name} for ${item.price} Tokens until ${item.endsAt.slice(0, 10)}`).join(', ');

  const text = [
    'LIVE GAME DATA (trust this over anything else):',
    `Packs (stock rotates; next restock in ${minutesToRestock} min):`,
    ...packs,
    `Each hour every bag rolls whether it is in Ted's Shop; chance to be in stock per hour: ${stockChances}. At least 4 bags are always in stock. Admins can force a bag into stock with /stock.`,
    `Seasonal bags: ${seasonal}.`,
    `Limited shop (buy the Breadlet itself, no roll): ${limited || 'nothing on sale right now'}.`,
    `Luck Potion (Power Hour was removed): any player can buy one in Ted's Shop for ${LUCK_POTION_PRICE.toLocaleString()} Tokens. It gives EVERYONE up to ${LUCK_POTION_LUCK}x luck on Legendary and rarer pulls (less on bags where that would make opening and selling profitable) for ${LUCK_POTION_HOURS} hours; buying another adds ${LUCK_POTION_HOURS} more hours. The timer shows in Ted's Shop.`,
    `Fall Fiesta event: a leaf shower falls for ${SHOWER_MINUTES} minutes at the top of every hour (catch up to ${LEAVES_PER_SHOWER} leaves). ${shower.live ? 'A shower is falling right now!' : `Next shower in ${minutesUntil(shower.nextAt, nowMs)} min.`} Leaf shop: ${FIESTA_SHOP.map((item) => `${item.name}${item.badge ? ' badge' : ''} ${item.price} leaves`).join(', ')}.`,
    `Breadlet Casino event (Event tab, a Coin Flip event): ${casinoRunning(nowMs) ? 'running now' : 'not running right now'}, ends ${new Date(CASINO_ENDS_AT).toISOString().slice(0, 10)} (midnight Central at the end of December 30), then the prizes are handed out; the next event, Breadlet Breaks Bad, starts January 20, 2027. Once every hour (UTC) each signed-in player claims ${HOURLY_CHIPS} ${CHIP_NAME} on the Event tab. Until the event ends every coin flip is played with ${CHIP_NAME} instead of Tokens. Leaderboard by ${CHIP_NAME}; prizes: ${CASINO_PRIZES.map((prize) => `${prize.name} for top ${prize.top}`).join(', ')}, Casino badge for top 100. Coin flips: start one from the Games button by the chat box (a warning shows first), others join by pressing Accept under it in chat; the starter picks heads or tails and the winner takes both bets. /cancel cancels yours.`,
    `Referral codes: every player has a sign-up code in Refer a Friend (click your name at the top, under Settings). New players type it when they sign up (or open the invite link). Each sign-up with your code pays you 500 Tokens (for your first 50), and at 25 sign-ups you get the Breadlet Logo (Unique).`,
    `Hourly claim: spin the wheel once an hour for ${wheelRewards.map((reward) => `${reward.label} (${reward.chance}%)`).join(', ')}.`,
    'Bazaar sales have a 10% fee that is destroyed (seller gets 90%). Ted and Walter White can never be sold or traded.',
    'Crafting has been removed. Crafted Breadlets people already made (like the recipe ones) stay in their inventory and can still be traded or sold.',
    `Breadlet Garden (the Garden tab, for anyone signed in, not guests or kid accounts): every player has their own garden. Buy seeds at Ted's Seed Stand, plant them anywhere on the two dirt rows (click a row with a seed in your hand), pick them when grown: ${SEEDS.map((seed) => `${seed.name} seed costs ${seed.cost}, grows in ${seed.growMs / 60000} min, sells for about ${seed.payout}, in stock ${Math.round(seed.stock * 100)}% of hours`).join('; ')}. Ted's Seed Stand restocks every hour (UTC); Carrot is always in stock and the Pumpkin Dragon seed is rare (3%). Every grown crop gets a random size (0.6x to 2x) and bigger ones sell for more. Picked crops go to your basket (key 6 or B): sell one or sell all, or hold one in the hand slot and hover a player to give it to them. Click the slot you have equipped to empty your hand. Picking a crop also gives Garden Tokens (the garden currency: ${SEEDS.map((seed) => `${seed.name} ${seed.gardenTokens}`).join(', ')}). The Props button (next to the garden name) sells props for Garden Tokens, not Tokens: ${PROPS.map((prop) => `${prop.kind} ${prop.cost}`).join(', ')}. If you buy more seeds than you could sell under the daily limit, the shop warns you first. Props go on the grass inside the fence. The owner uses the player button by the chat to copy an invite link and choose who can plant and who can build. When the owner leaves, the garden closes for everyone else. Tapping the garden name opens the Gardening Book tutorial (it also opens the first time you visit a garden). Each harvest has a small chance to drop that Breadlet too. Max ${DAILY_EARN_LIMIT} Tokens a day from gardens.`,
    `Chat commands anyone can use: ${CHAT_COMMANDS.filter((command) => command.role === 'everyone').map((command) => `${command.usage} (${command.description})`).join(', ')}.`,
    'Tabs: Event, Goodybags (Ted shop, open bags), Breadlets (your collection), Garden, Clans, Bazaar (player market), Chat, Leaderboard. Guests cannot use Clans, Bazaar, Chat or the Leaderboard. Kid mode turns off chat, trading and outside links.',
    `Sell values per rarity: ${['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Secret', 'Unique', 'Breadled'].map((rarity) => `${rarity} ${sellValueFor(rarity)}`).join(', ')}. Crafted Breadlets sell for only a tenth of that (${CRAFTED_SELL_RATE * 100}%).`,
    `Leaderboard (most Tokens): ${(leaders || []).map((row: any, index: number) => `${index + 1}. ${row.username} (${Number(row.tokens).toLocaleString()})`).join(', ') || 'no data'}.`,
    `Top clans by treasury: ${(clans || []).map((clan: any) => `${clan.name} (${Number(clan.treasury).toLocaleString()}, ${clan.member_count} members)`).join(', ') || 'none yet'}.`,
    `Staff: ${ADMIN_USERNAME} is the owner; moderators: ${MODERATOR_USERNAMES.join(', ')}.`,
  ].join('\n');

  cached = { text, at: Date.now() };
  return text;
}
