// The game's version. Click "More Goodybags" in Ted's Shop five times to see it. It goes up by 0.1
// with every update (v1.1, v1.2, v1.3...), so you can tell whether the newest update is live.
// GAME_VERSION_NOTE is a few words about what that update changed.
export const GAME_VERSION = "3.2";
export const GAME_VERSION_NOTE = "The name / Tokens / Inbox box is gone. Profile is the first button in the side menu (with your unread Inbox count). Your Tokens show beside the title on Ted's Shop and the Bazaar. Settings, Refer a Friend, Applications, News, More and Log out are buttons on your profile, next to the Inbox.";

// The commit and time Render built (set in next.config.mjs), empty when running locally.
export const BUILD_COMMIT = process.env.NEXT_PUBLIC_BUILD_COMMIT || "";
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || "";
