// Klipy GIFs in chat. A player pastes a GIF's direct link from Klipy (right-click the GIF, "Copy
// image address": https://static.klipy.com/ii/.../name.gif), the server saves it as
// "[gif]<link>[/gif]" and the chat shows the GIF. Only Klipy's own file host is allowed, so chat
// can't be used to show pictures from anywhere else.

const KLIPY_FILE = /^\/ii\/[A-Za-z0-9/_-]+\.(gif|webp|mp4)$/i;

// The cleaned-up GIF link if the whole message is one Klipy GIF file link, otherwise null.
export function klipyGifUrl(text: string) {
  const trimmed = text.trim();
  if (/\s/.test(trimmed) || trimmed.length > 400) return null;
  let url: URL;
  try { url = new URL(trimmed); } catch { return null; }
  if (url.protocol !== "https:" || url.hostname !== "static.klipy.com" || url.username || url.password || url.port) return null;
  if (!KLIPY_FILE.test(url.pathname)) return null;
  return `https://static.klipy.com${url.pathname}`;
}

// A link to a Klipy page (not the GIF file itself), so chat can say how to copy the right link.
export function isKlipyPageLink(text: string) {
  try {
    const url = new URL(text.trim());
    return /(^|\.)klipy\.com$/i.test(url.hostname) && url.hostname !== "static.klipy.com";
  } catch {
    return false;
  }
}

export const gifMessage = (url: string) => `[gif]${url}[/gif]`;

// The GIF link inside a saved "[gif]...[/gif]" message (checked again), or null.
export function gifInMessage(message: string) {
  const match = /^\[gif\](.+)\[\/gif\]$/.exec(message);
  return match ? klipyGifUrl(match[1]) : null;
}

export const KLIPY_PAGE_HELP = "To send a Klipy GIF, right-click the GIF itself, choose \"Copy image address\" and paste that.";
