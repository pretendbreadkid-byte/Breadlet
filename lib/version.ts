// The game's version. Click "More Goodybags" in Ted's Shop five times to see it. It goes up by 0.1
// with every update (v1.1, v1.2, v1.3...), so you can tell whether the newest update is live.
// GAME_VERSION_NOTE is a few words about what that update changed.
export const GAME_VERSION = "1.8";
export const GAME_VERSION_NOTE = "Coin Flip is back and looks better: a warning before every flip, and an Accept button instead of /accept. Until Breadlet Casino ends, flips use Lucky Chips, and you claim 50 Lucky Chips every hour (no more dice). Refer a Friend is back: bring 25 players with your code for the Recruiter Breadlet.";

// The commit and time Render built (set in next.config.mjs), empty when running locally.
export const BUILD_COMMIT = process.env.NEXT_PUBLIC_BUILD_COMMIT || "";
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || "";
