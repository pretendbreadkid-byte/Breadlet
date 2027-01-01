// New Year 2027: a countdown across the top of every page until midnight Eastern, then confetti
// and everyone gets the NEW_YEAR_BADGE (migration 0135, app/api/events/new-year).
export const NEW_YEAR_AT = Date.parse("2027-01-01T05:00:00Z");
// The "Happy New Year!" banner stays up this long after midnight.
export const NEW_YEAR_PARTY_UNTIL = NEW_YEAR_AT + 60 * 60 * 1000;
export const NEW_YEAR_BADGE = "2026";
export const NEW_YEAR_BADGE_ART = "/assets/badges/2026.svg";
