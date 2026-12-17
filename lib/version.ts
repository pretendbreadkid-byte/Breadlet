// The game's version. Click "More Goodybags" in Ted's Shop five times to see it. It goes up by 0.1
// with every update (v1.1, v1.2, v1.3...), so you can tell whether the newest update is live.
// GAME_VERSION_NOTE is a few words about what that update changed.
export const GAME_VERSION = "1.4";
export const GAME_VERSION_NOTE = "Trust levels: admins set -5 to +5. -1 or lower: limited chat, no trade chat, trade partners warned. -3 or lower: no chat.";

// The commit and time Render built (set in next.config.mjs), empty when running locally.
export const BUILD_COMMIT = process.env.NEXT_PUBLIC_BUILD_COMMIT || "";
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || "";
