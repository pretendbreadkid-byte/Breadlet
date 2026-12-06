export type MarketPackStock = {
  name: string;
  chance: number;
};

export const marketPackStock: MarketPackStock[] = [
  { name: "Inventions Bag", chance: 0.45 },
  { name: "Space Bag", chance: 1 },
  { name: "Food Bag", chance: 0.2 },
  { name: "Lost and Found Bag", chance: 0.2 },
  { name: "Artifact Bag", chance: 0.1 },
  { name: "Combat Bag", chance: 0.4 },
  { name: "YouTube Bag", chance: 0.2 },
  { name: "Bread Bag", chance: 0.1 },
  { name: "Candy Bag", chance: 0.8 },
  { name: "Toxic Bag", chance: 0.8 },
  { name: "Backyard Bag", chance: 0.6 },
  { name: "Retro Pack", chance: 1 },
];

const hourlyRollFor = (hour: string, packName: string) => {
  let hash = 2166136261;
  for (const character of `${hour}:${packName}`) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 0x100000000;
};

const utcHourKey = (date: Date) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}-${String(date.getUTCHours()).padStart(2, "0")}`;

export const marketStockFor = (date = new Date()) => {
  const hour = utcHourKey(date);
  const stock = Object.fromEntries(
    marketPackStock.map(({ name, chance }) => [
      name,
      hourlyRollFor(hour, name) < chance,
    ]),
  ) as Record<string, boolean>;
  const availableCount = Object.values(stock).filter(Boolean).length;

  if (availableCount < 4) {
    const fallbackPacks = [...marketPackStock]
      .sort((left, right) => right.chance - left.chance)
      .filter(({ name }) => !stock[name]);
    for (const { name } of fallbackPacks.slice(0, 4 - availableCount)) {
      stock[name] = true;
    }
  }

  return stock;
};

// Seasonal packs skip the hourly stock roll: they show in the shop early but can't be opened
// until they open, and are always in stock after that.
export const seasonalPackOpensAt: Record<string, string> = {
  "Fall Bag": "2026-11-01T00:00:00Z",
  "Winter Bag": "2026-12-01T00:00:00Z",
};

// Packs an admin put in stock with /stock in chat: pack name -> when that ends (ISO time).
// A forced pack is in stock even if the hourly roll missed it or it is a seasonal pack that
// hasn't opened yet. Stored in market_stock_overrides (migration 0069).
export type ForcedStock = Record<string, string>;
const isForcedInStock = (name: string, date: Date, forced: ForcedStock) =>
  Boolean(forced[name]) && Date.parse(forced[name]) > date.getTime();

export const isSeasonalPackLocked = (name: string, date = new Date(), forced: ForcedStock = {}) =>
  !isForcedInStock(name, date, forced) && name in seasonalPackOpensAt && date.getTime() < Date.parse(seasonalPackOpensAt[name]);

// The hourly stock roll is gone: every bag is always in stock (seasonal bags once they open).
// marketStockFor and marketPackStock are left for old callers but no longer decide anything.
export const isMarketPackInStock = (name: string, date = new Date(), forced: ForcedStock = {}) =>
  isForcedInStock(name, date, forced) || !isSeasonalPackLocked(name, date);

export const nextMarketRefreshAt = (date = new Date()) => {
  const next = new Date(date);
  next.setUTCHours(next.getUTCHours() + 1, 0, 0, 0);
  return next;
};
