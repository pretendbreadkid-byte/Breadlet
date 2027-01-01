// The game's version. Click "More Goodybags" in Ted's Shop five times to see it. It goes up by 0.1
// with every update (v1.1, v1.2, v1.3...), so you can tell whether the newest update is live.
// GAME_VERSION_NOTE is a few words about what that update changed.
export const GAME_VERSION = "2.05";
export const GAME_VERSION_NOTE = "A big New Year countdown across the top of every page. At midnight Eastern: confetti, fireworks and everyone gets the 2026 badge. Six new admin abuses: Fireworks, Balloons, Shrink Ray, Dizzy, Comic Sans and Mirror World.";

// The commit and time Render built (set in next.config.mjs), empty when running locally.
export const BUILD_COMMIT = process.env.NEXT_PUBLIC_BUILD_COMMIT || "";
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || "";
