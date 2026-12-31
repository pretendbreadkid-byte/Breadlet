// rotation: one of a group that takes turns in the pool, one per UTC day (see isRewardActive).
export type Reward = { name: string; rarity: string; weight: number; chance?: number; art?: string; rotation?: { slot: number; size: number } };

export type Capsule = {
  name: string;
  price: number;
  art: string;
  pool: Reward[];
  retired?: boolean;
  // Seasonal packs (see seasonalPackOpensAt in market-stock.ts) don't count toward the pool
  // sizes that set other packs' Mythic odds.
  seasonal?: boolean;
  note?: string;
  // Total % chance for a whole rarity tier, split evenly among its items. Other tiers
  // keep their usual proportions and share whatever is left.
  rarityChances?: Record<string, number>;
};

export const rarityBudget: Record<string, number> = {
  Common: 30,
  Uncommon: 30,
  Rare: 20,
  Epic: 12,
  Legendary: 5,
  Mythic: 0.5,
  Secret: 0.1,
  Unique: 0.975,
  Breadled: 0.025,
};

export const rarityOrder = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "Secret", "Unique", "Breadled", "Chroma"];
export const sortByRarity = <T extends { rarity: string }>(items: T[]) =>
  [...items].sort((left, right) => rarityOrder.indexOf(left.rarity) - rarityOrder.indexOf(right.rarity));

export const rewards = (
  items: [string, string][],
  artNames: Record<string, string> = {},
  chances: Record<string, number> = {},
) =>
  items.map(([name, rarity]) => {
    const sameRarityCount = items.filter(([, itemRarity]) => itemRarity === rarity).length;
    return {
      name,
      rarity,
      weight: (rarityBudget[rarity] || 0.1) / sameRarityCount,
      chance: chances[name],
      art: artNames[name],
    };
  });

// Rotations take turns one per UTC day, starting with slot 0 on December 1, 2026.
const ROTATION_START = Date.UTC(2026, 11, 1);
export const rotationSlotFor = (size: number, date = new Date()) => {
  const day = Math.floor((date.getTime() - ROTATION_START) / 86400000);
  return ((day % size) + size) % size;
};
export const isRewardActive = (reward: Reward, date = new Date()) =>
  !reward.rotation || rotationSlotFor(reward.rotation.size, date) === reward.rotation.slot;

// Turns a group of same-rarity rewards into a daily rotation. Weights are set as if the group
// were a single item, so the rest of the pack keeps its normal odds whichever one is up.
const dailyRotation = (pool: Reward[], names: string[]) => {
  const rarity = pool.find((reward) => reward.name === names[0])!.rarity;
  const activeInTier = pool.filter((reward) => reward.rarity === rarity && !names.includes(reward.name)).length + 1;
  return pool.map((reward) => reward.rarity !== rarity ? reward : {
    ...reward,
    weight: (rarityBudget[rarity] || 0.1) / activeInTier,
    rotation: names.includes(reward.name) ? { slot: names.indexOf(reward.name), size: names.length } : undefined,
  });
};

// A reward's % chance in a pack on the given day (0 for rotation items that aren't up today).
export const chanceFor = (capsule: Capsule, reward: Reward, date = new Date()) => {
  if (!isRewardActive(reward, date)) return 0;
  if (reward.chance !== undefined) return reward.chance;
  const pool = capsule.pool.filter((item) => isRewardActive(item, date));
  const rarityChances = capsule.rarityChances || {};
  const tierSize = (rarity: string) => pool.filter((item) => item.rarity === rarity && item.chance === undefined).length;
  if (rarityChances[reward.rarity] !== undefined) return rarityChances[reward.rarity] / tierSize(reward.rarity);
  const mythicFixed = rarityChances.Mythic !== undefined;
  const mythicRewards = pool.filter((item) => item.rarity === "Mythic" && item.chance === undefined);
  const poolSizes = [...liveCapsules, ...legacyCapsules].filter((item) => !item.seasonal).map((item) => item.pool.length);
  const smallestPool = Math.min(...poolSizes);
  const largestPool = Math.max(...poolSizes);
  const mythicPoolChance =
    0.2 + ((capsule.pool.length - smallestPool) / (largestPool - smallestPool)) * 0.3;
  if (reward.rarity === "Mythic" && !mythicFixed) {
    return mythicPoolChance / mythicRewards.length;
  }
  const fixedChance =
    pool.reduce((sum, item) => sum + (item.chance || 0), 0) +
    (mythicFixed || !mythicRewards.length ? 0 : mythicPoolChance) +
    Object.entries(rarityChances).reduce((sum, [rarity, chance]) => sum + (tierSize(rarity) ? chance : 0), 0);
  const weightedRewards = pool.filter(
    (item) => item.chance === undefined && item.rarity !== "Mythic" && rarityChances[item.rarity] === undefined,
  );
  const remainingWeight = weightedRewards.reduce((sum, item) => sum + item.weight, 0);
  return ((100 - fixedChance) * reward.weight) / remainingWeight;
};

// Ted, Walter White and Discord Ted can't be sold, listed on the Bazaar or traded ("Not
// exchangeable"). Other Unique Breadlets can be traded and listed on the Bazaar but not sold from
// your inventory (isInventorySellable).
export const DISCORD_TED = "Discord Ted";
export const isUniqueBreadlet = (name: string) => {
  const baseName = name.replace(/^Shiny /, "");
  return baseName === "Ted" || baseName === "Walter White" || baseName === DISCORD_TED;
};

// Breadlets taken out of the game that players still own (Worker, Red Rex, the old Pixel Bag...).
// For now they can't be sold, listed on the Bazaar or traded. Putting one back in a pack or on the
// crafting table makes it tradable again.
const removedBreadletNames = new Set([
  "Actor", "Albino Crow", "Autumn Cat", "Bomb", "Brioche", "Burnt Toast", "Carmel", "Caveman", "Chef", "Chipmunk",
  "Crimson Octopus", "Crow", "Doctor", "Donut", "Gnome", "Golden UFO", "Lava Slime", "Mr. Frog", "Mr. Receipt", "Ninja",
  "Pixel Apple", "Pixel Aztec Coin", "Pixel Bomb", "Pixel Caramel", "Pixel Chick", "Pixel Constellation", "Pixel Crystal Ball",
  "Pixel Ember", "Pixel Fuego", "Pixel Glacier", "Pixel Ice Slime", "Pixel Lagoon", "Pixel Relic", "Pixel Sprinkle Bread",
  "Pixel Toast", "Pixel UFO", "Pixel Wizard", "Red Rex", "Shield", "Space Trooper", "Surgeon", "Worker",
]);
export const isRemovedBreadlet = (name: string) => {
  const baseName = name.replace(/^Shiny /, "");
  return removedBreadletNames.has(baseName)
    && !liveCapsules.some((capsule) => capsule.pool.some((reward) => reward.name === baseName))
    && !craftRecipeFor(baseName);
};

// Breadlets from the crafting table (crafting was removed). Players keep them and can still sell
// them for their crafted value, but they can't be traded or listed on the Bazaar.
export const isCraftedBreadlet = (name: string) => Boolean(craftRecipeFor(name.replace(/^Shiny /, "")));

// Can't be sold, listed or traded: Ted, Walter White and removed Breadlets.
export const isUnsellableBreadlet = (name: string) => isUniqueBreadlet(name) || isRemovedBreadlet(name);
// Can't be listed or traded: everything above plus formerly crafted Breadlets.
export const isUntradableBreadlet = (name: string) => isUnsellableBreadlet(name) || isCraftedBreadlet(name);
export const untradableReason = (name: string) =>
  isUniqueBreadlet(name) ? `${name} is Unique` : isCraftedBreadlet(name) ? `${name} was a crafted Breadlet` : `${name} was removed from the game`;

// Unique Breadlets can't be sold from your inventory for Tokens (only on the Bazaar or in trades).
export const isInventorySellable = (name: string, rarity: string) => rarity !== "Unique" && !isUnsellableBreadlet(name);

export const sellValueFor = (rarity: string) =>
  ({
    Common: 1,
    Uncommon: 2,
    Rare: 5,
    Epic: 25,
    Legendary: 75,
    Mythic: 300,
    Secret: 400,
    Unique: 500,
    Breadled: 1000,
  })[rarity] || 1;

export const materialNames = [
  "Gold",
  "Cloth",
  "Gem",
  "Sugar",
  "Flower",
  "Metal",
];

export const dismantleMaterialNames = materialNames.filter((material) => material !== "Gold" && material !== "Gem");

// Halved to slow inflation: the hourly claim was the biggest source of new Tokens.
// The hourly claim. It only gives Tokens now; "material" rewards (Gold, Gem) went with crafting.
export type WheelReward = { label: string; type: "tokens" | "material"; material?: string; amount: number; chance: number };
export const wheelRewards: WheelReward[] = [
  { label: "50 Tokens", type: "tokens", amount: 50, chance: 8 },
  { label: "100 Tokens", type: "tokens", amount: 100, chance: 14 },
  { label: "150 Tokens", type: "tokens", amount: 150, chance: 19 },
  { label: "200 Tokens", type: "tokens", amount: 200, chance: 21 },
  { label: "250 Tokens", type: "tokens", amount: 250, chance: 17 },
  { label: "300 Tokens", type: "tokens", amount: 300, chance: 11 },
  { label: "400 Tokens", type: "tokens", amount: 400, chance: 4 },
  { label: "500 Tokens", type: "tokens", amount: 500, chance: 2.5 },
  { label: "600 Tokens", type: "tokens", amount: 600, chance: 2.5 },
  { label: "750 Tokens", type: "tokens", amount: 750, chance: 1 },
];

export const materialFor = (name: string, rarity: string) =>
  rarity === "Mythic" || rarity === "Secret" || rarity === "Breadled"
    ? "Metal"
    : rarity === "Legendary"
      ? "Metal"
      : name.toLowerCase().includes("bread") ||
          name.toLowerCase().includes("toast") ||
          name.toLowerCase().includes("dough")
        ? "Sugar"
        : name.toLowerCase().includes("grenade") ||
            name.toLowerCase().includes("shuriken") ||
            name.toLowerCase().includes("blaster")
          ? "Metal"
          : name.toLowerCase().includes("crystal") ||
              name.toLowerCase().includes("glass")
            ? "Metal"
            : dismantleMaterialNames[name.length % dismantleMaterialNames.length];

export type MaterialBundle = Record<string, number>;

export const dismantleBundleFor = (name: string, rarity: string): MaterialBundle => {
  const primary = materialFor(name, rarity);
  const primaryIndex = dismantleMaterialNames.indexOf(primary);
  const secondary = dismantleMaterialNames[(primaryIndex + name.length + rarity.length) % dismantleMaterialNames.length];
  return {
    [primary]: 3,
    [secondary === primary ? dismantleMaterialNames[(primaryIndex + 1) % dismantleMaterialNames.length] : secondary]: 2,
  };
};

export const craftRecipes: { name: string; ingredients: MaterialBundle }[] = [
  { name: "Lion", ingredients: { Flower: 12, Sugar: 8 } },
  { name: "Yeti", ingredients: { Metal: 12, Cloth: 8 } },
  { name: "Sandwich", ingredients: { Cloth: 12, Flower: 8 } },
  { name: "Butterfly", ingredients: { Sugar: 12, Flower: 8 } },
  { name: "Blackbeard", ingredients: { Metal: 12, Cloth: 8 } },
  { name: "Sugar Glider", ingredients: { Sugar: 12, Cloth: 8 } },
  { name: "Tyrannosaurus Rex", ingredients: { Metal: 12, Flower: 8 } },
  { name: "Megalodon", ingredients: { Sugar: 12, Metal: 8 } },
  { name: "Megabot", ingredients: { Metal: 12, Flower: 8 } },
  { name: "King", ingredients: { Flower: 12, Cloth: 8 } },
  { name: "Phantom King", ingredients: { Gold: 10, Gem: 10 } },
  { name: "Rainbow Astro", ingredients: { Gold: 10, Gem: 10 } },
];

export const craftRecipeFor = (name: string) =>
  craftRecipes.find((recipe) => recipe.name === name);

export const craftedRarityFor = (name: string) =>
  name === "Rainbow Astro" || name === "Phantom King" ? "Mythic" : "Legendary";

// Crafted Breadlets only cost materials, so selling them at full rarity value printed Tokens.
// They sell for a tenth of normal (Legendary 15, Mythic 30).
export const CRAFTED_SELL_RATE = 0.1;
export const sellValueForBlook = (name: string, rarity: string) =>
  craftRecipeFor(name.replace(/^Shiny /, ""))
    ? Math.max(1, Math.floor(sellValueFor(rarity) * CRAFTED_SELL_RATE))
    : sellValueFor(rarity);

// The newest bag: first on the shelf with a rainbow glow in Ted's Shop.
export const NEW_BAG = "Retro Pack";
// What the shop shows right now: NEW_BAG unless the owner picked another bag (or none) in the
// Creator (lib/site-edits.ts applies it).
export const shopLook: { newBag: string | null } = { newBag: NEW_BAG };

export const liveCapsules: Capsule[] = [
  {
    // Newest bag (Dec 2026): first in the list so it's at the top of Ted's Shop, with a rainbow glow
    // (NEW_BAG). Every rarity from Common to Secret, and the Bread-Boy Color is the Breadled at 0.005%
    // like the other Breadleds. Checked by npm run test:packs.
    name: "Retro Pack",
    price: 25,
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.3, Secret: 0.01 },
    art: "/assets/bags/retro-pack-rework.svg",
    pool: rewards([
      ["Game Disc", "Common"],
      ["Mini Radio", "Common"],
      ["8 Ball", "Uncommon"],
      ["Joystick", "Uncommon"],
      ["Walkie Talkie", "Uncommon"],
      ["Console Controller", "Rare"],
      ["Retro TV", "Rare"],
      ["Blook a Sketch", "Epic"],
      ["Pocket Pet", "Legendary"],
      ["Bread-Boy", "Mythic"],
      ["Claw Machine", "Secret"],
      ["Bread-Boy Color", "Breadled"],
    ], {
      "Game Disc": "/assets/breadlets/retro-pack/game-disc.webp",
      "Mini Radio": "/assets/breadlets/retro-pack/mini-radio.svg",
      "8 Ball": "/assets/breadlets/retro-pack/8-ball.svg",
      "Joystick": "/assets/breadlets/retro-pack/joystick.webp",
      "Walkie Talkie": "/assets/breadlets/retro-pack/walkie-talkie.svg",
      "Console Controller": "/assets/breadlets/retro-pack/console-controller.svg",
      "Retro TV": "/assets/breadlets/retro-pack/retro-tv.webp",
      "Blook a Sketch": "/assets/breadlets/retro-pack/blook-a-sketch.webp",
      "Pocket Pet": "/assets/breadlets/retro-pack/pocket-pet.webp",
      "Bread-Boy": "/assets/breadlets/retro-pack/bread-boy.webp",
      "Claw Machine": "/assets/breadlets/retro-pack/claw-machine.svg",
      "Bread-Boy Color": "/assets/breadlets/retro-pack/bread-boy-color.svg",
    }, { "Bread-Boy Color": 0.005 }),
  },
  {
    name: "Inventions Bag",
    price: 25,
    // Average resale was above the price (open-and-sell printed tokens); now ~17.
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.21 },
    art: "/assets/bags/inventions-bag-rework.svg",
    pool: rewards([
      ["Wheel", "Common"],
      ["Magnifying Glass", "Common"],
      ["Letter", "Uncommon"],
      ["Gears", "Rare"],
      ["Antibiotics", "Epic"],
      ["Light Bulb", "Epic"],
      ["Leonardo da Vinci", "Legendary"],
      ["Bitcoin", "Mythic"],
    ], {
      "Magnifying Glass": "/assets/breadlets/inventions-bag/magnifying-glass.webp",
    }),
  },
  {
    name: "Space Bag",
    price: 25,
    // Secret odds run 0.01% (smallest pack) to 0.09% (biggest pack) by pool size.
    // Epic at 11% (it was 13%) to make room for the bonus garden seed (PACK_SEED_VALUE).
    rarityChances: { Epic: 11, Mythic: 0.3, Secret: 0.04 },
    art: "/assets/bags/space-bag-rework.svg",
    pool: rewards([
      ["Mars", "Common"],
      ["Earth", "Uncommon"],
      ["Globe", "Uncommon"],
      ["Star", "Rare"],
      ["Space Goo", "Uncommon"],
      ["Consolation", "Uncommon"],
      ["Sun", "Rare"],
      ["Eclipse", "Epic"],
      ["Astronaut", "Mythic"],
      ["Alien", "Secret"],
      ["Star Ship", "Breadled"],
    ], {
      Earth: "/assets/breadlets/space-bag/earth.svg",
      Globe: "/assets/breadlets/space-bag/globe.svg",
      Sun: "/assets/breadlets/space-bag/sun.svg",
      Eclipse: "/assets/breadlets/space-bag/eclipse.svg",
      Alien: "/assets/breadlets/space-bag/alien.svg",
      Astronaut: "/assets/breadlets/space-bag/astronaut.svg",
    }, { "Star Ship": 0.005 }),
  },
  {
    name: "Lost and Found Bag",
    price: 25,
    // Legendary (the Tablet) at 5% (it was ~5.9%) to make room for the bonus garden seed.
    rarityChances: { Legendary: 5 },
    art: "/assets/bags/lost-and-found-bag-rework.svg",
    pool: rewards([
      ["Car Keys", "Common"],
      ["Hand Mirror", "Common"],
      ["Coffee Mug", "Common"],
      ["Wallet", "Uncommon"],
      ["Hat", "Uncommon"],
      ["Book", "Rare"],
      ["Tablet", "Legendary"],
      ["Button", "Mythic"],
      ["Lost and Found Box", "Breadled"],
    ], { "Coffee Mug": "/assets/breadlets/lost-and-found-bag/coffee-mug.svg" }, { "Lost and Found Box": 0.003 }),
  },
  {
    name: "Food Bag",
    price: 25,
    // Average resale was above the price (open-and-sell printed tokens); now ~17.
    rarityChances: { Epic: 6, Legendary: 1.5, Secret: 0.06 },
    art: "/assets/food-bag-2.svg",
    pool: rewards([
      ["Rock", "Common"],
      ["Apple", "Common"],
      ["Potato", "Common"],
      ["Fries", "Uncommon"],
      ["Egg", "Uncommon"],
      ["Carrot", "Uncommon"],
      ["Candy Corn", "Rare"],
      ["Avocado", "Common"],
      ["Caramel", "Epic"],
      ["Sprinkle Bread", "Epic"],
      ["Pepper", "Rare"],
      ["Ice Cream", "Legendary"],
      ["Ghost Pepper", "Mythic"],
      ["Pickle", "Secret"],
    ], {
      Pepper: "/assets/breadlets/food-bag/pepper.webp",
      "Ghost Pepper": "/assets/breadlets/food-bag/ghost-pepper.webp",
    }),
  },
  {
    name: "Artifact Bag",
    price: 25,
    // Average resale was above the price (open-and-sell printed tokens); now ~17.
    rarityChances: { Epic: 6, Legendary: 1.5, Secret: 0.01 },
    art: "/assets/bags/artifact-bag-rework.svg",
    pool: rewards([
      ["Aztec Coin", "Common"],
      ["Clay Vase", "Common"],
      ["Map", "Uncommon"],
      ["Crystal Ball", "Rare"],
      ["Necklace", "Epic"],
      ["Stone Tablet", "Legendary"],
      ["Treasure Chest", "Mythic"],
      ["Timeglass", "Secret"],
    ], {
      "Clay Vase": "/assets/breadlets/artifact-bag/clay-vase-2.svg",
      "Treasure Chest": "/assets/breadlets/artifact-bag/treasure-chest.svg",
    }),
  },
  {
    name: "Combat Bag",
    price: 25,
    // Average resale was above the price (open-and-sell printed tokens); now ~17.
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.25 },
    art: "/assets/bags/combat-bag-rework.svg",
    pool: rewards([
      ["Olive Grenade", "Common"],
      ["The Bomb", "Uncommon"],
      ["Golden Grenade", "Rare"],
      ["Sword", "Rare"],
      ["Shuriken", "Uncommon"],
      ["Tank", "Epic"],
      ["Spartan", "Legendary"],
      ["Golden Shuriken", "Mythic"],
      ["Diamond Sword", "Breadled"],
    ]),
  },
  {
    // Was the BlookTuber Bag. Blook Master, Waymore, Turtwix, Blooket Life and Lagoon became Silver
    // Play Button, Green Screen, YouTube Logo, Camera and Microphone (migration 0079).
    name: "YouTube Bag",
    price: 25,
    // Average resale was above the price (open-and-sell printed tokens); now ~17.
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.32, Secret: 0.05 },
    art: "/assets/bags/youtube-bag-rework.svg",
    pool: rewards([
      ["Bread Blook", "Mythic"],
      ["Camera", "Uncommon"],
      ["Blooket Gods", "Common"],
      ["Fasty Jay", "Epic"],
      ["Microphone", "Rare"],
      ["Green Screen", "Epic"],
      ["Twisted Bread", "Uncommon"],
      ["SRN", "Uncommon"],
      ["Silver Play Button", "Legendary"],
      ["YouTube Logo", "Rare"],
      ["Green Astronaut", "Uncommon"],
      ["Gold Play Button", "Secret"],
    ], {
      "Twisted Bread": "/assets/breadlets/youtube-bag/twisted-bread.png",
      SRN: "/assets/breadlets/youtube-bag/srn.png",
      "Silver Play Button": "/assets/breadlets/youtube-bag/silver-play-button.svg",
      "YouTube Logo": "/assets/breadlets/youtube-bag/youtube-logo.svg",
      "Green Astronaut": "/assets/breadlets/youtube-bag/green-astronaut.png",
      Camera: "/assets/breadlets/youtube-bag/camera.svg",
      Microphone: "/assets/breadlets/youtube-bag/microphone.svg",
      "Green Screen": "/assets/breadlets/youtube-bag/green-screen.svg",
      "Gold Play Button": "/assets/breadlets/youtube-bag/gold-play-button.svg",
    }),
  },
  {
    name: "Bread Bag",
    price: 30,
    art: "/assets/bags/bread-bag-rework.svg",
    pool: rewards([
      ["Sour Dough", "Common"],
      ["Toaster", "Rare"],
      ["Golden Toaster", "Breadled"],
      ["Croissant", "Common"],
      ["Cinnamon Roll", "Uncommon"],
      ["Robo Bread", "Epic"],
      ["Slime Bread", "Rare"],
      ["Gold Bread", "Legendary"],
      ["Holy Bread", "Mythic"],
    ], {
      "Sour Dough": "/assets/breadlets/bread-bag/sour-dough.svg",
      Toaster: "/assets/breadlets/bread-bag/toaster.svg",
      Croissant: "/assets/breadlets/bread-bag/croissant.svg",
      "Cinnamon Roll": "/assets/breadlets/bread-bag/cinnamon-roll.webp",
      "Robo Bread": "/assets/breadlets/bread-bag/robo-bread.svg",
      "Slime Bread": "/assets/breadlets/bread-bag/slime-bread.svg",
      "Gold Bread": "/assets/breadlets/bread-bag/gold-bread.svg",
      "Holy Bread": "/assets/breadlets/bread-bag/holy-bread.webp",
      "Golden Toaster": "/assets/breadlets/bread-bag/golden-toaster.svg",
    },
    // Fixed odds keep the average resale value (~16) well under the price, so opening
    // and reselling Bread Bags can't print tokens.
    {
      "Sour Dough": 24,
      Croissant: 24,
      "Cinnamon Roll": 25.246,
      Toaster: 9,
      "Slime Bread": 9,
      "Robo Bread": 7,
      "Gold Bread": 1.5,
      "Holy Bread": 0.25,
      "Golden Toaster": 0.004,
    }),
  },
  {
    // The one pack that pays out more than it costs on average (~26.7 resale on 25), so opening
    // and selling is a small profit. No Breadled yet.
    name: "Candy Bag",
    price: 25,
    // Average resale was ~27 (above the price, so open-and-sell made Tokens); now ~17 like the others.
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.3, Secret: 0.09 },
    art: "/assets/bags/candy-bag-rework.svg",
    pool: rewards([
      ["Lollipop", "Common"],
      ["Gumdrop", "Common"],
      ["Gummy Bear", "Common"],
      ["Red Sour Gummy", "Uncommon"],
      ["Green Sour Gummy", "Uncommon"],
      ["Chocolate Coin", "Uncommon"],
      ["Blue Sour Gummy", "Rare"],
      ["Chocolate Kiss", "Epic"],
      ["Marshmallow Bunny", "Legendary"],
      ["King Candy", "Mythic"],
      ["Golden Ticket", "Secret"],
      ["Rainbow Sour Gummy", "Breadled"],
    ], {
      Lollipop: "/assets/breadlets/candy-bag/lollipop.svg",
      Gumdrop: "/assets/breadlets/candy-bag/gumdrop.svg",
      "Gummy Bear": "/assets/breadlets/candy-bag/gummy-bear.svg",
      "Red Sour Gummy": "/assets/breadlets/candy-bag/red-sour-gummy.webp",
      "Green Sour Gummy": "/assets/breadlets/candy-bag/green-sour-gummy.webp",
      "Chocolate Coin": "/assets/breadlets/candy-bag/chocolate-coin.svg",
      "Blue Sour Gummy": "/assets/breadlets/candy-bag/blue-sour-gummy.png",
      "Rainbow Sour Gummy": "/assets/breadlets/candy-bag/rainbow-sour-gummy.gif",
      "Chocolate Kiss": "/assets/breadlets/candy-bag/chocolate-kiss.svg",
      "Marshmallow Bunny": "/assets/breadlets/candy-bag/marshmallow-bunny.webp",
      "King Candy": "/assets/breadlets/candy-bag/king-candy.svg",
      "Golden Ticket": "/assets/breadlets/candy-bag/golden-ticket.svg",
    }),
  },
  {
    // Same tier odds as the Candy Bag, so opening and selling everything loses Tokens on
    // average (npm run test:packs). The Toxic Dragon is the Breadled, fixed at 0.005% like the
    // other Breadled dragons.
    name: "Toxic Bag",
    price: 25,
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.3, Secret: 0.09 },
    art: "/assets/bags/toxic-bag-rework.svg",
    pool: rewards([
      ["Toxic Mushroom", "Common"],
      ["Hazard Symbol", "Common"],
      ["Ooze Slime", "Common"],
      ["Radioactive Rat", "Uncommon"],
      ["Power Plant", "Uncommon"],
      ["Radioactive Spider", "Rare"],
      ["Uranium", "Rare"],
      ["Mutated Cat", "Epic"],
      ["Ooze Goblin", "Epic"],
      ["Ooze Scientist", "Legendary"],
      ["Hazmat Ted", "Mythic"],
      ["Corrupted Breadlet", "Secret"],
      ["Toxic Dragon", "Breadled"],
    ], {
      "Toxic Mushroom": "/assets/breadlets/toxic-bag/toxic-mushroom.webp",
      "Hazard Symbol": "/assets/breadlets/toxic-bag/hazard-symbol.webp",
      "Ooze Slime": "/assets/breadlets/toxic-bag/ooze-slime.webp",
      "Radioactive Rat": "/assets/breadlets/toxic-bag/radioactive-rat.webp",
      "Power Plant": "/assets/breadlets/toxic-bag/power-plant.svg",
      "Radioactive Spider": "/assets/breadlets/toxic-bag/radioactive-spider.webp",
      Uranium: "/assets/breadlets/toxic-bag/uranium.svg",
      "Mutated Cat": "/assets/breadlets/toxic-bag/mutated-cat.webp",
      "Ooze Goblin": "/assets/breadlets/toxic-bag/ooze-goblin.webp",
      "Ooze Scientist": "/assets/breadlets/toxic-bag/ooze-scientist.svg",
      "Hazmat Ted": "/assets/breadlets/toxic-bag/hazmat-ted.svg",
      "Corrupted Breadlet": "/assets/breadlets/toxic-bag/corrupted-breadlet.webp",
      "Toxic Dragon": "/assets/breadlets/toxic-bag/toxic-dragon.webp",
    }, { "Toxic Dragon": 0.005 }),
  },
  {
    // Shows in the shop now, opens December 1 (seasonalPackOpensAt in market-stock.ts).
    // One cookie is in the pool each day: Chocolate Candy -> Sugar -> Macadamia Nut -> Gingerbread.
    name: "Winter Bag",
    price: 25,
    seasonal: true,
    // Same tiers as the other packs, so the average resale (~17) stays under the price.
    // Mythic fixed at 0.3%: by pool size alone this big bag would give Frozen Ted 0.7%.
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.3, Secret: 0.09 },
    art: "/assets/bags/winter-bag-rework.svg",
    pool: dailyRotation(rewards([
      ["Snowball", "Common"],
      ["Mitten", "Common"],
      ["Winter Hat", "Common"],
      ["Christmas Candy", "Common"],
      ["Santa Hat", "Uncommon"],
      ["Ornament", "Uncommon"],
      ["Chimney", "Uncommon"],
      ["Snowman", "Uncommon"],
      ["Stocking", "Rare"],
      ["Snow Globe", "Rare"],
      ["Chocolate Candy Cookie", "Rare"],
      ["Sugar Cookie", "Rare"],
      ["Macadamia Nut Cookie", "Rare"],
      ["Gingerbread Cookie", "Rare"],
      ["Present", "Epic"],
      ["Fireplace", "Epic"],
      ["Igloo", "Epic"],
      ["Festive Breadlet", "Legendary"],
      ["Minti's Holiday Edition", "Legendary"],
      ["Frozen Ted", "Mythic"],
      ["Reindeer", "Secret"],
      ["Christmas Tree Dragon", "Breadled"],
    ], {}, { "Christmas Tree Dragon": 0.005 }), ["Chocolate Candy Cookie", "Sugar Cookie", "Macadamia Nut Cookie", "Gingerbread Cookie"]),
  },
  {
    // Shows in the shop now, opens November 1 (seasonalPackOpensAt in market-stock.ts).
    // More Breadlets are coming to this pack.
    name: "Backyard Bag",
    price: 25,
    // Same tier odds as the Toxic Bag (no Secret). The Queen Bee is the Breadled, 0.005% like the
    // other Breadleds. Checked by npm run test:packs.
    rarityChances: { Epic: 6, Legendary: 1.5, Mythic: 0.3 },
    art: "/assets/bags/backyard-bag-rework.svg",
    pool: rewards([
      ["Chalk", "Common"],
      ["Shovel", "Common"],
      ["Trowel", "Common"],
      ["Frisbee", "Uncommon"],
      ["Sand Pit", "Uncommon"],
      ["Pool", "Uncommon"],
      ["Cactus", "Rare"],
      ["Bee Hive", "Rare"],
      ["Sunflower", "Epic"],
      ["Firefly", "Legendary"],
      ["Garden Gnome", "Mythic"],
      ["Queen Bee", "Breadled"],
    ], {
      Chalk: "/assets/breadlets/backyard-bag/chalk.webp",
      Shovel: "/assets/breadlets/backyard-bag/shovel.webp",
      Trowel: "/assets/breadlets/backyard-bag/trowel.webp",
      Frisbee: "/assets/breadlets/backyard-bag/frisbee.webp",
      "Sand Pit": "/assets/breadlets/backyard-bag/sand-pit.webp",
      Pool: "/assets/breadlets/backyard-bag/pool.webp",
      Cactus: "/assets/breadlets/backyard-bag/cactus.webp",
      "Bee Hive": "/assets/breadlets/backyard-bag/bee-hive.webp",
      Sunflower: "/assets/breadlets/backyard-bag/sunflower.webp",
      Firefly: "/assets/breadlets/backyard-bag/firefly.webp",
      "Garden Gnome": "/assets/breadlets/backyard-bag/garden-gnome.webp",
      "Queen Bee": "/assets/breadlets/backyard-bag/queen-bee.webp",
    }, { "Queen Bee": 0.005 }),
  },
];

export const legacyCapsules: Capsule[] = [
  // Not a real bag: the Refer a Friend reward (lib/referral-signup.ts), for 25 sign-ups with your code.
  {
    name: "Refer a Friend",
    price: 0,
    art: "/assets/breadlets/referral/breadlet-logo.svg",
    retired: true,
    seasonal: true,
    pool: rewards([["Breadlet Logo", "Unique"]], { "Breadlet Logo": "/assets/breadlets/referral/breadlet-logo.svg" }),
  },
  // Not a real bag: the Breadlet Casino prizes (lib/casino-event.ts), won on the leaderboard.
  {
    name: "Breadlet Casino",
    price: 0,
    art: "/assets/breadlets/casino/dice.svg",
    retired: true,
    seasonal: true,
    pool: rewards([
      ["Slot Machine", "Unique"],
      ["Dice", "Unique"],
      ["Red Chip", "Unique"],
      ["Black Chip", "Unique"],
    ], {
      "Slot Machine": "/assets/breadlets/casino/slot-machine.svg",
      Dice: "/assets/breadlets/casino/dice.svg",
      "Red Chip": "/assets/breadlets/casino/red-chip.svg",
      "Black Chip": "/assets/breadlets/casino/black-chip.svg",
    }),
  },
  // Not a real bag: the Breadlet Goes Mining prizes (lib/mining-event.ts), won on the leaderboard.
  {
    name: "Breadlet Goes Mining",
    price: 0,
    art: "/assets/events/mining/gold-chunk.svg",
    retired: true,
    seasonal: true,
    pool: rewards([
      ["Gold Coin", "Unique"],
      ["Silver Coin", "Unique"],
      ["Pickaxe", "Unique"],
    ], {
      "Gold Coin": "/assets/breadlets/mining/gold-coin-2.svg",
      "Silver Coin": "/assets/breadlets/mining/silver-coin-2.svg",
      Pickaxe: "/assets/breadlets/mining/pickaxe.svg",
    }),
  },
  {
    name: "Fall Bag",
    price: 25,
    seasonal: true,
    // Retired after fall 2026. Kept whole (Breadlets, art and odds) so it can come back next fall:
    // move it back into liveCapsules and set its date in seasonalPackOpensAt (lib/market-stock.ts).
    retired: true,
    // Same tier odds as the Winter Bag (no Epic yet).
    rarityChances: { Epic: 6, Legendary: 1.5, Secret: 0.01 },
    art: "/assets/fall-bag-2.svg",
    pool: rewards([
      ["Pumpkin", "Common"],
      ["Chai Tea", "Common"],
      ["Cherry Pie", "Uncommon"],
      ["Pumpkin Pie", "Uncommon"],
      ["Corn", "Rare"],
      ["Cooked Turkey", "Legendary"],
      ["Caramel Apple", "Secret"],
      ["Pilgrim Ted", "Secret"],
      ["Tanuki", "Breadled"],
      ["Autumn Kitsune", "Breadled"],
    ], {
      "Pilgrim Ted": "/assets/breadlets/fall-bag/pilgrim-ted.webp",
      "Autumn Kitsune": "/assets/breadlets/fall-bag/autumn-kitsune.webp",
    // 5 times as likely as the other Breadlet of the same rarity: Pilgrim Ted 0.05% (Caramel Apple
    // 0.01%), Autumn Kitsune 0.025% (Tanuki 0.005%).
    }, { Tanuki: 0.005, "Pilgrim Ted": 0.05, "Autumn Kitsune": 0.025 }),
  },
  // Not a real bag: the Breadlets bought with leaves in the Fall Fiesta (lib/fall-fiesta.ts).
  {
    name: "Fall Fiesta",
    price: 0,
    art: "/assets/breadlets/fall-fiesta/fall-leaf.webp",
    retired: true,
    seasonal: true,
    pool: rewards([
      ["Acorn", "Unique"],
      ["Pilgrim Hat", "Unique"],
      ["Fall Leaf", "Unique"],
      ["Pumpkin Dragon", "Unique"],
    ]),
  },
  {
    name: "Legacy Bread Bag",
    price: 25,
    art: "/assets/Bread bag.svg",
    retired: true,
    pool: rewards([
      ["Sour Dough", "Common"],
      ["Burnt Toast", "Common"],
      ["Brioche", "Common"],
      ["Donut", "Uncommon"],
      ["Cinnamon Roll", "Uncommon"],
      ["Holy Bread", "Mythic"],
    ]),
  },
  {
    name: "Pixel Bag",
    price: 25,
    art: "/assets/right sized pixel bag.png",
    retired: true,
    pool: rewards([
      ["Pixel Apple", "Common"],
      ["Pixel Caramel", "Common"],
      ["Pixel Crystal Ball", "Uncommon"],
      ["Pixel Bomb", "Rare"],
      ["Pixel Constellation", "Rare"],
      ["Pixel Aztec Coin", "Epic"],
      ["Pixel Lagoon", "Legendary"],
      ["Pixel Sprinkle Bread", "Mythic"],
    ]),
  },
  {
    name: "Human Bag",
    price: 25,
    art: "/assets/human bag.svg",
    retired: true,
    pool: rewards([
      ["Worker", "Common"],
      ["Chef", "Uncommon"],
      ["Doctor", "Rare"],
      ["Ninja", "Epic"],
      ["Actor", "Legendary"],
      ["Caveman", "Mythic"],
    ]),
  },
  {
    name: "Remix Bag",
    price: 25,
    art: "/assets/remix bag.svg",
    retired: true,
    pool: rewards([
      ["Red Rex", "Breadled"],
      ["Albino Crow", "Uncommon"],
      ["Mr. Frog", "Uncommon"],
      ["Crimson Octopus", "Mythic"],
      ["Lava Slime", "Rare"],
      ["Burnt Toast", "Common"],
    ]),
  },
];

// Luck Potion (replaces Power Hour): any player can buy one for 10,000 Tokens and it gives everyone
// up to 3x luck on Goodybags for 3 hours (buying more adds time). When it ends is kept on the server
// (migration 0125, app/api/luck-potion); the server passes `boosted` when it rolls, so it can't be faked.
export const LUCK_POTION_LUCK = 3;
export const LUCK_POTION_PRICE = 10000;
export const LUCK_POTION_HOURS = 3;
export const luckPotionLive = (endsAt: string | number | null | undefined, now = Date.now()) => Boolean(endsAt) && new Date(endsAt as string | number).getTime() > now;
// Opening a bag and selling what's inside must always lose Tokens on average, or players farm
// it (the Candy Bag paid back ~27 for 25, Lost and Found paid ~34 with boosted luck). A bag's average
// resale has to stay under this share of its price; tests/pack-economy.test.cjs checks every bag on
// every day (with and without a Luck Potion) and fails the build if one doesn't, and the server refuses
// to open a bag that breaks it (packIsSafe in gameplay-actions).
export const MAX_PACK_RESALE_RATE = 0.9;
const resaleOf = (reward: Reward) => sellValueForBlook(reward.name, reward.rarity);

// Garden seeds from Goodybags. Every paid bag has a 1 in 8 chance of a bonus seed (it goes to your
// garden's seed pouch). Then a second roll: most are Carrots or Potatoes, and only 4% are one of the
// good seeds. value: the Tokens the seed is worth on average once grown and sold (the crop's
// payout in lib/fields.ts x the average crop size, 1.067; peppers keep fruiting, so they count as 10
// picks). tests/pack-economy.test.cjs checks these match lib/fields.ts. The seed's value counts
// toward the bag's payback, so bags still can't be farmed.
export const PACK_SEED_CHANCE = 1 / 8;
export const AVERAGE_CROP_SIZE = 0.6 + 1.4 / 3;
export const PEPPER_PICKS_COUNTED = 10;
export const PACK_SEEDS: { name: string; weight: number; payout: number; picks: number; rarity: string }[] = [
  { name: "Carrot", weight: 88, payout: 12, picks: 1, rarity: "Common" },
  { name: "Potato", weight: 8, payout: 55, picks: 1, rarity: "Uncommon" },
  // The good ones (4%).
  { name: "Pumpkin", weight: 2.5, payout: 120, picks: 1, rarity: "Rare" },
  { name: "Avocado", weight: 0.7, payout: 210, picks: 1, rarity: "Epic" },
  { name: "Pepper", weight: 0.5, payout: 33, picks: PEPPER_PICKS_COUNTED, rarity: "Epic" },
  { name: "Ghost Pepper", weight: 0.2, payout: 74, picks: PEPPER_PICKS_COUNTED, rarity: "Legendary" },
  { name: "Pumpkin Dragon", weight: 0.1, payout: 420, picks: 1, rarity: "Mythic" },
];
const seedWeightTotal = PACK_SEEDS.reduce((sum, seed) => sum + seed.weight, 0);
// What the bonus seed adds to one bag on average, in Tokens.
export const PACK_SEED_VALUE = PACK_SEED_CHANCE * PACK_SEEDS.reduce((sum, seed) => sum + (seed.weight / seedWeightTotal) * seed.payout * seed.picks * AVERAGE_CROP_SIZE, 0);
// Rolls a bag's bonus seed: null (7 in 8), or the seed's name.
export const rollPackSeed = (random: () => number) => {
  if (random() >= PACK_SEED_CHANCE) return null;
  let roll = random() * seedWeightTotal;
  return (PACK_SEEDS.find((seed) => (roll -= seed.weight) < 0) || PACK_SEEDS[0]).name;
};
const seedValueFor = (capsule: Capsule) => (capsule.price > 0 ? PACK_SEED_VALUE : 0);

// Legendary and rarer Breadlets are up to 3x as likely; everything else shrinks so the odds still add
// up. The boost is smaller for bags where 3x would push the average resale past the safe limit.
const luckyRarity = (rarity: string) => rarityOrder.indexOf(rarity) >= rarityOrder.indexOf("Legendary");
export const luckPotionLuckFor = (capsule: Capsule, date = new Date()) => {
  let plain = 0, plainValue = 0, lucky = 0, luckyValue = 0;
  for (const item of capsule.pool) {
    const chance = chanceFor(capsule, item, date);
    if (luckyRarity(item.rarity)) { lucky += chance; luckyValue += chance * resaleOf(item); }
    else { plain += chance; plainValue += chance * resaleOf(item); }
  }
  // The bonus seed's value takes up some of the room, so the boost is a bit smaller than before.
  const cap = capsule.price * MAX_PACK_RESALE_RATE * 0.97 - seedValueFor(capsule);
  // Average resale with boost k is (plainValue + k * luckyValue) / (plain + k * lucky); solve for the cap.
  const room = luckyValue - cap * lucky;
  if (!lucky || room <= 0) return LUCK_POTION_LUCK;
  const k = (cap * plain - plainValue) / room;
  return Math.max(1, Math.min(LUCK_POTION_LUCK, k));
};
// boosted: a Luck Potion is going.
export const luckyChanceFor = (capsule: Capsule, reward: Reward, date = new Date(), boosted = false) => {
  const chance = chanceFor(capsule, reward, date);
  if (!chance || !boosted) return chance;
  const luck = luckPotionLuckFor(capsule, date);
  const total = capsule.pool.reduce((sum, item) => sum + chanceFor(capsule, item, date), 0);
  const boostedTotal = capsule.pool.reduce((sum, item) => sum + chanceFor(capsule, item, date) * (luckyRarity(item.rarity) ? luck : 1), 0);
  return boostedTotal ? (chance * (luckyRarity(reward.rarity) ? luck : 1) * total) / boostedTotal : chance;
};

// What a bag pays back on average if you sell everything in it, with the odds the server really uses.
export const packResaleFor = (capsule: Capsule, date = new Date(), boosted = false) => {
  const total = capsule.pool.reduce((sum, item) => sum + luckyChanceFor(capsule, item, date, boosted), 0);
  return total ? capsule.pool.reduce((sum, item) => sum + luckyChanceFor(capsule, item, date, boosted) * resaleOf(item), 0) / total : 0;
};
// Breadlet resale plus the bonus seed's value.
export const packPaybackFor = (capsule: Capsule, date = new Date(), boosted = false) => packResaleFor(capsule, date, boosted) + seedValueFor(capsule);
// Checked with and without a Luck Potion, so a bag is only open if it's safe either way.
export const packIsSafe = (capsule: Capsule, date = new Date()) => capsule.price <= 0 || Math.max(packPaybackFor(capsule, date, false), packPaybackFor(capsule, date, true)) < capsule.price * MAX_PACK_RESALE_RATE;
