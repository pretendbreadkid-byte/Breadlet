// Breadlet Goes Mining: an event with a points leaderboard. Every hour there's a mining rush
// (5 minutes, starting at half past): silver chunks (1 point) and rarer gold chunks (5 points)
// drop on the screen and you click them to mine them. The server caps gold at GOLD_PER_RUSH per
// rush, so a faked click can't earn more (app/api/events/mining, migration 0118). When the event ends the top players win:
// top 3 the Gold Coin, top 30 the Silver Coin, top 100 the Pickaxe and top 500 the Miner badge
// (a higher place gets every prize below it too).

export const MINING_STARTS_AT = Date.parse("2026-11-30T00:00:00Z");
// Ends at midnight Central on Sunday, December 14.
export const MINING_ENDS_AT = Date.parse("2026-12-15T06:00:00Z");
// The Event tab keeps showing the final leaderboard for a week after it ends.
export const MINING_SHOWN_UNTIL = MINING_ENDS_AT + 7 * 24 * 3600000;

export const RUSH_OFFSET_MINUTES = 30;
export const RUSH_MINUTES = 5;
export const CHUNKS_PER_RUSH = 15;
export const GOLD_CHANCE = 0.2;
// At most this many gold chunks count per player per rush (any more count as silver).
export const GOLD_PER_RUSH = 3;
// Admin abuse (app/components/admin-events.tsx): a Gold Rush lasts this long and every chunk is gold.
export const GOLD_RUSH_SECONDS = 60;
export const GOLD_POINTS = 5;
export const SILVER_POINTS = 1;

export const MINING_ART = {
  logo: "/assets/events/mining/logo.svg",
  gold: "/assets/events/mining/gold-chunk.svg",
  silver: "/assets/events/mining/silver-chunk.svg",
  badge: "/assets/badges/miner.svg",
};

export const MINING_BADGE = "Miner";
export const MINING_PRIZES = [
  { name: "Gold Coin", top: 3, art: "/assets/breadlets/mining/gold-coin-2.svg" },
  { name: "Silver Coin", top: 30, art: "/assets/breadlets/mining/silver-coin-2.svg" },
  { name: "Pickaxe", top: 100, art: "/assets/breadlets/mining/pickaxe.svg" },
] as const;
export const BADGE_TOP = 500;

const HOUR = 3600000;
// The rush for the hour `now` is in: when it starts and ends, whether it's on, and the next one.
export const rushAt = (now: number) => {
  const hour = Math.floor(now / HOUR) * HOUR;
  const startsAt = hour + RUSH_OFFSET_MINUTES * 60000;
  const endsAt = startsAt + RUSH_MINUTES * 60000;
  const live = now >= startsAt && now < endsAt && miningRunning(now);
  return { startsAt, endsAt, live, nextAt: now < startsAt ? startsAt : startsAt + HOUR };
};
export const miningRunning = (now = Date.now()) => now >= MINING_STARTS_AT && now < MINING_ENDS_AT;
export const miningOver = (now = Date.now()) => now >= MINING_ENDS_AT;
export const miningShown = (now = Date.now()) => now >= MINING_STARTS_AT && now < MINING_SHOWN_UNTIL;

// The prizes for a final place (1 = first).
export const prizesFor = (rank: number) => [
  ...MINING_PRIZES.filter((prize) => rank <= prize.top).map((prize) => prize.name as string),
  ...(rank <= BADGE_TOP ? [MINING_BADGE] : []),
];
