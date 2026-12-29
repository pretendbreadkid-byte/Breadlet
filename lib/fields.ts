// Breadlet Garden (test): every player has their own garden. Buy seeds at Ted's Seed Stand, plant
// them anywhere in the two dirt rows, come back and pick them. Owners invite players with a link and
// choose who may plant and who may build (place props).
// Shared by the API route (app/api/fields) and the Games tab (app/components/fields-world.tsx).

export type SeedName = "Carrot" | "Potato" | "Pumpkin" | "Avocado" | "Pumpkin Dragon" | "Pepper" | "Ghost Pepper";
// gardenTokens: Garden Tokens you get each time you pick one (they buy props).
// stock: the chance the seed is in stock at Ted's Seed Stand each hour (the same for every player).
// regrowMs: set on plants that keep fruiting. They grow once (growMs), then after every pick they stay
// in the ground and grow a new crop in regrowMs.
export type Seed = { name: SeedName; cost: number; growMs: number; payout: number; breadletChance: number; stock: number; gardenTokens: number; regrowMs?: number };

// Seeds come from Goodybags (a 1 in 8 bonus, PACK_SEEDS in lib/gameplay-catalog.ts); Ted's Seed Shop
// is closed. Payouts were cut by the old seed price when seeds became free, so each plant earns what
// it did before. If you change a payout, change it in PACK_SEEDS too (the pack test checks).
// cost and stock are left over from the shop. Slower crops pay more per plant.
// Very rarely the harvest is the Breadlet itself (it goes to the inventory).
export const SEEDS: Seed[] = [
  { name: "Carrot", cost: 10, growMs: 2 * 60_000, payout: 12, breadletChance: 1 / 60, stock: 1, gardenTokens: 1 },
  { name: "Potato", cost: 40, growMs: 10 * 60_000, payout: 55, breadletChance: 1 / 40, stock: 0.75, gardenTokens: 2 },
  { name: "Pumpkin", cost: 90, growMs: 25 * 60_000, payout: 120, breadletChance: 1 / 35, stock: 0.5, gardenTokens: 4 },
  { name: "Avocado", cost: 150, growMs: 60 * 60_000, payout: 210, breadletChance: 1 / 25, stock: 0.3, gardenTokens: 7 },
  // The rare one: it can hatch the Pumpkin Dragon Breadlet (Unique, normally from the leaf shop).
  { name: "Pumpkin Dragon", cost: 300, growMs: 2 * 60 * 60_000, payout: 420, breadletChance: 1 / 60, stock: 0.03, gardenTokens: 20 },
  // Pepper plants: plant once, then pick peppers from them again and again.
  { name: "Pepper", cost: 120, growMs: 45 * 60_000, regrowMs: 20 * 60_000, payout: 33, breadletChance: 1 / 200, stock: 0.4, gardenTokens: 2 },
  { name: "Ghost Pepper", cost: 260, growMs: 90 * 60_000, regrowMs: 40 * 60_000, payout: 74, breadletChance: 1 / 300, stock: 0.15, gardenTokens: 4 },
];
// When a plant's crop is ready to pick: the first time after growMs, then after each regrow.
export const readyAt = (plant: { plantedAt: number; regrowAt?: number }, seed: Seed) => plant.regrowAt ?? plant.plantedAt + seed.growMs;
export const seedNamed = (name: unknown) => SEEDS.find((seed) => seed.name === name);

// Ted's Seed Stand restocks every hour (UTC). Each seed rolls its stock chance; the roll is worked
// out from the hour, so every player and the server agree on what's in stock.
const seedRoll = (hour: string, name: string) => {
  let hash = 2166136261;
  for (const character of `seed:${hour}:${name}`) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 0x100000000;
};
export const seedStockFor = (time = Date.now()) => {
  const hour = new Date(time).toISOString().slice(0, 13);
  return Object.fromEntries(SEEDS.map((seed) => [seed.name, seed.stock >= 1 || seedRoll(hour, seed.name) < seed.stock])) as Record<SeedName, boolean>;
};
export const nextSeedRestock = (time = Date.now()) => Math.floor(time / 3600000) * 3600000 + 3600000;

// The garden's place in the world (world pixels). The gate is in the middle of the front fence.
export const GARDEN = { x: 940, y: 480, width: 980, height: 800 };
export const GATE = { x: 1430, width: 130 };
// The two long dirt rows, running from the back fence toward the gate, with grass between them,
// and a shorter plot at the back between them.
// Plant anywhere on them, as long as it isn't right on top of another plant.
export const ROWS = [
  { x: 1010, y: 560, width: 200, height: 560 },
  { x: 1650, y: 560, width: 200, height: 560 },
  { x: 1232, y: 560, width: 396, height: 130 },
];
export const PLANT_GAP = 30;
export const MAX_PLANTS = 90;
export const inRow = (x: number, y: number) => ROWS.some((row) => x >= row.x + 26 && x <= row.x + row.width - 26 && y >= row.y + 36 && y <= row.y + row.height - 10);

export const MAX_SEEDS_PER_BUY = 10;
export const MAX_HELPERS = 20;
// The most Tokens one player can earn from gardens each day (UTC). Selling past it is blocked
// (your crops wait in the basket).
export const DAILY_EARN_LIMIT = 1000;
export const gardenDay = (time = Date.now()) => new Date(time).toISOString().slice(0, 10);

// plantedBy: who planted it (they're the one who harvests it). size: how big it grows (rolled when
// planted, shown once it's grown); bigger crops sell for more. regrowAt: for plants that keep
// fruiting, when the next crop is ready (set each time it's picked).
export type Plant = { id: string; seed: SeedName; x: number; y: number; plantedAt: number; plantedBy?: string; plantedByName?: string; size?: number; regrowAt?: number };

// Harvests go into your basket instead of selling straight away. Sell them one by one or all at once,
// hold one in your hand, or give it to another player. from: who gave it to you.
export type Crop = { id: string; seed: SeedName; size: number; from?: string };
export const MAX_BASKET = 1000;

// Sizes run 0.6x to 2x, mostly near the small end, so a giant one is a nice surprise.
export const MIN_SIZE = 0.6;
export const MAX_SIZE = 2;
export const rollSize = (random: number) => Math.round((MIN_SIZE + (MAX_SIZE - MIN_SIZE) * random ** 2) * 1000) / 1000;
export const cropValue = (seed: SeedName, size: number) => Math.max(1, Math.round((seedNamed(seed)?.payout || 0) * size));
// Every crop has a weight from 1 to 1000 lb, worked out from its size (so heavier crops sell for more,
// and most are on the light side, like sizes).
export const cropWeight = (size: number) => Math.max(1, Math.min(1000, Math.round(1 + 999 * (size - MIN_SIZE) / (MAX_SIZE - MIN_SIZE))));
export const sizeLabel = (size: number) => `${cropWeight(size).toLocaleString()} lb`;
// What a picked crop is called: the Pumpkin Dragon seed grows a Jack o' Lantern.
export const cropLabel = (seed: SeedName) => (seed === "Pumpkin Dragon" ? "Jack o' Lantern" : seed);
export const cropTitle = (crop: { seed: SeedName; size: number }) => `${cropLabel(crop.seed)} (${sizeLabel(crop.size)})`;

// The garden's own money: you get Garden Tokens for every crop you pick, and spend them on props.
export const GARDEN_TOKEN_ART = "/assets/garden/garden-token.svg";

// Props: bought with Garden Tokens at the Props shop, then placed anywhere in the garden off the dirt rows by the owner
// or players they let build. width: how wide it's drawn. solid: circles (offset from its feet) you
// can't walk through.
export type PropKind = "Rock" | "Chest" | "Green Screen" | "Tree" | "Berry Bush" | "Ice Cream" | "TV";
// retired: no longer sold in the Props shop. Ones already bought stay in gardens and bags, and can
// still be placed, moved and picked up.
export type PropDef = { kind: PropKind; cost: number; art: string; width: number; solid: { dx: number; r: number }[]; retired?: boolean };
export const PROPS: PropDef[] = [
  { kind: "Rock", cost: 10, art: "/assets/breadlets/food-bag/rock.svg", width: 104, solid: [{ dx: -22, r: 21 }, { dx: 22, r: 21 }] },
  { kind: "Chest", cost: 40, art: "/assets/breadlets/artifact-bag/treasure-chest.svg", width: 90, solid: [{ dx: 0, r: 32 }] },
  { kind: "Berry Bush", cost: 15, art: "/assets/garden/berry-bush.svg", width: 104, solid: [{ dx: -24, r: 21 }, { dx: 24, r: 21 }], retired: true },
  { kind: "Tree", cost: 25, art: "/assets/garden/tree-prop.svg", width: 124, solid: [{ dx: -4, r: 18 }], retired: true },
  { kind: "Ice Cream", cost: 30, art: "/assets/garden/mintis-icecream.svg", width: 136, solid: [{ dx: -36, r: 18 }, { dx: 0, r: 18 }, { dx: 36, r: 18 }] },
  { kind: "TV", cost: 60, art: "/assets/garden/tv.webp", width: 124, solid: [{ dx: -31, r: 19 }, { dx: 0, r: 19 }, { dx: 31, r: 19 }] },
  { kind: "Green Screen", cost: 75, art: "/assets/garden/green-screen.svg", width: 184, solid: [{ dx: -64, r: 18 }, { dx: -22, r: 18 }, { dx: 22, r: 18 }, { dx: 64, r: 18 }] },
];
export const propNamed = (kind: unknown) => PROPS.find((prop) => prop.kind === kind);
export const MAX_PROPS = 30;
// scale: how big it is (Edit mode resizes props). flip: mirrored left to right.
export type PlacedProp = { id: string; kind: PropKind; x: number; y: number; by?: string; byName?: string; scale?: number; flip?: boolean };
export const MIN_PROP_SCALE = 0.5;
export const MAX_PROP_SCALE = 2;
export const propWidth = (prop: { kind: PropKind; scale?: number }) => (propNamed(prop.kind)?.width || 100) * (prop.scale || 1);
// Props go on the grass inside the fence: not on the rows, not in the gateway, not on another prop.
export const canPlaceProp = (kind: PropKind, x: number, y: number, props: PlacedProp[], ignoreId?: string, scale = 1) => {
  const def = propNamed(kind);
  if (!def) return false;
  const half = (def.width * scale) / 2;
  const front = GARDEN.y + GARDEN.height;
  if (x - half < GARDEN.x + 30 || x + half > GARDEN.x + GARDEN.width - 30 || y < GARDEN.y + 90 || y > front - 30) return false;
  if (ROWS.some((row) => x + half > row.x && x - half < row.x + row.width && y > row.y - 10 && y < row.y + row.height + 40)) return false;
  if (Math.abs(x - GATE.x) < half + 70 && y > front - 130) return false;
  // Props stand up from their feet, so one just in front of another hides it: keep them apart
  // side to side, and front to back by about the height of the bigger one.
  return !props.some((prop) => {
    if (prop.id === ignoreId) return false;
    const other = propWidth(prop);
    return Math.abs(prop.x - x) < half + other / 2 + 12 && Math.abs(prop.y - y) < Math.max(70, Math.max(half * 2, other) * 0.7);
  });
};

export type GardenPerson = { id: string; username: string };
export type FieldsView = {
  owner: GardenPerson;
  isOwner: boolean;
  canPlant: boolean;
  canBuild: boolean;
  // Who the owner lets plant, and who they let build (only sent to the owner).
  helpers: GardenPerson[];
  builders: GardenPerson[];
  plants: Plant[];
  props: PlacedProp[];
  // The viewer's own seed pouch, basket and props (yours, whoever's garden you're in).
  seeds: Record<SeedName, number>;
  crops: Crop[];
  propBag: Record<PropKind, number>;
  // Tokens the viewer has earned from gardens today.
  earnedToday: number;
  // The viewer's Garden Tokens.
  gardenTokens: number;
  now: number;
};

export const gardenInviteLink = (origin: string, ownerId: string) => `${origin}/?garden=${encodeURIComponent(ownerId)}`;
