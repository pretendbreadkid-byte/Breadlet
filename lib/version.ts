// The game's version. Click "More Goodybags" in Ted's Shop five times to see it. It goes up by 0.1
// with every update (v1.1, v1.2, v1.3...), so you can tell whether the newest update is live.
// GAME_VERSION_NOTE is a few words about what that update changed.
export const GAME_VERSION = "3.1";
export const GAME_VERSION_NOTE = "Breadlet Casino ends at the end of December 30 and hands out its prizes, then counts down to Breadlet Breaks Bad on January 20. New Applications page in the account menu: apply to be an Artist with a message, your Discord and pictures of your art.";

// The commit and time Render built (set in next.config.mjs), empty when running locally.
export const BUILD_COMMIT = process.env.NEXT_PUBLIC_BUILD_COMMIT || "";
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || "";
