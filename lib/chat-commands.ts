// Slash commands for chat. The chat box shows the ones a player can use when they type "/".
// "everyone" commands run in the chat box itself (/ai goes to chat, /accept and /cancel to the
// games API); mod and admin commands run on the server at /api/chat/command.
// 'mod' = admins, full moderators and ban moderators; 'ban' = admins and ban moderators.
export type ChatCommandRole = 'everyone' | 'mod' | 'ban' | 'admin';
export type ChatCommand = { name: string; usage: string; description: string; role: ChatCommandRole };

export const CHAT_COMMANDS: ChatCommand[] = [
  { name: 'ai', usage: '/ai <question>', description: 'Ask Breadlet a question', role: 'everyone' },
  { name: 'accept', usage: '/accept', description: 'Join the open coin flip', role: 'everyone' },
  { name: 'cancel', usage: '/cancel', description: 'Cancel your game', role: 'everyone' },
  // Stats (app/api/chat/stats): also !me, !<player>, !mycoinflips and !coinflips <player>.
  { name: 'leaderboard', usage: '/leaderboard', description: 'Players with the most coin flips and their win ratio (only you see it). Also try !me, !<player>, !mycoinflips, !coinflips <player>', role: 'everyone' },
  { name: 'mute', usage: '/mute <player> [minutes]', description: 'Time a player out of chat (30 minutes if no time given)', role: 'mod' },
  { name: 'unmute', usage: '/unmute <player>', description: 'End a player\'s chat timeout', role: 'mod' },
  { name: 'ban', usage: '/ban <player> [hours] [reason]', description: 'Ban a player (permanent if no hours given)', role: 'ban' },
  { name: 'banip', usage: '/banip <player> [hours] [reason]', description: 'Ban a player plus their devices and Wi-Fi for the whole ban (permanent if no hours given)', role: 'ban' },
  { name: 'unban', usage: '/unban <player>', description: 'Unban a player', role: 'admin' },
  { name: 'unbannetwork', usage: '/unbannetwork <player>', description: 'Lift the device and Wi-Fi bans a banned player left (they stay banned)', role: 'admin' },
  { name: 'rename', usage: '/rename <player> <new name>', description: 'Change a player\'s username (they log in with the new one)', role: 'admin' },
  { name: 'give', usage: '/give <player> <amount>', description: 'Give a player Tokens', role: 'admin' },
  { name: 'announce', usage: '/announce <message>', description: 'Breadlet posts your message in chat', role: 'admin' },
  { name: 'stock', usage: '/stock <bag> [minutes]', description: 'Put a bag in Ted\'s Shop (60 minutes if no time given) and announce it to everyone', role: 'admin' },
  { name: 'unstock', usage: '/unstock <bag>', description: 'End a bag you put in stock with /stock', role: 'admin' },
  { name: 'checkeconomy', usage: '/checkeconomy', description: 'A bot checks the economy: who is gaining Tokens fastest, odd Bazaar sales and trades, alts and exploits (the report goes to your Inbox too)', role: 'admin' },
  { name: 'edit', usage: '/edit', description: 'Open or close edit mode (packs, odds, Breadlets and how the site looks)', role: 'admin' },
  { name: 'help', usage: '/help', description: 'List the commands you can use', role: 'mod' },
];

// checkreconomy / economy: typos for /checkeconomy, sent to the server so they're never posted in chat.
export const SERVER_COMMANDS = new Set([...CHAT_COMMANDS.filter((command) => command.role !== 'everyone').map((command) => command.name), 'checkreconomy', 'economy']);

export const commandsFor = (role: 'admin' | 'full' | 'limited' | 'ban' | null) =>
  CHAT_COMMANDS.filter((command) => command.role === 'everyone'
    || (command.role === 'mod' && (role === 'admin' || role === 'full' || role === 'ban'))
    || (command.role === 'ban' && (role === 'admin' || role === 'ban'))
    || (command.role === 'admin' && role === 'admin'));
