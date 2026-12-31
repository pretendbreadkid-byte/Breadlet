// Breadlet Casino: a Coin Flip event. Once every hour (on the hour, UTC) each player claims
// HOURLY_CHIPS Lucky Chips (migration 0129, app/api/events/casino), and until the event ends every
// coin flip (app/api/games) is played with Lucky Chips instead of Tokens. The most Lucky Chips when
// the event ends wins: top 10 the Slot Machine, top 25 the Dice, top 50 the Red Chip and Black Chip,
// top 100 the Casino badge (a higher place gets every prize below it too).
// (It started on Dec 18 with an hourly dice roll; that was swapped for the claim in v1.8.)

export const CASINO_STARTS_AT = Date.parse("2026-12-18T00:00:00Z");
// Ends at midnight Central at the end of December 30, 2026 (moved up from New Year's Eve in v3.1).
// The first time anyone opens the Event tab after that, the prizes are handed out.
export const CASINO_ENDS_AT = Date.parse("2026-12-31T06:00:00Z");
// The Event tab keeps showing the final leaderboard for a week after it ends.
export const CASINO_SHOWN_UNTIL = CASINO_ENDS_AT + 7 * 24 * 3600000;

export const HOURLY_CHIPS = 50;
// Chip Rain: an admin abuse (app/components/admin-events.tsx, migration 0130). Chips fall for
// CHIP_RAIN_SECONDS; each catch is worth CHIP_RAIN_VALUE Lucky Chips, up to CHIP_RAIN_MAX catches.
export const CHIP_RAIN_SECONDS = 45;
export const CHIP_RAIN_VALUE = 10;
export const CHIP_RAIN_MAX = 10;
export const CHIP_NAME = "Lucky Chips";

export const CASINO_ART = {
  logo: "/assets/events/casino/logo.svg",
  chips: "/assets/events/casino/chips.svg",
  dice: "/assets/breadlets/casino/dice.svg",
  badge: "/assets/badges/casino.svg",
};

export const CASINO_BADGE = "Casino";
// Best prize first.
export const CASINO_PRIZES = [
  { name: "Slot Machine", top: 10, art: "/assets/breadlets/casino/slot-machine.svg" },
  { name: "Dice", top: 25, art: "/assets/breadlets/casino/dice.svg" },
  { name: "Red Chip", top: 50, art: "/assets/breadlets/casino/red-chip.svg" },
  { name: "Black Chip", top: 50, art: "/assets/breadlets/casino/black-chip.svg" },
] as const;
export const CASINO_BADGE_TOP = 100;

const HOUR = 3600000;
// The hour a claim counts for, and when the next claim unlocks.
export const rollHourOf = (now: number) => Math.floor(now / HOUR) * HOUR;
export const nextRollAt = (now: number) => rollHourOf(now) + HOUR;

export const casinoRunning = (now = Date.now()) => now >= CASINO_STARTS_AT && now < CASINO_ENDS_AT;
export const casinoOver = (now = Date.now()) => now >= CASINO_ENDS_AT;
export const casinoShown = (now = Date.now()) => now >= CASINO_STARTS_AT && now < CASINO_SHOWN_UNTIL;

// The prizes for a final place (1 = first).
export const casinoPrizesFor = (rank: number) => [
  ...CASINO_PRIZES.filter((prize) => rank <= prize.top).map((prize) => prize.name as string),
  ...(rank <= CASINO_BADGE_TOP ? [CASINO_BADGE] : []),
];
