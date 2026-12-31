// Positions players can apply for (app/api/applications, app/components/applications-tab.tsx).
// Add more here when they open.
export const OPEN_POSITIONS = [
  { id: 'artist', name: 'Artist', blurb: 'Draw Breadlets, badges and event art for the game.' },
] as const;

// Pictures of past artwork per application, and the longest data URL each may be.
export const APPLICATION_IMAGES = 6;
export const APPLICATION_IMAGE_MAX = 450000;
