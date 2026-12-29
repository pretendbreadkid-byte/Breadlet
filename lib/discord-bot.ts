import { createPublicKey, verify } from 'node:crypto';

// Breadlet's Discord bot (app/api/discord/*). Discord sends every slash command to
// /api/discord/interactions; we check its Ed25519 signature with DISCORD_PUBLIC_KEY and answer.
// Commands are registered by an admin visiting /api/discord/register (uses DISCORD_BOT_TOKEN).

export const DISCORD_COLOR = 0xe77d22;

export const DISCORD_COMMANDS = [
  { name: 'quantity', description: 'How many of a Breadlet exist', options: [{ type: 3, name: 'breadlet', description: 'Breadlet name (start with "Shiny" for shinies)', required: true, autocomplete: true }] },
  { name: 'price', description: 'What a Breadlet sells for and its Bazaar prices', options: [{ type: 3, name: 'breadlet', description: 'Breadlet name (start with "Shiny" for shinies)', required: true, autocomplete: true }] },
  { name: 'profile', description: "A player's Breadlet stats", options: [{ type: 3, name: 'player', description: 'Username', required: true, autocomplete: true }] },
  { name: 'leaderboard', description: 'The players with the most Tokens' },
  { name: 'casino', description: 'The Breadlet Casino Lucky Chips leaderboard' },
  { name: 'stock', description: "What's in Ted's Shop this hour" },
];

// Raw 32-byte Ed25519 keys need this DER header before Node will read them.
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
let cachedKey: { hex: string; key: ReturnType<typeof createPublicKey> } | null = null;

export function verifyDiscordRequest(body: string, signature: string | null, timestamp: string | null) {
  const hex = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (!hex || !signature || !timestamp || !/^[0-9a-f]{64}$/i.test(hex) || !/^[0-9a-f]{128}$/i.test(signature)) return false;
  try {
    if (cachedKey?.hex !== hex) cachedKey = { hex, key: createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(hex, 'hex')]), format: 'der', type: 'spki' }) };
    return verify(null, Buffer.from(timestamp + body), cachedKey.key, Buffer.from(signature, 'hex'));
  } catch {
    return false;
  }
}

export const formatNumber = (value: number) => Math.round(value).toLocaleString('en-US');
