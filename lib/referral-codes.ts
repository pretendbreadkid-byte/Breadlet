// Referral codes (migration 0123). Admins give a player a code; a player enters someone's code on
// the Market (saved as stats.referralCodeUsed) and from then on the code's owner gets 3/25 of the
// price of every bag they buy. The share comes out of the bank's cut, not out of thin air.

export const REFERRAL_SHARE_TOP = 3;
export const REFERRAL_SHARE_BOTTOM = 25;

// What the code's owner gets when someone spends `spent` Tokens on bags (rounded down).
export const referralPayoutFor = (spent: number) =>
  Number.isFinite(spent) && spent > 0 ? Math.floor((spent * REFERRAL_SHARE_TOP) / REFERRAL_SHARE_BOTTOM) : 0;

// Codes are 3-20 letters, numbers or underscores, stored in capitals.
export const cleanReferralCode = (value: unknown) => {
  const code = String(value || "").trim().toUpperCase();
  return /^[A-Z0-9_]{3,20}$/.test(code) ? code : null;
};
