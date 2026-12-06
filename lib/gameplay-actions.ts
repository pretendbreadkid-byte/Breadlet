import { luckyChanceFor as chanceFor, craftRecipeFor, dismantleBundleFor, isUnsellableBreadlet, liveCapsules, packIsSafe, rollPackSeed, sellValueForBlook, untradableReason, wheelRewards } from './gameplay-catalog';
import { isMarketPackInStock, isSeasonalPackLocked, seasonalPackOpensAt, type ForcedStock } from './market-stock';
import type { Reward } from './gameplay-catalog';

export const MAX_MASS_OPEN_COUNT = 2500;

export type GameplaySnapshot = {
  tokens: number;
  materials: Record<string, number>;
  inventory: Record<string, { quantity: number; rarity: string }>;
  wheelSpun: boolean;
};
export type GameplayPlan = {
  action: string;
  tokenDelta: number;
  materialDelta: Record<string, number>;
  inventoryDelta: Record<string, number>;
  candyDelta: number;
  capsulesOpened: number;
  // seed: the bonus garden seed from that bag, if it had one (1 in 8).
  results: { capsule: string; reward: Reward; seed?: string }[];
  // Bonus garden seeds from bags, to add to the player's seed pouch.
  seeds: Record<string, number>;
  crateReward?: (typeof wheelRewards)[number];
  sold: Record<string, number>;
  tokensEarned: number;
};

const integer = (value: unknown, maximum: number) => {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > maximum) throw new Error('Invalid item quantity.');
  return amount;
};

export function planGameplay(body: Record<string, unknown>, snapshot: GameplaySnapshot, random: () => number, now = new Date(), forcedStock: ForcedStock = {}, boosted = false): GameplayPlan {
  const action = String(body.action || '');
  const plan: GameplayPlan = { action, tokenDelta: 0, materialDelta: {}, inventoryDelta: {}, candyDelta: 0, capsulesOpened: 0, results: [], seeds: {}, sold: {}, tokensEarned: 0 };
  const addItem = (name: string, quantity: number) => { plan.inventoryDelta[name] = (plan.inventoryDelta[name] || 0) + quantity; };
  if (action === 'open') {
    if (!body.quantities || typeof body.quantities !== 'object' || Array.isArray(body.quantities)) throw new Error('Choose a Goodybag.');
    const quantities = Object.entries(body.quantities as Record<string, unknown>);
    if (!quantities.length || quantities.length > liveCapsules.length) throw new Error('Invalid Goodybag selection.');
    const selected = quantities.map(([name, value]) => {
      const capsule = liveCapsules.find((entry) => entry.name === name);
      if (!capsule) throw new Error('Unknown Goodybag.');
      if (isSeasonalPackLocked(name, now, forcedStock)) throw new Error(`The ${name} opens on ${new Date(seasonalPackOpensAt[name]).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}.`);
      if (!isMarketPackInStock(name, now, forcedStock)) throw new Error(`${name} is out of stock. Check back after the next hourly refresh.`);
      // Safety net: a bag that would pay back more than it should is closed until its odds are fixed.
      if (!packIsSafe(capsule, now)) throw new Error(`The ${name} is being rebalanced. Try another Goodybag.`);
      return { capsule, quantity: integer(value, MAX_MASS_OPEN_COUNT) };
    });
    const count = selected.reduce((total, entry) => total + entry.quantity, 0);
    if (count > MAX_MASS_OPEN_COUNT) throw new Error(`Open at most ${MAX_MASS_OPEN_COUNT} Goodybags at a time.`);
    const cost = selected.reduce((total, entry) => total + entry.capsule.price * entry.quantity, 0);
    if (snapshot.tokens < cost) throw new Error('You need more Tokens for those Goodybags.');
    plan.tokenDelta = -cost;
    plan.capsulesOpened = count;
    for (const { capsule, quantity } of selected) {
      const total = capsule.pool.reduce((sum, reward) => sum + chanceFor(capsule, reward, now, boosted), 0);
      for (let opened = 0; opened < quantity; opened += 1) {
        let roll = random() * total;
        // Skip rewards at 0% (rotation items that aren't up today) so a roll can't land on one.
        const reward = capsule.pool.find((entry) => { const chance = chanceFor(capsule, entry, now, boosted); roll -= chance; return chance > 0 && roll < 0; }) || capsule.pool.filter((entry) => chanceFor(capsule, entry, now, boosted) > 0).at(-1)!;
        addItem(reward.name, 1);
        // Paid bags also have a 1 in 8 chance of a bonus garden seed (counted in packIsSafe).
        const seed = capsule.price > 0 ? rollPackSeed(random) : null;
        if (seed) plan.seeds[seed] = (plan.seeds[seed] || 0) + 1;
        plan.results.push({ capsule: capsule.name, reward, ...(seed ? { seed } : {}) });
      }
    }
  } else if (action === 'crate') {
    if (snapshot.wheelSpun) throw new Error('You can claim Tokens again once an hour has passed.');
    let roll = random() * wheelRewards.reduce((total, reward) => total + reward.chance, 0);
    const reward = wheelRewards.find((entry) => { roll -= entry.chance; return roll < 0; }) || wheelRewards[wheelRewards.length - 1];
    plan.crateReward = reward;
    if (reward.type === 'tokens') plan.tokenDelta = reward.amount;
    else if (reward.material) plan.materialDelta[reward.material] = reward.amount;
  } else if (action === 'craft' || action === 'dismantle') {
    // Crafting was removed. Crafted Breadlets people already have stay in their inventory.
    throw new Error('Crafting has been removed.');
  } else if (action === 'sell') {
    if (!body.quantities || typeof body.quantities !== 'object' || Array.isArray(body.quantities)) throw new Error('Choose extra Breadlets to sell.');
    const quantities = Object.entries(body.quantities as Record<string, unknown>);
    if (!quantities.length || quantities.length > 200) throw new Error('Invalid sale selection.');
    // You can sell every copy of a Breadlet, but not every Breadlet you own.
    let left = Object.values(snapshot.inventory).reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
    for (const [name, value] of quantities) {
      const quantity = integer(value, 100000);
      const owned = snapshot.inventory[name];
      if (!owned || quantity > owned.quantity) throw new Error(`You don't have that many ${name}.`);
      left -= quantity;
      if (left < 1) throw new Error('Keep at least one Breadlet.');
      if (isUnsellableBreadlet(name)) throw new Error(`${untradableReason(name)} and can't be sold.`);
      if (owned.rarity === 'Unique') throw new Error(`${name} is Unique, so it can't be sold from your inventory. You can list it on the Bazaar or trade it.`);
      addItem(name, -quantity);
      plan.sold[name] = quantity;
      plan.tokensEarned += quantity * sellValueForBlook(name, owned.rarity);
    }
    plan.tokenDelta = plan.tokensEarned;
  } else throw new Error('Unknown gameplay action.');
  return plan;
}