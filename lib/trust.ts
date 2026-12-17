// Trust levels. Admins set them from a player's profile (Moderation > Trust). Everyone starts at 0;
// the level is kept in profiles.stats.trustLevel and only the admin API writes it.
//
//   -1 or lower: no trade chat, tighter global chat (slow mode, short messages, no links, images
//                or GIFs), and players trading with them are warned before they accept.
//   -3 or lower: no chat at all.
export const TRUST_MIN = -5;
export const TRUST_MAX = 5;
export const LOW_TRUST_AT = -1;
export const NO_CHAT_AT = -3;

// Restricted chat (trust -1 or lower).
export const LOW_TRUST_MAX_LENGTH = 150;
export const LOW_TRUST_SLOW_MODE_SECONDS = 30;

export function trustLevelOf(stats: unknown): number {
  const value = Math.round(Number((stats as Record<string, unknown> | null | undefined)?.trustLevel));
  return Number.isFinite(value) ? Math.max(TRUST_MIN, Math.min(TRUST_MAX, value)) : 0;
}

export const isLowTrust = (level: number) => level <= LOW_TRUST_AT;
export const canChat = (level: number) => level > NO_CHAT_AT;

export const NO_CHAT_MESSAGE = 'An admin lowered your trust level, so you cannot chat right now.';
export const NO_TRADE_CHAT_MESSAGE = 'An admin lowered your trust level, so you cannot use trade chat right now.';

const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|gg|io|co|xyz|me|tv|ly|link|app|dev)\b)/i;

// Extra global chat rules for low-trust players. Returns an error message, or "" when allowed.
// secondsSinceLast is how long ago their last chat message was (Infinity if never).
export function lowTrustChatError(text: string, notText: boolean, secondsSinceLast: number): string {
  if (notText) return 'Your trust level is low, so you can only send text in chat.';
  if (text.length > LOW_TRUST_MAX_LENGTH) return `Your trust level is low, so your messages can be at most ${LOW_TRUST_MAX_LENGTH} letters.`;
  if (LINK.test(text)) return 'Your trust level is low, so you cannot send links.';
  if (secondsSinceLast < LOW_TRUST_SLOW_MODE_SECONDS) {
    return `Your trust level is low, so you can send one message every ${LOW_TRUST_SLOW_MODE_SECONDS} seconds. Wait ${Math.ceil(LOW_TRUST_SLOW_MODE_SECONDS - secondsSinceLast)} more.`;
  }
  return '';
}

export function trustLabel(level: number): string {
  if (!canChat(level)) return 'No chat';
  if (isLowTrust(level)) return 'Low trust: limited chat, no trade chat';
  return level > 0 ? 'Trusted' : 'Normal';
}
