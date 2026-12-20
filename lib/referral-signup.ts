// Sign-up referral codes (migration 0129). Every player has a code (stats.referralCode, made the
// first time they open Refer a Friend). A new player types it when signing up, and once
// REFERRAL_GOAL players have signed up with your code you get the Recruiter Breadlet.
// Sign-ups from a network the code's owner has played on don't count.
// (Separate from lib/referral-codes.ts: those are admin-given codes that share bag purchases.)

export const REFERRAL_GOAL = 25;
export const RECRUITER_BREADLET = "Recruiter";
export const RECRUITER_ART = "/assets/breadlets/referral/recruiter.svg";

// Codes are 4-16 letters or numbers, stored in capitals.
export const cleanSignupCode = (value: unknown) => {
  const code = String(value || "").trim().toUpperCase();
  return /^[A-Z0-9]{4,16}$/.test(code) ? code : null;
};
