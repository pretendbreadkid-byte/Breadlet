// The game's version. Click "More Goodybags" in Ted's Shop five times to see it. It goes up by 0.1
// with every update (v1.1, v1.2, v1.3...), so you can tell whether the newest update is live.
// GAME_VERSION_NOTE is a few words about what that update changed.
export const GAME_VERSION = "1.7";
export const GAME_VERSION_NOTE = "Breadlet Casino event: roll a die every hour for Lucky Chips, top players win the Slot Machine, Dice, Red Chip, Black Chip and Casino badge. Coin Flip retired (the casino is its memorial). Plant growth animations always on. Fixed your player not following the camera.";

// The commit and time Render built (set in next.config.mjs), empty when running locally.
export const BUILD_COMMIT = process.env.NEXT_PUBLIC_BUILD_COMMIT || "";
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || "";
