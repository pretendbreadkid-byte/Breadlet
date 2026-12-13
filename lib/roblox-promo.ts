import { PACK_SEEDS } from './gameplay-catalog';

// Gardens Reborn on Roblox: a pop-up asks players to play it and give it a thumbs up. Following the
// link gives 3,000 Tokens and 5 random seeds, once per player (migration 0127). It only shows until
// the end of December 17, 2026 (US Central time).
export const ROBLOX_PROMO_URL = 'https://www.roblox.com/games/110009138360980/Gardens-Reborn';
export const ROBLOX_PROMO_ENDS_AT = Date.parse('2026-12-18T06:00:00Z');
export const ROBLOX_PROMO_TOKENS = 3000;
export const ROBLOX_PROMO_SEEDS = 5;
export const ROBLOX_PROMO_IMAGES = ['/assets/promo/gardens-reborn-1.jpg', '/assets/promo/gardens-reborn-2.jpg', '/assets/promo/gardens-reborn-3.jpg'];
export const robloxPromoLive = (now = Date.now()) => now < ROBLOX_PROMO_ENDS_AT;

// 5 seeds with the same odds as the bonus seeds from Goodybags.
export function rollPromoSeeds(random: () => number) {
  const total = PACK_SEEDS.reduce((sum, seed) => sum + seed.weight, 0);
  const seeds: Record<string, number> = {};
  for (let index = 0; index < ROBLOX_PROMO_SEEDS; index += 1) {
    let roll = random() * total;
    const seed = PACK_SEEDS.find((entry) => (roll -= entry.weight) < 0) || PACK_SEEDS[0];
    seeds[seed.name] = (seeds[seed.name] || 0) + 1;
  }
  return seeds;
}
