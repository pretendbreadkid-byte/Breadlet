// Sign-up referral codes (migration 0129). Every player has a code (stats.referralCode, made the
// first time they open Refer a Friend). A new player types it when signing up, and once
// REFERRAL_GOAL players have signed up with your code you get the Breadlet Logo (Unique). Every
// referral also pays REFERRAL_TOKENS (for the first REFERRAL_PAID_MAX referrals, migration 0131).
// Sign-ups from a network the code's owner has played on don't count.
// (Separate from lib/referral-codes.ts: those are admin-given codes that share bag purchases.)

export const REFERRAL_GOAL = 25;
export const REFERRAL_BREADLET = "Breadlet Logo";
export const REFERRAL_ART = "/assets/breadlets/referral/breadlet-logo.svg";
export const REFERRAL_TOKENS = 500;
export const REFERRAL_PAID_MAX = 50;

// Codes are 4-16 letters or numbers, stored in capitals.
export const cleanSignupCode = (value: unknown) => {
  const code = String(value || "").trim().toUpperCase();
  return /^[A-Z0-9]{4,16}$/.test(code) ? code : null;
};
