"use client";

import { trustLevelOf } from "../lib/trust";
import { createPortal } from "react-dom";
import { luckyChanceFor, shopLook, LUCK_POTION_HOURS, LUCK_POTION_LUCK, LUCK_POTION_PRICE, luckPotionLive, isRewardActive, isUntradableBreadlet, isUnsellableBreadlet, isInventorySellable, PACK_SEEDS, rotationSlotFor, craftRecipeFor, craftRecipes, craftedRarityFor, dismantleBundleFor, legacyCapsules, liveCapsules, materialNames, rarityOrder, sellValueForBlook, sortByRarity, untradableReason, wheelRewards } from "../lib/gameplay-catalog";
import type { Capsule, MaterialBundle, Reward } from "../lib/gameplay-catalog";

// Whether a Luck Potion is going (kept up to date by LuckPotionButton), so the odds shown match
// what the server rolls.
let clientPotionLive = false;
const chanceFor = (capsule: Capsule, reward: Reward, date = new Date()) => luckyChanceFor(capsule, reward, date, clientPotionLive);
import { isMarketPackInStock, isSeasonalPackLocked, marketPackStock, nextMarketRefreshAt, seasonalPackOpensAt, type ForcedStock } from "../lib/market-stock";
import { GameTour } from "./components/game-tour";
import { LiveTrade } from "./components/live-trade";
import { AdminPlayerPanel } from "./components/admin-player-panel";
import { StaffPlayerPanel } from "./components/staff-player-panel";
import { BazaarAuctions } from "./components/bazaar-auctions";
import { BazaarBoard, BazaarTags } from "./components/bazaar-board";
import { GARDEN_TAG } from "../lib/garden-link";
import { SettingsTab, readSettings, useSettings } from "./components/settings-tab";
import { isInboxType } from "../lib/inbox";
import { BreadletExplore } from "./components/breadlet-explore";
import { GAMES_CHANGED_EVENT } from "./components/chat-games";
import { AdminAbusePanel, AdminEventsLayer } from "./components/admin-events";
import { EventTab, FallFiestaLayer } from "./components/fall-fiesta";
import { MiningLayer } from "./components/mining-event";
import { DiscordPopup } from "./components/discord-popup";
import { RobloxPromoPopup } from "./components/roblox-promo-popup";
import { robloxPromoLive } from "../lib/roblox-promo";
import { ReferralCodeButton } from "./components/referral-code";
import { ReferAFriendTab } from "./components/refer-a-friend";
import { ApplicationsTab } from "./components/applications-tab";
import { gifInMessage } from "../lib/chat-gifs";
import { FIESTA_SHOP } from "../lib/fall-fiesta";
import { TermsGate, TermsModal } from "./components/terms";
import { BanCrawl } from "./components/ban-crawl";
import { deviceFingerprint } from "../lib/device-fingerprint";
import { BREAKING_BAD_BREADLETS, BREAKING_BAD_NAMES } from "../lib/breaking-bad";
import { LIMITED_SHOP_NAMES, limitedItemsOnSale, type LimitedShopItem } from "../lib/limited-shop";
import { ResetPasswordScreen, recoveryErrorFromUrl, recoveryTokenFromUrl } from "./components/reset-password";
import type { BanScreen } from "../lib/ban-screen";
import { TERMS_VERSION } from "../lib/terms";
import { EditModePanel, SiteVisualEdits, TOGGLE_EDIT_MODE, useSiteEdits } from "./components/edit-mode";
import { Creator, OPEN_CREATOR } from "./components/creator";
import { BUILD_COMMIT, BUILD_TIME, GAME_VERSION, GAME_VERSION_NOTE } from "../lib/version";
import { artOverrides } from "../lib/site-edits";
import { MOVED_ARTWORK_KEYS } from "../lib/asset-moves";
import { CoinFlipChatAccept, CoinFlipPopup, GamesMenu, isCoinFlipAnnouncement, postGameAction } from "./components/chat-games";
import { FieldsTab } from "./components/fields-world";
import { NewsPanel } from "./components/news-panel";
import { ReactionButton, ReactionChips, useReactions } from "./components/reactions";
import { isReactionTarget } from "../lib/reactions";
import { shrinkImage } from "../lib/shrink-image";
import { useForcedStock } from "./components/forced-stock";
import { NetworkBansPanel } from "./components/network-bans";
import { SERVER_COMMANDS, commandsFor, type ChatCommand } from "../lib/chat-commands";
import { calmText } from "../lib/chat-filter";
import { BreadletsPictureIcon, ChatIcon, GavelIcon, GoodybagsPictureIcon, RoundStarIcon, SwordsIcon, TrophyIcon } from "./components/nav-icons";
import { ADMIN_USERNAME, BAN_MODERATOR_USERNAMES, LIMITED_MODERATOR_USERNAMES, MODERATOR_USERNAMES } from "../lib/admin-access";
import { onlyTopTokenBadge } from "../lib/badges";
import type { BlockedPlayer } from "../lib/blocks";
import { CustomEmoji, EmojiPicker, renderEmojiText, useCustomEmojis } from "./components/emoji-picker";
import { FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createClient as createSupabaseClient, fetchGameplayApi, fetchSecretApi, fetchTradeApi } from "../lib/supabase/client";
import { installClickSfx, playSfx } from "../lib/sfx";
import {
  Backpack,
  Bell,
  MoreHorizontal,
  CircleUserRound,
  Crown,
  Sprout,
  Hammer,
  Lock,
  MessageCircle,
  Pickaxe,
  Percent,
  ShoppingBag,
  Store,
  Users,
  UserPlus,
  ChevronDown,
  Image as ImageIcon,
  HelpCircle,
  LogOut,
  UserMinus,
  Search,
  SlidersHorizontal,
  GitBranch,
  Package,
  Gift,
  FileText,
  Info,
  Settings as SettingsIcon,
  Wallet,
  Sparkles,
  Reply,
  Pencil,
  Trash2,
  Coins,
  Zap,
  Repeat,
  Clock,
  CalendarDays,
  PartyPopper,
  Newspaper,
  X,
  ChevronLeft,
  ChevronRight,
  Croissant,
  MessagesSquare,
  Shield,
  Trophy,
} from "lucide-react";
import { MIN_PASSWORD } from "../lib/password";

type Tab =
  | "profile"
  | "capsules"
  | "inventory"
  | "wheel"
  | "market"
  | "chat"
  | "leaderboard"
  | "promo"
  | "resources"
  | "bank"
  | "referrals"
  | "applications"
  | "clan"
  | "crafting"
  | "settings"
  | "admin"
  | "explore"
  | "event"
  | "games"
  | "inbox"
  | "news"
  | "other";


type Listing = { id: number | string; seller: string; sellerId?: string; blook: string; price: number; quantity?: number; listedAt?: string; sellerBlook?: string };
type Player = {
  id?: string;
  username: string;
  password: string;
  tokens: number;
  mined: number;
  inventory: string[];
  equipped: string;
  pickaxe: number;
  listings: Listing[];
  clanTag: string;
  materials: Record<string, number>;
  badges: string[];
  friends?: string[];
  wheelSpun?: boolean;
  wheelSpunAt?: string;
  guestStarterRemoved?: boolean;
  // The Terms of Service version they agreed to. Stays undefined for accounts until migration 0074 runs.
  termsVersion?: number | null;
  capsulesOpened?: number;
  messagesSent?: number;
  completedTrades?: number;
  trainScore?: number;
  exploreBeta?: boolean;
  // Saw the "Join the Discord" pop-up (it shows once).
  discordPopupSeen?: boolean;
  // Got the Gardens Reborn reward (lib/roblox-promo.ts).
  robloxPromoClaimed?: boolean;
  // Kid account (Settings > Kid mode): no chat, trading, Bazaar, friends, clans or outside links.
  kidMode?: boolean;
  chatMutedUntil?: string;
  // Trust level set by admins (lib/trust.ts); 0 when never set.
  trustLevel?: number;
  createdAt?: string;
  // Locked Breadlets can't be sold, recycled or traded by mistake. Wishlist: Bazaar alerts.
  lockedBlooks?: string[];
  wishlist?: string[];
  // Limited shelf Breadlets already bought (one each, lib/limited-shop.ts).
  shopBought?: string[];
  // Badges hidden from other players, and players this one blocked (Settings / profile).
  hideBadges?: boolean;
  blockedPlayers?: BlockedPlayer[];
  // "MM-DD", set once (sign-up or Settings) for the Birthday badge.
  birthday?: string | null;
};
type PublicProfile = {
  id: string;
  username: string;
  tokens: number;
  equippedBlook: string;
  inventoryCount: number;
  badges: string[];
  capsulesOpened: number;
  messagesSent: number;
  clanTag?: string;
  createdAt?: string | null;
};
type NavItem = { id: Tab; label: string; icon: React.ReactNode };
type PlayerNotification = { id: string; type: string; payload: { title?: string; message?: string; quantity?: number; from?: string; messageId?: string; username?: string }; is_read?: boolean; created_at?: string };

const inboxIcons: Record<string, string> = { mention: "💬", bazaar_sale: "🛒", trade_completed: "🤝", referral: "🎟️", economy_report: "📊", wishlist: "⭐", admin_gift: "🎁", summary: "📬", recovery_request: "🔑", application: "📝", clan_request: "🛡️", clan_joined: "🛡️" };

// A short two-note chime for new Inbox notifications (Web Audio, so no sound file to load).
function playChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    [880, 1320].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + index * 0.13;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.4);
    });
    window.setTimeout(() => void context.close(), 1000);
  } catch {
    // Some browsers block audio until the player has clicked something; the toast still shows.
  }
}
type ClanRecord = {
  id?: string;
  name: string;
  description: string;
  tags: string[];
  members: number;
  treasury: number;
  thumbnailUrl?: string;
  profileBlook?: string;
  bannerData?: string;
  ownerProfileId?: string;
  ownerName?: string;
  role?: string;
  memberCapacity: number;
  nameChangeUnlocked: boolean;
  bannerUnlocked: boolean;
  colorsUnlocked: boolean;
  theme: string;
  animatedProfiles: boolean;
  // The Fall clan theme, from leftover Fall Fiesta leaves (migration 0113).
  fallTheme?: boolean;
};
type ClanJoinRequest = { id: string; clanId: string; username: string; createdAt: string };
type ClanMemberRecord = { profileId: string; username: string; role: string; tokenContributions: number; equippedBlook: string };

const playerKey = "breadlet-player";
const MAINTENANCE_BYPASS_CODE = "admincodeiscool32";
// Share of each Bazaar sale that is destroyed (see migration 0057).
const BAZAAR_FEE_RATE = 0.1;
// Forces the maintenance screen without needing the database (the normal switch lives in
// app_settings). Set back to false once Supabase is reachable again.
const FORCE_MAINTENANCE = false;
const MAINTENANCE_BYPASS_KEY = "breadlet-maintenance-bypass";
const guestPlayerKey = "breadlet-guest-player";
const guestSessionPlayerKey = "breadlet-guest-session-player";
const firstFiftyKey = "breadlet-first-fifty-count";
const badgeDescriptions: Record<string, string> = {
  "First 50": "Awarded to the first 50 players to join Breadlet.",
  Verified: "A verified badge for trusted, well-known community members.",
  BlookTuber: "Awarded to YouTubers who create Breadlet content or similar collectible-game content.",
  "10K Tokens": "Reach a balance of 10,000 Tokens.",
  "100K Tokens": "Reach a balance of 100,000 Tokens.",
  "1M Tokens": "Reach a balance of 1,000,000 Tokens.",
  OG: "Awarded to the original Breadlet players who joined before October 22, 2026.",
  Moderator: "Trusted community moderator who keeps the chat friendly.",
  Owner: "The creator and owner of Breadlet.",
  Admin: "Breadlet staff who can mute and ban players to keep the game safe.",
  Contributor: "Given to players for doing something notable in the community.",
  Artist: "Drew artwork for Breadlet.",
  Birthday: "Happy birthday! Given by an admin on your birthday.",
  "Fall Fiesta": "Earned in the Breadlet Fall Fiesta.",
  Miner: "Finished in the top 500 of Breadlet Goes Mining.",
  Casino: "Finished in the top 100 of Breadlet Casino, the Lucky Chips coin flip event.",
  "Breadlet Breaks Bad": "From the Breadlet Breaks Bad event.",
  "High Roller": "Given to players who do a coin flip over 100K Tokens.",
};
// Badges an admin can hand out. Token milestones are automatic and kept once earned, OG from the
// account age, and Owner / Moderator / Admin are tied to the staff usernames, so granting those by hand
// would only fake them.
const grantableBadges = Object.keys(badgeDescriptions).filter((badge) => !["10K Tokens", "100K Tokens", "1M Tokens", "OG", "Owner", "Moderator", "Admin"].includes(badge));
// OG is no longer automatic: the server adds it only for accounts made before the cutoff (lib/og-badge.ts).
const tokenBadgesFor = (tokens: number) => [
  ...(tokens >= 10000 ? ["10K Tokens"] : []),
  ...(tokens >= 100000 ? ["100K Tokens"] : []),
  ...(tokens >= 1000000 ? ["1M Tokens"] : []),
];
// Your badges as other players see them: only the highest Tokens badge, none if you hid them.
const chatBadgesFor = (who: { badges: string[]; tokens: number; hideBadges?: boolean }) => who.hideBadges ? [] : onlyTopTokenBadge(Array.from(new Set([...who.badges, ...tokenBadgesFor(who.tokens)])));
const badgeIconFor = (badge: string) => ({
  "First 50": "/assets/badges/first-50.svg",
  Verified: "/assets/badges/verified.svg",
  BlookTuber: "/assets/badges/blooktuber.svg?v=2",
  "10K Tokens": "/assets/badges/10k-tokens.svg?v=2",
  "100K Tokens": "/assets/badges/100k-tokens.svg?v=2",
  "1M Tokens": "/assets/badges/1m-tokens.svg?v=2",
  OG: "/assets/badges/og.svg",
  Moderator: "/assets/badges/moderator.svg",
  Owner: "/assets/badges/owner.svg",
  Admin: "/assets/badges/admin.svg",
  Contributor: "/assets/badges/contributor.svg",
  Artist: "/assets/badges/artist.svg?v=3",
  Birthday: "/assets/badges/birthday.svg",
  "Fall Fiesta": "/assets/badges/fall-fiesta.svg",
  Miner: "/assets/badges/miner.svg",
  Casino: "/assets/badges/casino.svg",
  "Breadlet Breaks Bad": "/assets/badges/breadlet-breaks-bad.svg",
  "High Roller": "/assets/badges/high-roller.svg",
})[badge] || "/assets/badges/verified.svg";
// Red box + name placeholder for items awaiting final artwork.
const placeholderArt = (label: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><rect width='240' height='240' rx='16' fill='#b91c1c' stroke='#7f1d1d' stroke-width='8'/><text x='50%' y='50%' fill='#ffffff' font-family='sans-serif' font-size='22' font-weight='700' text-anchor='middle' dominant-baseline='middle'>${label}</text></svg>`)}`;
// Art set on a bag's own pool (lib/gameplay-catalog.ts), so new Breadlets show up without a second entry here.
const catalogArt: Record<string, string> = Object.fromEntries([...liveCapsules, ...legacyCapsules].flatMap((capsule) => capsule.pool.filter((reward) => reward.art).map((reward) => [reward.name, reward.art as string])));
const artFor = (name: string) =>
  artOverrides[name.replace(/^Shiny /, "")] || ({
    Mars: "/assets/breadlets/space-bag/mars.svg",
    Worker: "/assets/breadlets/human-bag/worker.svg",
    "Aztec Coin": "/assets/breadlets/artifact-bag/aztec-coin-2.svg",
    "Magnifying Glass": "/assets/breadlets/inventions-bag/magnifying-glass.webp",
    "Coffee Mug": "/assets/breadlets/lost-and-found-bag/coffee-mug.svg",
    "Clay Vase": "/assets/breadlets/artifact-bag/clay-vase-2.svg",
    Map: "/assets/breadlets/artifact-bag/map-2.svg",
    Wallet: "/assets/breadlets/lost-and-found-bag/wallet.svg?v=2",
    "Pixel Apple": "/assets/breadlets/pixel-bag/pixel-apple.png?v=2",
    "Pixel Caramel": "/assets/breadlets/pixel-bag/pixel-caramel.png?v=2",
    "Pixel Crystal Ball": "/assets/breadlets/pixel-bag/pixel-crystal-ball.png?v=2",
    "Lava Slime": "/assets/breadlets/remix-bag/lava-slime.svg",
    Ted: "/assets/breadlets/other/ted.svg",
    "Walter White": "/assets/breadlets/other/walter-white.svg?v=2",
    "Discord Ted": "/assets/breadlets/other/discord-ted.svg",
    "Olive Grenade": "/assets/breadlets/combat-bag/olive-grenade.svg",
    "Golden Grenade": "/assets/breadlets/combat-bag/golden-grenade.webp",
    "Sour Dough": "/assets/breadlets/bread-bag/sour-dough.svg",
    "Burnt Toast": "/assets/breadlets/legacy-bread-bag/burnt-toast.svg",
    Brioche: "/assets/breadlets/legacy-bread-bag/brioche.svg",
    Chef: "/assets/breadlets/human-bag/chef.svg",
    Earth: "/assets/breadlets/space-bag/earth.svg",
    Globe: "/assets/breadlets/space-bag/globe.svg",
    Surgeon: "/assets/breadlets/other/surgeon.svg",
    Doctor: "/assets/breadlets/other/surgeon.svg",
    "Crystal Ball": "/assets/breadlets/artifact-bag/crystal-ball.webp",
    "Pixel Bomb": "/assets/breadlets/pixel-bag/pixel-bomb.png?v=2",
    "Pixel Constellation": "/assets/breadlets/pixel-bag/pixel-constellation.png?v=2",
    "Pixel Aztec Coin": "/assets/breadlets/pixel-bag/pixel-aztec-coin.png?v=2",
    "Pixel Lagoon": "/assets/breadlets/pixel-bag/pixel-lagoon.png?v=2",
    Camera: "/assets/breadlets/youtube-bag/camera.svg",
    "Blooket Gods": "/assets/breadlets/youtube-bag/blooket-gods.png",
    "Twisted Bread": "/assets/breadlets/youtube-bag/twisted-bread.png",
    SRN: "/assets/breadlets/youtube-bag/srn.png",
    "Silver Play Button": "/assets/breadlets/youtube-bag/silver-play-button.svg",
    "YouTube Logo": "/assets/breadlets/youtube-bag/youtube-logo.svg",
    Microphone: "/assets/breadlets/youtube-bag/microphone.svg",
    "Gold Play Button": "/assets/breadlets/youtube-bag/gold-play-button.svg",
    "Frozen Ted": "/assets/breadlets/winter-bag/frozen-ted-2.svg",
    Fireplace: "/assets/breadlets/winter-bag/fireplace.svg",
    "Winter Hat": "/assets/breadlets/winter-bag/winter-hat.svg",
    Igloo: "/assets/breadlets/winter-bag/igloo.svg",
    Chimney: "/assets/breadlets/winter-bag/chimney.svg",
    "American Flag": "/assets/breadlets/other/american-flag.svg",
    ...Object.fromEntries(BREAKING_BAD_BREADLETS.map((breadlet) => [breadlet.name, breadlet.art])),
    Shuriken: "/assets/breadlets/combat-bag/shuriken.svg",
    "Albino Crow": "/assets/breadlets/remix-bag/albino-crow.svg",
    Baguette: "/assets/breadlets/other/baguette.svg",
    Star: "/assets/breadlets/space-bag/star.svg",
    Consolation: "/assets/breadlets/space-bag/consolation.svg",
    "Laser Blaster": "/assets/breadlets/other/laser-blaster.svg",
    "Yellow Platypus": "/assets/breadlets/other/yellow-platypus.svg",
    Eclipse: "/assets/breadlets/space-bag/eclipse.svg",
    Sun: "/assets/breadlets/space-bag/sun.svg",
    Necklace: "/assets/breadlets/artifact-bag/necklace.svg",
    Ninja: "/assets/breadlets/human-bag/ninja.svg",
    Santa: "/assets/breadlets/other/santa.png",
    "Fasty Jay": "/assets/breadlets/youtube-bag/fasty-jay.png",
    "Green Screen": "/assets/breadlets/youtube-bag/green-screen.svg",
    Shield: "/assets/breadlets/other/shield.svg",
    Spartan: "/assets/breadlets/combat-bag/spartan.svg",
    Solider: "/assets/breadlets/other/solider.svg",
    "Gold Bread": "/assets/breadlets/bread-bag/gold-bread.svg",
    Sword: "/assets/breadlets/combat-bag/sword.svg",
    "Diamond Sword": "/assets/breadlets/combat-bag/diamond-sword.svg",
    "Golden Toaster": "/assets/breadlets/bread-bag/golden-toaster.svg",
    "Lost and Found Box": "/assets/breadlets/lost-and-found-bag/lost-and-found-box.svg",
    "Stone Tablet": "/assets/breadlets/artifact-bag/stone-tablet-2.svg",
    "Treasure Chest": "/assets/breadlets/artifact-bag/treasure-chest.svg",
    Actor: "/assets/breadlets/human-bag/actor.svg",
    Alien: "/assets/breadlets/space-bag/alien.svg",
    Wheel: "/assets/breadlets/inventions-bag/wheel.webp",
    Letter: "/assets/breadlets/inventions-bag/letter.webp",
    Gears: "/assets/breadlets/inventions-bag/gears.webp",
    Antibiotics: "/assets/breadlets/inventions-bag/antibiotics.webp",
    "Da Vinci's Ornithopter": "/assets/breadlets/inventions-bag/antibiotics.webp",
    "Light Bulb": "/assets/breadlets/inventions-bag/light-bulb.webp",
    "Leonardo da Vinci's Tank": "/assets/breadlets/inventions-bag/light-bulb.webp",
    "Leonardo da Vinci": "/assets/breadlets/inventions-bag/leonardo-da-vinci.svg",
    Bitcoin: "/assets/breadlets/inventions-bag/bitcoin.webp",
    "Crimson Octopus": "/assets/breadlets/remix-bag/crimson-octopus.svg",
    Caveman: "/assets/breadlets/human-bag/caveman.svg",
    Timeglass: "/assets/breadlets/artifact-bag/timeglass.svg",
    "Pixel Sprinkle Bread": "/assets/Lost and found + food pack/Pixel sprinkle bread frame 1.png?v=2",
    "Star Ship": "/assets/star ship frame 1.svg",
    "Skeleton Pirate": "/assets/Skeleton pirate frame 1.svg",
    "Festive Skeleton Pirate": "/assets/breadlets/other/festive-skeleton-pirate.svg",
    "Space Goo": "/assets/breadlets/space-bag/space-goo-new.svg",
    "Bread Blook": "/assets/breadlets/youtube-bag/bread-blook.png",
    "Golden Shuriken": "/assets/breadlets/combat-bag/golden-shuriken.svg",
    "Holy Bread": "/assets/breadlets/bread-bag/holy-bread.webp",
    "Red Rex": "/assets/breadlets/remix-bag/red-rex.svg",
    "Golden UFO": "/assets/breadlets/other/golden-ufo.png",
    "Mr. Receipt": "/assets/breadlets/other/mr-receipt.svg",
    "Mr. Frog": "/assets/breadlets/remix-bag/mr-frog.svg",
    Donut: "/assets/breadlets/legacy-bread-bag/donut.svg",
    "Cinnamon Roll": "/assets/breadlets/bread-bag/cinnamon-roll.webp",
    Croissant: "/assets/breadlets/bread-bag/croissant.svg",
    "Robo Bread": "/assets/breadlets/bread-bag/robo-bread.svg",
    "Slime Bread": "/assets/breadlets/bread-bag/slime-bread.svg",
    Toaster: "/assets/breadlets/bread-bag/toaster.svg",
    "Green Astronaut": "/assets/breadlets/youtube-bag/green-astronaut.png",
    Astronaut: "/assets/breadlets/space-bag/astronaut.svg",
    "Rainbow Astro": "/assets/breadlets/crafted/rainbow-astro.svg",
    "Phantom Kind": "/assets/breadlets/other/phantom-kind.svg",
    "Phantom King": "/assets/breadlets/other/phantom-kind.svg",
    Megabot: "/assets/breadlets/crafted/megabot.svg",
    King: "/assets/breadlets/crafted/king.svg",
    Yeti: "/assets/breadlets/crafted/yeti.svg",
    Megalodon: "/assets/breadlets/crafted/megalodon.svg",
    Lion: "/assets/breadlets/crafted/lion.svg",
    "Sugar Glider": "/assets/breadlets/crafted/sugar-glider.svg",
    "Tyrannosaurus Rex": "/assets/breadlets/crafted/tyrannosaurus-rex.svg",
    Sandwich: "/assets/breadlets/crafted/sandwich.svg",
    Butterfly: "/assets/breadlets/crafted/butterfly.svg",
    Blackbeard: "/assets/breadlets/crafted/blackbeard.svg",
    Rock: "/assets/breadlets/food-bag/rock.svg",
    Button: "/assets/breadlets/lost-and-found-bag/button.svg",
    "Car Keys": "/assets/breadlets/lost-and-found-bag/car-keys.svg?v=2",
    "Hand Mirror": "/assets/breadlets/lost-and-found-bag/hand-mirror.svg?v=2",
    Hat: "/assets/breadlets/lost-and-found-bag/hat.svg?v=2",
    Book: "/assets/breadlets/lost-and-found-bag/book.svg",
    Tablet: "/assets/breadlets/lost-and-found-bag/tablet.svg?v=2",
    Apple: "/assets/breadlets/food-bag/apple.svg",
    Avocado: "/assets/breadlets/food-bag/avocado.svg",
    Potato: "/assets/breadlets/food-bag/potato.webp",
    Carrot: "/assets/breadlets/food-bag/carrot.webp",
    Fries: "/assets/breadlets/food-bag/fries.svg",
    Egg: "/assets/breadlets/food-bag/egg.webp",
    "Candy Corn": "/assets/breadlets/food-bag/candy-corn.svg",
    Caramel: "/assets/breadlets/food-bag/caramel.webp",
    "Sprinkle Bread": "/assets/breadlets/food-bag/sprinkle-bread.webp",
    "Ice Cream": "/assets/breadlets/food-bag/ice-cream.webp",
    Pickle: "/assets/breadlets/food-bag/pickle.svg",
    "The Bomb": "/assets/breadlets/combat-bag/the-bomb.webp",
    Tank: "/assets/breadlets/combat-bag/tank.webp",
    // Winter Bag
    Snowball: "/assets/breadlets/winter-bag/snowball-2.svg",
    Mitten: "/assets/breadlets/winter-bag/mitten.svg",
    "Christmas Candy": "/assets/breadlets/winter-bag/christmas-candy.svg",
    "Santa Hat": "/assets/breadlets/winter-bag/santa-hat.svg?v=2",
    Ornament: "/assets/breadlets/winter-bag/ornament-2.svg",
    "Chocolate Coin": "/assets/breadlets/candy-bag/chocolate-coin.svg",
    Lollipop: "/assets/breadlets/candy-bag/lollipop.svg",
    Gumdrop: "/assets/breadlets/candy-bag/gumdrop.svg",
    "Gummy Bear": "/assets/breadlets/candy-bag/gummy-bear.svg",
    "Red Sour Gummy": "/assets/breadlets/candy-bag/red-sour-gummy.webp",
    "Green Sour Gummy": "/assets/breadlets/candy-bag/green-sour-gummy.webp",
    "Blue Sour Gummy": "/assets/breadlets/candy-bag/blue-sour-gummy.png",
    "Rainbow Sour Gummy": "/assets/breadlets/candy-bag/rainbow-sour-gummy.gif",
    "Chocolate Kiss": "/assets/breadlets/candy-bag/chocolate-kiss.svg",
    "Marshmallow Bunny": "/assets/breadlets/candy-bag/marshmallow-bunny.webp",
    "King Candy": "/assets/breadlets/candy-bag/king-candy.svg",
    "Golden Ticket": "/assets/breadlets/candy-bag/golden-ticket.svg",
    Stocking: "/assets/breadlets/winter-bag/stocking.svg",
    "Chocolate Candy Cookie": "/assets/breadlets/winter-bag/chocolate-candy-cookie.svg",
    "Sugar Cookie": "/assets/breadlets/winter-bag/sugar-cookie.svg",
    "Macadamia Nut Cookie": "/assets/breadlets/winter-bag/macadamia-nut-cookie.svg",
    "Gingerbread Cookie": "/assets/breadlets/winter-bag/gingerbread-cookie.svg",
    Present: "/assets/breadlets/winter-bag/present-2.svg",
    Snowman: "/assets/breadlets/winter-bag/snowman.webp",
    "Snow Globe": "/assets/breadlets/winter-bag/snow-globe.webp",
    "Festive Breadlet": "/assets/breadlets/winter-bag/festive-breadlet.svg",
    "Minti's Holiday Edition": "/assets/breadlets/winter-bag/minti-s-holiday-edition.webp",
    Reindeer: "/assets/breadlets/winter-bag/reindeer.svg",
    Gnome: "/assets/breadlets/other/gnome.svg",
    "Christmas Tree Dragon": "/assets/breadlets/winter-bag/christmas-tree-dragon.svg",
    // Fall Bag
    Pumpkin: "/assets/breadlets/fall-bag/pumpkin.svg",
    "Chai Tea": "/assets/breadlets/fall-bag/chai-tea.svg?v=2",
    "Cherry Pie": "/assets/breadlets/fall-bag/cherry-pie.svg",
    "Pumpkin Pie": "/assets/breadlets/fall-bag/pumpkin-pie.webp",
    Corn: "/assets/breadlets/fall-bag/corn.webp",
    "Cooked Turkey": "/assets/breadlets/fall-bag/cooked-turkey.svg",
    Tanuki: "/assets/breadlets/fall-bag/tanuki.svg",
    "Caramel Apple": "/assets/breadlets/fall-bag/caramel-apple.svg",
    "Pilgrim Ted": "/assets/breadlets/fall-bag/pilgrim-ted.webp",
    // Breadlet Goes Mining prizes
    "Gold Coin": "/assets/breadlets/mining/gold-coin.svg",
    "Silver Coin": "/assets/breadlets/mining/silver-coin.svg",
    Pickaxe: "/assets/breadlets/mining/pickaxe.svg",
    // Breadlet Casino prizes
    "Slot Machine": "/assets/breadlets/casino/slot-machine.svg",
    Dice: "/assets/breadlets/casino/dice.svg",
    "Red Chip": "/assets/breadlets/casino/red-chip.svg",
    "Black Chip": "/assets/breadlets/casino/black-chip.svg",
    // Refer a Friend reward
    "Breadlet Logo": "/assets/breadlets/referral/breadlet-logo.svg",
    Recruiter: "/assets/breadlets/referral/breadlet-logo.svg",
    "Autumn Kitsune": "/assets/breadlets/fall-bag/autumn-kitsune.webp",
    // Backyard Bag
    Chalk: "/assets/breadlets/backyard-bag/chalk.webp",
    Shovel: "/assets/breadlets/backyard-bag/shovel.webp",
    Trowel: "/assets/breadlets/backyard-bag/trowel.webp",
    Frisbee: "/assets/breadlets/backyard-bag/frisbee.webp",
    "Sand Pit": "/assets/breadlets/backyard-bag/sand-pit.webp",
    Pool: "/assets/breadlets/backyard-bag/pool.webp",
    Cactus: "/assets/breadlets/backyard-bag/cactus.webp",
    "Bee Hive": "/assets/breadlets/backyard-bag/bee-hive.webp",
    Sunflower: "/assets/breadlets/backyard-bag/sunflower.webp",
    Firefly: "/assets/breadlets/backyard-bag/firefly.webp",
    "Garden Gnome": "/assets/breadlets/backyard-bag/garden-gnome.webp",
    "Queen Bee": "/assets/breadlets/backyard-bag/queen-bee.webp",
    // Fall Fiesta leaf shop
    Acorn: "/assets/breadlets/fall-fiesta/acorn.svg",
    "Pilgrim Hat": "/assets/breadlets/fall-fiesta/pilgrim-hat.webp",
    "Fall Leaf": "/assets/breadlets/fall-fiesta/fall-leaf.webp",
    "Pumpkin Dragon": "/assets/breadlets/fall-fiesta/pumpkin-dragon.svg",
  })[name.replace(/^Shiny /, "")] || catalogArt[name.replace(/^Shiny /, "")] || "/assets/Bread.svg";
const artForBlook = (name: string, artworkKey?: string) => {
  const mappedArt = artFor(name);
  if (mappedArt !== "/assets/Bread.svg" || !artworkKey) return mappedArt;
  // The database still has the old file names from before the art was tidied (lib/asset-moves.ts).
  const key = MOVED_ARTWORK_KEYS[artworkKey] || artworkKey;
  return `/assets/${key.split("/").map(encodeURIComponent).join("/")}`;
};
function AnimatedArtFrame({ src, name, className }: { src: string; name: string; className: string }) {
  return (
    <span className={`relative inline-flex h-full w-full shrink-0 items-center justify-center ${className}`}>
      <img src={src} alt={name} loading="lazy" decoding="async" className="reward-art-frame absolute inset-0 h-full w-full object-contain" />
    </span>
  );
}
// Every bump on the pickle art (as % of the pickle's box), each with its own size and timing.
const PICKLE_DRIPS = [
  { x: 90, y: 93, size: 17, delay: 0, length: 3 },
  { x: 87, y: 70, size: 13, delay: 1.5, length: 3.4 },
  { x: 67, y: 39, size: 11, delay: 0.7, length: 3.8 },
  { x: 6, y: 28, size: 11, delay: 2.2, length: 3.6 },
  { x: 8, y: 52, size: 12, delay: 0.3, length: 3.2 },
  { x: 32, y: 84, size: 12, delay: 1.1, length: 3.5 },
  { x: 53, y: 85, size: 12, delay: 2.6, length: 3.9 },
];

// Pickle oozes: drops grow out of every bump, droop, then fall (pure CSS, no re-renders).
function OozingPickle({ className }: { className: string }) {
  return (
    <span className={`pickle-frame relative inline-flex h-full w-full shrink-0 items-center justify-center ${className}`}>
      <span className="pickle-body">
        <img src="/assets/breadlets/food-bag/pickle.svg" alt="Pickle" decoding="async" className="h-full w-full object-contain" />
        {PICKLE_DRIPS.map((drip, index) => (
          <span key={index} className="pickle-drip" aria-hidden="true" style={{ left: `${drip.x}%`, top: `${drip.y}%`, width: `${drip.size}%`, "--drip-delay": `${drip.delay}s`, "--drip-length": `${drip.length}s` } as Record<string, string>}>
            <img src="/assets/pickle-ooze.svg" alt="" />
          </span>
        ))}
      </span>
    </span>
  );
}



const rarityTileClass = (rarity: string) => {
  const classes: Record<string, string> = {
    Common: "border-slate-400/40 bg-slate-400/10 text-slate-200",
    Uncommon: "border-emerald-400/50 bg-emerald-500/10 text-emerald-200",
    Rare: "border-sky-400/50 bg-sky-500/10 text-sky-200",
    Epic: "border-violet-400/50 bg-violet-500/10 text-violet-200",
    Legendary: "border-amber-400/60 bg-amber-500/10 text-amber-200",
    Mythic: "border-rose-400/60 bg-rose-500/10 text-rose-200",
    Secret: "border-indigo-300/70 bg-indigo-950/50 text-indigo-100",
    Unique: "border-fuchsia-400/60 bg-fuchsia-500/10 text-fuchsia-200",
    Breadled: "border-yellow-300/70 bg-yellow-400/15 text-yellow-100",
  };
  return classes[rarity] || classes.Common;
};
const rewardEffectClassFor = (name: string, rarity: string) => {
  const cleanName = name.replace(/^Shiny /, "");
  if (cleanName === "Star Ship") return "";
  // Holy Bread is the only Breadlet with a glow.
  return `${cleanName === "Holy Bread" ? "golden-glow" : ""} ${cleanName === "Red Rex" ? "red-rex-bounce" : ""}`;
};

const shinyNameFor = (name: string) => name;



const wheelRarityFor = (reward: (typeof wheelRewards)[number]) => {
  if (reward.type === "material") return reward.material === "Gem" ? "Legendary" : "Epic";
  if (reward.amount >= 5000) return "Mythic";
  if (reward.amount >= 4000) return "Legendary";
  if (reward.amount >= 2000) return "Epic";
  if (reward.amount >= 1000) return "Rare";
  if (reward.amount >= 500) return "Uncommon";
  return "Common";
};

// "5 days", "3 months", "1 year" since the account was made.
const accountAgeLabel = (createdAt?: string | null) => {
  const created = Date.parse(String(createdAt || ""));
  if (!Number.isFinite(created)) return "—";
  const days = Math.floor((Date.now() - created) / 86400000);
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;
  if (days < 1) return "New today";
  if (days < 60) return plural(days, "day");
  if (days < 730) return plural(Math.floor(days / 30), "month");
  return plural(Math.floor(days / 365), "year");
};

// /api/player only sends the profile counts and Bazaar listings with ?full=1 (startup, login,
// opening your profile); other responses leave them out, so the last ones received are kept.
let lastFullPlayerData: { id: string; activity: any; listings: any[] } | null = null;
function playerFromServer(data: any): Player {
  const inventory = (data.inventory || []).map((name: string) => name === "Surgeon" ? "Doctor" : name);
  const kept = lastFullPlayerData?.id === data.profile.id ? lastFullPlayerData : null;
  if (data.activity || Array.isArray(data.listings)) lastFullPlayerData = { id: data.profile.id, activity: data.activity || kept?.activity || null, listings: Array.isArray(data.listings) ? data.listings : kept?.listings || [] };
  data = { ...data, activity: data.activity || kept?.activity, listings: Array.isArray(data.listings) ? data.listings : kept?.listings };
  return {
    id: data.profile.id,
    username: data.profile.username,
    password: "",
    tokens: data.profile.tokens || 0,
    mined: data.mine?.current_earnings_today || 0,
    inventory,
    equipped: (data.profile.equipped_blook_name === "Surgeon" ? "Doctor" : data.profile.equipped_blook_name) || inventory[0] || "",
    pickaxe: Math.max(0, (data.mine?.pickaxe_level || 1) - 1),
    listings: data.listings || [],
    clanTag: data.profile.clan_tag || "",
    materials: { ...emptyMaterials(), ...(data.materials || {}) },
    badges: data.profile.badges || data.profile.stats?.badges || [],
    friends: data.profile.friends || [],
    wheelSpun: Boolean(data.profile.wheel_spun),
    wheelSpunAt: data.profile.wheel_spun_at || undefined,
    termsVersion: data.profile.terms_version,
    capsulesOpened: data.activity?.capsulesOpened || 0,
    messagesSent: data.activity?.messagesSent || 0,
    completedTrades: data.activity?.completedTrades || 0,
    trainScore: data.mine?.total_tokens_mined || 0,
    exploreBeta: Boolean(data.profile.stats?.exploreBeta),
    discordPopupSeen: data.profile.stats?.discordPopupSeen === true,
    robloxPromoClaimed: Boolean(data.profile.stats?.robloxPromoClaimed),
    kidMode: data.profile.stats?.kidMode === true,
    chatMutedUntil: data.profile.stats?.chatMutedUntil || undefined,
    trustLevel: trustLevelOf(data.profile.stats),
    createdAt: data.profile.created_at || undefined,
    lockedBlooks: Array.isArray(data.profile.stats?.lockedBlooks) ? data.profile.stats.lockedBlooks : [],
    wishlist: Array.isArray(data.profile.stats?.wishlist) ? data.profile.stats.wishlist : [],
    shopBought: Array.isArray(data.profile.stats?.shopBought) ? data.profile.stats.shopBought : [],
    hideBadges: data.profile.stats?.hideBadges === true,
    blockedPlayers: Array.isArray(data.profile.stats?.blockedPlayers) ? data.profile.stats.blockedPlayers.filter((entry: any) => entry?.id) : [],
    birthday: typeof data.profile.stats?.birthday === "string" ? data.profile.stats.birthday : null,
  };
}


const bundleEntries = (bundle: MaterialBundle) => Object.entries(bundle);
const MAX_MARKETPLACE_PRICE = 2147483647;




const materialArtFor = (material: string) =>
  ({
    Gold: "/assets/gold.svg",
    Cloth: "/assets/cloth.svg",
    Gem: "/assets/gem.svg",
    Sugar: "/assets/sugar.svg",
    Flower: "/assets/flower.svg",
    Metal: "/assets/metal.svg",
  })[material] || "/assets/flower.svg";
const emptyMaterials = () =>
  materialNames.reduce<Record<string, number>>((all, material) => {
    all[material] = 0;
    return all;
  }, {});


const upgrades = [
  { name: "Basic Rock", art: "/assets/basic-rock.svg", cost: 0 },
  { name: "Topaz Pick", art: "/assets/topaz-rock.svg", cost: 250 },
  { name: "Diamond Pick", art: "/assets/diamond-rock.svg", cost: 750 },
  { name: "Emerald Pick", art: "/assets/emerald-rock.svg", cost: 1500 },
  { name: "Gold Pick", art: "/assets/gold-rock.svg", cost: 3000 },
];
const mineCapFor = (pickaxe: number) => [500, 1500, 2500, 3500, 4250, 5000][pickaxe] || 5000;

// Pack opening timeline (ms): the bag pops in, then drops off the screen, then the result shows.
const REVEAL_DROP_AT_MS = 1500;
const REVEAL_DONE_AT_MS = 2700;
// Auto open keeps going until Tokens run out or the player stops it; these are only safety caps.
const AUTO_OPEN_LIMIT = 1000;
const AUTO_OPEN_GUEST_LIMIT = 100;

// Give up on a stuck login instead of leaving the button hanging forever.
const AUTH_TIMEOUT_MS = 25000;
const UPDATING_MESSAGE = "🔨 Quick maintenance: Breadlet is updating right now. Try again in a minute.";

function MainPage() {
  const [player, setPlayer] = useState<Player | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [creatorOpen, setCreatorOpen] = useState(false);
  // /edit in chat (the owner only) opens and closes edit mode; /creator opens the Creator.
  useEffect(() => {
    const toggle = () => setEditMode((open) => !open);
    const openCreator = () => setCreatorOpen(true);
    window.addEventListener(TOGGLE_EDIT_MODE, toggle);
    window.addEventListener(OPEN_CREATOR, openCreator);
    return () => { window.removeEventListener(TOGGLE_EDIT_MODE, toggle); window.removeEventListener(OPEN_CREATOR, openCreator); };
  }, []);
  const [isGuest, setIsGuest] = useState(false);
  const [guestProgressUnlocked, setGuestProgressUnlocked] = useState(false);
  const [guestWelcomeOpen, setGuestWelcomeOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  // Closed the Discord pop-up this visit (it is saved as seen too, see app/components/discord-popup.tsx).
  const [discordClosed, setDiscordClosed] = useState(false);
  // The Gardens Reborn pop-up shows once per visit (closing it hides it until the next visit).
  const [robloxClosed, setRobloxClosed] = useState(() => {
    try { return typeof window !== "undefined" && window.sessionStorage.getItem("breadlet-roblox-promo-closed") === "1"; } catch { return false; }
  });
  // Only shown once the reward can actually be given (migration 0127 applied).
  const [robloxReady, setRobloxReady] = useState(false);
  useEffect(() => {
    if (robloxClosed || !robloxPromoLive()) return;
    let alive = true;
    void fetch("/api/roblox-promo").then((response) => response.json()).then((body) => { if (alive) setRobloxReady(body?.ready === true); }).catch(() => undefined);
    return () => { alive = false; };
  }, [robloxClosed]);
  const closeRobloxPromo = () => {
    setRobloxClosed(true);
    try { window.sessionStorage.setItem("breadlet-roblox-promo-closed", "1"); } catch { /* storage blocked */ }
  };
  // A click sound on every button (Settings > Sounds turns it off).
  useEffect(() => installClickSfx(), []);
  const resetClickCountRef = useRef(0);
  const resetNameRef = useRef("");
  const pendingGuestRef = useRef<Player | null>(null);
  const playerSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const gameplayBusyRef = useRef(false);
  const autoRef = useRef(false);
  const quickRef = useRef(false);
  const revealClickRef = useRef<(() => void) | null>(null);
  const latestPlayerRef = useRef<Player | null>(null);
  // Bags an admin put in stock with /stock. A ref too, so auto open's loop sees changes.
  const forcedStock = useForcedStock();
  const forcedStockRef = useRef(forcedStock);
  forcedStockRef.current = forcedStock;
  const userMenuRef = useRef<HTMLDivElement>(null);
  const [authFeedback, setAuthFeedback] = useState("");
  const [supabaseClient] = useState(() => createSupabaseClient());
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  // Birthday on sign-up, "MM-DD" (no year), for the Birthday badge.
  const [birthday, setBirthday] = useState("");
  // A friend's sign-up code (lib/referral-signup.ts). A ?ref=CODE link fills it in.
  const [referralCode, setReferralCode] = useState("");
  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get("ref");
    if (fromLink) { setReferralCode(fromLink.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16)); setAuthMode("signup"); }
  }, []);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [kidAccount, setKidAccount] = useState(false);
  const [parentPin, setParentPin] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [forgotPassword, setForgotPassword] = useState(false);
  const [tab, setTab] = useState<Tab>("profile");
  // The page-open animation only runs right after switching pages, so things that appear later
  // (like new chat messages) don't fade in.
  const [pageEntering, setPageEntering] = useState(false);
  useLayoutEffect(() => {
    setPageEntering(true);
    const timer = window.setTimeout(() => setPageEntering(false), 800);
    return () => window.clearTimeout(timer);
  }, [tab]);
  // Settings is a window over the page you're on; Other is a small pop-out from the menu.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  // Where the "More" button was, so its menu opens right beside it.
  const [otherAnchor, setOtherAnchor] = useState<{ top: number; right?: number; left?: number } | null>(null);
  useEffect(() => {
    if (tab === "settings") { setTab("profile"); setSettingsOpen(true); }
  }, [tab]);
  // Refreshing keeps you on the tab you were on (saved in this browser).
  // First run: switch to the saved tab (and don't save the starting "profile" over it).
  const tabRestored = useRef(false);
  useEffect(() => {
    if (!tabRestored.current) {
      tabRestored.current = true;
      const saved = savedTab();
      if (saved && saved !== tab) { setTab(saved); return; }
    }
    try { window.localStorage.setItem("breadlet-last-tab", tab); } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const [notice, setNotice] = useState("");
  // A player banned with a custom ban screen (lib/ban-screen.ts) sees only that.
  const [banScreen, setBanScreen] = useState<BanScreen | null>(null);
  // A password reset email link lands here with a sign-in token in the #hash.
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  useEffect(() => {
    const token = recoveryTokenFromUrl();
    const linkError = recoveryErrorFromUrl();
    if (token) setRecoveryToken(token);
    else if (linkError) setAuthFeedback(linkError);
    if (token || linkError || window.location.search.includes("reset=1")) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const [playerNotifications, setPlayerNotifications] = useState<PlayerNotification[]>([]);
  const seenNotificationIds = useRef(new Set<string>());
  // Bumped when a staff kill is broadcast to you, so notifications load right away.
  const [notificationPing, setNotificationPing] = useState(0);
  const [inboxToast, setInboxToast] = useState<{ type: string; title: string; message: string } | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [onlineProfileIds, setOnlineProfileIds] = useState<string[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<{ id: string; username: string; equippedBlook: string }[]>([]);
  const [presenceReady, setPresenceReady] = useState(false);
  const { emojis: customEmojis, canManage: canManageEmojis, reload: reloadEmojis } = useCustomEmojis(Boolean(supabaseClient) && !isGuest && Boolean(player));
  // { full: true } also reloads the profile counts and Bazaar listings (see playerFromServer).
  const refreshPlayerFromServer = useCallback(async (options?: { full?: boolean }) => {
    const refreshed = await fetch(options?.full === true ? "/api/player?full=1" : "/api/player", { cache: "no-store" }).catch(() => null);
    if (refreshed?.ok) setPlayer(playerFromServer(await refreshed.json()));
  }, []);
  // Buy a limited Breadlet off Ted's shelf (lib/limited-shop.ts). Returns an error, or "" when bought.
  const buyLimited = async (item: LimitedShopItem) => {
    const response = await fetch("/api/shop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: item.name }) }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (!response?.ok) return body?.error || "That didn't go through. Try again.";
    await refreshPlayerFromServer();
    return "";
  };
  const [viewedProfile, setViewedProfile] = useState<PublicProfile | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [tradeDoneNotice, setTradeDoneNotice] = useState("");
  const [newsOpen, setNewsOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  // Settings > Layout: which way the tabs are shown. Home tiles start on the home screen.
  const { settings: uiSettings } = useSettings();
  const navLayout = uiSettings.navLayout || "classic";
  const [homeOpen, setHomeOpen] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [socialsOpen, setSocialsOpen] = useState(false);
  // Kid accounts never land on a social tab (from a saved tab, a link or a shortcut).
  const kidMode = Boolean(player?.kidMode) && !isGuest;
  useEffect(() => {
    if (kidMode && KID_HIDDEN_TABS.includes(tab)) setTab("capsules");
  }, [kidMode, tab]);
  // Garden invite links (/?garden=<owner id>) open that player's garden once you're signed in.
  const [gardenVisit, setGardenVisit] = useState("");
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("garden") || "";
    if (/^[0-9a-f-]{36}$/i.test(id)) setGardenVisit(id);
  }, []);
  const gardenPlayerId = !isGuest && player?.id ? player.id : "";
  useEffect(() => {
    if (gardenVisit && gardenPlayerId) setTab("games");
  }, [gardenVisit, gardenPlayerId]);
  const leaveGarden = () => {
    if (gardenVisit) {
      const url = new URL(window.location.href);
      url.searchParams.delete("garden");
      window.history.replaceState(null, "", url.toString());
      setGardenVisit("");
    }
    setTab("capsules");
  };
  // A news post this player hasn't seen yet opens Breadlet News once, when they sign in or come back.
  // The newest post they've seen is remembered per player in this browser.
  const newsPlayerId = !isGuest && player?.id ? player.id : "";
  useEffect(() => {
    if (!newsPlayerId) return;
    const key = `breadlet-news-seen:${newsPlayerId}`;
    let cancelled = false;
    void (async () => {
      const response = await fetch("/api/news", { cache: "no-store" }).catch(() => null);
      const data = await response?.json().catch(() => null);
      const newest = Array.isArray(data?.posts) && data.posts[0]?.created_at ? String(data.posts[0].created_at) : "";
      if (cancelled || !newest) return;
      let seen = "";
      try { seen = window.localStorage.getItem(key) || ""; } catch { /* storage blocked */ }
      if (!seen || Date.parse(newest) > Date.parse(seen)) setNewsOpen(true);
      try { window.localStorage.setItem(key, newest); } catch { /* storage blocked */ }
    })();
    return () => { cancelled = true; };
  }, [newsPlayerId]);
  const [capsuleToConfirm, setCapsuleToConfirm] = useState<Capsule | null>(null);
  // Open lots of bags at once (Settings > Beta, or on for everyone from the Creator): the bags line
  // up in MultiOpenModal and the player taps each one open.
  const [multiReveal, setMultiReveal] = useState<{ capsule: Capsule; pulls: { reward: Reward; seed?: string }[] } | null>(null);
  const siteFeatures = useSiteEdits().features;
  const [reveal, setReveal] = useState<{
    capsule: Capsule;
    reward: Reward;
    track: Reward[];
    winnerIndex: number;
    phase: "charging" | "spinning" | "result";
    // The bonus garden seed shown after the Breadlet.
    bonus?: boolean;
  } | null>(null);
  const [oddsCapsule, setOddsCapsule] = useState<Capsule | null>(null);
  const [badgeInfo, setBadgeInfo] = useState<string | null>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [stockOddsOpen, setStockOddsOpen] = useState(false);
  // Quick open (faster animation) and auto open (keeps opening until out of Tokens or stopped).
  const [quickOpen, setQuickOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoCount, setAutoCount] = useState<number | null>(null);
  quickRef.current = quickOpen;
  latestPlayerRef.current = player;
  useEffect(() => {
    try { setQuickOpen(window.localStorage.getItem("breadlet-quick-open") === "1"); } catch {}
  }, []);
  const setQuickOpenSaved = (value: boolean) => {
    setQuickOpen(value);
    try { window.localStorage.setItem("breadlet-quick-open", value ? "1" : "0"); } catch {}
  };
  const [pendingDismantle, setPendingDismantle] = useState<string | null>(null);
  const [craftReveal, setCraftReveal] = useState<{ name: string; ingredients: MaterialBundle; phase: "processing" | "charging" | "output" } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [giftChatNotice, setGiftChatNotice] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [maintenanceBypassed, setMaintenanceBypassed] = useState(false);
  const [maintenanceModeActive, setMaintenanceModeActive] = useState(FORCE_MAINTENANCE);
  const [maintenanceCodeInput, setMaintenanceCodeInput] = useState("");
  const [maintenanceError, setMaintenanceError] = useState("");
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    if (!player || isGuest) {
      setPlayerNotifications([]);
      return;
    }
    let firstLoad = true;
    const load = () => fetch("/api/notifications", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : [])
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        const fresh = rows.filter((row) => !seenNotificationIds.current.has(row.id));
        rows.forEach((row) => seenNotificationIds.current.add(row.id));
        if (fresh.some((row) => row.type === "admin_gift" || row.type === "bazaar_sale" || row.type === "trade_completed" || row.type === "referral")) void refreshPlayerFromServer();
        // Mentions, sales and trades: a toast and chime for new ones (one summary on page load).
        const settings = readSettings();
        const freshInbox = fresh.filter((row) => isInboxType(row.type) && (row.type !== "mention" || settings.chatMentions) && (row.type !== "trade_completed" || settings.tradeOffers));
        if (freshInbox.length) {
          const latest = freshInbox[freshInbox.length - 1];
          if (settings.popups) setInboxToast(firstLoad && freshInbox.length > 1
            ? { type: "summary", title: `You have ${freshInbox.length} new notifications`, message: "Click here to open your Inbox." }
            : { type: latest.type, title: latest.payload.title || "New notification", message: latest.payload.message || "" });
          if (settings.sounds) {
            if (freshInbox.some((row) => row.type === "trade_completed" || row.type === "bazaar_sale") && !firstLoad) playSfx("success");
            else playChime();
          }
        }
        firstLoad = false;
        setPlayerNotifications(rows);
      })
      .catch(() => undefined);
    void load();
    // Every 60s (was 20s) to go easy on the database's disk budget.
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 60000);
    return () => window.clearInterval(timer);
  }, [isGuest, player?.id, refreshPlayerFromServer, notificationPing]);
  // Staff kills are announced on this channel; the WASTED screen only shows if the server has one.
  const killPlayerId = !isGuest && player?.id ? player.id : "";
  useEffect(() => {
    const client = supabaseClient;
    if (!killPlayerId || !client) return;
    const channel = client.channel("breadlet-kills")
      .on("broadcast", { event: "kill" }, ({ payload }) => { if (payload?.targetId === killPlayerId) setNotificationPing((value) => value + 1); })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [killPlayerId, supabaseClient]);

  useEffect(() => {
    if (!inboxToast) return;
    const timer = window.setTimeout(() => setInboxToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [inboxToast]);

  // Pop-ups are only for notifications outside the Inbox (admin gifts, Breadlet swaps).
  const popupNotifications = playerNotifications.filter((item) => !isInboxType(item.type) && item.type !== "killed");
  // A staff "kill" (app/api/moderation): the WASTED screen, which clears itself after a few seconds.
  const killNotification = playerNotifications.find((item) => item.type === "killed");
  useEffect(() => {
    if (!killNotification) return;
    const timer = window.setTimeout(() => void markNotificationsRead({ id: killNotification.id }), 5500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [killNotification?.id]);
  const inboxUnreadCount = playerNotifications.filter((item) => isInboxType(item.type)).length;
  // Red numbers on the Chat (unread @mentions) and Clans (join requests, accepted requests) tabs.
  const tabBadgeTypes: Partial<Record<Tab, string[]>> = { chat: ["mention"], clan: ["clan_request", "clan_joined"] };
  const tabBadgeCount = (id: Tab) => id === "inbox" ? inboxUnreadCount : playerNotifications.filter((item) => tabBadgeTypes[id]?.includes(item.type)).length;
  // The red number on a tab (every layout: sidebar, rail, bottom bar, More menu and home tiles).
  const tabBadge = (id: Tab) => {
    const count = tabBadgeCount(id);
    return count > 0 ? <span className="nav-unread-badge" aria-label={`${count} new`}>{count > 9 ? "9+" : count}</span> : null;
  };

  const markNotificationsRead = async (body: { id: string } | { all: true }) => {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => undefined);
    setPlayerNotifications((notifications) => "all" in body ? notifications.filter((item) => !isInboxType(item.type)) : notifications.filter((item) => item.id !== body.id));
  };

  // Opening Chat or Clans clears that tab's red number.
  useEffect(() => {
    const types = tabBadgeTypes[tab];
    if (!types) return;
    playerNotifications.filter((item) => types.includes(item.type)).forEach((item) => void markNotificationsRead({ id: item.id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, playerNotifications]);

  const dismissPlayerNotification = async () => {
    const current = popupNotifications[0];
    if (current) await markNotificationsRead({ id: current.id });
  };

  useEffect(() => {
    if (!userMenuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) setUserMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [userMenuOpen]);

  // Tells the update-recovery script in layout.tsx that the game's scripts loaded and React is running.
  useEffect(() => {
    (window as Window & { __breadletReady?: boolean }).__breadletReady = true;
    try { window.sessionStorage.removeItem("breadlet-update-reloads"); } catch {}
  }, []);

  useEffect(() => {
    const restoreGuest = () => {
      const persistentGuest = window.localStorage.getItem(guestPlayerKey);
      const savedGuest = persistentGuest || window.sessionStorage.getItem(guestSessionPlayerKey);
      if (!savedGuest) return false;
      setPlayer(JSON.parse(savedGuest));
      setIsGuest(true);
      setGuestProgressUnlocked(Boolean(persistentGuest));
      return true;
    };
    if (supabaseClient) {
      // getSession reads the saved session locally (no network); /api/player then verifies it,
      // with a time limit so a slow login server can't leave the loading screen up forever.
      // getSession can wait on the network to refresh an old token; never let it hang startup.
      // If it's slow, ask /api/player anyway: it reads the login cookie on the server.
      const slowSession = new Promise<{ data: { session: unknown } }>((resolve) => window.setTimeout(() => resolve({ data: { session: "unknown" } }), 8000));
      Promise.race([supabaseClient.auth.getSession(), slowSession]).then(async ({ data }) => {
        if (!data.session) {
          restoreGuest();
          return;
        }
        // A hiccup (e.g. the site restarting during a deploy) must not look like being signed out:
        // retry, and only show the login screen when the server actually says the session is gone.
        let response: Response | null = null;
        for (let attempt = 0; attempt < 4; attempt += 1) {
          if (attempt) await new Promise((resolve) => window.setTimeout(resolve, attempt * 2000));
          response = await fetch("/api/player?full=1", { signal: AbortSignal.timeout(12000) }).catch(() => null);
          if (response?.ok || response?.status === 401 || response?.status === 403) break;
        }
        if (response?.status === 403) {
          const body = await response.json().catch(() => null);
          if (body?.banScreen) return setBanScreen(body.banScreen);
          // A banned device or network: sign out and show why, with the appeal form.
          if (body?.signOut) {
            await supabaseClient.auth.signOut().catch(() => undefined);
            setNotice(body.error || "This device or network is banned from Breadlet.");
            restoreGuest();
            return;
          }
        }
        if (response?.ok) {
          setIsGuest(false);
          setPlayer(playerFromServer(await response.json()));
          return;
        }
        if (response?.status !== 401) setNotice("Breadlet couldn't load your account right now. Refresh the page in a moment; you're still logged in.");
        restoreGuest();
      }).catch(() => restoreGuest()).finally(() => setBooting(false));
      return;
    }
    setBooting(false);
    if (restoreGuest()) return;
    const saved = window.localStorage.getItem(playerKey);
    if (saved) {
      const old = JSON.parse(saved);
      if (old.password)
        (() => {
          const inventory = (old.inventory || []).map((name: string) => name === "Surgeon" ? "Doctor" : name);
        setPlayer({
          listings: [],
          pickaxe: 0,
          clanTag: "",
          ...old,
          tokens: old.tokens || 0,
          inventory,
          equipped: String(old.equipped || "").replace(/^Shiny /, "").replace(/^Surgeon$/, "Doctor"),
          materials: { ...emptyMaterials(), ...(old.materials || {}) },
          badges: old.badges || [],
          friends: old.friends || [],
          wheelSpun: false,
        });
        })();
    }
  }, [supabaseClient]);
  useEffect(() => {
    // Mirror the device ID cookie into localStorage so clearing cookies doesn't make a "new" device.
    try {
      const cookieId = document.cookie.match(/(?:^|; )breadlet_device=([0-9a-f-]{36})/i)?.[1];
      const savedId = window.localStorage.getItem("breadlet-device");
      if (savedId && /^[0-9a-f-]{36}$/i.test(savedId) && savedId !== cookieId) document.cookie = `breadlet_device=${savedId}; path=/; max-age=315360000; samesite=lax`;
      else if (!savedId && cookieId) window.localStorage.setItem("breadlet-device", cookieId);
    } catch {}
  }, []);
  useEffect(() => {
    if (!supabaseClient) return;
    fetch("/api/admin").then((response) => setAdminUnlocked(response.ok)).catch(() => setAdminUnlocked(false));
  }, [supabaseClient]);
  useEffect(() => {
    if (!supabaseClient || !player?.id || isGuest) {
      setOnlinePlayers([]);
      setOnlineProfileIds([]);
      setPresenceReady(false);
      return;
    }
    setPresenceReady(false);
    const channel = supabaseClient.channel("breadlet-online", { config: { presence: { key: player.id } } });
    const syncPresence = () => {
      const state = channel.presenceState<{ profileId: string; username: string; equippedBlook: string }>();
      const uniquePlayers = new Map<string, { id: string; username: string; equippedBlook: string }>();
      Object.values(state).flat().forEach((entry) => {
        if (entry.profileId) uniquePlayers.set(entry.profileId, { id: entry.profileId, username: entry.username, equippedBlook: entry.equippedBlook || "" });
      });
      const next = Array.from(uniquePlayers.values());
      setOnlinePlayers(next);
      setOnlineProfileIds(next.map((entry) => entry.id));
      setPresenceReady(true);
    };
    channel.on("presence", { event: "sync" }, syncPresence).subscribe((status) => {
      if (status === "SUBSCRIBED") void channel.track({ profileId: player.id, username: player.username, equippedBlook: player.equipped || "" });
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") setPresenceReady(true);
    });
    const timeout = window.setTimeout(() => setPresenceReady(true), 3000);
    return () => {
      window.clearTimeout(timeout);
      void supabaseClient.removeChannel(channel);
      setOnlinePlayers([]);
      setOnlineProfileIds([]);
    };
  }, [isGuest, player?.equipped, player?.id, player?.username, supabaseClient]);
  // Most-players-online record: report who's online only when it beats the record we know of,
  // at most once every 30s, so this costs almost nothing.
  const knownOnlineRecord = useRef<number | null>(null);
  const lastRecordReport = useRef(0);
  useEffect(() => {
    if (!player?.id || isGuest) return;
    fetch("/api/online-record", { cache: "no-store" }).then((response) => (response.ok ? response.json() : null)).then((data) => {
      if (data) knownOnlineRecord.current = Number(data.record) || 0;
    }).catch(() => undefined);
  }, [isGuest, player?.id]);
  useEffect(() => {
    if (knownOnlineRecord.current === null || onlinePlayers.length <= knownOnlineRecord.current || Date.now() - lastRecordReport.current < 30000) return;
    lastRecordReport.current = Date.now();
    fetch("/api/online-record", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: onlinePlayers.map((entry) => entry.id) }) })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (data) knownOnlineRecord.current = Number(data.record) || knownOnlineRecord.current; })
      .catch(() => undefined);
  }, [onlinePlayers]);
  useEffect(() => {
    const logo = document.querySelector('header img[alt="Breadlet logo"]');
    if (!logo) return;
    const goToProfile = () => setTab("wheel");
    logo.addEventListener("click", goToProfile);
    return () => logo.removeEventListener("click", goToProfile);
  }, []);
  const save = (next: Player, options: { inventory?: boolean } = {}): Promise<boolean> => {
    setPlayer(next);
    if (isGuest) {
      if (guestProgressUnlocked) {
        window.localStorage.setItem(guestPlayerKey, JSON.stringify(next));
      } else {
        window.sessionStorage.setItem(guestSessionPlayerKey, JSON.stringify(next));
      }
      return Promise.resolve(true);
    }
    if (supabaseClient) {
      const currentSave = playerSaveQueueRef.current.catch(() => undefined).then(async () => {
        try {
        const payloadPlayer = { equipped: next.equipped };
        const response = await fetch("/api/player", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ player: payloadPlayer }),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          setNotice(body?.error || "Could not save your player data.");
          return false;
        }
        const savedPlayer = await response.json();
        setPlayer(playerFromServer(savedPlayer));
        return true;
        } catch {
          setNotice("Could not reach the save service. Your latest changes are still on screen; retry before refreshing.");
          return false;
        }
      });
      playerSaveQueueRef.current = currentSave.then(() => undefined);
      return currentSave;
    }
    window.localStorage.setItem(playerKey, JSON.stringify(next));
    return Promise.resolve(true);
  };
  const playAction = async (action: Record<string, unknown>) => {
    if (gameplayBusyRef.current) {
      setNotice("Your previous action is still processing.");
      return null;
    }
    gameplayBusyRef.current = true;
    try {
      await playerSaveQueueRef.current;
      const response = await fetchGameplayApi({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
      const result = await response.json();
      if (!response.ok) {
        setNotice(result.error || "Gameplay action failed.");
        return null;
      }
      setPlayer(playerFromServer(result.player));
      return result as { results: { capsule: string; reward: Reward; seed?: string }[]; crateReward?: (typeof wheelRewards)[number]; tokensEarned: number };
    } catch {
      setNotice("Could not reach the gameplay server. Refresh before retrying.");
      return null;
    } finally {
      gameplayBusyRef.current = false;
    }
  };
  const claimTedSecret = async (): Promise<{ triggered: boolean; claimed: boolean } | null> => {
    if (!player) return null;
    try {
      if (isGuest) {
        if (player.inventory.includes("Ted")) return { triggered: true, claimed: false };
        const saved = await save({ ...player, inventory: [...player.inventory, "Ted"] }, { inventory: true });
        return saved ? { triggered: true, claimed: true } : null;
      }
      const response = await fetchSecretApi({ method: "POST" });
      const result = await response.json();
      if (!response.ok) {
        setNotice(result.error || "Could not claim Ted.");
        return null;
      }
      if (result.claimed && result.player) setPlayer(playerFromServer(result.player));
      return { triggered: Boolean(result.triggered), claimed: Boolean(result.claimed) };
    } catch {
      setNotice("Could not claim Ted. Please try again.");
      return null;
    }
  };
  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (forgotPassword) {
      if (resetNameRef.current !== username.trim().toLowerCase()) { resetNameRef.current = username.trim().toLowerCase(); resetClickCountRef.current = 0; }
      resetClickCountRef.current += 1;
      const clicks = resetClickCountRef.current;
      if (clicks === 5) {
        setGuestProgressUnlocked(true);
        const guestToSave = isGuest ? player : pendingGuestRef.current;
        if (guestToSave) {
          window.localStorage.setItem(guestPlayerKey, JSON.stringify(guestToSave));
        }
        pendingGuestRef.current = null;
        setAuthFeedback("Secret unlocked: guest progress will now be saved in this browser.");
        return;
      }
      if (clicks > 1) {
        setAuthFeedback(`${5 - clicks} more reset clicks to unlock guest saves.`);
        return;
      }
      if (username.trim().length < 3) {
        setNotice("Enter your username first.");
        return;
      }
      const resetResponse = await fetch("/api/auth/reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim() }),
      });
      const resetBody = await resetResponse.json().catch(() => null);
      setAuthFeedback(resetBody?.message || resetBody?.error || "Password reset request failed.");
      return;
    }
    // New accounts need MIN_PASSWORD characters; logging in still accepts older 4+ character passwords.
    if (username.trim().length < 3 || password.length < (authMode === "signup" ? MIN_PASSWORD : 4)) {
      setNotice(authMode === "signup"
        ? `Use a username with 3+ characters and a password with at least ${MIN_PASSWORD} characters.`
        : "Enter your username and password.");
      return;
    }
    if (supabaseClient) {
      try {
        await finishAccountLogin();
      } catch {
        setNotice(UPDATING_MESSAGE);
      }
      return;
    }
    async function finishAccountLogin() {
      let result: { error: { message: string } | null; data?: { session?: unknown } };
      if (authMode === "signup") {
        const signupResponse = await fetch("/api/auth/signup", {
          method: "POST",
          signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
          headers: { "Content-Type": "application/json", "x-breadlet-fp": await deviceFingerprint() },
          body: JSON.stringify(kidAccount ? { username: username.trim(), password, acceptedTerms, kidAccount: true, parentPin, birthday: /^\d{2}-\d{2}$/.test(birthday) ? birthday : undefined } : { email: email.trim(), username: username.trim(), password, acceptedTerms, referralCode: referralCode.trim() || undefined, birthday: /^\d{2}-\d{2}$/.test(birthday) ? birthday : undefined }),
        });
        const signupBody = await signupResponse.json().catch(() => null);
        if (signupBody?.banScreen) return setBanScreen(signupBody.banScreen);
        if (!signupResponse.ok) {
          result = { error: { message: signupBody?.error || (signupResponse.status >= 500 ? UPDATING_MESSAGE : "Could not create your account.") } };
        } else {
          const loginResponse = await fetch("/api/auth/login", {
            method: "POST",
            signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
            headers: { "Content-Type": "application/json", "x-breadlet-fp": await deviceFingerprint() },
            body: JSON.stringify({ username: username.trim(), password }),
          });
          const loginBody = await loginResponse.json().catch(() => null);
          if (loginBody?.banScreen) return setBanScreen(loginBody.banScreen);
          result = { error: loginResponse.ok ? null : { message: loginBody?.error || "Account created, but automatic login failed." } };
        }
      } else {
        const loginResponse = await fetch("/api/auth/login", {
          method: "POST",
          signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
          headers: { "Content-Type": "application/json", "x-breadlet-fp": await deviceFingerprint() },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const loginBody = await loginResponse.json().catch(() => null);
        if (loginBody?.banScreen) return setBanScreen(loginBody.banScreen);
        // A 5xx with no JSON body means the server is restarting for an update, not a wrong password.
        result = { error: loginResponse.ok ? null : { message: loginBody?.error || (loginResponse.status >= 500 ? UPDATING_MESSAGE : "Log in failed. Check your username and password, then try again.") } };
      }
      if (result.error) {
        setNotice(result.error.message);
        return;
      }
      await fetch("/api/player", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: username.trim(), tokens: 1000, materials: emptyMaterials() }) }).catch(() => null);
      if (authMode === "signup") await fetch("/api/player/terms", { method: "POST" }).catch(() => null);
      // Retry while the server finishes restarting instead of silently doing nothing.
      let response: Response | null = null;
      for (let attempt = 0; attempt < 4 && !response?.ok; attempt += 1) {
        if (attempt) await new Promise((resolve) => window.setTimeout(resolve, attempt * 2000));
        response = await fetch("/api/player?full=1", { signal: AbortSignal.timeout(12000) }).catch(() => null);
      }
      if (response?.ok) {
        pendingGuestRef.current = null;
        setIsGuest(false);
        setPlayer(playerFromServer(await response.json()));
        setViewedProfile(null);
        setNotice("");
        setTourOpen(true);
      } else setNotice(UPDATING_MESSAGE);
      return;
    }
    const firstFiftyCount = Number(window.localStorage.getItem(firstFiftyKey) || "0");
    const badges = firstFiftyCount < 50 ? ["First 50"] : [];
    window.localStorage.setItem(firstFiftyKey, String(Math.min(50, firstFiftyCount + 1)));
    save({
      username: username.trim(),
      password,
      tokens: 1000,
      mined: 0,
      inventory: [],
      equipped: "",
      pickaxe: 0,
      listings: [],
      clanTag: "",
      materials: emptyMaterials(),
      badges,
      friends: [],
      wheelSpun: false,
    });
    setIsGuest(false);
    setViewedProfile(null);
    setNotice("");
    setTourOpen(true);
  };
  const acceptTerms = async () => {
    if (!player) return false;
    const accepted = { ...player, termsVersion: TERMS_VERSION };
    if (isGuest) return save(accepted);
    const response = await fetch("/api/player/terms", { method: "POST" }).catch(() => null);
    if (response?.ok) setPlayer(accepted);
    return Boolean(response?.ok);
  };
  const startGuest = () => {
    const persistentGuest = window.localStorage.getItem(guestPlayerKey);
    const savedGuest = persistentGuest || window.sessionStorage.getItem(guestSessionPlayerKey);
    const storedPlayer: Player | null = savedGuest ? JSON.parse(savedGuest) : pendingGuestRef.current;
    const guestInventory = storedPlayer ? [...storedPlayer.inventory] : [];
    if (storedPlayer && !storedPlayer.guestStarterRemoved) {
      const oldStarterIndex = guestInventory.indexOf("Bread Blook");
      if (oldStarterIndex !== -1) guestInventory.splice(oldStarterIndex, 1);
    }
    const guestPlayer: Player = storedPlayer ? {
      ...storedPlayer,
      inventory: guestInventory,
      equipped: storedPlayer.equipped === "Bread Blook" && !guestInventory.includes("Bread Blook") ? guestInventory[0] || "" : storedPlayer.equipped,
      materials: { ...emptyMaterials(), ...storedPlayer.materials },
      guestStarterRemoved: true,
    } : {
      username: "Guest",
      password: "",
      tokens: 1000,
      mined: 0,
      inventory: [],
      equipped: "",
      pickaxe: 0,
      listings: [],
      clanTag: "",
      materials: emptyMaterials(),
      badges: [],
      friends: [],
      wheelSpun: false,
      guestStarterRemoved: true,
    };
    setIsGuest(true);
    setPlayer(guestPlayer);
    pendingGuestRef.current = null;
    setTab(savedTab() || "wheel");
    setNotice("");
    setGuestWelcomeOpen(true);
    if (guestProgressUnlocked) {
      window.localStorage.setItem(guestPlayerKey, JSON.stringify(guestPlayer));
    } else {
      window.sessionStorage.setItem(guestSessionPlayerKey, JSON.stringify(guestPlayer));
    }
  };
  const addFriend = async (friendUsername: string) => {
    if (!player || !supabaseClient) {
      if (player) save({ ...player, friends: Array.from(new Set([...(player.friends || []), friendUsername])) });
      return;
    }
    const searchResponse = await fetch(`/api/players/search?q=${encodeURIComponent(friendUsername)}`);
    const matches = searchResponse.ok ? await searchResponse.json() : [];
    const match = Array.isArray(matches) ? matches.find((item: { username: string }) => item.username.toLowerCase() === friendUsername.toLowerCase()) : null;
    if (!match) {
      setNotice("Player not found.");
      return;
    }
    const response = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ friendProfileId: match.id }),
    });
    if (!response.ok) {
      setNotice("Could not send the friend request.");
      return;
    }
    const result = await response.json().catch(() => ({}));
    setNotice(result.relation === "friends" ? `You and ${match.username} are now friends!` : `Friend request sent to ${match.username}.`);
  };
  const openPlayerProfile = async (username: string) => {
    if (!player || username.toLowerCase() === player.username.toLowerCase()) {
      setViewedProfile(null);
      setTab("profile");
      return;
    }
    const response = await fetch(`/api/players/search?q=${encodeURIComponent(username)}`, { cache: "no-store" });
    const matches = response.ok ? await response.json().catch(() => []) : [];
    const profile = Array.isArray(matches) ? matches.find((candidate: PublicProfile) => candidate.username.toLowerCase() === username.toLowerCase()) : null;
    if (!profile) {
      setNotice("That player's profile could not be loaded.");
      return;
    }
    setViewedProfile(profile);
    setTab("profile");
  };
  const spinWheel = async (): Promise<(typeof wheelRewards)[number] | null> => {
    if (!player) return null;
    if (!isGuest) return (await playAction({ action: "crate" }))?.crateReward || null;
    let roll = Math.random() * wheelRewards.reduce((total, entry) => total + entry.chance, 0);
    const reward = wheelRewards.find((entry) => { roll -= entry.chance; return roll < 0; }) || wheelRewards[0];
    const nextMaterials = { ...player.materials };
    if (reward.type === "material" && reward.material) {
      nextMaterials[reward.material] = (nextMaterials[reward.material] || 0) + reward.amount;
    }
    const nextPlayer = {
      ...player,
      tokens: reward.type === "tokens" ? player.tokens + reward.amount : player.tokens,
      materials: nextMaterials,
      wheelSpun: !isGuest,
    };
    await save(nextPlayer);
    return reward;
  };
  // How long each step of the pack opening lasts (ms); Quick open makes it much shorter.
  const revealTimes = () => quickRef.current
    ? { drop: 180, done: 400, dwell: 250 }
    : { drop: REVEAL_DROP_AT_MS, done: REVEAL_DONE_AT_MS, dwell: 1500 };
  // Plays the bag animation. Resolves once it's dismissed: by a click, or by itself during auto open.
  const playReveal = (capsule: Capsule, reward: Reward, bonus = false) => new Promise<void>((resolve) => {
    const timers: number[] = [];
    const times = revealTimes();
    let phase: "charging" | "spinning" | "result" = "charging";
    const setPhase = (next: typeof phase) => {
      phase = next;
      setReveal((current) => (current ? { ...current, phase: next } : null));
    };
    const finish = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      revealClickRef.current = null;
      setReveal(null);
      resolve();
    };
    // A click skips ahead to the result, then closes it. During auto open it stops auto open.
    revealClickRef.current = () => {
      if (autoRef.current) {
        autoRef.current = false;
        finish();
        return;
      }
      if (phase !== "result") {
        timers.forEach((timer) => window.clearTimeout(timer));
        setPhase("result");
        playSfx("reveal");
        return;
      }
      finish();
    };
    if (bonus) {
      phase = "result";
      setReveal({ capsule, reward, track: [], winnerIndex: 0, phase: "result", bonus: true });
      playSfx("reveal");
      if (autoRef.current) timers.push(window.setTimeout(finish, times.dwell + 400));
      return;
    }
    setReveal({ capsule, reward, track: [], winnerIndex: 0, phase: "charging" });
    timers.push(window.setTimeout(() => setPhase("spinning"), times.drop));
    timers.push(window.setTimeout(() => {
      setPhase("result");
      playSfx("reveal");
      if (autoRef.current) timers.push(window.setTimeout(finish, times.dwell));
    }, times.done));
  });
  const openCapsule = async (capsule: Capsule): Promise<boolean> => {
    const current = latestPlayerRef.current;
    if (!current) return false;
    if (isSeasonalPackLocked(capsule.name, new Date(), forcedStockRef.current)) {
      setNotice(`The ${capsule.name} opens on ${opensOnLabel(capsule.name)}.`);
      return false;
    }
    if (!isMarketPackInStock(capsule.name, new Date(), forcedStockRef.current)) {
      setNotice(`${capsule.name} is out of stock. Check back after the next hourly refresh.`);
      return false;
    }
    if (!isGuest) {
      const result = await playAction({ action: "open", quantities: { [capsule.name]: 1 } });
      const reward = result?.results[0]?.reward;
      if (!reward) return false;
      await playReveal(capsule, reward);
      // 1 in 8 bags also has a garden seed: it shows next, like a second pull.
      const seed = result?.results[0]?.seed;
      if (seed) await playReveal(capsule, seedReward(seed), true);
      return true;
    }
    const finalReward = rollGuestReward(capsule);
    const saved = await save({ ...current, inventory: [...current.inventory, finalReward.name] }, { inventory: true });
    if (!saved) return false;
    await playReveal(capsule, finalReward);
    return true;
  };
  // Guests roll in the browser (their Breadlets are only kept on this device).
  const rollGuestReward = (capsule: Capsule): Reward => {
    const total = capsule.pool.reduce((sum, reward) => sum + chanceFor(capsule, reward), 0);
    let roll = Math.random() * total;
    const reward = capsule.pool.find((item) => {
      const chance = chanceFor(capsule, item);
      roll -= chance;
      return chance > 0 && roll <= 0;
    }) || capsule.pool[0];
    return { ...reward, name: shinyNameFor(reward.name) };
  };
  // Opens several of one bag in a single request, then lines them up to tap open (MultiOpenModal).
  const openMany = async (capsule: Capsule, count: number): Promise<boolean> => {
    if (count <= 1) return openCapsule(capsule);
    const current = latestPlayerRef.current;
    if (!current) return false;
    if (isSeasonalPackLocked(capsule.name, new Date(), forcedStockRef.current)) {
      setNotice(`The ${capsule.name} opens on ${opensOnLabel(capsule.name)}.`);
      return false;
    }
    if (!isMarketPackInStock(capsule.name, new Date(), forcedStockRef.current)) {
      setNotice(`${capsule.name} is out of stock. Check back after the next hourly refresh.`);
      return false;
    }
    if (!isGuest) {
      if (current.tokens < capsule.price * count) {
        setNotice(`You need ${(capsule.price * count).toLocaleString()} Tokens to open ${count} ${capsule.name}s.`);
        return false;
      }
      const result = await playAction({ action: "open", quantities: { [capsule.name]: count } });
      if (!result?.results?.length) return false;
      setMultiReveal({ capsule, pulls: result.results.map((entry) => ({ reward: entry.reward, seed: entry.seed })) });
      return true;
    }
    const rolled = Array.from({ length: count }, () => rollGuestReward(capsule));
    const saved = await save({ ...current, inventory: [...current.inventory, ...rolled.map((reward) => reward.name)] }, { inventory: true });
    if (!saved) return false;
    setMultiReveal({ capsule, pulls: rolled.map((reward) => ({ reward })) });
    return true;
  };
  // Opens the same pack again and again until Tokens run out, it sells out, or the player clicks.
  const startAutoOpen = async (capsule: Capsule) => {
    if (autoRef.current) return;
    autoRef.current = true;
    setAutoOpen(true);
    setAutoCount(0);
    let opened = 0;
    let reason = "";
    let failed = false;
    while (autoRef.current) {
      const current = latestPlayerRef.current;
      if (!current) break;
      if (!isMarketPackInStock(capsule.name, new Date(), forcedStockRef.current)) { reason = `${capsule.name} sold out`; break; }
      if (!isGuest && current.tokens < capsule.price) { reason = "you ran out of Tokens"; break; }
      if (opened >= (isGuest ? AUTO_OPEN_GUEST_LIMIT : AUTO_OPEN_LIMIT)) { reason = "that's the most for one session"; break; }
      if (!(await openCapsule(capsule))) { failed = true; break; }
      opened += 1;
      setAutoCount(opened);
    }
    reason = reason || (autoRef.current ? "" : "you stopped it");
    autoRef.current = false;
    setAutoOpen(false);
    setAutoCount(null);
    // When an open itself failed, its own error message is already showing.
    if (!failed) setNotice(`Auto open stopped${reason ? `: ${reason}` : ""}. Opened ${opened} bag${opened === 1 ? "" : "s"}.`);
  };
  // Keyboard shortcuts (desktop): 1-8 switch tabs, Esc closes the top pop-up, Space on Ted's Shop
  // opens the last bag again (still asking to confirm). Ignored while typing.
  const shortcutTabsRef = useRef<Tab[]>([]);
  const lastShopCapsuleRef = useRef<Capsule | null>(null);
  const shortcutStateRef = useRef({ tab: "" as Tab | "", busy: false, auto: false });
  const openShopCapsuleRef = useRef<(capsule: Capsule) => void>(() => undefined);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      const modal = Array.from(document.querySelectorAll<HTMLElement>(".modal-layer")).pop();
      if (event.key === "Escape" && modal) {
        const close = Array.from(modal.querySelectorAll<HTMLButtonElement>("button")).find((button) => /close|cancel/i.test(button.getAttribute("aria-label") || "") || ["Close", "×", "Cancel"].includes(button.textContent?.trim() || ""));
        close?.click();
        return;
      }
      if (modal || shortcutStateRef.current.busy) return;
      if (/^[1-9]$/.test(event.key)) {
        const next = shortcutTabsRef.current[Number(event.key) - 1];
        if (next) { event.preventDefault(); setTab(next); }
        return;
      }
      if (event.key === " " && shortcutStateRef.current.tab === "capsules" && lastShopCapsuleRef.current) {
        event.preventDefault();
        openShopCapsuleRef.current(lastShopCapsuleRef.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Chat message to scroll to when chat opens (from an @mention in the Inbox).
  const [chatJump, setChatJump] = useState("");
  // Claim reminder: a button (and one chime) once the hourly Tokens claim is ready again.
  const [claimReady, setClaimReady] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const closeClaim = useCallback(() => setClaimOpen(false), []);
  const claimWasReady = useRef<boolean | null>(null);
  useEffect(() => {
    if (!player || isGuest) { setClaimReady(false); return; }
    const spunAt = player.wheelSpunAt ? new Date(player.wheelSpunAt).getTime() : 0;
    const check = () => {
      const ready = Date.now() >= spunAt + 3600000;
      // Chime only when it turns ready while playing, not on page load.
      if (ready && claimWasReady.current === false && readSettings().sounds) playChime();
      claimWasReady.current = ready;
      setClaimReady(ready);
    };
    check();
    const timer = window.setInterval(check, 15000);
    return () => window.clearInterval(timer);
  }, [player?.wheelSpunAt, isGuest, Boolean(player)]);
  // Locked Breadlets and the wishlist save to the account (guests keep them for this visit).
  const savePref = (key: "lockedBlooks" | "wishlist", list: string[]) => {
    setPlayer((current) => (current ? { ...current, [key]: list } : current));
    if (isGuest) return;
    void fetch("/api/player/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [key]: list }) })
      .then(async (response) => { if (!response.ok) setNotice((await response.json().catch(() => ({}))).error || "That didn't save. Try again."); })
      .catch(() => setNotice("That didn't save. Try again."));
  };
  const toggleInList = (key: "lockedBlooks" | "wishlist", name: string) => {
    const list = player?.[key] || [];
    savePref(key, list.includes(name) ? list.filter((item) => item !== name) : [...list, name]);
  };
  const toggleLock = (name: string) => toggleInList("lockedBlooks", name);
  // Hide badges / block players: saved to the account right away.
  const savePrefs = (patch: { hideBadges?: boolean; blockedPlayers?: BlockedPlayer[] }) => {
    setPlayer((current) => (current ? { ...current, ...patch } : current));
    if (isGuest) return;
    void fetch("/api/player/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) })
      .then(async (response) => { if (!response.ok) setNotice((await response.json().catch(() => ({}))).error || "That didn't save. Try again."); })
      .catch(() => setNotice("That didn't save. Try again."));
  };
  const toggleBlock = (target: BlockedPlayer) => {
    const list = player?.blockedPlayers || [];
    savePrefs({ blockedPlayers: list.some((entry) => entry.id === target.id) ? list.filter((entry) => entry.id !== target.id) : [...list, target] });
  };
  const toggleWish = (name: string) => toggleInList("wishlist", name);
  const withoutLocked = (quantities: Record<string, number>, verb: string) => {
    const locked = new Set(player?.lockedBlooks || []);
    const skipped = Object.keys(quantities).filter((name) => locked.has(name) && quantities[name] > 0);
    if (skipped.length) setNotice(`Skipped locked Breadlet${skipped.length === 1 ? "" : "s"}: ${skipped.join(", ")}. Unlock ${skipped.length === 1 ? "it" : "them"} to ${verb}.`);
    return Object.fromEntries(Object.entries(quantities).filter(([name]) => !locked.has(name)));
  };
  const equip = (name: string) => {
    if (player) {
      save({ ...player, equipped: name });
      setNotice(`${name} equipped.`);
    }
  };
  // count: how many copies to sell (the sell picker in a Breadlet's card chooses it).
  const sell = (name: string, count = 1) => {
    if (!player || player.inventory.length <= 1) return;
    if (isUnsellableBreadlet(name)) return setNotice(`${untradableReason(name)} and can't be sold.`);
    if (!isInventorySellable(name, rarityFor(name))) return setNotice(`${name} is Unique, so it can't be sold from your inventory. List it on the Bazaar or trade it.`);
    if (!isGuest) {
      void massSell({ [name]: count });
      return;
    }
    const owned = player.inventory.filter((item) => item === name).length;
    const amount = Math.min(count, owned, player.inventory.length - 1);
    if (amount <= 0) return;
    const inventory = [...player.inventory];
    for (let sold = 0; sold < amount; sold += 1) inventory.splice(inventory.indexOf(name), 1);
    const value = sellValueForBlook(name, rarityFor(name)) * amount;
    save({
      ...player,
      tokens: player.tokens + value,
      inventory,
      equipped: inventory.includes(player.equipped) ? player.equipped : inventory[0],
    }, { inventory: true });
    playSfx("coin");
    setNotice(`${amount > 1 ? `${amount}x ` : ""}${name} sold for ${value.toLocaleString()} Tokens.`);
  };
  const massSell = async (quantities: Record<string, number>) => {
    if (!player) return false;
    const unique = Object.keys(quantities).filter((name) => !isInventorySellable(name, rarityFor(name)) && quantities[name] > 0);
    const requested = Object.fromEntries(Object.entries(withoutLocked(quantities, "sell")).filter(([name, quantity]) => quantity > 0 && isInventorySellable(name, rarityFor(name))));
    if (unique.length) setNotice(unique.length === 1 ? (isUnsellableBreadlet(unique[0]) ? `${untradableReason(unique[0])} and can't be sold.` : `${unique[0]} is Unique, so it can't be sold from your inventory.`) : `${unique.join(", ")} can't be sold from your inventory (Unique or removed from the game).`);
    if (!Object.keys(requested).length) {
      if (!unique.length) setNotice("Choose at least one extra Breadlet to sell.");
      return false;
    }
    if (!isGuest) {
      const result = await playAction({ action: "sell", quantities: requested });
      if (!result) return false;
      playSfx("coin");
      setNotice(`Breadlets sold for ${result.tokensEarned.toLocaleString()} Tokens.`);
      return true;
    }
    if (isGuest) {
      const remaining = [...player.inventory];
      let tokensEarned = 0;
      Object.entries(requested).forEach(([name, requestedAmount]) => {
        const ownedCount = remaining.filter((item) => item === name).length;
        const amount = Math.min(requestedAmount, Math.max(0, ownedCount - 1));
        for (let sold = 0; sold < amount; sold += 1) remaining.splice(remaining.indexOf(name), 1);
        tokensEarned += amount * sellValueForBlook(name, rarityFor(name));
      });
      if (!tokensEarned) return false;
      save({ ...player, tokens: player.tokens + tokensEarned, inventory: remaining }, { inventory: true });
      setNotice(`Breadlets sold for ${tokensEarned.toLocaleString()} Tokens.`);
      return true;
    }
    return false;
  };
  const massDismantle = async (quantities: Record<string, number>) => {
    if (!player) return false;
    const requested = Object.fromEntries(Object.entries(withoutLocked(quantities, "recycle")).filter(([, quantity]) => quantity > 0));
    if (!Object.keys(requested).length) {
      setNotice("Choose at least one extra Breadlet to recycle.");
      return false;
    }
    if (!isGuest) {
      const result = await playAction({ action: "dismantle", quantities: requested });
      if (!result) return false;
      setNotice("Breadlets recycled into materials.");
      return true;
    }
    const remaining = [...player.inventory];
    const materials = { ...player.materials };
    let recycled = 0;
    Object.entries(requested).forEach(([name, requestedAmount]) => {
      const ownedCount = remaining.filter((item) => item === name).length;
      const amount = Math.min(requestedAmount, Math.max(0, ownedCount - 1));
      for (let count = 0; count < amount; count += 1) remaining.splice(remaining.indexOf(name), 1);
      bundleEntries(dismantleBundleFor(name, rarityFor(name))).forEach(([material, perCopy]) => {
        materials[material] = (materials[material] || 0) + perCopy * amount;
      });
      recycled += amount;
    });
    if (!recycled) return false;
    await save({ ...player, inventory: remaining, materials }, { inventory: true });
    setNotice(`${recycled} Breadlets recycled into materials.`);
    return true;
  };
  const buyUpgrade = (index: number) => {
    if (!player || index <= player.pickaxe) return;
    const upgrade = upgrades[index];
    if (!isGuest && player.tokens < upgrade.cost) {
      setNotice(`You need ${upgrade.cost} Tokens for ${upgrade.name}.`);
      return;
    }
    save({ ...player, tokens: isGuest ? player.tokens : player.tokens - upgrade.cost, pickaxe: index });
    setNotice(`${upgrade.name} equipped.`);
  };
  const createListing = async (blook: string, price: number) => {
    if (
      !player ||
      !player.inventory.includes(blook) ||
      !Number.isSafeInteger(price) ||
      price > MAX_MARKETPLACE_PRICE ||
      price < 1
    ) {
      setNotice(`Choose an owned Bread and a whole-number price from 1 to ${MAX_MARKETPLACE_PRICE.toLocaleString()}.`);
      return;
    }
    if (supabaseClient && !isGuest) {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", blook, price }),
      });
      if (res.ok) {
        const index = player.inventory.indexOf(blook);
        const inventory = player.inventory.filter((_, i) => i !== index);
        const nextPlayer = {
          ...player,
          inventory,
          equipped: player.equipped === blook ? "" : player.equipped,
        };
        const listRes = await fetch("/api/marketplace");
        if (listRes.ok) {
          const rows = await listRes.json();
          nextPlayer.listings = rows;
        }
        setPlayer(nextPlayer);
        setNotice(`${blook} listed in the Bazaar.`);
        return;
      }
      setNotice((await res.json().catch(() => ({}))).error || "Could not create the listing.");
      return;
    }
    const listing = { id: Date.now(), seller: player.username, blook, price };
    save({ ...player, listings: [...player.listings, listing] });
    setNotice(`${blook} listed in the Bazaar.`);
  };
  const cancelListing = async (listing: Listing) => {
    if (!player || isGuest || !supabaseClient) {
      if (player) save({ ...player, listings: player.listings.filter((item) => item.id !== listing.id) });
      return;
    }
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", listingId: listing.id }),
    });
    if (!res.ok) {
      setNotice((await res.json().catch(() => ({}))).error || "Could not take down this listing.");
      return;
    }
    const nextPlayer = { ...player, inventory: [...player.inventory, listing.blook] };
    const listRes = await fetch("/api/marketplace");
    if (listRes.ok) nextPlayer.listings = await listRes.json();
    setPlayer(nextPlayer);
    setNotice(`${listing.blook} taken down and returned to your inventory.`);
  };
  const buyListing = async (listing: Listing) => {
    if (!player) return;
    if (!isGuest && player.tokens < listing.price) {
      setNotice("You need more Tokens for this listing.");
      return;
    }
    if (supabaseClient && !isGuest) {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy", listingId: listing.id }),
      });
      if (res.ok) {
        playSfx("coin");
        const nextPlayer = {
          ...player,
          tokens: player.tokens - listing.price,
          inventory: [...player.inventory, listing.blook],
        };
        const listRes = await fetch("/api/marketplace");
        if (listRes.ok) {
          const rows = await listRes.json();
          nextPlayer.listings = rows;
        }
        setPlayer(nextPlayer);
        setSelectedListing(null);
        setNotice(`${listing.blook} purchased.`);
        return;
      }
      setNotice((await res.json().catch(() => ({}))).error || "Could not buy this listing.");
      return;
    }
    save({ ...player, tokens: isGuest ? player.tokens : player.tokens - listing.price, inventory: [...player.inventory, listing.blook], listings: player.listings.filter((item) => item.id !== listing.id) }, { inventory: true });
    setSelectedListing(null);
    setNotice(`${listing.blook} purchased.`);
  };
  const redeemPromo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!player || isGuest) return;
    const code = promoCode.trim();
    if (code === "Breadlet2.0") {
      const response = await fetch("/api/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(result.error || "Promo redemption failed.");
        return;
      }
      setPlayer((current) => current ? { ...current, tokens: current.tokens + Number(result.amount || 1000) } : current);
      setPromoCode("");
      setNotice("Promo redeemed: +1,000 Tokens.");
    } else if (code.toLowerCase() === "bad") {
      const response = await fetch("/api/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return setNotice(result.error || "Promo redemption failed.");
      setPlayer((current) => current ? { ...current, tokens: current.tokens + Number(result.amount || 500) } : current);
      setPromoCode("");
      setNotice("Promo redeemed: +500 tokens.");
    } else if (code.toLowerCase() === "breadletislands32") {
      const response = await fetch("/api/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return setNotice(result.error || "Promo redemption failed.");
      setPlayer((current) => current ? { ...current, exploreBeta: true } : current);
      setPromoCode("");
      setTab("explore");
      // Explore stays hidden from the sidebar; entering the code is the only way in.
      setNotice("Welcome to Breadlet Explore! 🏝️");
    } else if (code.toLowerCase() === "discord_ted35") {
      const response = await fetch("/api/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return setNotice(result.error || "Promo redemption failed.");
      setPlayer((current) => current ? { ...current, inventory: [...current.inventory, "Discord Ted"] } : current);
      setPromoCode("");
      setNotice("Promo redeemed: you got Discord Ted! It's in your Breadlets.");
    } else if (code === MAINTENANCE_BYPASS_CODE) {
      const unlocked = await unlockAdminWithCode(code);
      if (unlocked) {
        setTab("admin");
        setNotice("Admin access enabled.");
      } else {
        setNotice("Admin access could not be enabled. Make sure you're logged in and try again.");
      }
    } else setNotice("That promo code is not active.");
  };
  const grantReward = async (targetId: string, reward: { operation?: "add" | "remove"; tokens?: number; candy?: number; blookName?: string; badge?: string; material?: string; materialAmount?: number }) => {
    if (!adminUnlocked) return;
    const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetId, ...reward }) });
    if (!response.ok) return setNotice((await response.json().catch(() => null))?.error || "Admin resource update failed.");
    setNotice(reward.operation === "remove" ? "Resource removed." : "Resource added.");
  };
  const moderateAccount = async (action: "ban" | "unban" | "delete", payload: Record<string, unknown>) => {
    const response = action === "delete"
      ? await fetch(`/api/admin?targetId=${encodeURIComponent(String(payload.targetId || ""))}`, { method: "DELETE" })
      : await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setNotice(result.error || `Could not ${action} account.`);
      return false;
    }
    if (action === "delete") setNotice(`${result.username || "Account"} deleted. Its username is available again.`);
    else if (action === "unban") setNotice("Player unbanned. They can log in again.");
    else {
      setNotice(`Ban applied. The player will see the reason when they try to log in.${typeof result.devices === "number" ? ` Banned ${result.devices} device${result.devices === 1 ? "" : "s"} and ${result.ips} IP${result.ips === 1 ? "" : "s"}.` : ""}`);
    }
    return true;
  };
  const salvage = async (name: string) => {
    if (!player || player.inventory.length <= 1) return false;
    if (!isGuest) {
      const result = await playAction({ action: "dismantle", name });
      if (!result) return false;
      setNotice(`${name} dismantled into a five-material bundle.`);
      return true;
    }
    const index = player.inventory.indexOf(name);
    if (index === -1) return false;
    const inventory = player.inventory.filter(
      (_, itemIndex) => itemIndex !== index,
    );
    const bundle = dismantleBundleFor(name, rarityFor(name));
    const saved = await save({
      ...player,
      inventory,
      equipped: player.equipped === name ? inventory[0] : player.equipped,
      materials: {
        ...player.materials,
        ...Object.fromEntries(
          bundleEntries(bundle).map(([material, amount]) => [
            material,
            (player.materials[material] || 0) + amount,
          ]),
        ),
      },
    }, { inventory: true });
    if (!saved) return false;
    setNotice(`${name} dismantled into a five-material bundle.`);
    return true;
  };
  const craft = async (name: string) => {
    const recipe = craftRecipeFor(name);
    if (!player || !recipe) return;
    if (!isGuest) {
      const result = await playAction({ action: "craft", name });
      if (!result) return;
      setCraftReveal({ name, ingredients: recipe.ingredients, phase: "processing" });
      window.setTimeout(() => setCraftReveal((current) => current ? { ...current, phase: "charging" } : null), 1400);
      window.setTimeout(() => setCraftReveal((current) => current ? { ...current, phase: "output" } : null), 2700);
      return;
    }
    const missing = isGuest ? undefined : bundleEntries(recipe.ingredients).find(
      ([material, amount]) => (player.materials[material] || 0) < amount,
    );
    if (missing) {
      setNotice(`You need more ${missing[0]} to craft ${name}.`);
      return;
    }
    const materials = { ...player.materials };
    if (!isGuest) {
      bundleEntries(recipe.ingredients).forEach(([material, amount]) => {
        materials[material] = (materials[material] || 0) - amount;
      });
    }
    const next = { ...player, materials };
    save(next);
    setCraftReveal({ name, ingredients: recipe.ingredients, phase: "processing" });
    window.setTimeout(() => {
      setCraftReveal((current) => current ? { ...current, phase: "charging" } : null);
    }, 1400);
    window.setTimeout(() => {
      void save({ ...next, inventory: [...next.inventory, name] }, { inventory: true }).then((saved) => {
        if (saved) setCraftReveal({ name, ingredients: recipe.ingredients, phase: "output" });
        else setCraftReveal(null);
      });
    }, 2700);
  };
  const setClan = (tag: string) => {
    if (player) {
      save({ ...player, clanTag: tag.trim().slice(0, 5).toUpperCase() });
      setNotice(
        `Clan tag set to ${tag.trim().slice(0, 5).toUpperCase() || "none"}.`,
      );
    }
  };
  useEffect(() => {
    if (window.sessionStorage.getItem(MAINTENANCE_BYPASS_KEY) === "1") {
      setMaintenanceBypassed(true);
    }
    fetch("/api/maintenance")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (data) setMaintenanceModeActive(FORCE_MAINTENANCE || Boolean(data.maintenanceMode)); })
      .catch(() => undefined);
  }, []);
  const unlockAdminWithCode = async (code: string) => {
    try {
      const response = await fetch("/api/admin/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (response.ok) {
        setAdminUnlocked(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };
  const submitMaintenanceBypass = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = maintenanceCodeInput.trim();
    if (code !== MAINTENANCE_BYPASS_CODE) {
      setMaintenanceError("Incorrect access code.");
      return;
    }
    window.sessionStorage.setItem(MAINTENANCE_BYPASS_KEY, "1");
    setMaintenanceBypassed(true);
    setMaintenanceError("");
    // Best-effort: grants real admin_roles access if the user already has a session.
    void unlockAdminWithCode(code);
  };
  const toggleMaintenance = async (next: boolean) => {
    const response = await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maintenanceMode: next }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setNotice(result.error || "Could not update maintenance mode.");
      return;
    }
    setMaintenanceModeActive(next);
    setNotice(`Maintenance mode ${next ? "enabled" : "disabled"}.`);
  };
  const leaveSession = () => {
    if (isGuest && player && !guestProgressUnlocked) {
      pendingGuestRef.current = player;
    }
    if (isGuest) window.sessionStorage.removeItem(guestSessionPlayerKey);
    setPlayer(null);
    setIsGuest(false);
    setUserMenuOpen(false);
    if (!isGuest) supabaseClient?.auth.signOut();
    window.localStorage.removeItem(playerKey);
  };
  if (maintenanceModeActive && !maintenanceBypassed)
    return (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0b1622] px-5">
        <div className="w-full max-w-sm rounded-3xl border border-[#3d91cd] bg-[#103f75] p-8 text-center shadow-2xl">
          <Hammer size={56} className="maintenance-hammer mx-auto text-[#ffe27a]" />
          <h1 className="mt-4 text-2xl font-black text-[#bde8ff]">Down for Maintenance</h1>
          <p className="mt-2 text-sm text-[#d9f3ff]">Breadlet is getting hammered on right now. Check back soon!</p>
          <form onSubmit={submitMaintenanceBypass} className="mt-6 space-y-3">
            <input
              type="password"
              value={maintenanceCodeInput}
              onChange={(event) => setMaintenanceCodeInput(event.target.value)}
              placeholder="Admin access code"
              autoComplete="off"
              className="w-full rounded-xl border border-[#3d91cd]/50 bg-[#0b2a4d] px-4 py-3 text-sm text-white placeholder:text-[#6ea3ce] focus:outline-none"
            />
            {maintenanceError && <p className="text-xs font-bold text-red-300">{maintenanceError}</p>}
            <button type="submit" className="w-full rounded-2xl bg-[#39a8f5] px-4 py-3 font-black text-[#031426] transition hover:bg-[#73c8ff]">
              Enter
            </button>
          </form>
        </div>
      </div>
    );
  if (recoveryToken) return <ResetPasswordScreen accessToken={recoveryToken} onDone={(message) => { setRecoveryToken(null); setAuthFeedback(message); }} />;
  if (banScreen) return <BanCrawl screen={banScreen} />;
  if (!player && booting) return <BootScreen />;
  if (!player)
    return (
      <LoginScreen
        username={username}
        email={email}
        password={password}
        setUsername={setUsername}
        setEmail={setEmail}
        birthday={birthday}
        setBirthday={setBirthday}
        referralCode={referralCode}
        setReferralCode={setReferralCode}
        acceptedTerms={acceptedTerms}
        setAcceptedTerms={setAcceptedTerms}
        kidAccount={kidAccount}
        setKidAccount={setKidAccount}
        parentPin={parentPin}
        setParentPin={setParentPin}
        setPassword={setPassword}
        authMode={authMode}
        setAuthMode={setAuthMode}
        forgotPassword={forgotPassword}
        setForgotPassword={setForgotPassword}
        login={login}
        notice={notice}
        closeNotice={() => setNotice("")}
        authFeedback={authFeedback}
        startGuest={startGuest}
        resetClickCountRef={resetClickCountRef}
        setAuthFeedback={setAuthFeedback}
      />
    );
  const nav: NavItem[] = [
    { id: "event", label: "Event", icon: <RoundStarIcon size={20} /> },
    {
      id: "capsules",
      label: "Goodybags",
      icon: <GoodybagsPictureIcon size={20} />,
    },
    {
      id: "inventory",
      label: "Breadlets",
      icon: <BreadletsPictureIcon size={20} />,
    },
    { id: "clan", label: "Clans", icon: <SwordsIcon size={20} /> },
    {
      id: "market",
      label: "Bazaar",
      icon: <GavelIcon size={20} />,
    },
    {
      id: "chat",
      label: "Chat",
      icon: <ChatIcon size={20} />,
    },
    { id: "leaderboard", label: "Leaderboard", icon: <TrophyIcon size={20} /> },
    // The Garden is open to everyone signed in (guests and kid accounts can't use it).
    ...(!isGuest && !kidMode ? [{ id: "games" as Tab, label: "Garden", icon: <Sprout size={20} strokeWidth={2.2} /> }] : []),
  ];
  const visibleNav = isGuest
    ? nav.filter((item) => !["clan", "market", "chat", "leaderboard"].includes(item.id))
    : kidMode ? nav.filter((item) => !KID_HIDDEN_TABS.includes(item.id)) : nav;
  shortcutTabsRef.current = visibleNav.map((item) => item.id).filter((id) => !["inbox", "news", "other"].includes(id));
  // Settings > Layout groups (Grouped sidebar) and the tabs that fit on the Bottom bar.
  const groupOf: Record<string, string> = { event: "Play", capsules: "Play", games: "Play", inventory: "Collection", crafting: "Collection", chat: "Social", inbox: "Social", clan: "Social", leaderboard: "Social", market: "Market" };
  const navGroups = ["Play", "Collection", "Social", "Market", "More"].map((title) => ({ title, items: visibleNav.filter((item) => (groupOf[item.id] || "More") === title) }));
  const bottomMain = visibleNav.filter((item) => ["capsules", "inventory", "market", "chat"].includes(item.id)).slice(0, 4);
  const bottomMainFallback = bottomMain.length >= 3 ? bottomMain : visibleNav.slice(0, 4);
  const bottomMore = visibleNav.filter((item) => !bottomMainFallback.includes(item));
  const goTab = (id: Tab) => {
    setHomeOpen(false);
    setMoreOpen(false);
    // The Garden button goes straight to your garden (Butterfly Catching was removed).
    if (id === "games") setTab("games");
    else if (id === "inbox") setInboxOpen(true);
    else if (id === "news") setNewsOpen(true);
    else if (id === "other") {
      // From the side menu: open beside its button (to the right of it).
      const button = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-id="other"]')).find((element) => element.offsetParent);
      const box = button?.getBoundingClientRect();
      setOtherAnchor(box ? { top: box.top, left: box.right + 8 } : null);
      setOtherOpen((open) => !open);
    }
    else if (id === "settings") setSettingsOpen(true);
    else { setOtherOpen(false); setTab(id); }
  };
  const layoutExtras = (
    <div className="layout-extras">
      <button type="button" onClick={() => { setViewedProfile(null); goTab("profile"); }}><CircleUserRound size={18} />Profile</button>
      <button type="button" onClick={() => goTab("settings")}><SettingsIcon size={18} />Settings</button>
      <button type="button" onClick={() => { setNewsOpen(true); setMoreOpen(false); }}><Newspaper size={18} />News</button>
      {!kidMode && <button type="button" onClick={() => { setSocialsOpen(true); setMoreOpen(false); }}><Users size={18} />Socials</button>}
      {!kidMode && <button type="button" onClick={() => { setProjectsOpen(true); setMoreOpen(false); }}><GitBranch size={18} />Other projects</button>}
      <button type="button" onClick={leaveSession}><LogOut size={18} />{isGuest ? "End session" : "Log out"}</button>
    </div>
  );
  openShopCapsuleRef.current = (capsule) => { if (autoOpen) void startAutoOpen(capsule); else setCapsuleToConfirm(capsule); };
  shortcutStateRef.current = { tab, busy: Boolean(reveal) || autoCount !== null, auto: autoOpen };
  return (
    <main className={`breadlet-blue-theme nav-${navLayout} sidebar-glass min-h-screen bg-[#0c3b70] text-white flex flex-col md:h-screen md:overflow-hidden md:flex-row`}>
      {/* Left Blooket-style Persistent Sidebar */}
      <aside className="breadlet-sidebar w-full md:w-[204px] md:h-screen md:overflow-y-auto shrink-0 border-r border-[#3d91cd]/30 bg-[#072a54] p-3 flex flex-col justify-between z-20 shadow-xl">
        <div>
          {/* Logo Header */}
          <button type="button" className="sidebar-brand" data-tour-target="profile" aria-label="Open my profile" onClick={() => { setViewedProfile(null); setTab("profile"); }}>
            <span className="sidebar-wordmark"><img src="/assets/breadlet-logo-2.svg" alt="Breadlet" /></span>
          </button>

          {/* Icon rail layout: the Breadlet icon at the top opens your profile. */}
          <button type="button" className="rail-logo" aria-label="Open my profile" onClick={() => { setViewedProfile(null); setTab("profile"); }}><img src="/assets/breadlet-icon.svg" alt="" /></button>

          {/* Sidebar Nav Buttons */}
          <nav className="sidebar-nav mt-1 space-y-1.5">
            {(navLayout === "grouped" ? navGroups : [{ title: "", items: visibleNav }]).map((group) => group.items.length > 0 && (
              <div key={group.title || "all"} className="sidebar-nav-group">
                {group.title && <p className="sidebar-nav-heading">{group.title}</p>}
            {group.items.map((item) => (
              <button
                key={item.id}
                data-tour-target={item.id}
                data-nav-id={item.id}
                onClick={() => goTab(item.id)}
                aria-current={tab === item.id ? "page" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 font-extrabold text-sm transition ${
                  tab === item.id
                    ? "bg-[#39a8f5] text-white shadow-md"
                    : "text-[#9cc8e8] hover:bg-[#103f75] hover:text-white"
                }`}
              >
                {item.icon}
                <span className="flex min-w-0 flex-col items-start leading-none"><span>{item.label}</span></span>
                {item.id === "profile" && inboxUnreadCount > 0 && <span className="nav-unread-badge" aria-label={`${inboxUnreadCount} unread in your Inbox`}>{inboxUnreadCount > 9 ? "9+" : inboxUnreadCount}</span>}
                {tabBadge(item.id)}
              </button>
            ))}
              </div>
            ))}
          </nav>
        </div>

        {tradeDoneNotice && (
          <div role="status" className="mt-4 rounded-xl border border-white/15 bg-black p-3 text-sm text-white shadow-lg">
            <p className="font-black">Trade completed</p>
            <p className="mt-1 text-white/75">Your trade with <b>{tradeDoneNotice}</b> went through.</p>
            <button type="button" onClick={() => setTradeDoneNotice("")} className="mt-2 w-full rounded-lg bg-white/10 px-2 py-1 text-xs font-bold hover:bg-white/20">Dismiss</button>
          </div>
        )}

        {kidMode && <p className="kid-mode-pill" title="Chat, trading and outside links are off. A grown-up can change this in Settings.">🧸 Kid mode</p>}
        {!kidMode && <button type="button" onClick={() => setProjectsOpen(true)} className="other-projects-link mx-auto mb-1 mt-auto text-xs font-bold text-white/70 underline-offset-2 hover:text-[#bde8ff] hover:underline">Other projects</button>}
        {/* Sidebar Footer Controls */}
        <div className="sidebar-footer flex items-center justify-center gap-7 bg-[#13120F] py-4 text-white">
          {!kidMode && <a title="GitHub" href="https://github.com/pretendbreadkid-byte/Breadlet/tree/master" target="_blank" rel="noreferrer" className="hover:text-[#bde8ff] transition"><GitBranch size={18} /></a>}
          {!kidMode && <button type="button" title="Socials" aria-label="Breadlet socials" onClick={() => setSocialsOpen(true)} className="hover:text-[#ffb36b] transition"><Users size={18} /></button>}
          <button type="button" title="Breadlet News" aria-label="Breadlet News" onClick={() => setNewsOpen(true)} className="hover:text-[#bde8ff] transition"><Newspaper size={18} /></button>
          <button title={isGuest ? "End guest session" : "Log out"} onClick={leaveSession} className="hover:text-red-300 transition"><LogOut size={20} /></button>
        </div>
      </aside>
      <NewsPanel open={newsOpen} onClose={() => setNewsOpen(false)} canReact={!kidMode} />
      {navLayout === "bottom" && (
        <nav className="layout-bottom-bar" aria-label="Main tabs">
          {bottomMainFallback.map((item) => (
            <button key={item.id} type="button" data-nav-id={item.id} onClick={() => goTab(item.id)} aria-current={tab === item.id ? "page" : undefined}>
              {item.icon}<span>{item.label}</span>{tabBadge(item.id)}
            </button>
          ))}
          <button type="button" onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen} className={moreOpen ? "is-open" : ""}>
            <ChevronDown size={20} style={{ transform: moreOpen ? "none" : "rotate(180deg)" }} /><span>More</span>
          </button>
          {moreOpen && (
            <div className="layout-more" role="menu">
              {bottomMore.map((item) => (
                <button key={item.id} type="button" data-nav-id={item.id} onClick={() => goTab(item.id)} aria-current={tab === item.id ? "page" : undefined}>{item.icon}{item.label}{tabBadge(item.id)}</button>
              ))}
              {layoutExtras}
            </div>
          )}
        </nav>
      )}
      {projectsOpen && !kidMode && createPortal(
        <div className="link-popup-layer" onClick={() => setProjectsOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="other-projects-title" onClick={(event) => event.stopPropagation()} className="link-popup">
            <header className="link-popup-header">
              <h2 id="other-projects-title">Like Breadlet? Play our other projects!</h2>
              <button type="button" onClick={() => setProjectsOpen(false)} aria-label="Close" className="link-popup-close">×</button>
            </header>
            <div className="link-popup-body">
              <a href="https://blooket-art-maker.onrender.com/#/" target="_blank" rel="noreferrer" className="link-popup-row">
                <span className="link-popup-icon" style={{ background: "#c2185b" }}>🫐</span>
                <span><b>BlookBerry (beta)</b><small>A fun Blook creative website.</small></span>
              </a>
              <a href="https://www.roblox.com/games/119645210462656/Evolution-simulator" target="_blank" rel="noreferrer" className="link-popup-row">
                <span className="link-popup-icon" style={{ background: "#2e7d32" }}>🧬</span>
                <span><b>Evolution Simulator (Roblox)</b><small>A fun game about evolving and mutations.</small></span>
              </a>
            </div>
          </div>
        </div>,
        document.body,
      )}
      {socialsOpen && !kidMode && createPortal(
        <div className="link-popup-layer" onClick={() => setSocialsOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="socials-title" onClick={(event) => event.stopPropagation()} className="link-popup">
            <header className="link-popup-header">
              <h2 id="socials-title">Breadlet socials</h2>
              <button type="button" onClick={() => setSocialsOpen(false)} aria-label="Close" className="link-popup-close">×</button>
            </header>
            <div className="link-popup-body">
              <a href="https://discord.gg/HUvyD7z9sc" target="_blank" rel="noreferrer" className="link-popup-row">
                <span className="link-popup-icon" style={{ background: "#5865F2" }}><MessageCircle size={22} /></span>
                <span><b>Discord</b><small>Chat, trade and get help.</small></span>
              </a>
              <a href="https://www.youtube.com/@Breadblook" target="_blank" rel="noreferrer" className="link-popup-row">
                <span className="link-popup-icon" style={{ background: "#ffffff" }}><img src="/assets/breadlets/youtube-bag/youtube-logo.svg" alt="" /></span>
                <span><b>YouTube</b><small>@Breadblook</small></span>
              </a>
              <a href="https://x.com/Breadlet_News" target="_blank" rel="noreferrer" className="link-popup-row">
                <span className="link-popup-icon" style={{ background: "#000000" }}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#fff" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg></span>
                <span><b>X</b><small>@Breadlet_News</small></span>
              </a>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen md:h-screen md:min-h-0 md:overflow-y-auto">
        {/* Top Header Bar */}

        {/* The name / Tokens / Inbox box floats in the top-right corner (one short row on desktop); pages get top padding so it never covers them. */}
        <div className="workspace-island relative z-30 flex w-fit max-w-[calc(100vw-1.5rem)] shrink-0 items-center gap-2 self-end rounded-2xl border border-[#3d91cd]/50 bg-[#103f75] px-2 py-2 shadow-xl sm:gap-3 sm:px-3">
          {claimReady && !claimOpen && tab !== "wheel" && tab !== "capsules" && (
            <button type="button" onClick={() => setClaimOpen(true)} className="claim-ready-pill" title="Your hourly Tokens claim is ready">
              <img src="/assets/token.svg" alt="" aria-hidden="true" />Claim ready!
            </button>
          )}
          <div className="workspace-summary flex min-w-0 items-center gap-2 sm:gap-4">
            {/* Tokens Balance Counter */}
            <div className="workspace-tokens flex items-center gap-2 font-black text-[#ffe2a0]" aria-label={`${player.tokens.toLocaleString()} Tokens`}>
              <img src="/assets/token.svg" alt="" className="h-8 w-8" />
              <span className="text-xl">{player.tokens.toLocaleString()}</span>
            </div>

            {/* Corner Username Dropdown */}
            <div ref={userMenuRef} className="workspace-account relative pointer-events-auto">
              {/* The Inbox bell, beside the name button. */}
              {!isGuest && (
                <button type="button" className="workspace-bell pointer-events-auto" onClick={() => setInboxOpen(true)} aria-label={inboxUnreadCount ? `Inbox, ${inboxUnreadCount} unread` : "Inbox"} title="Inbox">
                  <Bell size={20} strokeWidth={2.4} fill="currentColor" />
                  {inboxUnreadCount > 0 && <span className="nav-unread-badge">{inboxUnreadCount > 9 ? "9+" : inboxUnreadCount}</span>}
                </button>
              )}
              <button
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="workspace-account-button flex max-w-[calc(100vw-8rem)] items-center gap-2 rounded-xl border border-[#3c3a34] bg-[#13120F] px-2 py-2 font-black text-[#e9bd67] transition hover:bg-[#27251F] sm:max-w-none sm:gap-2.5 sm:px-3.5"
              >
                <div className="flex h-6 w-6 items-center justify-center overflow-hidden">
                  {player.equipped ? <BlookImg name={player.equipped} className="h-full w-full" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}
                </div>
                <span title={player.username} className="min-w-0 max-w-[min(52vw,22rem)] whitespace-normal break-words text-left leading-tight [overflow-wrap:anywhere] sm:max-w-[24rem]">{player.username}</span>
                <ChevronDown size={18} />
              </button>

              {userMenuOpen && (
                <div className="workspace-account-menu absolute right-0 z-50 mt-2 max-h-[calc(100vh-6rem)] w-56 overflow-y-auto rounded-2xl border border-[#3c3a34] bg-[#13120F] p-2 shadow-2xl">
                  <button
                    onClick={() => {
                      setTab("profile");
                      setUserMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-[#bde8ff] hover:bg-[#18558f]"
                  >
                    <CircleUserRound size={18} />
                    Profile
                  </button>
                  <button
                    onClick={() => {
                      setSettingsOpen(true);
                      setUserMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-[#bde8ff] hover:bg-[#18558f]"
                  >
                    <SettingsIcon size={18} />
                    Settings
                  </button>
                  {!isGuest && !kidMode && (
                    <button
                      onClick={() => {
                        setTab("referrals");
                        setUserMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-[#bde8ff] hover:bg-[#18558f]"
                    >
                      <Gift size={18} />
                      Refer a Friend
                    </button>
                  )}
                  {!isGuest && !kidMode && (
                    <button
                      onClick={() => {
                        setTab("applications");
                        setUserMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-[#bde8ff] hover:bg-[#18558f]"
                    >
                      <FileText size={18} />
                      Applications
                    </button>
                  )}
                  {adminUnlocked && (
                    <button
                      onClick={() => {
                        setTab("admin");
                        setUserMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-[#ffe2a0] hover:bg-[#18558f]"
                    >
                      <Crown size={18} />
                      Admin Panel
                    </button>
                  )}
                  {!isGuest && player.username.toLowerCase() === ADMIN_USERNAME && (
                    <button
                      onClick={() => {
                        setCreatorOpen(true);
                        setUserMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-[#ffe2a0] hover:bg-[#18558f]"
                    >
                      <Sparkles size={18} />
                      Creator
                    </button>
                  )}
                  <hr className="my-1 border-[#3d91cd]/40" />
                  <hr className="my-1 border-[#3d91cd]/40" />
                  <button onClick={() => { setNewsOpen(true); setUserMenuOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold"><Newspaper size={18} />News</button>
                  <button onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); setOtherAnchor({ top: box.top, right: Math.max(8, window.innerWidth - box.right) }); setOtherOpen(true); setUserMenuOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold"><MoreHorizontal size={18} />More</button>
                  <button
                    onClick={() => {
                      leaveSession();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-red-300 hover:bg-red-900/30"
                  >
                    <LogOut size={18} />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic Page Section */}
        <section data-tab={tab} className={`game-workspace flex-1 overflow-y-auto px-6 pb-6 pt-36 ${tab === "chat" ? "chat-workspace" : ""} ${pageEntering ? "page-entering" : ""}`}>
          {tab !== "capsules" && <BreadDrift className="page-drift" />}
          {navLayout === "home" && homeOpen && (
            <div className="layout-home">
              <img src="/assets/breadlet-logo-2.svg" alt="Breadlet" className="layout-home-logo" />
              <div className="layout-home-tiles">
                {visibleNav.map((item) => (
                  <button key={item.id} type="button" data-nav-id={item.id} onClick={() => goTab(item.id)} className="layout-home-tile">
                    <span className="layout-home-icon">{item.icon}</span>
                    <b>{item.label}</b>{tabBadge(item.id)}
                  </button>
                ))}
              </div>
              {layoutExtras}
            </div>
          )}
          {navLayout === "home" && !homeOpen && <button type="button" onClick={() => setHomeOpen(true)} className="layout-home-back"><Store size={18} />Home</button>}
          {player && !isGuest && !kidMode && <CoinFlipPopup onFinished={refreshPlayerFromServer} />}
          {player && !isGuest && <AdminEventsLayer onReward={refreshPlayerFromServer} />}
          {player && !isGuest && <MiningLayer isGuest={isGuest} />}
          {player && !isGuest && <FallFiestaLayer onlineIds={onlineProfileIds} onTanuki={() => { void refreshPlayerFromServer({ full: true }); setNotice("You caught the Tanuki! 🦝 It's in your Breadlets now."); }} />}
          {player && !kidMode && <LiveTrade player={player} isGuest={isGuest} onlineProfileIds={onlineProfileIds} presenceReady={presenceReady} onlinePlayers={onlinePlayers} artFor={artFor} BlookArt={BlookImg} emojis={customEmojis} canManageEmojis={canManageEmojis} reloadEmojis={reloadEmojis} onPlayerRefresh={refreshPlayerFromServer} notify={setNotice} onTradeComplete={(name) => { playSfx("success"); setTradeDoneNotice(name); }} />}
          {isGuest && <div className="guest-mode-banner mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm"><span>Guest mode · all game actions are free · {guestProgressUnlocked ? "progress saves in this browser" : "progress lasts until you end this session"}</span><button onClick={leaveSession} className="font-black underline underline-offset-4">{guestProgressUnlocked ? "Exit guest" : "End session"}</button></div>}
          {notice && (
            <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 text-center shadow-2xl">
                <p className="text-xl font-black text-[#bde8ff]">Breadlet Update</p>
                <p className="mt-3 text-sm text-[#d9f3ff]">{notice}</p>
                <button onClick={() => setNotice("")} className="mt-6 w-full rounded-2xl bg-[#39a8f5] px-4 py-3 font-black text-[#031426] hover:bg-[#73c8ff] shadow-md transition">Close</button>
              </div>
            </div>
          )}
          {killNotification && (
            <div className="wasted-layer" role="alert" onClick={() => void markNotificationsRead({ id: killNotification.id })}>
              <div className="wasted-band">
                <b>WASTED</b>
                <span>{killNotification.payload.message || "You were killed."}</span>
              </div>
            </div>
          )}
          {!notice && popupNotifications[0] && (
            <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
              <div className="player-popup w-full max-w-sm rounded-3xl border border-cyan-300/60 bg-[#103f75] p-6 text-center shadow-2xl">
                <span className="player-popup-icon" aria-hidden="true">{inboxIcons[popupNotifications[0].type] || "🎁"}</span>
                <p className="text-xl font-black text-cyan-100">{popupNotifications[0].payload.title || "Bread updated"}</p>
                <p className="mt-3 text-sm leading-6 text-[#d9f3ff]">{popupNotifications[0].payload.message || "One of your Pixel Breadlets was replaced."}</p>
                <button onClick={() => void dismissPlayerNotification()} className="mt-6 w-full rounded-2xl bg-cyan-300 px-4 py-3 font-black text-cyan-950 hover:bg-cyan-200">Got it</button>
              </div>
            </div>
          )}
          {inboxToast && (
            <button type="button" role="status" onClick={() => { setInboxToast(null); setInboxOpen(true); }} className="inbox-toast" title="Open your Inbox">
              <span className="inbox-toast-icon" aria-hidden="true">{inboxIcons[inboxToast.type] || "🔔"}</span>
              <span className="min-w-0 text-left"><b>{inboxToast.title}</b>{inboxToast.message && <span>{inboxToast.message}</span>}</span>
            </button>
          )}
          {inboxOpen && <InboxModal unreadCount={inboxUnreadCount} markRead={markNotificationsRead} close={() => setInboxOpen(false)} openMention={(messageId) => { setInboxOpen(false); setChatJump(messageId); setTab("chat"); }} openProfile={(name) => { setInboxOpen(false); void openPlayerProfile(name); }} />}
          {tab === "profile" && <ProfileTab isAdmin={adminUnlocked} isBanMod={!isGuest && BAN_MODERATOR_USERNAMES.includes(player.username.toLowerCase())} player={player} setTab={setTab} openClaim={() => setClaimOpen(true)} showBadge={setBadgeInfo} savePlayer={save} addFriend={addFriend} isGuest={isGuest} kidMode={kidMode} onlineProfileIds={onlineProfileIds} presenceReady={presenceReady} viewedProfile={viewedProfile} openPlayerProfile={openPlayerProfile} closeViewedProfile={() => setViewedProfile(null)} inboxUnreadCount={inboxUnreadCount} openInbox={() => setInboxOpen(true)} refreshStats={() => refreshPlayerFromServer({ full: true })} savePrefs={savePrefs} toggleBlock={toggleBlock} />}
          {tab === "wheel" && <WheelTab player={player} isGuest={isGuest} onClaim={() => setClaimOpen(true)} />}
          {claimOpen && <ClaimPopup player={player} isGuest={isGuest} spin={spinWheel} onClose={closeClaim} />}
          {tab === "capsules" && (
            <CapsulesTab
              forcedStock={forcedStock}
              openCapsule={(capsule) => { lastShopCapsuleRef.current = capsule; if (autoOpen) void startAutoOpen(capsule); else setCapsuleToConfirm(capsule); }}
              showOdds={setOddsCapsule}
              quickOpen={quickOpen}
              setQuickOpen={setQuickOpenSaved}
              autoOpen={autoOpen}
              setAutoOpen={setAutoOpen}
              showStockOdds={() => setStockOddsOpen(true)}
              isGuest={isGuest}
              claimTed={claimTedSecret}
              inventory={player.inventory}
              shopBought={player.shopBought || []}
              buyLimited={buyLimited}
              onPotionBought={() => void refreshPlayerFromServer()}
            />
          )}
          {tab === "inventory" && (
            <InventoryTab player={player} equip={equip} sell={sell} massSell={massSell} toggleLock={toggleLock} toggleWish={toggleWish} />
          )}
          {tab === "market" && !kidMode && (
            <Bazaar
              player={player}
              createListing={createListing}
              cancelListing={cancelListing}
              openListing={setSelectedListing}
              buyListing={buyListing}
              isGuest={isGuest}
              toggleWish={toggleWish}
              setPlayerListings={(listings) => setPlayer((prev) => (prev ? { ...prev, listings } : null))}
              refreshPlayer={() => void refreshPlayerFromServer({ full: true })}
            />
          )}
          {tab === "leaderboard" && <LeaderboardTab player={player} showBadge={setBadgeInfo} openPlayerProfile={openPlayerProfile} />}
          {tab === "explore" && player.exploreBeta && !isGuest && !kidMode && player.id && <BreadletExplore player={{ ...player, id: player.id }} artFor={artFor} />}
          {tab === "chat" && !kidMode && <ChatTab openGarden={(ownerId) => { setGardenVisit(ownerId === player.id ? "" : ownerId); setTab("games"); }} jumpTo={chatJump} clearJump={() => setChatJump("")} refreshPlayer={refreshPlayerFromServer} emojis={customEmojis} canManageEmojis={canManageEmojis} reloadEmojis={reloadEmojis} player={player} showBadge={setBadgeInfo} giftNotice={giftChatNotice} clearGiftNotice={() => setGiftChatNotice("")} isGuest={isGuest} onlinePlayers={onlinePlayers} openPlayerProfile={openPlayerProfile} />}
          {tab === "clan" && !kidMode && <ClanTab player={player} setClan={setClan} savePlayer={save} isGuest={isGuest} />}
          {tab === "promo" && (
            <PromoTab
              code={promoCode}
              setCode={setPromoCode}
              redeem={redeemPromo}
            />
          )}
          {otherOpen && (
            <div className="other-popout-layer" onClick={() => setOtherOpen(false)}>
              <div className={`other-popout${otherAnchor ? " is-anchored" : ""}`} role="menu" aria-label="Other" onClick={(event) => event.stopPropagation()} style={otherAnchor ? { top: Math.max(8, Math.min(otherAnchor.top, window.innerHeight - 280)), right: otherAnchor.right, left: otherAnchor.left == null ? undefined : Math.max(8, Math.min(otherAnchor.left, window.innerWidth - 228)) } : undefined}>
                {!isGuest && <button type="button" onClick={() => { setOtherOpen(false); setViewedProfile(null); setTourOpen(true); }}><HelpCircle size={18} />Take a tour</button>}
                <button type="button" onClick={() => { setOtherOpen(false); setTab("resources"); }}><Info size={18} />Resources</button>
                {!kidMode && <button type="button" onClick={() => { setOtherOpen(false); setSocialsOpen(true); }}><Users size={18} />Socials</button>}
                {!kidMode && <a href="https://github.com/pretendbreadkid-byte/Breadlet/tree/master" target="_blank" rel="noreferrer" onClick={() => setOtherOpen(false)}><GitBranch size={18} />GitHub</a>}
                {!kidMode && <button type="button" onClick={() => { setOtherOpen(false); setProjectsOpen(true); }}><Sparkles size={18} />Other projects</button>}
              </div>
            </div>
          )}
          {settingsOpen && (
            <div className="settings-overlay-layer" onClick={() => setSettingsOpen(false)}>
              <div className="settings-overlay" role="dialog" aria-modal="true" aria-label="Settings" onClick={(event) => event.stopPropagation()}>
                <button type="button" className="settings-overlay-close" onClick={() => setSettingsOpen(false)} aria-label="Close settings">×</button>
                <SettingsTab birthday={player.birthday || null} onBirthdaySaved={(value) => setPlayer((current) => current ? { ...current, birthday: value } : current)} blockedPlayers={player.blockedPlayers || []} onUnblock={toggleBlock} username={player.username} isGuest={isGuest} onLogout={leaveSession} onRenamed={() => void refreshPlayerFromServer()} kidMode={kidMode} onKidModeChanged={(value) => setPlayer((current) => current ? { ...current, kidMode: value } : current)} />
              </div>
            </div>
          )}
          {tab === "resources" && <ResourcesTab open={(resource) => setTab(resource)} />}
          {tab === "referrals" && !kidMode && <ReferAFriendTab isGuest={isGuest} />}
          {tab === "applications" && !kidMode && <ApplicationsTab isGuest={isGuest} />}
          {tab === "bank" && <TokenBankTab isGuest={isGuest} />}
          {tab === "event" && <EventTab isGuest={isGuest} onBought={() => void refreshPlayerFromServer({ full: true })} />}
          {tab === "games" && !kidMode && !isGuest && player.id && <FieldsTab player={{ id: player.id, username: player.username, equipped: player.equipped, chatMutedUntil: player.chatMutedUntil }} gardenId={gardenVisit && gardenVisit !== player.id ? gardenVisit : undefined} tokens={player.tokens} onBalance={(tokens) => setPlayer((current) => current ? { ...current, tokens } : current)} onBreadlet={() => void refreshPlayerFromServer()} onExit={leaveGarden} artFor={artFor} />}
          {tab === "admin" && adminUnlocked && (
            <AdminTab
              player={player}
              onlineNow={onlinePlayers.length}
              grantReward={grantReward}
              moderateAccount={moderateAccount}
              announcement={announcement}
              setAnnouncement={setAnnouncement}
              publishAnnouncement={() => setNotice(announcement.trim() ? `Announcement published: ${announcement.trim()}` : "Write an announcement first.")}
              maintenanceModeActive={maintenanceModeActive}
              toggleMaintenance={toggleMaintenance}
              grantGift={(gift) => {
                save({
                  ...player,
                  tokens: player.tokens + gift.tokens,
                  inventory: [...player.inventory, ...gift.blooks],
                  badges: Array.from(new Set([...player.badges, ...gift.badges])),
                  materials: Object.fromEntries(materialNames.map((material) => [material, (player.materials[material] || 0) + (gift.materials[material] || 0)])),
                }, { inventory: true });
                const giftText = `${gift.title || "Admin gift"}: ${gift.message || "Gift received"}`;
                setGiftChatNotice(giftText);
                setNotice(`${giftText} · gift sent.`);
              }}
            />
          )}
        </section>
      </div>
      {tourOpen && <GameTour hidden={kidMode ? KID_HIDDEN_TABS : []} onSelect={setTab} onClose={() => { setTourOpen(false); setViewedProfile(null); setTab("profile"); }} />}
      {guestWelcomeOpen && (
        <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-emerald-300/40 bg-[#10251f] p-6 text-white shadow-2xl">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-emerald-300">Guest test session</p>
            <h2 className="mt-2 text-2xl font-black">Everything is open to try</h2>
            <ul className="mt-4 space-y-2 text-sm leading-6 text-emerald-50/80">
              <li>Crates and every bag, including retired bags, are free to open.</li>
              <li>Guests start with an empty collection.</li>
              <li>Chat, clans, and Bazaar are hidden during guest testing.</li>
              <li>Progress is temporary and disappears when you end this session unless you have unlocked browser saving.</li>
            </ul>
            <button onClick={() => setGuestWelcomeOpen(false)} className="mt-6 w-full rounded-xl bg-emerald-300 px-4 py-3 font-black text-emerald-950 hover:bg-emerald-200">Start testing</button>
          </div>
        </div>
      )}
      {reveal && <RevealModal reveal={reveal} quick={quickOpen} autoCount={autoCount} onClick={() => (revealClickRef.current ? revealClickRef.current() : setReveal(null))} />}
      {capsuleToConfirm && <ConfirmOpenModal
        title={capsuleToConfirm.name}
        art={capsuleToConfirm.art}
        price={capsuleToConfirm.price}
        free={isGuest}
        tokens={player.tokens}
        maxCount={siteFeatures.multiOpen || uiSettings.multiOpenBeta ? MULTI_OPEN_MAX : 1}
        cancel={() => setCapsuleToConfirm(null)}
        confirm={(count) => {
          const capsule = capsuleToConfirm;
          setCapsuleToConfirm(null);
          if (count > 1) void openMany(capsule, count);
          else void openCapsule(capsule);
        }}
      />}
      {multiReveal && <MultiOpenModal capsule={multiReveal.capsule} pulls={multiReveal.pulls} reveal={(reward, bonus) => playReveal(multiReveal.capsule, reward, bonus)} close={() => setMultiReveal(null)} />}
      {oddsCapsule && (
        <OddsModal capsule={oddsCapsule} close={() => setOddsCapsule(null)} />
      )}
      {stockOddsOpen && <StockOddsModal close={() => setStockOddsOpen(false)} />}
      {pendingDismantle && (
        <DismantleConfirmModal
          name={pendingDismantle}
          bundle={dismantleBundleFor(pendingDismantle, rarityFor(pendingDismantle))}
          confirm={async () => {
            const dismantled = await salvage(pendingDismantle);
            if (dismantled) setPendingDismantle(null);
            return dismantled;
          }}
          close={() => setPendingDismantle(null)}
        />
      )}
      {craftReveal && (
        <CraftingMachineModal
          name={craftReveal.name}
          ingredients={craftReveal.ingredients}
          phase={craftReveal.phase}
          close={() => setCraftReveal(null)}
        />
      )}
      {badgeInfo && <BadgeModal badge={badgeInfo} close={() => setBadgeInfo(null)} />}
      {editMode && !isGuest && player.username.toLowerCase() === ADMIN_USERNAME && <EditModePanel close={() => setEditMode(false)} />}
      {creatorOpen && !isGuest && player.username.toLowerCase() === ADMIN_USERNAME && <Creator close={() => setCreatorOpen(false)} artFor={artFor} rarityFor={rarityFor} />}
      {!isGuest && !kidMode && !discordClosed && !player.discordPopupSeen && !tourOpen && player.termsVersion === TERMS_VERSION && <DiscordPopup close={() => setDiscordClosed(true)} />}
      {!isGuest && robloxReady && robloxPromoLive() && !player.robloxPromoClaimed && !robloxClosed && (kidMode || discordClosed || player.discordPopupSeen) && !tourOpen && player.termsVersion === TERMS_VERSION && <RobloxPromoPopup close={closeRobloxPromo} onRewarded={() => void refreshPlayerFromServer()} />}
      {player.termsVersion !== TERMS_VERSION && (isGuest || player.termsVersion !== undefined) && <TermsGate onAccept={acceptTerms} onDecline={leaveSession} />}
      {selectedListing && <ListingModal listing={selectedListing} close={() => setSelectedListing(null)} buy={buyListing} isGuest={isGuest} />}
    </main>
  );
}

/* Signup is intentionally kept focused on authentication. */
function SignupBlookPile() {
  const [items, setItems] = useState(() => [
    "Bread Blook", "Astronaut", "Worker", "Mars", "Chef", "Earth", "Star", "Alien", "Caveman", "Camera", "Doctor", "Ninja", "King", "Yeti", "Megabot", "Lion", "Butterfly", "Blackbeard",
  ].map((name, index) => ({ name, x: 5 + (index * 11) % 88, y: -18 - index * 12, velocity: 0.2 + index * 0.03, rotation: (index % 2 ? -1 : 1) * (index * 7), dragging: false })));

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setItems((current) => current.map((item, index) => {
        if (item.dragging) return item;
        const nextVelocity = Math.min(1.8, item.velocity + 0.08);
        const nextY = item.y + nextVelocity;
        const floor = 78 - (index % 5) * 4;
        return nextY > floor
          ? { ...item, y: floor, velocity: 0, rotation: item.rotation + 1 }
          : { ...item, y: nextY, velocity: nextVelocity, rotation: item.rotation + nextVelocity * 2 };
      }));
    }, 40);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}

// Startup: blank for a moment (normal loads finish before anything shows), then a loading card.
// It never says "maintenance": a slow load isn't an update. That card only comes from the
// update-recovery script in layout.tsx, when a script file the page needs has been deleted.
function BootScreen() {
  const [stage, setStage] = useState<"blank" | "loading" | "slow">("blank");
  useEffect(() => {
    const loading = window.setTimeout(() => setStage("loading"), 3000);
    const slow = window.setTimeout(() => setStage("slow"), 20000);
    return () => { window.clearTimeout(loading); window.clearTimeout(slow); };
  }, []);
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[#E77D22] px-5">
      {stage !== "blank" && (
        <div role="status" className="w-full max-w-sm rounded-[22px] border-4 border-[#13120F] bg-[#27251F] p-7 text-center text-white shadow-[0_8px_0_#13120F]">
          <img src="/assets/breadlet-icon.svg" alt="" className="boot-logo mx-auto h-16 w-16 object-contain" />
          <h1 className="mt-3 text-2xl font-black">Loading Breadlet...</h1>
          <p className="mt-1 text-sm opacity-85">{stage === "slow" ? "This is taking longer than usual. Your connection or our server might be slow." : "Getting your Breadlets ready."}</p>
          {stage === "slow" && <button type="button" onClick={() => window.location.reload()} className="mt-5 w-full rounded-[14px] bg-[#ED7117] px-4 py-3 font-black">Reload</button>}
        </div>
      )}
    </div>
  );
}

// Shown under a "banned" login error: the player explains themselves and an admin accepts or denies.
// Not a <form>: it sits inside the login form.
function BanAppealForm({ username, password }: { username: string; password: string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const response = await fetch("/api/appeals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: username.trim(), password, message }) }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    setBusy(false);
    setStatus(response?.ok ? { ok: true, text: "Appeal sent! An admin will read it and accept or deny it. Try logging in again later." } : { ok: false, text: result?.error || "Could not send your appeal." });
  };
  if (status?.ok) return <p className="mt-4 rounded-xl bg-emerald-400/15 p-3 text-sm font-bold text-emerald-100">{status.text}</p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-4 w-full rounded-xl border border-[#73c8ff] px-4 py-3 font-black text-[#bde8ff]">Appeal ban</button>;
  return (
    <div className="mt-4 text-left">
      <label htmlFor="ban-appeal" className="text-xs font-bold uppercase tracking-widest text-[#eac477]">Why should your ban be lifted?</label>
      <textarea id="ban-appeal" value={message} onChange={(event) => setMessage(event.target.value.slice(0, 1000))} rows={4} placeholder="Explain what happened. Admins will read this." className="mt-2 w-full resize-y rounded-xl bg-[#0c3b70] px-3 py-2 text-sm text-white outline-none" />
      <p className="text-right text-xs text-white/50">{message.length}/1000</p>
      {status && <p role="alert" className="mt-1 text-sm font-bold text-rose-200">{status.text}</p>}
      <button type="button" disabled={busy || message.trim().length < 10} onClick={() => void submit()} className="mt-2 w-full rounded-xl bg-[#e9bd67] px-4 py-3 font-black text-[#29170c] disabled:opacity-50">{busy ? "Sending..." : "Send appeal"}</button>
    </div>
  );
}

// Background for every page but Ted's Shop (and the login screen): a tile of Breadlet silhouettes
// (public/assets/background-pattern.svg) that slowly drifts across and loops.
function BreadDrift({ className }: { className: string }) {
  return <div className={`bread-drift ${className}`} aria-hidden="true" />;
}

// Birthday on sign-up: month and day (no year). Optional; on that day you get the Birthday badge.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [month, day] = value ? value.split("-") : ["", ""];
  const daysIn = month ? [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(month) - 1] : 31;
  const set = (nextMonth: string, nextDay: string) => {
    if (nextMonth && nextDay) onChange(`${nextMonth}-${String(Math.min(Number(nextDay), [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(nextMonth) - 1])).padStart(2, "0")}`);
    else onChange(nextMonth ? `${nextMonth}-` : "");
  };
  const pickedMonth = month || "";
  const pickedDay = day || "";
  return (
    <div className="birthday-picker mt-2">
      <span>🎂 Birthday <small>(optional, for a badge on your birthday)</small></span>
      <div>
        <select value={pickedMonth} onChange={(event) => set(event.target.value, pickedDay)} aria-label="Birthday month">
          <option value="">Month</option>
          {MONTHS.map((name, index) => <option key={name} value={String(index + 1).padStart(2, "0")}>{name}</option>)}
        </select>
        <select value={pickedDay} onChange={(event) => set(pickedMonth, event.target.value)} aria-label="Birthday day">
          <option value="">Day</option>
          {Array.from({ length: daysIn }, (_, index) => String(index + 1).padStart(2, "0")).map((number) => <option key={number} value={number}>{Number(number)}</option>)}
        </select>
      </div>
    </div>
  );
}

function LoginScreen({
  username,
  email,
  password,
  setUsername,
  setEmail,
  birthday,
  setBirthday,
  referralCode,
  setReferralCode,
  acceptedTerms,
  setAcceptedTerms,
  kidAccount,
  setKidAccount,
  parentPin,
  setParentPin,
  setPassword,
  authMode,
  setAuthMode,
  forgotPassword,
  setForgotPassword,
  login,
  notice,
  closeNotice,
  authFeedback,
  startGuest,
  resetClickCountRef,
  setAuthFeedback,
}: {
  username: string;
  email: string;
  password: string;
  setUsername: (value: string) => void;
  setEmail: (value: string) => void;
  birthday: string;
  setBirthday: (value: string) => void;
  referralCode: string;
  setReferralCode: (value: string) => void;
  acceptedTerms: boolean;
  setAcceptedTerms: (value: boolean) => void;
  kidAccount: boolean;
  setKidAccount: (value: boolean) => void;
  parentPin: string;
  setParentPin: (value: string) => void;
  setPassword: (value: string) => void;
  authMode: "login" | "signup";
  setAuthMode: (value: "login" | "signup") => void;
  forgotPassword: boolean;
  setForgotPassword: (value: boolean) => void;
  login: (event: FormEvent<HTMLFormElement>) => void;
  notice: string;
  closeNotice: () => void;
  authFeedback: string;
  startGuest: () => void;
  resetClickCountRef: { current: number };
  setAuthFeedback: (value: string) => void;
}) {
  const [termsOpen, setTermsOpen] = useState(false);
  // Logged out you land on the welcome page first; Log in / Sign up / Get started open the form.
  const [landing, setLanding] = useState(true);
  if (landing && !notice) return <LandingPage onAuth={(mode) => { setAuthMode(mode); setForgotPassword(false); setLanding(false); }} />;
  return (
    <main className="auth-screen relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0c3b70] px-5 text-white">
      <BreadDrift className="auth-drift" />
      <button type="button" onClick={() => setLanding(true)} className="auth-back">← Back</button>
      <div className="auth-stack">
      <form
        onSubmit={login}
        className="auth-card w-full max-w-md"
      >
        <img src="/assets/breadlet-logo-2.svg" alt="Breadlet" className="auth-logo" />
        <p className="auth-tagline">Open bags, collect Breadlets, trade with friends.</p>
        {!forgotPassword && <div className="auth-tabs" role="tablist" aria-label="Log in or sign up">
          <button type="button" role="tab" aria-selected={authMode === "login"} onClick={() => setAuthMode("login")}>Log in</button>
          <button type="button" role="tab" aria-selected={authMode === "signup"} onClick={() => setAuthMode("signup")}>Sign up</button>
        </div>}
        <h1 className="text-center text-3xl font-black">
          {forgotPassword ? "Reset your password" : authMode === "login" ? "Log in" : "Start your collection"}
        </h1>
        <p className="mt-3 text-center text-sm leading-6 text-[#bde8ff]">
          {forgotPassword ? "Enter your username and we will email a reset link." : authMode === "login" ? "Enter your collection." : "Create your account and enter the game."}
        </p>
        <label
          className="mt-8 block text-xs font-bold uppercase tracking-widest text-[#eac477]"
          htmlFor="username"
        >
          Username
        </label>
        <input
          id="username"
          required
          minLength={3}
          maxLength={20}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="Choose a username"
          className="mt-2 w-full rounded-xl bg-[#0c3b70] px-4 py-3 text-white outline-none focus:border-[#73c8ff]"
        />
        {!forgotPassword && authMode === "signup" && (
          <div className="kid-signup-switch" role="radiogroup" aria-label="Who is this account for?">
            <button type="button" role="radio" aria-checked={!kidAccount} onClick={() => setKidAccount(false)}>🙋 For me (13+)</button>
            <button type="button" role="radio" aria-checked={kidAccount} onClick={() => setKidAccount(true)}>🧸 For a kid</button>
          </div>
        )}
        {!forgotPassword && authMode === "signup" && kidAccount && (
          <div className="kid-signup-info">
            <p><b>Kid accounts</b> can open bags, collect Breadlets and play events. Chat, trading, the Bazaar, friends and clans are switched off.</p>
            <label htmlFor="parent-pin">Grown-up PIN</label>
            <input id="parent-pin" required type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" maxLength={4} value={parentPin} onChange={(event) => setParentPin(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="4 numbers" />
            <small>A grown-up needs this PIN to turn kid mode off later (Settings, Kid mode). Keep it secret from the kid!</small>
          </div>
        )}
        {!forgotPassword && authMode === "signup" && !kidAccount && <label
          className="mt-5 block text-xs font-bold uppercase tracking-widest text-[#eac477]"
          htmlFor="email"
        >
          Email <span className="normal-case tracking-normal text-white/50">(optional)</span>
        </label>}
        {!forgotPassword && authMode === "signup" && !kidAccount && <input
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Skip to use username login only"
          className="mt-2 w-full rounded-xl bg-[#0c3b70] px-4 py-3 text-white outline-none focus:border-[#73c8ff]"
        />}
        {!forgotPassword && authMode === "signup" && <BirthdayPicker value={birthday} onChange={setBirthday} />}
        {!forgotPassword && authMode === "signup" && !kidAccount && <label className="mt-5 block text-xs font-bold uppercase tracking-widest text-[#eac477]" htmlFor="referral">Friend&apos;s referral code <span className="normal-case tracking-normal text-white/50">(optional)</span></label>}
        {!forgotPassword && authMode === "signup" && !kidAccount && <input
          id="referral"
          value={referralCode}
          maxLength={16}
          autoComplete="off"
          onChange={(event) => setReferralCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          placeholder="Got a friend's code?"
          className="mt-2 w-full rounded-xl bg-[#0c3b70] px-4 py-3 text-white outline-none focus:border-[#73c8ff]"
        />}
        {!forgotPassword && authMode === "signup" && !kidAccount && <p className="mt-1 text-xs text-white/55">Without email, you can’t receive password reset links.</p>}
        {!forgotPassword && <label
          className="mt-5 block text-xs font-bold uppercase tracking-widest text-[#eac477]"
          htmlFor="password"
        >
          Password
        </label>}
        {!forgotPassword && <input
          id="password"
          required
          minLength={authMode === "signup" ? MIN_PASSWORD : 4}
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={authMode === "signup" ? `Create a password (${MIN_PASSWORD}+ characters)` : "Password"}
          className="mt-2 w-full rounded-xl bg-[#0c3b70] px-4 py-3 text-white outline-none focus:border-[#73c8ff]"
        />}
        {!forgotPassword && authMode === "signup" && <label className="auth-terms">
          <input type="checkbox" required checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
          <span>{kidAccount ? "I'm a grown-up making this account for my kid, and I agree to the " : "I am 13 or older and agree to the "}<button type="button" onClick={() => setTermsOpen(true)}>Terms of Service</button></span>
        </label>}
        {termsOpen && <TermsModal close={() => setTermsOpen(false)} />}
        {notice && (
          <div className="modal-layer fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-black/55 px-5 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-[#73c8ff] bg-[#18558f] p-6 text-center shadow-2xl">
              <p className="text-lg font-black text-[#bde8ff]">Breadlet update</p>
              <p className="mt-3 text-sm text-[#d9f3ff]">{notice}</p>
              {/\bbanned\b/i.test(notice) && <BanAppealForm username={username} password={password} />}
              <button type="button" onClick={closeNotice} className="mt-5 w-full rounded-xl bg-[#39a8f5] px-4 py-3 font-black text-[#031426]">Close</button>
            </div>
          </div>
        )}
        <button type="submit" className="auth-primary mt-6 w-full rounded-xl px-4 py-3 font-black">
          {forgotPassword ? "Email reset link" : authMode === "login" ? "Log in" : "Create account"}
        </button>
        {authFeedback && <p role="status" className="mt-3 text-center text-xs leading-5 text-emerald-200">{authFeedback}</p>}
        {authMode === "login" && !forgotPassword && <button type="button" onClick={() => { resetClickCountRef.current = 0; setAuthFeedback(""); setForgotPassword(true); }} className="mt-3 w-full text-sm font-bold text-[#bde8ff]">Forgot password?</button>}
        {forgotPassword && <AccountHelp username={username} onPick={(name) => { setUsername(name); setAuthFeedback(""); }} />}
        {forgotPassword && <button type="button" onClick={() => { resetClickCountRef.current = 0; setAuthFeedback(""); setForgotPassword(false); }} className="mt-3 w-full text-sm font-bold text-[#bde8ff]">Back to log in</button>}
        {!forgotPassword && authMode === "login" && <button type="button" onClick={startGuest} className="auth-guest mt-4 w-full rounded-xl px-4 py-3 font-black">Play as guest · free</button>}
        {!forgotPassword && <button type="button" onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")} className="mt-3 w-full text-sm font-bold text-[#bde8ff]">
          {authMode === "login" ? "Need an account? Sign up" : "Already have an account? Log in"}
        </button>}
      </form>
      </div>
    </main>
  );
}

// The welcome page logged-out visitors see first: logo and buttons on top, a big headline on the
// left and a pile of Breadlets on the right, split by a slanted line.
// The newest Breadlets: the rarest few from each of the most recently added bags, scattered at
// different sizes and angles. Computed on render (BAG_ADDED is defined further down this file).
const LANDING_SPOTS = [
  { left: 34, top: 27, size: 12, tilt: -12 }, { left: 62, top: 22, size: 8.5, tilt: 10 }, { left: 86, top: 33, size: 10, tilt: -6 },
  { left: 48, top: 53, size: 14, tilt: 8 }, { left: 78, top: 58, size: 10.5, tilt: -15 }, { left: 26, top: 79, size: 9.5, tilt: 14 },
  { left: 56, top: 84, size: 12.5, tilt: -8 }, { left: 86, top: 83, size: 9, tilt: 6 },
];
const landingBreadlets = () => [...liveCapsules, ...legacyCapsules]
  .filter((capsule, index, all) => BAG_ADDED[capsule.name] && all.findIndex((other) => other.name === capsule.name) === index)
  .sort((a, b) => BAG_ADDED[b.name].localeCompare(BAG_ADDED[a.name]))
  .slice(0, 4)
  .flatMap((capsule) => [...capsule.pool].sort((a, b) => rarityOrder.indexOf(b.rarity) - rarityOrder.indexOf(a.rarity)).slice(0, 2))
  .map((reward) => reward.name)
  .filter((name, index, all) => all.indexOf(name) === index)
  .slice(0, LANDING_SPOTS.length);
function LandingPage({ onAuth }: { onAuth: (mode: "login" | "signup") => void }) {
  return (
    <main className="auth-screen landing-screen">
      <BreadDrift className="auth-drift" />
      <div className="landing-side" aria-hidden="true">
        <div className="landing-pile">
          {landingBreadlets().map((name, index) => {
            const spot = LANDING_SPOTS[index];
            return <img key={name} src={artFor(name)} alt="" draggable={false} style={{ left: `${spot.left}%`, top: `${spot.top}%`, "--size": spot.size, "--tilt": `${spot.tilt}deg`, animationDelay: `${-index * 0.7}s` } as React.CSSProperties} />;
          })}
        </div>
      </div>
      <header className="landing-top">
        <img src="/assets/breadlet-logo-2.svg" alt="Breadlet" className="landing-logo" />
        <div className="landing-actions">
          <button type="button" onClick={() => onAuth("login")} className="landing-login">Log in</button>
          <button type="button" onClick={() => onAuth("signup")} className="landing-register">Sign up</button>
        </div>
      </header>
      <section className="landing-hero">
        <h1>Open.<br />Collect.<br />Trade.</h1>
        <p>Open bags, grow a garden and trade with friends.<br />How many Breadlets can you collect?</p>
        <button type="button" onClick={() => onAuth("signup")} className="landing-start">Get started</button>
      </section>
    </main>
  );
}

// Inbox pop-up (from the Inbox button on your profile, or a toast): @mentions, Bazaar sales,
// completed trades and gifts, newest first.
function InboxModal({ unreadCount, markRead, close, openMention, openProfile }: { unreadCount: number; markRead: (body: { id: string } | { all: true }) => Promise<void>; close: () => void; openMention: (messageId: string) => void; openProfile?: (username: string) => void }) {
  const [items, setItems] = useState<PlayerNotification[] | null>(null);
  const load = useCallback(async () => {
    const response = await fetch("/api/notifications?inbox=1", { cache: "no-store" }).catch(() => null);
    const rows = await response?.json().catch(() => null);
    if (Array.isArray(rows)) setItems(rows);
  }, []);
  // Reload whenever a new notification arrives (the unread count changes).
  useEffect(() => { void load(); }, [load, unreadCount]);
  const readAll = async () => {
    await markRead({ all: true });
    setItems((current) => current?.map((item) => ({ ...item, is_read: true })) || current);
  };
  const readOne = async (item: PlayerNotification) => {
    if (item.type === "mention" && item.payload.messageId) openMention(item.payload.messageId);
    // Account help requests open that player's profile (Moderation > Set new password).
    if (item.type === "recovery_request" && typeof item.payload.username === "string") openProfile?.(item.payload.username);
    if (item.is_read) return;
    await markRead({ id: item.id });
    setItems((current) => current?.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)) || current);
  };
  const unread = items?.filter((item) => !item.is_read).length || 0;
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
    <section className="inbox-modal" role="dialog" aria-modal="true" aria-labelledby="inbox-heading">
      <div className="inbox-modal-header"><h2 id="inbox-heading">📬 Inbox{unread ? ` (${unread} new)` : ""}</h2>{unread > 0 && <button type="button" onClick={() => void readAll()} className="inbox-read-all">Mark all read</button>}<button type="button" onClick={close} aria-label="Close inbox" className="bazaar-offers-close">×</button></div>
      <div className="inbox-list">
        {items === null && <span className="profile-empty">Loading your inbox...</span>}
        {items?.length === 0 && <span className="profile-empty">Nothing yet. @mentions, Bazaar sales and finished trades show up here.</span>}
        {items?.map((item) => (
          <button key={item.id} type="button" onClick={() => void readOne(item)} className={`inbox-item${item.is_read ? "" : " is-unread"}`}>
            <span className="inbox-item-icon" aria-hidden="true">{inboxIcons[item.type] || "🔔"}</span>
            <span className="min-w-0 flex-1 text-left"><b>{item.payload.title || "Notification"}</b>{item.payload.message && <span className="inbox-item-message">{item.payload.message}</span>}</span>
            {item.created_at && <time className="inbox-item-time" dateTime={item.created_at}>{listedAgo(item.created_at).replace(/^Listed /, "")}</time>}
          </button>
        ))}
      </div>
    </section>
    </div>
  );
}

function ProfileTab({
  player,
  setTab,
  openClaim,
  showBadge,
  savePlayer,
  addFriend,
  kidMode = false,
  isGuest,
  onlineProfileIds,
  presenceReady,
  viewedProfile,
  openPlayerProfile,
  closeViewedProfile,
  inboxUnreadCount,
  openInbox,
  refreshStats,
  savePrefs,
  toggleBlock,
  isAdmin = false,
  isBanMod = false,
}: {
  isAdmin?: boolean;
  isBanMod?: boolean;
  savePrefs: (patch: { hideBadges?: boolean }) => void;
  toggleBlock: (target: BlockedPlayer) => void;
  player: Player;
  setTab: (tab: Tab) => void;
  openClaim: () => void;
  showBadge: (badge: string) => void;
  savePlayer: (player: Player) => void;
  addFriend: (username: string) => void;
  kidMode?: boolean;
  isGuest: boolean;
  onlineProfileIds: string[];
  presenceReady: boolean;
  viewedProfile: PublicProfile | null;
  openPlayerProfile: (username: string) => void | Promise<void>;
  closeViewedProfile: () => void;
  inboxUnreadCount: number;
  openInbox: () => void;
  refreshStats: () => void | Promise<void>;
}) {
  // Opening your profile reloads the counts it shows (bags opened, messages, trades).
  useEffect(() => {
    if (!isGuest) void refreshStats();
    // Once per visit to the tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [lookup, setLookup] = useState("");
  const [matches, setMatches] = useState<PublicProfile[]>([]);
  const [trades, setTrades] = useState<any[]>([]);
  const [tradesCompletedOnly, setTradesCompletedOnly] = useState(false);
  // Trade windows that were cancelled or declined before anyone offered anything are hidden by default.
  const [showEmptyTrades, setShowEmptyTrades] = useState(false);
  const [tradeMessage, setTradeMessage] = useState("");
  const [tradeAlert, setTradeAlert] = useState("");
  const [tradeErrorPopup, setTradeErrorPopup] = useState("");
  const [chatTrade, setChatTrade] = useState<any | null>(null);
  const [tradeMessages, setTradeMessages] = useState<any[]>([]);
  const [tradeChatInput, setTradeChatInput] = useState("");
  const [profileLookupOpen, setProfileLookupOpen] = useState(false);
  const [friendFilter, setFriendFilter] = useState("");
  // The Friends pop-up (the Friends and Requests buttons on the profile).
  const [friendsView, setFriendsView] = useState<"friends" | "requests" | null>(null);
  const [showAllFriends, setShowAllFriends] = useState(false);
  const [friendsData, setFriendsData] = useState<{ friends: { id: string; username: string; equipped?: string }[]; incoming: { id: string; username: string }[]; outgoing: { id: string; username: string }[]; relation: string }>({ friends: [], incoming: [], outgoing: [], relation: "none" });
  const friendsProfileId = viewedProfile && viewedProfile.id !== player.id ? viewedProfile.id : player.id;
  const loadFriends = useCallback(async () => {
    if (isGuest) return;
    const response = await fetch(`/api/friends?profileId=${friendsProfileId}`, { cache: "no-store" });
    if (response.ok) setFriendsData(await response.json());
  }, [isGuest, friendsProfileId]);
  useEffect(() => { setFriendsData({ friends: [], incoming: [], outgoing: [], relation: "none" }); void loadFriends(); }, [loadFriends]);
  const friendAction = async (method: string, body: Record<string, string>) => {
    await fetch("/api/friends", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    await loadFriends();
  };
  const viewingOther = Boolean(viewedProfile && viewedProfile.id !== player.id);
  const profileName = viewingOther ? viewedProfile!.username : player.username;
  const profileTokens = viewingOther ? viewedProfile!.tokens : player.tokens;
  const profileEquipped = viewingOther ? viewedProfile!.equippedBlook : player.equipped;
  const profileInventoryCount = viewingOther ? viewedProfile!.inventoryCount : player.inventory.length;
  const profileBadges = viewingOther ? viewedProfile!.badges : player.badges;
  const profileCapsulesOpened = viewingOther ? viewedProfile!.capsulesOpened : player.capsulesOpened || 0;
  const profileCreatedAt = viewingOther ? viewedProfile!.createdAt : player.createdAt;
  const foundUser = lookup.trim() && lookup.trim().toLowerCase() !== player.username.toLowerCase() ? lookup.trim() : "";
  const realtimeClient = useMemo(() => isGuest ? null : createSupabaseClient(), [isGuest]);

  const loadTrades = useCallback(async () => {
    if (isGuest) return;
    const response = await fetchTradeApi({ cache: "no-store" });
    if (response.ok) setTrades(await response.json());
  }, [isGuest]);

  useEffect(() => {
    if (isGuest) return;
    void loadTrades();
    const fallback = window.setInterval(() => { if (!document.hidden) void loadTrades(); }, 90000);
    if (!realtimeClient || !player.id) return () => window.clearInterval(fallback);
    const channel = realtimeClient.channel(`profile-trades-${player.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "trades", filter: `receiver_profile_id=eq.${player.id}` }, (payload) => {
        if (payload.eventType === "INSERT") setTradeAlert("New trade request received.");
        void loadTrades();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "trades", filter: `sender_profile_id=eq.${player.id}` }, () => void loadTrades())
      .subscribe();
    return () => {
      window.clearInterval(fallback);
      void realtimeClient.removeChannel(channel);
    };
  }, [isGuest, loadTrades, player.id, realtimeClient]);

  useEffect(() => {
    if (!chatTrade || !realtimeClient) return;
    const loadTradeMessages = async () => {
      const response = await fetch(`/api/trades/messages?tradeId=${encodeURIComponent(chatTrade.id)}`, { cache: "no-store" });
      if (response.ok) setTradeMessages(await response.json());
    };
    void loadTradeMessages();
    const channel = realtimeClient.channel(`trade-chat-${chatTrade.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "trade_messages", filter: `trade_id=eq.${chatTrade.id}` }, () => void loadTradeMessages())
      .subscribe();
    return () => { void realtimeClient.removeChannel(channel); };
  }, [chatTrade, realtimeClient]);

  const sendTradeMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = tradeChatInput.trim();
    if (!chatTrade || !message) return;
    const response = await fetch("/api/trades/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tradeId: chatTrade.id, message }) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setTradeMessage(body.error || "Could not send trade message.");
      return;
    }
    setTradeChatInput("");
    setTradeMessages((current) => current.some((item) => item.id === body.id) ? current : [...current, body]);
  };

  const searchPlayers = async () => {
    if (lookup.trim().length < 2) return;
    const response = await fetch(`/api/players/search?q=${encodeURIComponent(lookup.trim())}`);
    if (response.ok) setMatches(await response.json());
  };

  const requestTrade = async (targetId: string, targetName: string) => {
    if (!onlineProfileIds.includes(targetId)) {
      setTradeErrorPopup(presenceReady ? `${targetName} is offline. Both players must be online to trade.` : "Checking player availability. Please try again in a moment.");
      return;
    }
    const response = await fetchTradeApi({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", receiverUsername: targetName, offer: { tokens: 0, blooks: [] } }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setTradeErrorPopup(result.error || "Could not send the trade request.");
      return;
    }
    setTradeMessage(`Trade request sent to ${targetName}.`);
    window.dispatchEvent(new Event("breadlet:trades-refresh"));
    await loadTrades();
  };

  const respondToTrade = async (tradeId: string, action: string) => {
    const response = await fetchTradeApi({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tradeId, action }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) setTradeMessage(result.error || "Trade action failed.");
    if (response.ok && result.status === "completed") {
      const refreshed = await fetch("/api/player", { cache: "no-store" });
      if (refreshed.ok) savePlayer(playerFromServer(await refreshed.json()));
    }
    await loadTrades();
  };

  const offerIsEmpty = (offer: any) => !(Number(offer?.tokens) > 0) && !(Array.isArray(offer?.blooks) && offer.blooks.length);
  const closedEmpty = (trade: any) => (trade.status === "cancelled" || trade.status === "declined") && offerIsEmpty(trade.sender_offer_json) && offerIsEmpty(trade.receiver_offer_json);
  const offerSummary = (offer: any) => {
    const blooks = Array.isArray(offer?.blooks) ? offer.blooks : [];
    const tokens = Number(offer?.tokens) || 0;
    return [tokens ? `${tokens.toLocaleString()} Tokens` : "", ...blooks.map((item: any) => `${item.name} ×${item.quantity}`)].filter(Boolean).join(" · ") || "No items or Tokens offered";
  };
  const tokenBadges = tokenBadgesFor(profileTokens);
  const displayedBadges = onlyTopTokenBadge(Array.from(new Set([...profileBadges, ...tokenBadges])));
  const blockedThem = viewingOther && (player.blockedPlayers || []).some((entry) => entry.id === viewedProfile!.id);
  const openLookup = () => { setMatches([]); setLookup(""); setProfileLookupOpen(true); };
  return (
    <div className="profile-dashboard">
      {tradeAlert && <button onClick={() => { setTradeAlert(""); document.getElementById("profile-trades")?.scrollIntoView({ behavior: "smooth" }); }} className="profile-trade-toast" role="status">{tradeAlert}<span>View trade</span></button>}
      <div className="profile-top-grid">
        <section className="profile-player-panel">
          <div className="profile-avatar-frame profile-avatar-float"><span className="profile-float-inner">{profileEquipped ? <BlookImg name={profileEquipped} className="h-full w-full" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}</span></div>
          <div className="profile-player-copy"><span className="profile-subtitle">Player profile</span><h1>{profileName}{(viewingOther ? viewedProfile?.clanTag : player.clanTag) && <span> [{viewingOther ? viewedProfile?.clanTag : player.clanTag}]</span>}</h1>{viewingOther && friendsData.relation === "friends" && <span className="profile-friended">(You&apos;ve friended)</span>}<p>{profileEquipped ? `${profileEquipped} · ${rarityFor(profileEquipped)}` : "No Bread equipped"}</p>
            {viewingOther && <button onClick={closeViewedProfile} className="mt-2 text-xs font-bold text-sky-200 hover:text-white">Back to my profile</button>}
            <div className="profile-quick-actions">{viewingOther ? !kidMode && <><button onClick={() => void requestTrade(viewedProfile!.id, viewedProfile!.username)}><ShoppingBag size={17} />Trade</button>{!isGuest && <button onClick={() => toggleBlock({ id: viewedProfile!.id, username: viewedProfile!.username })} className="profile-block-button">{blockedThem ? "Unblock" : "Block"}</button>}</> : <button onClick={openClaim}><Package size={17} />Claim Tokens</button>}<button onClick={openLookup}><Search size={17} />Find Player</button>{!viewingOther && !isGuest && <button onClick={openInbox} className="profile-pill-button"><Bell size={17} fill="currentColor" />Inbox{inboxUnreadCount > 0 && <b className="profile-pill-badge">{inboxUnreadCount > 999 ? "999+" : inboxUnreadCount}</b>}</button>}{!kidMode && !isGuest && <button onClick={() => setFriendsView("friends")} className="profile-pill-button"><Users size={17} />Friends<small>{friendsData.friends.length}</small></button>}{!kidMode && !isGuest && !viewingOther && <button onClick={() => setFriendsView("requests")} className="profile-pill-button"><UserPlus size={17} />Requests{friendsData.incoming.length > 0 && <b className="profile-pill-badge">{friendsData.incoming.length > 999 ? "999+" : friendsData.incoming.length}</b>}</button>}{!kidMode && viewingOther && (!isGuest && (friendsData.relation === "none" ? <button className="profile-pill-button" onClick={() => void friendAction("POST", { friendProfileId: viewedProfile!.id })}>Add Friend</button> : friendsData.relation === "pending-in" ? <button className="profile-pill-button" onClick={() => void friendAction("POST", { friendProfileId: viewedProfile!.id })}>Accept</button> : friendsData.relation === "pending-out" ? <button className="profile-pill-button" onClick={() => void friendAction("DELETE", { friendProfileId: viewedProfile!.id })}>Request Sent (Cancel)</button> : friendsData.relation === "friends" ? <button className="profile-pill-button" onClick={() => void friendAction("DELETE", { friendProfileId: viewedProfile!.id })}>Unfriend</button> : null))}</div>
          </div>
        </section>
        <section className="profile-badges-panel"><div className="profile-section-label">Badges</div><div className="profile-badge-row">{displayedBadges.length ? displayedBadges.map((badge) => <button key={badge} title={badge} onClick={() => showBadge(badge)}><img src={badgeIconFor(badge)} alt={badge} /></button>) : <span className="profile-empty">No badges yet</span>}</div><div className="profile-token-rank">{["1M Tokens", "100K Tokens", "10K Tokens"].find((badge) => displayedBadges.includes(badge)) || "Token milestones: 10K · 100K · 1M"}</div>{!viewingOther && !isGuest && <button onClick={() => savePrefs({ hideBadges: !player.hideBadges })} className="profile-hide-badges" aria-pressed={Boolean(player.hideBadges)}>{player.hideBadges ? "Badges hidden from others · Show them" : "Hide my badges"}</button>}</section>
      </div>
      {isAdmin && viewingOther && viewedProfile && <AdminPlayerPanel target={{ id: viewedProfile.id, username: viewedProfile.username }} openPlayerProfile={openPlayerProfile} />}
      {!isAdmin && isBanMod && viewingOther && viewedProfile && <StaffPlayerPanel target={{ id: viewedProfile.id, username: viewedProfile.username }} />}
      <section className="profile-stats-panel"><div className="profile-section-label">Stats</div><div className="profile-stats-grid">
        <ProfileMetric label="Tokens" value={profileTokens.toLocaleString()} icon="/assets/token.svg" />
        <ProfileMetric label="Breadlets Owned" value={profileInventoryCount.toLocaleString()} icon={<Backpack size={38} strokeWidth={2.4} />} />
        <ProfileMetric label="Bags Opened" value={String(profileCapsulesOpened)} icon="/assets/space-bag-4.svg" />
        <ProfileMetric label="Account Age" value={accountAgeLabel(profileCreatedAt)} icon={<CalendarDays size={38} strokeWidth={2.4} />} />
      </div></section>
      {!viewingOther && <div className="profile-lower-grid">
        {!isGuest && !kidMode && <section className="profile-list-panel" id="profile-trades"><div className="profile-list-heading"><h2>Trades</h2><div className="flex gap-2"><button aria-pressed={tradesCompletedOnly} onClick={() => setTradesCompletedOnly(!tradesCompletedOnly)}>{tradesCompletedOnly ? "Showing completed" : "Completed only"}</button>{!tradesCompletedOnly && trades.some(closedEmpty) && <button aria-pressed={showEmptyTrades} onClick={() => setShowEmptyTrades(!showEmptyTrades)} title="Trade windows closed before anyone offered anything">{showEmptyTrades ? "Hide empty" : `Show empty (${trades.filter(closedEmpty).length})`}</button>}<button onClick={() => void loadTrades()}>Refresh</button></div></div>{tradeMessage && <p role="status" className="profile-alert-inline">{tradeMessage}</p>}<div className="profile-list-body profile-trade-list">{trades.filter((trade) => (!tradesCompletedOnly || trade.status === "completed") && (showEmptyTrades || !closedEmpty(trade))).map((trade) => {
          const sentByMe = trade.sender_profile_id === player.id;
          const otherName = sentByMe ? trade.receiver_username : trade.sender_username;
          if (closedEmpty(trade)) return <article key={trade.id} className="profile-trade-row is-empty-trade"><div className="profile-trade-head"><strong>{otherName}</strong>{trade.updated_at && <small className="profile-trade-date">{new Date(trade.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small>}<span className={`profile-trade-status status-${trade.status}`}>{trade.status}</span></div><p>Closed before anyone offered anything.</p></article>;
          const myOffer = sentByMe ? trade.sender_offer_json : trade.receiver_offer_json;
          const theirOffer = sentByMe ? trade.receiver_offer_json : trade.sender_offer_json;
          const confirmed = sentByMe ? trade.sender_confirmed : trade.receiver_confirmed;
          return <article key={trade.id} className="profile-trade-row"><div className="profile-trade-head"><strong>{otherName}</strong>{trade.updated_at && <small className="profile-trade-date">{new Date(trade.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small>}<span className={`profile-trade-status status-${trade.status}`}>{trade.status}</span></div><p>You: {offerSummary(myOffer)}</p><p>Them: {offerSummary(theirOffer)}</p><div className="profile-trade-actions">{trade.status === "pending" && <span className="profile-empty">Open in the live trade window</span>}{trade.status === "completed" && <button className="profile-action-primary" onClick={() => { setChatTrade(trade); setTradeMessages([]); }}>Open live chat</button>}</div></article>;
        })}{!trades.filter((trade) => (!tradesCompletedOnly || trade.status === "completed") && (showEmptyTrades || !closedEmpty(trade))).length && <p className="profile-empty">{tradesCompletedOnly ? "No completed trades yet." : "No trades yet. Find a player to send a trade request."}</p>}</div></section>}
      </div>}
      {friendsView && !kidMode && (
        <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 py-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setFriendsView(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="friends-popup-title" className="profile-popup friends-popup">
            <div className="profile-list-heading">
              <h2 id="friends-popup-title">{viewingOther ? `${profileName}'s friends` : friendsView === "requests" ? "Friend requests" : "Friends"}</h2>
              <button type="button" aria-label="Close" onClick={() => setFriendsView(null)}><X size={18} /></button>
            </div>
            {!viewingOther && (
              <div className="friends-popup-tabs">
                <button type="button" aria-pressed={friendsView === "friends"} onClick={() => setFriendsView("friends")}><Users size={16} />Friends<small>{friendsData.friends.length}</small></button>
                <button type="button" aria-pressed={friendsView === "requests"} onClick={() => setFriendsView("requests")}><UserPlus size={16} />Requests{friendsData.incoming.length > 0 && <b className="profile-pill-badge">{friendsData.incoming.length}</b>}</button>
              </div>
            )}
            <div className="profile-list-body friends-popup-body">
              {friendsView === "requests" && !viewingOther ? (
                <>
                  {!viewingOther && friendsData.incoming.map((request) => <div key={request.id} className="profile-friend-row"><img src="/assets/breadlet-icon.svg" alt="" /><span className="min-w-0 flex-1 truncate">{request.username} wants to be friends</span><button onClick={() => void friendAction("PATCH", { requesterId: request.id, decision: "accept" })}>Accept</button><button onClick={() => void friendAction("PATCH", { requesterId: request.id, decision: "decline" })}>Decline</button></div>)}
                  {!viewingOther && friendsData.outgoing.map((request) => <div key={request.id} className="profile-friend-row"><img src="/assets/breadlet-icon.svg" alt="" /><span className="min-w-0 flex-1 truncate">{request.username} (request sent)</span><button onClick={() => void friendAction("DELETE", { friendProfileId: request.id })}>Cancel</button></div>)}
                  {!friendsData.incoming.length && !friendsData.outgoing.length && <p className="profile-empty">No friend requests right now.</p>}
                </>
              ) : (
                <>
                  {friendsData.friends.length ? (() => {
          // A grid of friend cards (their Breadlet and name), with a filter and "Show all" after 8.
          const typed = friendFilter.trim().toLowerCase();
          const matching = friendsData.friends.filter((friend) => friend.username.toLowerCase().includes(typed));
          const shown = showAllFriends || typed ? matching : matching.slice(0, 8);
          return <>
            {friendsData.friends.length > 8 && <label className="friend-filter"><Search size={15} aria-hidden="true" /><input value={friendFilter} onChange={(event) => setFriendFilter(event.target.value)} placeholder="Filter friends" aria-label="Filter friends" /></label>}
            <div className="friend-grid">
              {shown.map((friend) => <div key={friend.id} className="friend-card">
                <button type="button" onClick={() => void openPlayerProfile(friend.username)} className="friend-card-open" title={`Open ${friend.username}'s profile`}>
                  {friend.equipped ? <BlookImg name={friend.equipped} className="friend-card-art" /> : <img src="/assets/breadlet-icon.svg" alt="" className="friend-card-art" />}
                  <span>{friend.username}</span>
                </button>
                {!viewingOther && <button type="button" className="friend-card-remove" onClick={() => void friendAction("DELETE", { friendProfileId: friend.id })} aria-label={`Remove ${friend.username}`} title="Remove friend"><X size={14} /></button>}
              </div>)}
            </div>
            {!typed && matching.length > 8 && <button type="button" className="friend-show-all" onClick={() => setShowAllFriends((open) => !open)}>{showAllFriends ? "Show less" : `Show all ${matching.length}`}</button>}
            {typed && !matching.length && <p className="profile-empty">No friends match that name.</p>}
          </>;
        })() : <p className="profile-empty">{isGuest ? "Sign in to add friends." : viewingOther ? "No friends yet." : "No friends yet. Find a player to add one."}</p>}
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {profileLookupOpen && <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"><section role="dialog" aria-modal="true" className="profile-popup"><div className="profile-list-heading"><h2>Find a Player</h2><button aria-label="Close player lookup" onClick={() => setProfileLookupOpen(false)}>×</button></div><div className="profile-search-row"><input value={lookup} onChange={(event) => setLookup(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void searchPlayers()} placeholder="Search username" /><button onClick={() => void searchPlayers()}>Search</button></div><div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{matches.map((match) => <div key={match.id} className="profile-friend-row"><button onClick={() => { setProfileLookupOpen(false); void openPlayerProfile(match.username); }} className="min-w-0 flex-1 truncate text-left font-bold">{match.username}</button>{!kidMode && <><button onClick={() => addFriend(match.username)}>Add</button><button disabled={isGuest} onClick={() => { setProfileLookupOpen(false); void requestTrade(match.id, match.username); }}>Trade</button></>}</div>)}{!matches.length && <p className="profile-empty">Search for a username to add, trade, or view.</p>}</div></section></div>}
      {chatTrade && <TradeChatModal trade={chatTrade} playerId={player.id || ""} username={player.username} messages={tradeMessages} input={tradeChatInput} setInput={setTradeChatInput} close={() => setChatTrade(null)} send={sendTradeMessage} />}
      {tradeErrorPopup && <div className="modal-layer fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 px-4"><section role="alertdialog" aria-modal="true" className="profile-popup w-full max-w-sm"><h2 className="text-xl font-black">Trade unavailable</h2><p className="mt-3 text-sm">{tradeErrorPopup}</p><button autoFocus onClick={() => setTradeErrorPopup("")} className="profile-action-primary mt-5 w-full rounded-lg px-4 py-3 font-black">OK</button></section></div>}
    </div>
  );
}

function ProfileMetric({ label, value, icon }: { label: string; value: string; icon: string | React.ReactNode }) {
  return <div className="profile-metric">
    <span className="profile-metric-icon" aria-hidden="true">{typeof icon === "string" ? <img src={icon} alt="" /> : icon}</span>
    <div className="profile-metric-text"><p>{label}</p><strong>{value}</strong></div>
  </div>;
}

function TradeChatModal({
  trade,
  playerId,
  username,
  messages,
  input,
  setInput,
  close,
  send,
}: {
  trade: any;
  playerId: string;
  username: string;
  messages: any[];
  input: string;
  setInput: (value: string) => void;
  close: () => void;
  send: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const otherName = trade.sender_profile_id === playerId ? trade.receiver_username : trade.sender_username;
  const ownOffer = trade.sender_profile_id === playerId ? trade.sender_offer_json : trade.receiver_offer_json;
  const otherOffer = trade.sender_profile_id === playerId ? trade.receiver_offer_json : trade.sender_offer_json;
  const offerCard = (label: string, offer: any, usernameLabel: string) => <div className="rounded-2xl border border-[#9a3f08] bg-[#6f2e08] p-3"><p className="text-xs font-black uppercase tracking-widest text-orange-200">{label}</p><h3 className="mt-1 font-black text-orange-50">{usernameLabel}</h3><p className="mt-2 text-sm text-orange-100">Tokens: {Number(offer?.tokens || 0).toLocaleString()}</p><div className="mt-2 space-y-1">{(offer?.blooks || []).map((item: any) => <div key={item.name} className="flex items-center gap-2 rounded-lg bg-black/20 px-2 py-1 text-xs text-orange-50"><img src={artFor(item.name)} alt="" className="h-8 w-8 object-contain" /><span>{item.name} x{item.quantity}</span></div>)}</div></div>;
  return <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 py-5 backdrop-blur-sm">
    <section role="dialog" aria-modal="true" aria-label={`Trade chat with ${otherName}`} className="profile-popup flex max-h-[92vh] flex-col">
      <div className="profile-list-heading"><div><p className="profile-section-label">Accepted trade</p><h2>Chat with {otherName}</h2></div><button onClick={close} aria-label="Close trade chat">×</button></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{offerCard("Your offer", ownOffer, username)}{offerCard("Their offer", otherOffer, otherName)}</div>
      <div className="trade-chat-messages mt-4 flex-1 space-y-2 overflow-y-auto">{messages.map((item) => <div key={item.id} className={`trade-chat-message ${item.profile_id === playerId ? "trade-chat-mine" : ""}`}><b>{item.username || (item.profile_id === playerId ? username : otherName)}</b><p>{item.message}</p><time>{new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></div>)}{!messages.length && <p className="profile-empty">Trade accepted. Say hello!</p>}</div>
      <form onSubmit={send} className="profile-search-row mt-4"><input value={input} maxLength={1000} onChange={(event) => setInput(event.target.value)} placeholder="Message this player" /><button type="submit">Send</button></form>
    </section>
  </div>;
}

function rarityFor(name: string) {
  const baseName = name.replace(/^Shiny /, "");
  if (["Ted", "Walter White", "Discord Ted", "Skeleton Pirate", "Festive Skeleton Pirate", "American Flag", ...BREAKING_BAD_NAMES].includes(baseName)) return "Unique";
  if (baseName === "Gnome") return "Breadled";
  const craftedRarity = craftedRarityFor(baseName);
  if (craftRecipes.some((recipe) => recipe.name === baseName)) return craftedRarity;
  return (
    [...liveCapsules, ...legacyCapsules]
      .flatMap((capsule) => capsule.pool)
      .find((reward) => reward.name === baseName)?.rarity || "Common"
  );
}

// Luck Potion (replaces Power Hour), the last thing on the bottom shelf of the shop. Any player can buy one for 10,000 Tokens:
// everyone gets up to 3x luck on Legendary and rarer pulls for 3 hours (buying more adds time).
function LuckPotionButton({ isGuest, onBought }: { isGuest: boolean; onBought: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [potion, setPotion] = useState<{ endsAt: string | null; boughtBy: string | null }>({ endsAt: null, boughtBy: null });
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch("/api/luck-potion", { cache: "no-store" }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (body) setPotion({ endsAt: body.endsAt || null, boughtBy: body.boughtBy || null });
  }, []);
  useEffect(() => {
    void load();
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const poll = window.setInterval(() => void load(), 60000);
    return () => { window.clearInterval(tick); window.clearInterval(poll); };
  }, [load]);
  const live = luckPotionLive(potion.endsAt, now);
  clientPotionLive = live;
  const left = live ? new Date(potion.endsAt as string).getTime() - now : 0;
  const clock = [Math.floor(left / 3600000), Math.floor((left % 3600000) / 60000), Math.floor((left % 60000) / 1000)]
    .map((part, index) => (index ? String(part).padStart(2, "0") : String(part))).join(":");
  const buy = async () => {
    if (isGuest) return window.alert("Sign in to buy a Luck Potion.");
    if (!window.confirm(`Buy a Luck Potion for ${LUCK_POTION_PRICE.toLocaleString()} Tokens?

Everyone gets up to ${LUCK_POTION_LUCK}x luck on Legendary and rarer pulls for ${LUCK_POTION_HOURS} hours${live ? " (added to the time left)" : ""}.`)) return;
    setBusy(true);
    const response = await fetch("/api/luck-potion", { method: "POST" }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) return window.alert(body?.error || "That didn't go through. Try again.");
    await load();
    onBought();
  };
  return (
    <button type="button" onClick={() => void buy()} disabled={busy} className={`shop-shelf-bag shop-shelf-potion${live ? " is-live" : ""}`} data-name="Luck Potion" aria-label="Buy a Luck Potion" title={live ? `Luck Potion going${potion.boughtBy ? ` (from ${potion.boughtBy})` : ""}. Buy another to add ${LUCK_POTION_HOURS} hours.` : `Buy ${LUCK_POTION_HOURS} hours of up to ${LUCK_POTION_LUCK}x luck for everyone`}>
      {live && <span className="shop-potion-timer">{LUCK_POTION_LUCK}x luck · {clock}</span>}
      <img src="/assets/luck-potion.svg" alt="" className="shop-shelf-art" />
      <span className="shop-price-tag"><img src="/assets/token.svg" alt="" />{LUCK_POTION_PRICE.toLocaleString()}</span>
    </button>
  );
}

function CapsulesTab({
  openCapsule,
  showOdds,
  quickOpen,
  setQuickOpen,
  autoOpen,
  setAutoOpen,
  showStockOdds,
  isGuest,
  claimTed,
  inventory,
  forcedStock,
  shopBought,
  buyLimited,
  onPotionBought,
}: {
  onPotionBought: () => void;
  shopBought: string[];
  buyLimited: (item: LimitedShopItem) => Promise<string>;
  inventory: string[];
  forcedStock: ForcedStock;
  openCapsule: (capsule: Capsule) => void;
  showOdds: (capsule: Capsule) => void;
  quickOpen: boolean;
  setQuickOpen: (value: boolean) => void;
  autoOpen: boolean;
  setAutoOpen: (value: boolean) => void;
  showStockOdds: () => void;
  isGuest: boolean;
  claimTed: () => Promise<{ triggered: boolean; claimed: boolean } | null>;
}) {
  const [now, setNow] = useState(() => new Date());
  const [selectedCapsule, setSelectedCapsule] = useState<Capsule | null>(null);
  const [limitedItem, setLimitedItem] = useState<LimitedShopItem | null>(null);
  const [limitedState, setLimitedState] = useState<{ busy: boolean; error: string; bought: boolean }>({ busy: false, error: "", bought: false });
  const [tedVisible, setTedVisible] = useState(false);
  const [tedCongrats, setTedCongrats] = useState(false);
  // Five clicks on the "More Goodybags" sign shows the game's version (lib/version.ts).
  const [versionOpen, setVersionOpen] = useState(false);
  const versionClicks = useRef({ count: 0, at: 0 });
  const clickCabinetSign = (label: string) => {
    if (label !== "More Goodybags") return;
    const now = Date.now();
    versionClicks.current = now - versionClicks.current.at > 2500 ? { count: 1, at: now } : { count: versionClicks.current.count + 1, at: now };
    if (versionClicks.current.count >= 5) {
      versionClicks.current = { count: 0, at: 0 };
      setVersionOpen(true);
    }
  };
  const shopClickCount = useRef(0);
  const shopClickTimer = useRef<number | null>(null);
  const tedPopupTimer = useRef<number | null>(null);
  const tedClaimBusy = useRef(false);
  // Only re-render the shop when the stock actually rotates; the countdown ticks on its own.
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), Math.max(1000, nextMarketRefreshAt(now).getTime() - Date.now() + 250));
    return () => window.clearTimeout(timer);
  }, [now]);
  // Re-render when a bag an admin stocked runs out, or right away when one is stocked.
  useEffect(() => {
    setNow(new Date());
    const ends = Object.values(forcedStock).map((at) => Date.parse(at)).filter((at) => at > Date.now());
    if (!ends.length) return;
    const timer = window.setTimeout(() => setNow(new Date()), Math.min(...ends) - Date.now() + 250);
    return () => window.clearTimeout(timer);
  }, [forcedStock]);
  useEffect(() => {
    return () => {
      if (shopClickTimer.current) window.clearTimeout(shopClickTimer.current);
      if (tedPopupTimer.current) window.clearTimeout(tedPopupTimer.current);
    };
  }, []);
  const showTedSecret = (claimed: boolean) => {
    setTedVisible(true);
    if (claimed) setTedCongrats(true);
    if (tedPopupTimer.current) window.clearTimeout(tedPopupTimer.current);
    tedPopupTimer.current = window.setTimeout(() => {
      setTedVisible(false);
      tedPopupTimer.current = null;
    }, 5000);
  };
  const clickShopHeading = () => {
    if (!isGuest) {
      void claimTed().then((result) => {
        if (result?.triggered) showTedSecret(result.claimed);
      });
      return;
    }
    if (tedClaimBusy.current) return;
    shopClickCount.current += 1;
    if (shopClickTimer.current) window.clearTimeout(shopClickTimer.current);
    shopClickTimer.current = window.setTimeout(() => {
      shopClickCount.current = 0;
      shopClickTimer.current = null;
    }, 2500);
    if (shopClickCount.current < 3) return;
    shopClickCount.current = 0;
    if (shopClickTimer.current) window.clearTimeout(shopClickTimer.current);
    shopClickTimer.current = null;
    tedClaimBusy.current = true;
    void claimTed().then((result) => {
      if (result?.triggered) showTedSecret(result.claimed);
    }).finally(() => {
      tedClaimBusy.current = false;
    });
  };
  const stockOdds = new Map(marketPackStock.map(({ name, chance }) => [name, chance]));
  // Seasonal packs that haven't opened yet stand with the fresh stock, tagged with their opening day.
  // No more stock: every bag is on the shelves. They're split over two shelves.
  const half = Math.ceil(liveCapsules.length / 2);
  const firstShelf = liveCapsules.slice(0, half);
  const secondShelf = liveCapsules.slice(half);
  // Collection progress for each bag: different Breadlets owned out of the bag's pool.
  const ownedNames = new Set(inventory);
  const progressFor = (capsule: Capsule) => ({ owned: capsule.pool.filter((reward) => ownedNames.has(reward.name)).length, total: capsule.pool.length });
  const limitedItems = limitedItemsOnSale(now.getTime());
  // limited: Ted's limited Breadlets go on the first shelf only. potion: the Luck Potion sits at the
  // very end of the last shelf.
  const cabinet = (label: string, bags: Capsule[], soldOut: boolean, limited = true, potion = false) => (
    <section className={`shop-cabinet ${soldOut ? "is-sold-out" : ""}`} aria-label={label}>
      <div className="shop-cabinet-sign" onClick={() => clickCabinetSign(label)}><span>{label}</span></div>
      <div className="shop-cabinet-shelves">
        {!soldOut && limited && limitedItems.map((item) => (
          <button key={item.name} type="button" onClick={() => { setLimitedItem(item); setLimitedState({ busy: false, error: "", bought: false }); }} className="shop-shelf-bag shop-shelf-limited" data-name={item.name} aria-label={`Buy ${item.name}`}>
            <img src={item.art} alt="" className="shop-shelf-art" />
            {shopBought.includes(item.name) && <span className="shop-sold-stamp" aria-hidden="true">Owned</span>}
            <span className="shop-price-tag"><img src="/assets/token.svg" alt="" />{item.price.toLocaleString()}</span>
          </button>
        ))}
        {bags.map((capsule) => (
          <button key={capsule.name} type="button" onClick={() => setSelectedCapsule(capsule)} className={`shop-shelf-bag${isSeasonalPackLocked(capsule.name, now, forcedStock) ? " is-locked" : ""}${capsule.name === shopLook.newBag ? " is-new-bag" : ""}`} data-name={capsule.name} aria-label={`View ${capsule.name}`}>
            {capsule.name === shopLook.newBag && <span className="shop-new-glow" aria-hidden="true" />}
            <img src={capsule.art} alt="" className="shop-shelf-art" />
            {soldOut && <span className="shop-sold-stamp" aria-hidden="true">Sold out</span>}
            {isSeasonalPackLocked(capsule.name, now, forcedStock) && <span className="shop-soon-stamp">Opens {opensOnLabel(capsule.name, "short")}</span>}
            <span className="shop-price-tag"><img src="/assets/token.svg" alt="" />{isGuest ? "Free" : capsule.price.toLocaleString()}</span>
            {(() => { const progress = progressFor(capsule); return <span className={`shop-collect-tag${progress.owned === progress.total ? " is-complete" : ""}`} title="Breadlets you've collected from this bag">{progress.owned}/{progress.total}</span>; })()}
          </button>
        ))}
        {!soldOut && potion && <LuckPotionButton isGuest={isGuest} onBought={onPotionBought} />}
      </div>
    </section>
  );

  return (
    <div className="goodybags-page shop-scene min-h-full">
      <div className="shop-awning" aria-hidden="true" />
      <div className="shop-header">
        <button type="button" onClick={clickShopHeading} className="teds-shop-heading shop-title bg-transparent p-0" title="Ted's Shop">
          Ted's Shop
        </button>
        <button type="button" aria-pressed={quickOpen} onClick={() => setQuickOpen(!quickOpen)} title="Faster opening animation" className="shop-switch"><span className="shop-switch-track"><Zap size={13} aria-hidden="true" /></span>Quick open</button>
        <button type="button" aria-pressed={autoOpen} onClick={() => setAutoOpen(!autoOpen)} title="Keeps opening the pack you pick until you run out of Tokens or click the screen" className="shop-switch"><span className="shop-switch-track"><Repeat size={13} aria-hidden="true" /></span>Auto open</button>
        <div className="shop-header-right">
          {!isGuest && <ReferralCodeButton />}
        </div>
      </div>
      <div className="shop-cabinets">
        {cabinet("Goodybags", firstShelf, false, true, secondShelf.length === 0)}
        {secondShelf.length > 0 && cabinet("More Goodybags", secondShelf, false, false, true)}
      </div>
      <div className="shop-floor" aria-hidden="true" />
      {limitedItem && (
        <div className="modal-layer fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 px-5" onMouseDown={(event) => { if (event.target === event.currentTarget && !limitedState.busy) setLimitedItem(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="limited-item-title" className="w-full max-w-sm rounded-3xl border-4 border-[#CC5500] bg-[#7a3300] p-6 text-center text-white shadow-2xl">
            <img src={limitedItem.art} alt={limitedItem.name} className="mx-auto h-40 w-40 object-contain" />
            <h2 id="limited-item-title" className="mt-3 text-2xl font-black">{limitedState.bought ? `You got the ${limitedItem.name}!` : limitedItem.prompt}</h2>
            {!limitedState.bought && <p className="mt-2 text-sm font-bold">Unique, one per player. Only until {new Date(limitedItem.endsAt).toLocaleDateString([], { month: "long", day: "numeric" })}.</p>}
            {limitedState.error && <p role="alert" className="mt-3 text-sm font-black">{limitedState.error}</p>}
            <div className="mt-5 flex gap-3">
              <button type="button" disabled={limitedState.busy} onClick={() => setLimitedItem(null)} className="flex-1 rounded-xl border-2 border-[#13120F] bg-[#3a1a05] px-4 py-3 font-black">{limitedState.bought ? "Close" : "Cancel"}</button>
              {!limitedState.bought && (isGuest
                ? <p className="flex-1 self-center text-sm font-bold">Log in to buy this.</p>
                : shopBought.includes(limitedItem.name)
                  ? <p className="flex-1 self-center text-sm font-bold">You already bought this.</p>
                  : <button type="button" disabled={limitedState.busy} onClick={async () => { setLimitedState({ busy: true, error: "", bought: false }); const error = await buyLimited(limitedItem); setLimitedState({ busy: false, error, bought: !error }); }} className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#13120F] bg-[#E77D22] px-4 py-3 font-black disabled:opacity-60">{limitedState.busy ? "Buying..." : <>Buy for <img src="/assets/token.svg" alt="" className="h-5 w-5" />{limitedItem.price.toLocaleString()}</>}</button>)}
            </div>
          </section>
        </div>
      )}
      {versionOpen && (
        <div className="modal-layer fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 px-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setVersionOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="game-version-title" className="version-popup">
            <p className="version-popup-kicker">Breadlet</p>
            <h2 id="game-version-title">v{GAME_VERSION}</h2>
            <p className="version-popup-note">{GAME_VERSION_NOTE}</p>
            {(BUILD_COMMIT || BUILD_TIME) && (
              <p className="version-popup-build">
                {BUILD_COMMIT ? `Build ${BUILD_COMMIT}` : "Local build"}
                {BUILD_TIME ? ` · ${new Date(BUILD_TIME).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}
              </p>
            )}
            <button type="button" onClick={() => setVersionOpen(false)} className="version-popup-close">Close</button>
          </section>
        </div>
      )}
      {tedVisible && <div className="ted-secret-appearance" aria-hidden="true"><img src="/assets/breadlets/other/ted.svg" alt="" /></div>}
      {tedCongrats && (
        <div className="modal-layer fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
          <section className="w-full max-w-sm rounded-3xl border border-fuchsia-400/60 bg-[#3a2415] p-6 text-center text-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="ted-secret-heading">
            <img src="/assets/breadlets/other/ted.svg" alt="Ted" className="mx-auto h-36 w-36 object-contain" />
            <p className="mt-2 text-xs font-black uppercase tracking-widest text-fuchsia-300">Secret found</p>
            <h2 id="ted-secret-heading" className="mt-1 text-2xl font-black">Congrats!</h2>
            <p className="mt-2 text-sm text-white/80">You found Ted! Unique Ted has been added to your inventory.</p>
            <button type="button" onClick={() => setTedCongrats(false)} className="mt-5 w-full rounded-xl bg-fuchsia-300 px-4 py-3 font-black text-fuchsia-950">Awesome!</button>
          </section>
        </div>
      )}
      {selectedCapsule && (
        <PackDetailsModal
          capsule={selectedCapsule}
          inStock={isMarketPackInStock(selectedCapsule.name, now, forcedStock)}
          opensOn={isSeasonalPackLocked(selectedCapsule.name, now, forcedStock) ? opensOnLabel(selectedCapsule.name) : undefined}
          stockChance={stockOdds.get(selectedCapsule.name) ?? 0}
          collected={progressFor(selectedCapsule)}
          isGuest={isGuest}
          auto={autoOpen}
          close={() => setSelectedCapsule(null)}
          showStockOdds={showStockOdds}
          showRewardOdds={() => showOdds(selectedCapsule)}
          open={() => {
            const capsule = selectedCapsule;
            setSelectedCapsule(null);
            openCapsule(capsule);
          }}
        />
      )}
    </div>
  );
}

// "December 1" (or "Dec 1") for a seasonal pack's opening day.
const opensOnLabel = (name: string, month: "long" | "short" = "long") =>
  new Date(seasonalPackOpensAt[name]).toLocaleDateString("en-US", { month, day: "numeric", timeZone: "UTC" });

function MarketRefreshCountdown() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const timeToRefresh = Math.max(0, nextMarketRefreshAt(now).getTime() - now.getTime());
  const refreshLabel = `${String(Math.floor(timeToRefresh / 3600000)).padStart(2, "0")}:${String(Math.floor((timeToRefresh % 3600000) / 60000)).padStart(2, "0")}:${String(Math.floor((timeToRefresh % 60000) / 1000)).padStart(2, "0")}`;
  return <span className="font-mono text-lg tracking-widest">{refreshLabel}</span>;
}

function PackDetailsModal({
  capsule,
  inStock,
  opensOn,
  stockChance,
  isGuest,
  auto,
  close,
  showStockOdds,
  showRewardOdds,
  open,
  collected,
}: {
  collected: { owned: number; total: number };
  capsule: Capsule;
  inStock: boolean;
  // Set for a seasonal pack that hasn't opened yet, e.g. "December 1".
  opensOn?: string;
  stockChance: number;
  isGuest: boolean;
  auto: boolean;
  close: () => void;
  showStockOdds: () => void;
  showRewardOdds: () => void;
  open: () => void;
}) {
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section className="bazaar-offers shop-pack-modal" role="dialog" aria-modal="true" aria-labelledby="pack-details-heading">
        <div className="bazaar-offers-header">
          <div className="bazaar-offers-art"><img src={capsule.art} alt="" className={`h-full w-full object-contain ${inStock ? "" : "grayscale brightness-75"}`} /></div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-widest opacity-70">Ted&apos;s Shop</p>
            <h2 id="pack-details-heading" className="truncate text-2xl font-black">{capsule.name}</h2>
            <span className={`shop-stock-pill is-static mt-1 ${inStock ? "is-in" : opensOn ? "is-soon" : "is-out"}`}>{inStock ? "In stock" : opensOn ? `Opens ${opensOn}` : "Sold out"}</span>
          </div>
          <button type="button" onClick={close} aria-label="Close Goodybag details" className="bazaar-offers-close">×</button>
        </div>
        <div className="shop-pack-facts">
          <p><span>Price</span><b className="bazaar-offer-price">{isGuest ? "Free" : <><img src="/assets/token.svg" alt="" />{capsule.price.toLocaleString()}</>}</b></p>
          <p><span>Breadlets inside</span><b>{capsule.pool.length}</b></p>
          <p><span>You've collected</span><b>{collected.owned}/{collected.total}{collected.owned === collected.total ? " ✓" : ""}</b></p>
          {capsule.seasonal && <p><span>Seasonal</span><b>{opensOn ? `Opens ${opensOn}` : "Open now"}</b></p>}
        </div>
        <button type="button" onClick={showRewardOdds} className="open-toggle mt-4 w-full justify-center">View reward chances</button>
        <button type="button" disabled={!inStock} onClick={open} className="bazaar-buy-button mt-3">
          {opensOn ? `Opens ${opensOn}` : !inStock ? "Currently sold out" : auto ? (isGuest ? "Start auto open (free)" : `Start auto open · ${capsule.price} each`) : isGuest ? "Open for free" : `Open for ${capsule.price} Tokens`}
        </button>
      </section>
    </div>
  );
}

function StockOddsModal({ close }: { close: () => void }) {
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
      <section className="bazaar-offers" role="dialog" aria-modal="true" aria-labelledby="stock-odds-heading">
        <div className="bazaar-offers-header">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-widest opacity-70">Hourly stock</p>
            <h2 id="stock-odds-heading" className="text-2xl font-black">Chance to be in stock</h2>
          </div>
          <button type="button" onClick={close} aria-label="Close stock chances" className="bazaar-offers-close">×</button>
        </div>
        <div className="bazaar-offers-list">
          {marketPackStock.map(({ name, chance }) => (
            <div key={name} className="bazaar-offer-row justify-between text-sm font-bold">
              <span>{name}</span><b className="text-[#ffcb73]">{chance < 0.01 ? "0.5%" : `${chance * 100}%`}</b>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs font-bold opacity-70">Stock rolls again every hour on the UTC hour.</p>
      </section>
    </div>
  );
}

function StarShipFrameSwitcher({ className }: { className: string }) {
  const [frame, setFrame] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => {
      setFrame((f) => (f % 7) + 1);
    }, 150);
    return () => clearInterval(timer);
  }, []);
  return <AnimatedArtFrame src={`/assets/star ship frame ${frame}.svg`} name="Star Ship" className={className} />;
}

function RewardArt({ name, art, className }: { name: string; art: string; className: string }) {
  const cleanName = name.replace(/^Shiny /, "");
  if (cleanName === "Star Ship") {
    return <StarShipFrameSwitcher className={className} />;
  }
  if (cleanName === "Timeglass") {
    // The Timeglass flips over every few seconds (the old six-frame sand animation is in /assets/timeglass/).
    return <span className={`timeglass-sequence relative inline-flex h-full w-full items-center justify-center ${className}`}><img src="/assets/breadlets/artifact-bag/timeglass.svg" alt={name} className="max-h-full max-w-full object-contain" /></span>;
  }
  if (cleanName === "Pickle") {
    return <OozingPickle className={className} />;
  }
  return (
    <span className={`relative inline-flex items-center justify-center ${className}`}>
      {/* h-full w-full + contain: small pictures (160px PNGs like Blooket Gods) grow to fill the
          box like the SVGs do, instead of sitting small in the middle. */}
      <TrimmedArt src={art} alt={name} />
    </span>
  );
}

// Breadlet pictures have different amounts of empty space around the drawing, so some look small
// and some big. Each picture is measured once (where its non-see-through pixels are), then zoomed
// and centred so the drawing fills its box the same way.
type Trim = { scale: number; x: number; y: number };
const trimCache = new Map<string, Trim | null>();
const trimWaiting = new Map<string, Promise<Trim | null>>();
function measureTrim(image: HTMLImageElement): Promise<Trim | null> {
  const key = image.currentSrc || image.src;
  if (trimCache.has(key)) return Promise.resolve(trimCache.get(key)!);
  if (trimWaiting.has(key)) return trimWaiting.get(key)!;
  const job = new Promise<Trim | null>((resolve) => {
    try {
      const natW = image.naturalWidth || 100;
      const natH = image.naturalHeight || 100;
      const fit = 96 / Math.max(natW, natH);
      const width = Math.max(1, Math.round(natW * fit));
      const height = Math.max(1, Math.round(natH * fit));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return resolve(null);
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      let left = width, top = height, right = -1, bottom = -1;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          if (pixels[(y * width + x) * 4 + 3] > 24) {
            if (x < left) left = x;
            if (x > right) right = x;
            if (y < top) top = y;
            if (y > bottom) bottom = y;
          }
        }
      }
      if (right < 0) return resolve(null);
      // Where the drawing sits inside a square box the picture is fitted into.
      const shownW = width >= height ? 1 : width / height;
      const shownH = height >= width ? 1 : height / width;
      const drawW = ((right - left + 1) / width) * shownW;
      const drawH = ((bottom - top + 1) / height) * shownH;
      const centreX = 0.5 + (((left + right + 1) / 2) / width - 0.5) * shownW;
      const centreY = 0.5 + (((top + bottom + 1) / 2) / height - 0.5) * shownH;
      const scale = Math.max(0.85, Math.min(1.7, 0.9 / Math.max(drawW, drawH)));
      resolve({ scale: Math.round(scale * 1000) / 1000, x: Math.round((0.5 - centreX) * 1000) / 10, y: Math.round((0.5 - centreY) * 1000) / 10 });
    } catch {
      resolve(null); // a picture from another site can't be measured: leave it as it is
    }
  }).then((trim) => { trimCache.set(key, trim); trimWaiting.delete(key); return trim; });
  trimWaiting.set(key, job);
  return job;
}
function TrimmedArt({ src, alt }: { src: string; alt: string }) {
  const [trim, setTrim] = useState<Trim | null>(() => trimCache.get(src) || null);
  useEffect(() => { setTrim(trimCache.get(src) || null); }, [src]);
  const onLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    void measureTrim(image).then((result) => { trimCache.set(src, result); setTrim(result); });
  };
  const style = trim ? ({ "--trim-scale": trim.scale, "--trim-x": `${trim.x}%`, "--trim-y": `${trim.y}%` } as React.CSSProperties) : undefined;
  return <img src={src} alt={alt} loading="lazy" decoding="async" onLoad={onLoad} style={style} className="reward-art-img h-full w-full max-h-full max-w-full object-contain" />;
}

let blookEmojiCache: CustomEmoji[] | null = null;
function blookEmojis(): CustomEmoji[] {
  if (!blookEmojiCache) {
    const names = new Set([...liveCapsules, ...legacyCapsules].flatMap((capsule) => capsule.pool.map((reward) => reward.name)).concat(craftRecipes.map((recipe) => recipe.name)));
    blookEmojiCache = Array.from(names).map((name) => ({ id: `blook-${name}`, name: name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""), image: artFor(name) }));
  }
  return blookEmojiCache;
}

function BlookImg({ name, className }: { name: string; className: string }) {
  return <RewardArt name={name} art={artFor(name)} className={`${className} ${rewardEffectClassFor(name, rarityFor(name))}`} />;
}

// How many of each Breadlet exist in the whole game. Fetched once and shared by every screen.
let existCountsCache: Promise<Record<string, number>> | null = null;
function useExistCounts() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    existCountsCache ||= fetch("/api/marketplace?exist=1")
      .then((response) => (response.ok ? response.json() : {}))
      .then((data) => (data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, number> : {}))
      .catch(() => ({}));
    let alive = true;
    void existCountsCache.then((data) => { if (alive) setCounts(data); });
    return () => { alive = false; };
  }, []);
  return counts;
}

function InventoryTab({
  player,
  equip,
  sell,
  massSell,
  toggleLock,
  toggleWish,
}: {
  player: Player;
  equip: (name: string) => void;
  sell: (name: string, count?: number) => void;
  massSell: (quantities: Record<string, number>) => Promise<boolean>;
  toggleLock: (name: string) => void;
  toggleWish: (name: string) => void;
}) {
  const [selected, setSelected] = useState<Reward | null>(null);
  const [massSellOpen, setMassSellOpen] = useState(false);
  const [sellQuantities, setSellQuantities] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  // The Filter button: bags, rarities, owned or missing, and the order bags are listed in.
  const [filterOpen, setFilterOpen] = useState(false);
  const [bagFilter, setBagFilter] = useState<string[]>([]);
  const [rarityFilter, setRarityFilter] = useState<string[]>([]);
  const [show, setShow] = useState<"all" | "owned" | "missing">("all");
  const [bagOrder, setBagOrder] = useState<"shop" | "newest" | "oldest">("shop");
  const locked = new Set(player.lockedBlooks || []);
  const activeFilters = (bagFilter.length ? 1 : 0) + (rarityFilter.length ? 1 : 0) + (show !== "all" ? 1 : 0) + (bagOrder !== "shop" ? 1 : 0);
  const filtering = Boolean(search.trim()) || rarityFilter.length > 0 || show !== "all" || bagFilter.length > 0;
  const matches = (name: string, rarity: string, quantity: number) =>
    (!search.trim() || name.toLowerCase().includes(search.trim().toLowerCase()))
    && (!rarityFilter.length || rarityFilter.includes(rarity))
    && (show === "all" || (show === "owned" ? quantity > 0 : quantity === 0));
  const bagShown = (name: string) => !bagFilter.length || bagFilter.includes(name);
  const toggleIn = (list: string[], value: string) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  const owned = (name: string) =>
    player.inventory.filter((item) => item === name).length;
  const tedReward: Reward = { name: "Ted", rarity: "Unique", weight: 0, art: artFor("Ted") };
  const tedQuantity = owned(tedReward.name);
  const shown = selected;
  // The board and panel reach exactly to the bottom of the screen: measured from where they start.
  const layoutRef = useRef<HTMLDivElement>(null);
  const [boardHeight, setBoardHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const top = layoutRef.current?.getBoundingClientRect().top;
      if (top !== undefined) setBoardHeight(Math.max(360, Math.floor(window.innerHeight - top - 30)));
    };
    measure();
    // Again once the page-open animation (which slides the page a little) has finished.
    const later = window.setTimeout(measure, 900);
    window.addEventListener("resize", measure);
    return () => { window.clearTimeout(later); window.removeEventListener("resize", measure); };
  }, []);
  // Wide screens show the clicked Breadlet in a panel beside the board; phones get a pop-up.
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1000px)");
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Retired bags that still get their own section in the collection.
  const allBags = [...liveCapsules, ...legacyCapsules.filter((capsule) => RETIRED_IN_COLLECTION.includes(capsule.name))].map((capsule) => {
    const extras = (PACK_EXTRAS[capsule.name] || []).map((name) => ({ name, rarity: rarityFor(name), weight: 0 }));
    return { ...capsule, pool: [...capsule.pool, ...extras] };
  });
  const addedAt = (name: string) => BAG_ADDED[name] || "2026-09-30";
  const orderedBags = bagOrder === "shop" ? allBags : [...allBags].sort((a, b) => (bagOrder === "newest" ? addedAt(b.name).localeCompare(addedAt(a.name)) : addedAt(a.name).localeCompare(addedAt(b.name))));
  const catalog = orderedBags.filter((capsule) => bagShown(capsule.name));
  const assignedNames = new Set([
    ...catalog.flatMap((capsule) => capsule.pool.map((reward) => reward.name)),
    ...craftRecipes.map((recipe) => recipe.name),
    tedReward.name,
  ]);
  const otherItems = Array.from(new Set(player.inventory)).filter((name) => !assignedNames.has(name));
  const sellableBreads = Array.from(new Set(player.inventory)).filter((name) => !locked.has(name) && isInventorySellable(name, rarityFor(name))).map((name) => ({
    name,
    rarity: rarityFor(name),
    available: Math.max(0, owned(name) - 1),
  })).filter((bread) => bread.available > 0);
  // "Sell all duplicates": every extra copy, or only those below Epic so rare pulls stay.
  const selectExtras = (belowEpic: boolean) => setSellQuantities(Object.fromEntries(sellableBreads
    .filter((bread) => !belowEpic || rarityOrder.indexOf(bread.rarity) < rarityOrder.indexOf("Epic"))
    .map((bread) => [bread.name, bread.available])));
  const lockedCount = Array.from(new Set(player.inventory)).filter((name) => locked.has(name) && owned(name) > 1).length;
  const filteredOther = otherItems.filter((name) => matches(name, rarityFor(name), owned(name)));
  // Crafting is gone: formerly crafted Breadlets only show up if you own one.
  const filteredCrafted = craftRecipes.filter((recipe) => owned(recipe.name) > 0 && matches(recipe.name, craftedRarityFor(recipe.name), owned(recipe.name)));
  const showTed = !filtering || matches(tedReward.name, tedReward.rarity, tedQuantity);
  // One Breadlet in the collection. Locked ones show as a silhouette; Ted and crafted Breadlets only
  // open once you own them.
  const collectionTile = (reward: Reward, inspectLocked = true) => {
    const quantity = owned(reward.name);
    const isSelected = shown?.name === reward.name;
    return (
      <button
        key={reward.name}
        type="button"
        title={quantity ? `${reward.name} (x${quantity})` : `${reward.name} (not collected yet)`}
        onClick={() => (quantity || inspectLocked) && setSelected(isSelected ? null : reward)}
        aria-pressed={isSelected}
        className={`inv-tile${quantity ? "" : " is-missing"}${isSelected ? " is-selected" : ""}`}
        style={{ "--rarity": stallColors[reward.rarity] || stallColors.Common } as React.CSSProperties}
      >
        <span className="inv-tile-art">
          {quantity ? (
            <RewardArt name={reward.name} art={artFor(reward.name)} className={`h-full w-full ${rewardEffectClassFor(reward.name, reward.rarity)}`} />
          ) : (
            <img src={artFor(reward.name)} alt="" loading="lazy" decoding="async" className="inv-tile-shadow" />
          )}
        </span>
        {!quantity && <Lock size={18} className="inv-tile-lock" aria-hidden="true" />}
        {quantity > 0 && <span className="inv-tile-count">{quantity}</span>}
        {locked.has(reward.name) && quantity > 0 && <span className="blook-lock-badge" title="Locked"><Lock size={11} aria-hidden="true" /></span>}
        {!quantity && (player.wishlist || []).includes(reward.name) && <span className="blook-wish-badge" title="On your wishlist">★</span>}
        {player.equipped === reward.name && <span className="inv-tile-equipped" title="Equipped">✓</span>}
        {quantity > 0 && isUntradableBreadlet(reward.name) && <span className="not-exchangeable-tag is-tile" title={isUnsellableBreadlet(reward.name) ? "Can't be sold, traded or listed on the Bazaar" : "Can't be traded or listed on the Bazaar"}>{isUnsellableBreadlet(reward.name) ? "Not exchangeable" : "Untradable"}</span>}
      </button>
    );
  };
  const detailFor = (reward: Reward) => (
    <div key={`${reward.name}-info`} className={wide ? "inv-side" : "modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm"} onClick={wide ? undefined : () => setSelected(null)}>
      <BlookDetail
        inline
        reward={reward}
        quantity={owned(reward.name)}
        equipped={player.equipped === reward.name}
        onClose={() => setSelected(null)}
        equip={equip}
        sell={sell}
        locked={locked.has(reward.name)}
        wished={(player.wishlist || []).includes(reward.name)}
        toggleLock={() => toggleLock(reward.name)}
        toggleWish={() => toggleWish(reward.name)}
      />
    </div>
  );
  const tilesWithInfo = (items: { reward: Reward; inspectLocked: boolean }[]) => items.map(({ reward, inspectLocked }) => collectionTile(reward, inspectLocked));
  const miscItems = [
    ...(showTed ? [{ reward: tedReward, inspectLocked: false }] : []),
    ...filteredOther.map((name) => ({ reward: { name, rarity: rarityFor(name), weight: 0, art: artFor(name) } as Reward, inspectLocked: true })),
    ...filteredCrafted.map((recipe) => ({ reward: { name: recipe.name, rarity: craftedRarityFor(recipe.name), weight: 0, art: artFor(recipe.name) } as Reward, inspectLocked: false })),
  ];
  const anyBagMatch = catalog.some((capsule) => capsule.pool.some((reward) => matches(reward.name, reward.rarity, owned(reward.name))));
  const rarityOptions = rarityOrder.filter((rarity) => rarity !== "Chroma");
  const clearFilters = () => { setBagFilter([]); setRarityFilter([]); setShow("all"); setBagOrder("shop"); };
  const massSellTotal = sellableBreads.reduce((total, bread) => total + (sellQuantities[bread.name] || 0) * sellValueForBlook(bread.name, rarityFor(bread.name)), 0);

  return (
    <div className="inv-page">
      <div className="inv-top">
        <h1 className="page-sign inv-title">My Breadlets</h1>
        <div className="inv-toggles">
          <label className="inventory-search"><Search size={16} aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Breadlets" aria-label="Search your Breadlets" /></label>
          <div className="inv-filter-wrap">
            <button type="button" className="inv-check inv-filter-button" aria-expanded={filterOpen} onClick={() => setFilterOpen((open) => !open)}><SlidersHorizontal size={16} aria-hidden="true" />Filter{activeFilters > 0 && <b>{activeFilters}</b>}</button>
            {filterOpen && (
              <>
                <div className="inv-filter-backdrop" onClick={() => setFilterOpen(false)} aria-hidden="true" />
                <div className="inv-filter-panel" role="dialog" aria-label="Filter your Breadlets">
                  <div className="inv-filter-group">
                    <h3>Show</h3>
                    <div className="inv-filter-chips">{(["all", "owned", "missing"] as const).map((value) => <button key={value} type="button" aria-pressed={show === value} onClick={() => setShow(value)}>{value === "all" ? "Everything" : value === "owned" ? "Owned" : "Missing"}</button>)}</div>
                  </div>
                  <div className="inv-filter-group">
                    <h3>Rarity</h3>
                    <div className="inv-filter-chips">{rarityOptions.map((rarity) => <button key={rarity} type="button" aria-pressed={rarityFilter.includes(rarity)} onClick={() => setRarityFilter(toggleIn(rarityFilter, rarity))} style={{ "--chip": stallColors[rarity] || stallColors.Common } as React.CSSProperties} className="is-rarity">{rarity}</button>)}</div>
                  </div>
                  <div className="inv-filter-group">
                    <h3>Bag</h3>
                    <div className="inv-filter-chips">{[...allBags.map((capsule) => capsule.name), "Misc"].map((name) => <button key={name} type="button" aria-pressed={bagFilter.includes(name)} onClick={() => setBagFilter(toggleIn(bagFilter, name))}>{name}</button>)}</div>
                  </div>
                  <div className="inv-filter-group">
                    <h3>Order bags by</h3>
                    <div className="inv-filter-chips">{([["shop", "Shop order"], ["newest", "Newest first"], ["oldest", "Oldest first"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={bagOrder === value} onClick={() => setBagOrder(value)}>{label}</button>)}</div>
                  </div>
                  <div className="inv-filter-foot">
                    <button type="button" onClick={clearFilters} disabled={!activeFilters}>Clear filters</button>
                    <button type="button" className="is-done" onClick={() => setFilterOpen(false)}>Done</button>
                  </div>
                </div>
              </>
            )}
          </div>
          <button onClick={() => { setSellQuantities({}); setMassSellOpen(true); }} disabled={!sellableBreads.length} className="inv-check is-action disabled:cursor-not-allowed disabled:opacity-40"><Coins size={16} aria-hidden="true" />Mass sell</button>
        </div>
      </div>

      <div ref={layoutRef} className={`inv-layout${shown && wide ? " has-side" : ""}`} style={boardHeight ? ({ "--inv-h": `${boardHeight}px` } as React.CSSProperties) : undefined}>
        <div className="inv-board">
          {catalog.map((capsule) => {
            const visible = capsule.pool.filter((reward) => matches(reward.name, reward.rarity, owned(reward.name)));
            if (filtering && !visible.length) return null;
            const base = capsule.pool.filter((reward) => !reward.name.startsWith("Shiny "));
            const collected = base.filter((reward) => owned(reward.name) > 0).length;
            return (
              <section key={capsule.name} className="inv-pack" style={{ "--pack-art": `url("${artFor(PACK_SYMBOL[capsule.name] || capsule.pool[0]?.name || "")}")` } as React.CSSProperties}>
                <div className="inv-pack-head">
                  <h2>{capsule.name}</h2>
                  <span className={`inv-pack-progress${collected === base.length ? " is-complete" : ""}`} title="Breadlets collected from this bag (Shiny not counted)">{collected}/{base.length}</span>
                  {capsule.retired && <span className="inv-pack-retired">Retired</span>}
                </div>
                <div className="inv-tiles">{tilesWithInfo(visible.map((reward) => ({ reward, inspectLocked: true })))}</div>
              </section>
            );
          })}
          {miscItems.length > 0 && bagShown("Misc") && (
            <section className="inv-pack">
              <div className="inv-pack-head"><h2>Misc</h2></div>
              <div className="inv-tiles">{tilesWithInfo(miscItems)}</div>
            </section>
          )}
          {filtering && !anyBagMatch && !(miscItems.length && bagShown("Misc")) && <p className="py-10 text-center font-bold text-white/80">No Breadlets match those filters.</p>}
        </div>
        {shown && detailFor(shown)}

      </div>

      {massSellOpen && <div className="modal-layer fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-sm"><div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-[#3d91cd] bg-[#103f75] p-5"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-widest text-[#9cc8e8]">Collection</p><h2 className="text-2xl font-black">Mass sell Breadlets</h2></div><button onClick={() => setMassSellOpen(false)} className="rounded-lg bg-[#18558f] px-3 py-2 font-bold">Close</button></div><p className="mt-2 text-sm text-[#9cc8e8]">Choose extra copies to sell. One copy of every Breadlet is always kept{lockedCount ? `, and ${lockedCount} locked Breadlet${lockedCount === 1 ? " is" : "s are"} left out` : ""}.</p><div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => selectExtras(true)} className="rounded-lg bg-[#18558f] px-3 py-2 text-sm font-black">All extras below Epic</button><button type="button" onClick={() => selectExtras(false)} className="rounded-lg bg-[#18558f] px-3 py-2 text-sm font-black">All extras</button></div><div className="mt-4 flex-1 space-y-2 overflow-y-auto">{sellableBreads.map((bread) => <label key={bread.name} className="flex items-center gap-3 rounded-xl bg-[#0c3b70] p-3"><RewardArt name={bread.name} art={artFor(bread.name)} className="h-12 w-12 shrink-0" /><span className="min-w-0 flex-1 truncate font-bold">{bread.name}<small className="ml-2 text-[#9cc8e8]">up to {bread.available}</small></span><input aria-label={`${bread.name} sell quantity`} type="number" min="0" max={bread.available} value={sellQuantities[bread.name] || 0} onChange={(event) => setSellQuantities({ ...sellQuantities, [bread.name]: Math.min(bread.available, Math.max(0, Math.floor(Number(event.target.value) || 0))) })} className="w-20 rounded-lg bg-[#072a54] px-3 py-2 text-white" /></label>)}</div><button disabled={!massSellTotal} onClick={async () => { if (!window.confirm(`Sell the selected Breadlets for ${massSellTotal.toLocaleString()} Tokens?`)) return; if (await massSell(sellQuantities)) setMassSellOpen(false); }} className="bazaar-buy-button mt-4 disabled:opacity-40">Sell for <img src="/assets/token.svg" alt="" />{massSellTotal.toLocaleString()}</button></div></div>}

    </div>
  );
}

// The card that opens when you tap a Breadlet in your collection: its name, rarity and drop chance,
// a big picture, how many you own and what each is worth, then Sell / Lock / Equip.
const dropChanceFor = (name: string) => {
  const base = name.replace(/^Shiny /, "");
  for (const capsule of liveCapsules) {
    const reward = capsule.pool.find((item) => item.name === base);
    if (reward) {
      const chance = chanceFor(capsule, reward);
      if (!chance) return "";
      return `${chance >= 1 ? chance.toFixed(1).replace(/\.0$/, "") : chance >= 0.01 ? chance.toFixed(2) : chance.toFixed(3)}% in the ${capsule.name}`;
    }
  }
  return "";
};

// Choose how many copies of a Breadlet to sell: a stepper, a slider and quick picks, with the total.
function SellPicker({ name, art, each, most, onCancel, onSell }: { name: string; art: string; each: number; most: number; onCancel: () => void; onSell: (count: number) => void }) {
  const [count, setCount] = useState(1);
  const set = (value: number) => setCount(Math.max(1, Math.min(most, Math.floor(value) || 1)));
  const picks = [
    { label: "Just 1", value: 1 },
    { label: "Half", value: Math.max(1, Math.floor(most / 2)) },
    { label: most > 1 ? `All ${most}` : "All", value: most },
  ];
  return (
    <div className="sell-picker" role="dialog" aria-modal="true" aria-labelledby="sell-picker-title">
      <div className="sell-picker-head">
        <img src={art} alt="" />
        <div>
          <h3 id="sell-picker-title">Sell {name}</h3>
          <small>You can sell up to {most.toLocaleString()}</small>
        </div>
      </div>
      <div className="sell-picker-stepper">
        <button type="button" onClick={() => set(count - 1)} disabled={count <= 1} aria-label="One fewer">−</button>
        <input type="number" inputMode="numeric" min={1} max={most} value={count} onChange={(event) => set(Number(event.target.value))} aria-label="How many to sell" />
        <button type="button" onClick={() => set(count + 1)} disabled={count >= most} aria-label="One more">+</button>
      </div>
      {most > 1 && <input className="sell-picker-slider" type="range" min={1} max={most} value={count} onChange={(event) => set(Number(event.target.value))} aria-label="How many to sell" />}
      <div className="sell-picker-picks">
        {picks.map((pick) => (
          <button key={pick.label} type="button" className={count === pick.value ? "is-on" : ""} onClick={() => set(pick.value)}>{pick.label}</button>
        ))}
      </div>
      <p className="sell-picker-total"><img src="/assets/token.svg" alt="" />{(count * each).toLocaleString()} <small>Tokens</small></p>
      <div className="sell-picker-actions">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="button" className="is-sell" onClick={() => onSell(count)}>Sell {count}</button>
      </div>
    </div>
  );
}

function BlookDetail({
  reward,
  quantity,
  equipped,
  onClose,
  equip,
  sell,
  locked,
  wished,
  toggleLock,
  toggleWish,
  inline = false,
}: {
  inline?: boolean;
  reward: Reward;
  quantity: number;
  equipped: boolean;
  onClose: () => void;
  equip: (name: string) => void;
  sell: (name: string, count?: number) => void;
  locked: boolean;
  wished: boolean;
  toggleLock: () => void;
  toggleWish: () => void;
}) {
  const existCounts = useExistCounts();
  const worth = sellValueForBlook(reward.name, reward.rarity);
  const chance = dropChanceFor(reward.name);
  const exist = existCounts[reward.name] || 0;
  // Every copy can be sold, except the copy you have equipped (equip something else first).
  const sellable = equipped ? quantity - 1 : quantity;
  // Unique Breadlets can't be sold for Tokens (Bazaar and trades only); Ted, Walter White, Discord
  // Ted and removed Breadlets can't be exchanged at all.
  const exchangeable = !isUntradableBreadlet(reward.name);
  const inventorySellable = isInventorySellable(reward.name, reward.rarity);
  const canSell = sellable > 0 && !locked && inventorySellable;
  const [selling, setSelling] = useState(false);
  useEffect(() => setSelling(false), [reward.name]);
  const card = (
      <div className={`blook-card${inline ? " is-inline" : ""}`} style={{ "--rarity": stallColors[reward.rarity] || stallColors.Common } as React.CSSProperties} onClick={(event) => event.stopPropagation()} role={inline ? "region" : "dialog"} aria-modal={inline ? undefined : true} aria-labelledby="blook-card-name">
        <button type="button" onClick={onClose} className="blook-card-close" aria-label="Close"><X size={18} /></button>
        {selling && (
          <SellPicker
            name={reward.name}
            art={artFor(reward.name)}
            each={worth}
            most={sellable}
            onCancel={() => setSelling(false)}
            onSell={(count) => { sell(reward.name, count); onClose(); }}
          />
        )}
        <h2 id="blook-card-name">{reward.name}</h2>
        <p className="blook-card-rarity"><span>{reward.rarity}</span>{chance && <small>{chance}</small>}{!exchangeable && <em className="not-exchangeable-tag" title={inventorySellable ? "Can't be traded or listed on the Bazaar" : "Can't be sold, traded or listed on the Bazaar"}>{inventorySellable ? "Untradable" : "Not exchangeable"}</em>}</p>
        <div className="blook-card-art">
          <RewardArt name={reward.name} art={artFor(reward.name)} className={`h-full w-full ${rewardEffectClassFor(reward.name, reward.rarity)}`} />
        </div>
        {quantity > 0 ? (
          <div className="blook-card-owned">
            <b>{quantity} owned{equipped ? " · equipped" : ""}</b>
            <small>{inventorySellable ? <><img src="/assets/token.svg" alt="" />Worth {worth.toLocaleString()} each</> : exchangeable ? "Trade it or list it on the Bazaar" : "Yours to keep"}{exist ? ` · ${exist.toLocaleString()} in the game` : ""}</small>
          </div>
        ) : (
          <div className="blook-card-owned is-missing">
            <b><Lock size={16} aria-hidden="true" />Not collected yet</b>
            {exist > 0 && <small>{exist.toLocaleString()} in the game</small>}
          </div>
        )}
        {quantity > 0 ? (
          <div className="blook-card-actions">
            <button
              type="button"
              disabled={!canSell}
              title={!inventorySellable ? (exchangeable ? "Unique Breadlets can't be sold for Tokens. List it on the Bazaar or trade it instead." : "This Breadlet can't be sold, traded or listed") : locked ? "Unlock this Breadlet to sell it" : !canSell ? "Equip a different Breadlet to sell your last copy" : undefined}
              onClick={() => setSelling(true)}
            >
              <img src="/assets/token.svg" alt="" />Sell
            </button>
            <button type="button" onClick={toggleLock} aria-pressed={locked} title={locked ? "Allow selling, recycling and trading again" : "Protect it from selling, recycling and trading"}>
              <Lock size={16} aria-hidden="true" />{locked ? "Unlock" : "Lock"}
            </button>
            <button type="button" className="blook-card-equip" disabled={equipped} onClick={() => { equip(reward.name); onClose(); }}>
              {equipped ? "Equipped" : "Equip"}
            </button>
          </div>
        ) : (
          <div className="blook-card-actions">
            <button type="button" className="blook-card-equip" onClick={toggleWish}>{wished ? "★ On your wishlist" : "☆ Add to wishlist"}</button>
          </div>
        )}
      </div>
  );
  if (inline) return card;
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm" onClick={onClose}>
      {card}
    </div>
  );
}

function RewardBurst({ rarity }: { rarity: string }) {
  const palettes: Record<string, string[]> = {
    Common: ["#d1d5db", "#ffffff"],
    Uncommon: ["#34d399", "#a7f3d0", "#ffffff"],
    Rare: ["#38bdf8", "#bae6fd", "#ffffff"],
    Epic: ["#c084fc", "#e9d5ff", "#ffffff"],
    Legendary: ["#fbbf24", "#fde68a", "#fff7ed"],
    Mythic: ["#fb7185", "#fda4af", "#fef2f2"],
    Secret: ["#818cf8", "#312e81", "#c7d2fe", "#ffffff"],
    Unique: ["#e879f9", "#f5d0fe", "#ffffff"],
    Breadled: ["#facc15", "#f0abfc", "#67e8f9", "#ffffff"],
  };
  const counts: Record<string, number> = { Common: 12, Uncommon: 16, Rare: 20, Epic: 24, Legendary: 28, Mythic: 32, Secret: 34, Unique: 36, Breadled: 40 };
  const colors = palettes[rarity] || palettes.Common;
  const count = counts[rarity] || counts.Common;
  const distance = 64 + Object.keys(counts).indexOf(rarity) * 24;
  return (
    <span className="reward-burst" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <i
          key={index}
          className={`reward-particle reward-particle-${index % 3}`}
          style={{
            "--burst-angle": `${(index * 360) / count}deg`,
            "--burst-color": colors[index % colors.length],
            "--burst-distance": `${distance + (index % 4) * 10}px`,
          } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

// Most bags the multi-open line-up shows at once.
const MULTI_OPEN_MAX = 25;
const MULTI_OPEN_PRESETS = [1, 3, 5, 10, 25];

// "Open this bag?" With multi-open on (Settings > Beta, or for everyone), it also asks how many.
function ConfirmOpenModal({
  title,
  art,
  price,
  free,
  tokens,
  maxCount,
  confirm,
  cancel,
}: {
  title: string;
  art: string;
  price: number;
  free: boolean;
  tokens: number;
  maxCount: number;
  confirm: (count: number) => void;
  cancel: () => void;
}) {
  const [count, setCount] = useState(1);
  const affordable = free || price <= 0 ? maxCount : Math.max(1, Math.min(maxCount, Math.floor(tokens / price)));
  const total = price * count;
  const short = !free && total > tokens;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (!short) confirm(count); }
    };
    // Added on the next tick so the Space press that opened this doesn't also confirm it.
    const timer = window.setTimeout(() => window.addEventListener("keydown", onKey), 0);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", onKey); };
  }, [confirm, count, short]);
  const label = free ? (count > 1 ? `Open ${count} for free` : "Open for free") : count > 1 ? `Open ${count} for ${total.toLocaleString()} Tokens` : `Open for ${price.toLocaleString()} Tokens`;
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) cancel(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="confirm-open-title" className="open-confirm">
        <img src={art} alt="" className="open-confirm-art" />
        <p className="open-confirm-kicker">{maxCount > 1 ? "How many?" : "Confirm opening"}</p>
        <h2 id="confirm-open-title">{title}</h2>
        {maxCount > 1 ? (
          <>
            <div className="open-count-presets">
              {MULTI_OPEN_PRESETS.filter((preset) => preset <= maxCount).map((preset) => (
                <button key={preset} type="button" aria-pressed={count === preset} disabled={preset > affordable} onClick={() => setCount(preset)}>{preset}</button>
              ))}
            </div>
            <div className="open-count-slider">
              <button type="button" onClick={() => setCount(Math.max(1, count - 1))} aria-label="One fewer">−</button>
              <input type="range" min={1} max={maxCount} value={count} onChange={(event) => setCount(Number(event.target.value))} aria-label="How many bags to open" />
              <button type="button" onClick={() => setCount(Math.min(maxCount, count + 1))} aria-label="One more">+</button>
              <b>{count}</b>
            </div>
            {short && <p className="open-confirm-warning">You have {tokens.toLocaleString()} Tokens: enough for {Math.floor(tokens / Math.max(1, price))}.</p>}
          </>
        ) : (
          <p className="open-confirm-text">Are you sure you want to open {title}?</p>
        )}
        <div className="open-confirm-buttons">
          <button type="button" onClick={cancel} className="open-confirm-cancel">Cancel</button>
          <button type="button" disabled={short} onClick={() => confirm(count)} className="open-confirm-go">{label}</button>
        </div>
      </section>
    </div>
  );
}

// Multi-open line-up: every bag from one go stands in rows over the darkened shop. Tap a bag, or
// swipe across several, and each plays the normal opening animation in turn (reveal); then its
// Breadlet stays in its place. The Breadlets were already given by the server; this only shows them.
function MultiOpenModal({ capsule, pulls, reveal, close }: { capsule: Capsule; pulls: { reward: Reward; seed?: string }[]; reveal: (reward: Reward, bonus?: boolean) => Promise<void>; close: () => void }) {
  // 0: still a bag, 1: waiting for its animation, 2: opened (shows the Breadlet).
  const [state, setState] = useState<number[]>(() => pulls.map(() => 0));
  const started = useRef<Set<number>>(new Set());
  const queue = useRef<number[]>([]);
  const playing = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const mark = (index: number, value: number) => setState((current) => current.map((old, at) => (at === index ? value : old)));
  const run = async () => {
    if (playing.current) return;
    playing.current = true;
    while (queue.current.length && alive.current) {
      const index = queue.current.shift() as number;
      await reveal(pulls[index].reward);
      if (pulls[index].seed && alive.current) await reveal(seedReward(pulls[index].seed as string), true);
      if (alive.current) mark(index, 2);
    }
    playing.current = false;
  };
  const pick = (index: number) => {
    if (index < 0 || started.current.has(index)) return;
    started.current.add(index);
    mark(index, 1);
    queue.current.push(index);
    void run();
  };
  // Opens every bag left without the animations.
  const openAll = () => {
    pulls.forEach((_, index) => started.current.add(index));
    queue.current = [];
    setState((current) => current.map((value) => (value === 1 && playing.current ? value : 2)));
  };
  const bagAt = (x: number, y: number) => {
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-bag-index]");
    return element ? Number(element.dataset.bagIndex) : -1;
  };
  const opened = state.filter((value) => value === 2).length;
  const allOpen = opened === pulls.length;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (playing.current) return;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (allOpen) close(); else pick(pulls.findIndex((_, index) => !started.current.has(index)));
      } else if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  // Up to 13 bags a row, split evenly (25 bags: 13 and 12).
  const rowCount = Math.ceil(pulls.length / 13);
  const perRow = Math.ceil(pulls.length / rowCount);
  const rows = Array.from({ length: rowCount }, (_, row) => pulls.map((_, index) => index).slice(row * perRow, (row + 1) * perRow));
  return (
    <div
      className="modal-layer multi-open fixed inset-0 z-[9990] flex flex-col items-center justify-center px-3 py-16"
      role="dialog"
      aria-modal="true"
      aria-label={`Opening ${pulls.length} ${capsule.name}s`}
      onPointerDown={(event) => pick(bagAt(event.clientX, event.clientY))}
      onPointerMove={(event) => { if (event.buttons) pick(bagAt(event.clientX, event.clientY)); }}
    >
      <button type="button" className="multi-open-back" onPointerDown={(event) => event.stopPropagation()} onClick={close}>{allOpen ? "Done" : "Back"}</button>
      {!allOpen && <button type="button" className="multi-open-all" onPointerDown={(event) => event.stopPropagation()} onClick={openAll}>Open all</button>}
      <div className="multi-open-rows">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} className="multi-open-row">
            {row.map((index) => {
              const { reward } = pulls[index];
              const tier = REVEAL_TIER[reward.rarity] ?? 0;
              return (
                <div
                  key={index}
                  data-bag-index={index}
                  className={`multi-open-cell is-${["closed", "waiting", "open"][state[index]]}${tier >= 4 ? " is-big-pull" : ""}`}
                  style={{ "--glow": REVEAL_GLOW[reward.rarity] || "#cbd5e1", animationDelay: `${index * 25}ms` } as React.CSSProperties}
                  title={state[index] === 2 ? `${reward.name} (${reward.rarity})` : undefined}
                >
                  {state[index] < 2
                    ? <img src={capsule.art} alt="" className="multi-open-bag" draggable={false} />
                    : <>
                      <span className="multi-open-glow" aria-hidden="true" />
                      <RewardArt name={reward.name} art={reward.art || artFor(reward.name)} className={`multi-open-prize ${rewardEffectClassFor(reward.name, reward.rarity)}`} />
                      <b>{reward.name}</b>
                    </>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="multi-open-tip">{allOpen ? `${pulls.length} opened` : "Swipe across"}</p>
    </div>
  );
}

// Hourly claim cooldown (guests can claim any time).
function useClaimCooldown(player: Player, isGuest: boolean) {
  const [now, setNow] = useState(() => Date.now());
  const spunAtMs = player.wheelSpunAt ? new Date(player.wheelSpunAt).getTime() : 0;
  const waitMs = isGuest ? 0 : Math.max(0, spunAtMs + 3600000 - now);
  const waiting = waitMs > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);
  const waitLabel = `${String(Math.floor(waitMs / 60000)).padStart(2, "0")}:${String(Math.floor((waitMs % 60000) / 1000)).padStart(2, "0")}`;
  return { locked: waiting, waitLabel };
}

type WheelReward = (typeof wheelRewards)[number];

// The claim popup: opens over whatever page you're on. Tap Claim, the number counts up from 1 to
// what you won, then tap Claim again to collect it.
function ClaimPopup({ player, isGuest, spin, onClose }: { player: Player; isGuest: boolean; spin: () => Promise<WheelReward | null>; onClose: () => void }) {
  const [phase, setPhase] = useState<"ready" | "opening" | "counting" | "done">("ready");
  const [result, setResult] = useState<WheelReward | null>(null);
  const [shown, setShown] = useState(1);
  const { locked, waitLabel } = useClaimCooldown(player, isGuest);
  const closable = phase === "ready" || phase === "done";
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && closable) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closable, onClose]);
  const claim = async () => {
    if (phase !== "ready" || locked) return;
    setPhase("opening");
    const [reward] = await Promise.all([spin(), new Promise((resolve) => window.setTimeout(resolve, 900))]);
    if (!reward) { setPhase("ready"); return; }
    setResult(reward);
    setShown(1);
    setPhase("counting");
    const duration = Math.min(2200, 900 + reward.amount * 4);
    const started = performance.now();
    const tick = (time: number) => {
      const progress = Math.min(1, (time - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setShown(Math.max(1, Math.round(1 + (reward.amount - 1) * eased)));
      if (progress < 1) window.requestAnimationFrame(tick);
      else setPhase("done");
    };
    window.requestAnimationFrame(tick);
  };
  const rarity = result ? wheelRarityFor(result) : "";
  const icon = result?.type === "material" ? materialArtFor(result.material || "Gold") : "/assets/token.svg";
  const unit = result?.type === "material" ? result.material : "Tokens";
  const counted = phase === "counting" || phase === "done";
  return createPortal(
    <div className="claim-pop-layer" onClick={(event) => { if (event.target === event.currentTarget && closable) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="claim-pop-title" className={`claim-pop claim-pop-${phase}${rarity ? ` claim-rarity-${rarity.toLowerCase()}` : ""}`}>
        {closable && <button type="button" className="claim-pop-close" onClick={onClose} aria-label="Close">×</button>}
        <div className="claim-pop-rays" aria-hidden="true" />
        <p className="claim-pop-kicker">{phase === "done" ? `You won · ${rarity}` : isGuest ? "Free claim" : "Hourly claim"}</p>
        <h2 id="claim-pop-title" className="claim-pop-title">{phase === "done" ? "Nice!" : phase === "counting" ? "Counting…" : locked ? "Not yet!" : "Your Tokens are ready!"}</h2>
        <div className="claim-pop-stage">
          {phase === "done" && <RewardBurst rarity={rarity} />}
          <img src={icon} alt="" className="claim-pop-icon" />
        </div>
        <div className="claim-pop-amount" aria-live="polite">
          {counted
            ? <><b className={phase === "done" ? "is-final" : ""}>{shown.toLocaleString()}</b><span>{unit}</span></>
            : <span className="claim-pop-hint">{locked ? `Next claim in ${waitLabel}` : phase === "opening" ? "Opening…" : "Tap Claim to see what you get"}</span>}
        </div>
        <button type="button" className="claim-pop-button" disabled={phase === "opening" || phase === "counting" || (phase === "ready" && locked)} onClick={phase === "done" ? onClose : () => void claim()}>
          {phase === "done" ? "Claim" : phase === "ready" ? (locked ? waitLabel : "Claim") : "…"}
        </button>
      </section>
    </div>,
    document.body,
  );
}

function WheelTab({
  player,
  isGuest,
  onClaim,
}: {
  player: Player;
  isGuest: boolean;
  onClaim: () => void;
}) {
  const [oddsOpen, setOddsOpen] = useState(false);
  const { locked, waitLabel } = useClaimCooldown(player, isGuest);
  return (
    <div className="max-w-6xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#bde8ff]">{isGuest ? "Claim Tokens · unlimited free claims" : "Claim Tokens · once every hour"}</p>
          <h1 className="page-sign mt-2 text-4xl font-black">Claim Tokens</h1>
        </div>
        <button type="button" onClick={() => setOddsOpen(true)} aria-label="View possible prizes and chances" title="Possible prizes and chances" className="odds-info-button">i</button>
      </div>
      <div className="mt-8">
        <button onClick={onClaim} className="sidebar-dark-action rounded-xl bg-amber-300 px-10 py-3 text-lg font-black text-slate-950 shadow-lg transition hover:bg-amber-200">
          {locked ? `Next claim in ${waitLabel}` : "Claim Tokens"}
        </button>
      </div>
      {oddsOpen && <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-sm" onClick={() => setOddsOpen(false)}>
        <section role="dialog" aria-modal="true" aria-labelledby="crate-odds-title" className="odds-card" onClick={(event) => event.stopPropagation()}>
          <header className="odds-header">
            <img src="/assets/token.svg" alt="" className="odds-bag" />
            <div className="min-w-0 flex-1"><small>Claim Tokens</small><h2 id="crate-odds-title">Possible prizes</h2></div>
            <button type="button" onClick={() => setOddsOpen(false)} aria-label="Close prize chances" className="odds-close">×</button>
          </header>
          <div className="odds-list">
            {wheelRewards.map((reward) => {
              const rarity = wheelRarityFor(reward);
              const icon = reward.type === "tokens" ? "/assets/token.svg" : materialArtFor(reward.material || "Gold");
              return <div key={reward.label} className="odds-row" style={{ ["--rarity" as string]: ODDS_RARITY_COLOR[rarity] || "#d8d2c4" }}>
                <span className="odds-art"><img src={icon} alt="" className="h-full w-full object-contain" /></span>
                <span className="odds-name"><b>{reward.type === "tokens" ? `${reward.amount.toLocaleString()} Tokens` : `${reward.amount} ${reward.material}`}</b><em>{rarity}</em></span>
                <span className="odds-chance">{reward.chance}%</span>
              </div>;
            })}
          </div>
          <p className="odds-footer"><img src="/assets/token.svg" alt="" />Balance: {player.tokens.toLocaleString()} tokens</p>
        </section>
      </div>}
    </div>
  );
}

// String lights across the top of the Bazaar: two sagging wires, 14 bulbs each, placed on a curve
// that matches the wire drawn in CSS (.bazaar-lights::before/::after).
const bazaarBulbs = Array.from({ length: 28 }, (_, index) => {
  const swag = Math.floor(index / 14);
  const t = ((index % 14) + 0.5) / 14;
  return { x: swag * 50 + t * 50, y: 6 + 34 * (1 - (2 * t - 1) ** 2) };
});

// Bazaar stall roof color for each rarity.
const stallColors: Record<string, string> = {
  Common: "#8a8f98",
  Uncommon: "#3fae5a",
  Rare: "#2f7fe0",
  Epic: "#9b4fd8",
  Legendary: "#f0a020",
  Mythic: "#e2364a",
  Secret: "#3b2a7a",
  Unique: "#17b8b0",
  Breadled: "#ff6fb5",
};

function Bazaar({
  player,
  createListing,
  cancelListing,
  openListing,
  buyListing,
  setPlayerListings,
  isGuest,
  toggleWish,
  refreshPlayer,
}: {
  refreshPlayer?: () => void;
  toggleWish: (name: string) => void;
  player: Player;
  createListing: (blook: string, price: number) => void;
  cancelListing: (listing: Listing) => void | Promise<void>;
  openListing: (listing: Listing) => void;
  buyListing: (listing: Listing) => void | Promise<void>;
  setPlayerListings?: (listings: Listing[]) => void;
  isGuest: boolean;
}) {
  const [blook, setBlook] = useState(player.inventory[0]);
  const [price, setPrice] = useState("10");
  const [search, setSearch] = useState("");
  const [rarity, setRarity] = useState("All rarities");
  const [pack, setPack] = useState("All packs");
  const packOf = (blook: string) => {
    const baseName = blook.replace(/^Shiny /, "");
    return Object.keys(PACK_EXTRAS).find((pack) => PACK_EXTRAS[pack].includes(baseName))
      || [...liveCapsules, ...legacyCapsules].find((capsule) => capsule.pool.some((reward) => reward.name === baseName))?.name || "Other";
  };
  const packNames = [...liveCapsules.map((capsule) => capsule.name), "Other"];
  const [sortOrder, setSortOrder] = useState("Newest");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const ownedNames = useMemo(() => new Set(player.inventory), [player.inventory]);
  const wishlist = player.wishlist || [];
  const [showForm, setShowForm] = useState(false);
  // Listings (everyone's, or just "mine" with the small My listings button) or Auctions.
  const [view, setView] = useState<"browse" | "mine" | "auctions">("browse");
  const [marketListings, setMarketListings] = useState<Listing[]>(player.listings);
  const [selectedBlook, setSelectedBlook] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Settings > Layout > Bazaar style: price tags (default), paper notices, or the old booths.
  const { settings: bazaarSettings } = useSettings();
  const boardStyle = bazaarSettings.bazaarStyle !== "booths";
  const noticeStyle = bazaarSettings.bazaarStyle !== "tags";
  // Recent average price of every Breadlet that has sold (average of its last 10 sales).
  const [raps, setRaps] = useState<Record<string, number>>({});
  const existCounts = useExistCounts();
  const supabase = useMemo(() => createSupabaseClient(), []);
  useEffect(() => {
    void fetch("/api/marketplace?rap=1").then((response) => (response.ok ? response.json() : {})).then((data) => {
      if (data && typeof data === "object" && !Array.isArray(data)) setRaps(data as Record<string, number>);
    }).catch(() => undefined);
  }, []);

  const loadListings = useCallback(async () => {
    try {
      const res = await fetch("/api/marketplace", { cache: "no-store" });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) {
          setMarketListings(rows);
          if (setPlayerListings) setPlayerListings(rows);
        }
      }
    } catch {
      // Ignore network errors
    }
  }, [setPlayerListings]);

  useEffect(() => {
    loadListings();
    if (!supabase) return;

    let reloadTimer: number | undefined;
    const channel = supabase
      .channel("marketplace-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketplace_listings" },
        () => {
          window.clearTimeout(reloadTimer);
          reloadTimer = window.setTimeout(() => void loadListings(), 2000);
        }
      )
      .subscribe();

    return () => {
      window.clearTimeout(reloadTimer);
      supabase.removeChannel(channel);
    };
  }, [loadListings, supabase]);

  useEffect(() => {
    if (player.listings && player.listings.length > 0) {
      setMarketListings(player.listings);
    }
  }, [player.listings]);

  // Locked Breadlets can't be listed until they're unlocked in My Breadlets; Ted, Walter White and
  // removed Breadlets never can.
  const ownedBlooks = player.inventory.filter(
    (name, index, items) => items.indexOf(name) === index && !(player.lockedBlooks || []).includes(name) && !isUntradableBreadlet(name),
  );
  const [lastSale, setLastSale] = useState<number | null>(null);
  useEffect(() => {
    if (!showForm || !blook) return;
    let cancelled = false;
    setLastSale(null);
    void fetch(`/api/marketplace?history=${encodeURIComponent(blook)}`).then((response) => response.ok ? response.json() : []).then((sales) => {
      if (!cancelled && Array.isArray(sales) && sales.length) setLastSale(Number(sales[0].price) || null);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [blook, showForm]);
  const matchesFilters = (name: string) =>
    name.toLowerCase().includes(search.toLowerCase())
    && (rarity === "All rarities" || rarityFor(name) === rarity)
    && (pack === "All packs" || packOf(name) === pack)
    && (!onlyMissing || !ownedNames.has(name))
    && (!onlyWishlist || wishlist.includes(name));
  // Old listings of untradable Breadlets only show in the seller's own "My listings", so they can take them down.
  const filteredListings = marketListings.filter((listing) => matchesFilters(listing.blook) && (view === "browse" ? !isUntradableBreadlet(listing.blook) : listing.seller === player.username));
  const listings = [...filteredListings].sort((left, right) => {
    if (sortOrder === "Lowest price") return left.price - right.price;
    if (sortOrder === "Highest price") return right.price - left.price;
    return 0;
  });
  // Every Breadlet that can be traded gets a booth, even if nobody is selling one. Ones for sale
  // come first; "My listings" only shows your own.
  const listedGroups = Array.from(new Set(listings.map((listing) => listing.blook)));
  const closedBooths = view === "mine" ? [] : Array.from(new Set(
    [...liveCapsules, ...legacyCapsules].flatMap((capsule) => capsule.pool.map((reward) => reward.name))
      .concat(craftRecipes.map((recipe) => recipe.name), BOOTH_EXTRAS, Object.keys(raps)),
  )).filter((name) => !listedGroups.includes(name) && !isUntradableBreadlet(name) && matchesFilters(name))
    .sort((left, right) => (raps[right] || 0) - (raps[left] || 0) || left.localeCompare(right));
  const blookGroups = sortOrder === "Highest RAP"
    ? [...listedGroups, ...closedBooths].sort((left, right) => (raps[right] || 0) - (raps[left] || 0))
    : [...listedGroups, ...closedBooths];

  useEffect(() => {
    setSelectedBlook("");
    setDetailsOpen(false);
  }, [search, rarity, pack, view, onlyMissing, onlyWishlist]);

  return (
    <div className="bazaar-market bazaar-scene min-h-full">
      <div className="shop-awning bazaar-awning" aria-hidden="true" />
      <div className="bazaar-header"><h1 className="bazaar-shop-title">Bazaar</h1></div>
      <div className="bazaar-toolbar">
        <label className="bazaar-search-field">
          <Search size={18} aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Breadlets" aria-label="Search Breadlets" />
        </label>
        <select value={rarity} onChange={(event) => setRarity(event.target.value)} aria-label="Filter by rarity" className="bazaar-filter-control">
          <option>All rarities</option>
          {["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "Secret", "Unique", "Breadled"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={pack} onChange={(event) => setPack(event.target.value)} aria-label="Filter by pack" className="bazaar-filter-control">
          <option>All packs</option>
          {packNames.map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} aria-label="Sort listings" className="bazaar-filter-control">
          <option>Newest</option>
          <option>Lowest price</option>
          <option>Highest price</option>
          <option>Highest RAP</option>
        </select>
        <button onClick={() => setShowForm(!showForm)} className="bazaar-list-button">+ List an item</button>
      </div>
      <div className="bazaar-quick-filters">
        <button type="button" aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)}>Only ones I don&apos;t own</button>
        <button type="button" aria-pressed={onlyWishlist} onClick={() => setOnlyWishlist(!onlyWishlist)}>★ My wishlist{wishlist.length ? ` (${wishlist.length})` : ""}</button>
        {view !== "auctions" && <button type="button" aria-pressed={view === "mine"} onClick={() => setView(view === "mine" ? "browse" : "mine")}>My listings</button>}
      </div>
      <div className="bazaar-view-tabs mt-4 flex rounded-2xl border p-1">
        <button aria-pressed={view !== "auctions"} onClick={() => setView("browse")} className="flex-1 rounded-xl px-4 py-3 font-black">Listings</button>
        <button aria-pressed={view === "auctions"} onClick={() => setView("auctions")} className="flex-1 rounded-xl px-4 py-3 font-black">Auctions</button>
      </div>
      {showForm && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            createListing(blook, Number(price));
            setShowForm(false);
          }}
          className="bazaar-list-form mt-4 grid gap-3 md:grid-cols-[1fr_180px_auto]"
        >
          <select value={blook} onChange={(event) => setBlook(event.target.value)} aria-label="Breadlet to list" className="bazaar-filter-control">
            {ownedBlooks.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <input
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            type="number"
            min="1"
            max={MAX_MARKETPLACE_PRICE}
            step="1"
            className="bazaar-filter-control"
            placeholder="Price"
            aria-label={`Listing price, maximum ${MAX_MARKETPLACE_PRICE.toLocaleString()} Tokens`}
          />
          <button className="bazaar-buy-button px-6">List Breadlet</button>
          {lastSale !== null && <p className="text-sm font-black md:col-span-3">Last sold for {lastSale.toLocaleString()} Tokens.</p>}
          <p className="text-sm font-bold opacity-80 md:col-span-3">10% Bazaar fee: if it sells, you get {Math.max(0, Math.floor(Number(price) || 0) - Math.floor((Math.floor(Number(price) || 0)) * BAZAAR_FEE_RATE)).toLocaleString()} Tokens.</p>
        </form>
      )}
      {view === "auctions" ? (
        isGuest
          ? <p className="bazaar-empty mt-6 rounded-2xl border p-8 text-center">Log in to bid on auctions.</p>
          : <BazaarAuctions ownedBlooks={ownedBlooks} tokens={player.tokens} onChanged={() => refreshPlayer?.()} BlookArt={BlookImg} search={search} />
      ) : boardStyle ? (() => {
        const noteFor = (name: string) => {
          const blookListings = listings.filter((listing) => listing.blook === name);
          return {
            name, rarity: rarityFor(name), color: stallColors[rarityFor(name)] || stallColors.Common,
            lowest: blookListings.length ? Math.min(...blookListings.map((listing) => listing.price)) : 0,
            quantity: blookListings.reduce((total, listing) => total + Math.max(1, Number(listing.quantity) || 1), 0),
            rap: raps[name] || 0, exist: existCounts[name] || 0, wished: wishlist.includes(name),
          };
        };
        const Look = noticeStyle ? BazaarBoard : BazaarTags;
        return <Look notes={blookGroups.map(noteFor)} mine={view === "mine"} onOpen={(name) => { setSelectedBlook(name); setDetailsOpen(true); }} BlookArt={BlookImg} />;
      })() : blookGroups.length ? (
        <section className="bazaar-blook-grid mt-5" aria-label="Breadlets for sale">
          {blookGroups.map((name) => {
            const blookListings = listings.filter((listing) => listing.blook === name);
            const quantity = blookListings.reduce((total, listing) => total + Math.max(1, Number(listing.quantity) || 1), 0);
            const lowest = Math.min(...blookListings.map((listing) => listing.price));
            return (
              <button key={name} type="button" onClick={() => { setSelectedBlook(name); setDetailsOpen(true); }} className="bazaar-stall" data-closed={!quantity} style={{ "--stall": stallColors[rarityFor(name)] || stallColors.Common } as Record<string, string>}>
                <span className="bazaar-stall-roof" aria-hidden="true" />
                <span className="bazaar-stall-body">
                  <span className="bazaar-stall-art">
                    <span className="bazaar-stall-rarity">{rarityFor(name)}</span>
                    <BlookImg name={name} className="h-full w-full" />
                  </span>
                  <span className="bazaar-stall-counter">
                    <span className="bazaar-stall-name">{wishlist.includes(name) ? "★ " : ""}{name}</span>
                    {raps[name]
                      ? <span className="bazaar-stall-rap" title="Recent average price: the average of the last 10 sales"><small>RAP</small><img src="/assets/token.svg" alt="" />{raps[name].toLocaleString()}</span>
                      : <span className="bazaar-stall-rap bazaar-stall-rap-none">No sales yet</span>}
                    {existCounts[name] ? <span className="bazaar-stall-exist" title="How many exist in the whole game">{existCounts[name].toLocaleString()} exist</span> : null}
                  </span>
                </span>
                <span className="bazaar-price-sign">{quantity ? <><img src="/assets/token.svg" alt="" />from {lowest.toLocaleString()}<small>· {quantity} for sale</small></> : "Not for sale"}</span>
              </button>
            );
          })}
        </section>
      ) : (
        <p className="bazaar-empty mt-6 rounded-2xl border p-8 text-center">{view === "mine" ? "You have no active listings." : "No listings match your search yet."}</p>
      )}
      <div className="bazaar-street" aria-hidden="true" />
      {detailsOpen && <BlookListingsModal
        blook={selectedBlook}
        listings={listings.filter((listing) => listing.blook === selectedBlook)}
        close={() => setDetailsOpen(false)}
        player={player}
        buy={buyListing}
        cancelListing={cancelListing}
        wished={wishlist.includes(selectedBlook)}
        toggleWish={() => toggleWish(selectedBlook)}
      />}
    </div>
  );
}

const listedAgo = (iso?: string) => {
  if (!iso) return "Listed recently";
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "Listed just now";
  if (minutes < 60) return `Listed ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Listed ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Listed yesterday" : `Listed ${days} days ago`;
};

// The best odds of pulling a Breadlet from any live pack, e.g. "Common (24%)".
const rarityWithOdds = (blook: string) => {
  const name = blook.replace(/^Shiny /, "");
  const odds = liveCapsules.flatMap((capsule) => capsule.pool.filter((reward) => reward.name === name).map((reward) => chanceFor(capsule, reward)));
  const best = odds.length ? Math.max(...odds) : 0;
  return best ? `${rarityFor(blook)} (${best >= 1 ? Math.round(best) : +best.toFixed(2)}%)` : rarityFor(blook);
};

function BlookListingsModal({
  blook,
  listings,
  close,
  player,
  buy,
  cancelListing,
  wished,
  toggleWish,
}: {
  blook: string;
  listings: Listing[];
  close: () => void;
  player: Player;
  buy: (listing: Listing) => void | Promise<void>;
  cancelListing: (listing: Listing) => void | Promise<void>;
  wished: boolean;
  toggleWish: () => void;
}) {
  const [sales, setSales] = useState<{ price: number; soldAt: string }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/marketplace?history=${encodeURIComponent(blook)}`).then((response) => response.ok ? response.json() : []).then((rows) => {
      if (!cancelled) setSales(Array.isArray(rows) ? rows : []);
    }).catch(() => { if (!cancelled) setSales([]); });
    return () => { cancelled = true; };
  }, [blook]);
  const averageSale = sales?.length ? Math.round(sales.reduce((total, sale) => total + sale.price, 0) / sales.length) : 0;
  const offers = [...listings].sort((left, right) => left.price - right.price);
  const [selectedId, setSelectedId] = useState(offers[0]?.id);
  const [busy, setBusy] = useState(false);
  const selected = offers.find((offer) => offer.id === selectedId) || offers[0];
  const listedCount = offers.reduce((total, offer) => total + Math.max(1, Number(offer.quantity) || 1), 0);
  const ownListing = Boolean(selected && selected.seller === player.username);
  const remaining = selected ? player.tokens - selected.price : player.tokens;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  // Close once the last listing is bought or taken down (booths with nothing for sale stay open).
  const hadOffers = useRef(offers.length > 0);
  useEffect(() => {
    if (offers.length) hadOffers.current = true;
    else if (hadOffers.current) close();
  }, [offers.length, close]);

  const act = async () => {
    if (!selected || busy) return;
    setBusy(true);
    await (ownListing ? cancelListing(selected) : buy(selected));
    setBusy(false);
  };

  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-4 py-6" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="blook-listings-title" className="bazaar-offers">
        <div className="bazaar-offers-header">
          <div className="bazaar-offers-art"><BlookImg name={blook} className="h-full w-full" /></div>
          <div className="min-w-0 flex-1">
            <h2 id="blook-listings-title" className="truncate text-3xl font-black">{blook}</h2>
            <p className="text-base font-bold opacity-80">{rarityWithOdds(blook)}</p>
            <p className="text-base font-black">{listedCount ? `${listedCount.toLocaleString()} listed` : "Nobody is selling one right now"}</p>
            <button type="button" onClick={toggleWish} className="bazaar-wish-toggle" aria-pressed={wished}>{wished ? "★ On your wishlist" : "☆ Add to wishlist"}</button>
          </div>
          <button type="button" onClick={close} aria-label="Close listings" className="bazaar-offers-close">×</button>
        </div>
        <div className="bazaar-price-history">
          <p className="text-xs font-black uppercase tracking-widest opacity-70">Recent sales</p>
          {sales === null ? <p className="text-sm font-bold opacity-70">Loading…</p> : sales.length ? <>
            <p className="text-sm font-bold">Average of the last {sales.length}: <b>{averageSale.toLocaleString()}</b> Tokens</p>
            <div className="bazaar-price-chips">{sales.map((sale, index) => <span key={index} title={new Date(sale.soldAt).toLocaleString()}>{sale.price.toLocaleString()}</span>)}</div>
          </> : <p className="text-sm font-bold opacity-70">No sales yet.</p>}
        </div>
        <div className="bazaar-offers-list" role="listbox" aria-label={`${blook} listings`}>
          {offers.map((offer) => (
            <button key={offer.id} type="button" role="option" aria-selected={offer.id === selected?.id} onClick={() => setSelectedId(offer.id)} className="bazaar-offer-row">
              <span className="bazaar-offer-avatar">{offer.sellerBlook ? <BlookImg name={offer.sellerBlook} className="h-full w-full" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}</span>
              <span className="min-w-0 flex-1 text-left">
                <strong className="block truncate text-lg">{offer.seller}{offer.seller === player.username ? " (you)" : ""}</strong>
                <small className="block text-sm opacity-75">{listedAgo(offer.listedAt)}{Number(offer.quantity) > 1 ? ` · ${offer.quantity} available` : ""}</small>
              </span>
              <span className="bazaar-offer-price"><img src="/assets/token.svg" alt="Tokens" />{offer.price.toLocaleString()}</span>
            </button>
          ))}
        </div>
        {selected && (
          <footer className="mt-4">
            <button type="button" onClick={() => void act()} disabled={busy || (!ownListing && remaining < 0)} className={ownListing ? "bazaar-takedown-button" : "bazaar-buy-button"}>
              {ownListing ? "Take down listing" : remaining < 0 ? "Not enough Tokens" : <>Buy for <img src="/assets/token.svg" alt="" />{selected.price.toLocaleString()}</>}
            </button>
            {!ownListing && <p className="mt-2 text-center text-sm font-bold opacity-80">From <b>{selected.seller}</b> · you&apos;ll have {Math.max(0, remaining).toLocaleString()} Tokens left</p>}
          </footer>
        )}
      </section>
    </div>
  );
}

// Tabs a kid account never sees (Settings > Kid mode).
const KID_HIDDEN_TABS: Tab[] = ["chat", "market", "clan", "explore", "games", "referrals", "applications"];
const REVEAL_TIER: Record<string, number> = { Common: 0, Uncommon: 1, Rare: 2, Epic: 3, Legendary: 4, Mythic: 5, Secret: 6, Unique: 6, Breadled: 6, Chroma: 6 };
const REVEAL_GLOW: Record<string, string> = { Common: "#cbd5e1", Uncommon: "#4ade80", Rare: "#38bdf8", Epic: "#c084fc", Legendary: "#fbbf24", Mythic: "#f472b6", Secret: "#818cf8", Unique: "#fb923c", Breadled: "#f43f5e", Chroma: "#22d3ee" };

// Pack opening over a blurred copy of the shop: the bag pops in, shakes, then drops off the bottom of
// the screen to reveal the Breadlet, which stands on a soft ground shadow in a rarity-colored glow.
// Click anywhere to skip ahead, then to close (or to stop auto open).
// A bag's bonus garden seed, shaped like a reward so the pack reveal can show it.
const seedReward = (seed: string): Reward => ({
  name: `${seed} Seed`,
  rarity: PACK_SEEDS.find((entry) => entry.name === seed)?.rarity || "Common",
  art: `/assets/garden/seed-${seed.toLowerCase().replace(/ /g, "-")}.svg`,
  weight: 0,
} as Reward);

function RevealModal({
  reveal,
  quick,
  autoCount,
  onClick,
}: {
  reveal: {
    capsule: Capsule;
    reward: Reward;
    track: Reward[];
    winnerIndex: number;
    phase: "charging" | "spinning" | "result";
    bonus?: boolean;
  };
  quick: boolean;
  autoCount: number | null;
  onClick: () => void;
}) {
  const { capsule, reward, phase, bonus } = reveal;
  const done = phase === "result";
  // How special the pull is: Rare and up get a build-up glow and light beams, Legendary and up shake harder.
  const tier = REVEAL_TIER[reward.rarity] ?? 0;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onClick();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClick]);
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-label="Pack opening. Click to continue."
      className="modal-layer reveal-overlay fixed inset-0 z-[9999] flex min-h-screen cursor-pointer select-none flex-col items-center justify-center gap-4 overflow-hidden px-4 py-6"
      style={{ "--rs": quick ? 0.15 : 1, "--glow": REVEAL_GLOW[reward.rarity] || "#cbd5e1" } as React.CSSProperties}
    >
      {autoCount !== null && <p className="reveal-hud">🔁 Auto opening · {autoCount} opened · click anywhere to stop</p>}
      <div className="reveal-stage">
        <span className={`reveal-glow ${phase === "charging" ? "" : "reveal-glow-on"}`} aria-hidden="true" />
        {tier >= 2 && phase === "charging" && <span className="reveal-aura" style={{ opacity: Math.min(1, 0.35 + tier * 0.12) }} aria-hidden="true" />}
        {tier >= 2 && phase !== "charging" && <span className="reveal-beams" style={{ "--beams": Math.min(1, 0.3 + tier * 0.12) } as React.CSSProperties} aria-hidden="true" />}
        <span className="reveal-shadow" aria-hidden="true" />
        <div className={`reveal-prize reveal-prize-${phase}`}>
          {done && <RewardBurst rarity={reward.rarity} />}
          <RewardArt name={reward.name} art={reward.art || artFor(reward.name)} className={`h-full w-full ${rewardEffectClassFor(reward.name, reward.rarity)}`} />
        </div>
        {!done && (
          <div className={`reveal-bag ${phase === "spinning" ? "reveal-bag-drop" : "reveal-bag-appear"}`}>
            <img src={capsule.art} alt={capsule.name} className={tier >= 4 ? "reveal-bag-wiggle reveal-bag-wiggle-hard" : "reveal-bag-wiggle"} />
          </div>
        )}
      </div>
      <div className={`reveal-result ${done ? "reveal-result-in" : ""}`} aria-hidden={!done}>
        <p className="text-xs font-black uppercase tracking-widest text-white/70">{bonus ? "Bonus garden seed!" : capsule.name}</p>
        <h1 className="text-4xl font-black text-white">{reward.name}</h1>
        <span className="reveal-rarity">{reward.rarity}</span>
        {bonus && <p className="reveal-seed-note">Added to your seed pouch in the Garden.</p>}
      </div>
      {done && autoCount === null && <p className="reveal-hint">Click anywhere to continue</p>}
    </div>
  );
}
function ListingModal({ listing, close, buy, isGuest }: { listing: Listing; close: () => void; buy: (listing: Listing) => void; isGuest: boolean }) {
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 text-center shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-widest text-[#bde8ff]">Bazaar listing</p>
        <div className="mt-5 flex h-40 items-center justify-center rounded-2xl bg-[#0c3b70] p-4 border border-[#3d91cd]/30">
          <BlookImg name={listing.blook} className="h-full w-full" />
        </div>
        <h2 className="mt-4 text-2xl font-black text-white">{listing.blook}</h2>
        <p className="mt-1 text-sm text-[#9cc8e8]">{rarityFor(listing.blook)} · Seller: {listing.seller}</p>
        <p className="mt-3 text-xl font-black text-[#ffe2a0]">{isGuest ? "FREE" : `${listing.price} Tokens`}</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button onClick={close} className="rounded-xl bg-[#18558f] px-3 py-3 text-sm font-bold text-[#bde8ff] hover:bg-[#24649c]">Close</button>
          <button onClick={() => buy(listing)} className="rounded-xl bg-[#39a8f5] px-3 py-3 text-sm font-black text-[#031426] hover:bg-[#73c8ff]">Buy Bread</button>
        </div>
      </div>
    </div>
  );
}

// Rarity colours for the chances popups. No blue: warm Breadlet colours only.
const ODDS_RARITY_COLOR: Record<string, string> = { Common: "#d8d2c4", Uncommon: "#7ed957", Rare: "#ff8c42", Epic: "#c084fc", Legendary: "#fbbf24", Mythic: "#f472b6", Secret: "#ff4d4d", Unique: "#fb923c", Breadled: "#f43f5e", Chroma: "#a3e635" };

function OddsModal({
  capsule,
  close,
}: {
  capsule: Capsule;
  close: () => void;
}) {
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm" onClick={close}>
      <section role="dialog" aria-modal="true" aria-labelledby="odds-title" className="odds-card" onClick={(event) => event.stopPropagation()}>
        <header className="odds-header">
          <img src={capsule.art} alt="" className="odds-bag" />
          <div className="min-w-0 flex-1">
            <small>Reward chances</small>
            <h2 id="odds-title">{capsule.name}</h2>
          </div>
          <button type="button" onClick={close} aria-label="Close reward chances" className="odds-close">×</button>
        </header>
        <div className="odds-list">
          {sortByRarity(capsule.pool).map((reward) => {
            const resting = reward.rotation && !isRewardActive(reward);
            const chance = chanceFor(capsule, reward);
            return (
              <div key={reward.name} className={`odds-row${resting ? " is-resting" : ""}`} style={{ ["--rarity" as string]: ODDS_RARITY_COLOR[reward.rarity] || "#d8d2c4" }}>
                <span className="odds-art">
                  <RewardArt name={reward.name} art={reward.art || artFor(reward.name)} className={`h-full w-full ${rewardEffectClassFor(reward.name, reward.rarity)}`} />
                </span>
                <span className="odds-name">
                  <b>{reward.name}</b>
                  <em>{reward.rarity}{reward.rotation && !resting ? " · Today" : ""}</em>
                </span>
                {resting ? (
                  // Daily rotation: only one of these is in the pack each day.
                  <span className="odds-back">{(() => { const days = (reward.rotation!.slot - rotationSlotFor(reward.rotation!.size) + reward.rotation!.size) % reward.rotation!.size; return days === 1 ? "Back tomorrow" : `Back in ${days} days`; })()}</span>
                ) : (
                  <span className="odds-chance">{Number(chance.toFixed(chance < 0.01 ? 3 : 2))}%</span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function DismantleConfirmModal({
  name,
  bundle,
  confirm,
  close,
}: {
  name: string;
  bundle: MaterialBundle;
  confirm: () => Promise<boolean> | boolean;
  close: () => void;
}) {
  const [dismantling, setDismantling] = useState(false);

  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-black/70 px-5 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-labelledby="dismantle-confirm-title" className="w-full max-w-sm rounded-3xl border-2 border-[#3c3a34] bg-[#13120F] p-6 text-center text-white shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-widest text-[#e9bd67]">Recycle Bread</p>
        <img src={artFor(name)} alt={name} className="mx-auto mt-4 h-28 w-28 object-contain" />
        <h2 id="dismantle-confirm-title" className="mt-3 text-2xl font-black">Dismantle {name}?</h2>
        <p className="mt-2 text-sm text-[#3B1F0E]">This removes one copy and returns:</p>
        <div className="mt-4 flex justify-center gap-3">
          {bundleEntries(bundle).map(([material, amount]) => (
            <div key={material} className="rounded-xl border-2 border-[#CC5500] bg-[#FFB066] p-2">
              <img src={materialArtFor(material)} alt={material} className="h-12 w-12 object-contain" />
              <b className="text-[#3B1F0E]">x{amount}</b>
            </div>
          ))}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button onClick={close} className="rounded-xl border-2 border-[#CC5500] px-3 py-3 font-bold text-[#3B1F0E] hover:bg-[#FFB066]">Cancel</button>
          <button
            disabled={dismantling}
            onClick={async () => {
              setDismantling(true);
              try {
                await confirm();
              } finally {
                setDismantling(false);
              }
            }}
            className="rounded-xl bg-[#CC5500] px-3 py-3 font-black text-white disabled:cursor-wait disabled:opacity-60"
          >
            {dismantling ? "Dismantling..." : "Dismantle"}
          </button>
        </div>
      </div>
    </div>
  );
}
function CraftingMachineModal({
  name,
  ingredients,
  phase,
  close,
}: {
  name: string;
  ingredients: MaterialBundle;
  phase: "processing" | "charging" | "output";
  close: () => void;
}) {
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
      <div className="craft-machine-modal w-full max-w-xl rounded-3xl border-2 border-[#3c3a34] bg-[#13120F] p-6 text-center text-white shadow-2xl">
        <p className="text-xs font-black uppercase tracking-[0.3em] text-[#e9bd67]">Crafting machine</p>
        <h2 className="mt-2 text-3xl font-black">{phase === "processing" ? "Forging your Bread" : phase === "charging" ? "Powering up" : "Craft complete!"}</h2>
          <div className="mt-6 rounded-2xl border-4 border-[#3c3a34] bg-[#27251F] p-5">
            <img src="/assets/crafting machine.svg" alt="Crafting machine" className="mx-auto mb-4 h-28 w-full object-contain" />
          <div className={`craft-reveal-stage flex min-h-44 items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#13120F] p-4 ${phase === "charging" ? "craft-energy-charge" : phase === "output" ? "craft-output-flash" : ""}`}>
            {phase === "processing" ? (
              <div className="craft-material-stream flex items-center gap-2">
                {bundleEntries(ingredients).map(([material, amount]) => <span key={material} className="craft-input flex items-center rounded-xl bg-[#27251F] p-2"><img src={materialArtFor(material)} alt={material} className="h-12 w-12 object-contain" /><b className="text-sm">x{amount}</b></span>)}
              </div>
            ) : phase === "charging" ? (
              <div className="craft-energy-core"><span /><span /><span /></div>
            ) : (
              <div className="craft-output-pop relative rounded-2xl bg-[#27251F] p-5"><RewardBurst rarity={craftedRarityFor(name)} /><RewardArt name={name} art={artFor(name)} className="relative z-10 mx-auto h-36 w-36 object-contain" /><strong className="relative z-10 mt-2 block text-lg">{craftedRarityFor(name)}</strong></div>
            )}
          </div>
          <div className="mx-auto mt-4 flex max-w-sm items-center gap-2"><span className="h-3 flex-1 rounded-full bg-[#3c3a34]" /><span className="h-10 w-20 rounded-lg border-4 border-[#3c3a34] bg-[#5c574d]" /><span className="h-3 flex-1 rounded-full bg-[#3c3a34]" /></div>
        </div>
        {phase === "output" && <button onClick={close} className="craft-collect mt-6 w-full rounded-xl bg-[#e9bd67] px-4 py-3 font-black text-[#29170c]">Collect {name}</button>}
      </div>
    </div>
  );
}
function SimplePanel({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: string;
}) {
  return (
    <div className="rounded-3xl border border-[#d49a4a]/25 bg-[#3a2415] p-8">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#ffe2a0]">
        Breadlet social
      </p>
      <h1 className="mt-2 text-4xl font-black">{title}</h1>
      <p className="mt-4 max-w-xl leading-7 text-[#d7b88c]">{body}</p>
      <button className="mt-7 rounded-xl bg-[#e9bd67] px-5 py-3 font-black text-[#29170c]">
        {action}
      </button>
    </div>
  );
}

type ChatClan = { name: string; members: number; capacity: number; treasury: number; owner: string; blook: string };

// Each clan gets its own tag colour in chat, picked from its name (so it never changes).
const CLAN_TAG_COLORS = ["#ff9a4a", "#ffd23f", "#ff6b8a", "#7ee081", "#c792ff", "#ff7a45", "#f5a3ff", "#b5e655", "#ffb3c1", "#e9c46a", "#ff5c5c", "#d4a373"];
const clanTagColor = (name: string) => {
  let hash = 0;
  for (const character of name.toUpperCase()) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return CLAN_TAG_COLORS[hash % CLAN_TAG_COLORS.length];
};

// Garden tags as plain words (for reply previews).
const gardenTagText = (text: string) => text.replace(GARDEN_TAG, (_whole, _id, owner) => `${owner}’s Garden`);

// The [Clan] tag by a name in chat. Click it to see the clan's card.
function ChatClanTag({ clan }: { clan: ChatClan }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="chat-clan">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} title={`${clan.name} clan`} className="chat-clan-tag" style={{ "--clan-color": clanTagColor(clan.name) } as Record<string, string>}>[{clan.name}]</button>
      {open && <>
        <button type="button" aria-label="Close clan info" className="chat-clan-backdrop" onClick={() => setOpen(false)} />
        <span role="dialog" aria-label={`${clan.name} clan`} className="chat-clan-card">
          <span className="chat-clan-art">{clan.blook ? <BlookImg name={clan.blook} className="h-full w-full" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}</span>
          <span className="chat-clan-info">
            <b>{clan.name}</b>
            {clan.owner && <span><Crown size={14} /> Owned by {clan.owner}</span>}
            <span><Users size={14} /> {clan.members}{clan.capacity ? `/${clan.capacity}` : ""} {!clan.capacity && clan.members === 1 ? "member" : "members"}</span>
            <span><img src="/assets/token.svg" alt="" /> {clan.treasury.toLocaleString()}</span>
          </span>
        </span>
      </>}
    </span>
  );
}

function ChatTab({ openGarden, player, showBadge, giftNotice, clearGiftNotice, isGuest, onlinePlayers, openPlayerProfile, emojis, canManageEmojis, reloadEmojis, refreshPlayer, jumpTo = "", clearJump = () => undefined }: { openGarden: (ownerId: string) => void; jumpTo?: string; clearJump?: () => void; refreshPlayer: () => void | Promise<void>; emojis: { id: string; name: string; image: string }[]; canManageEmojis: boolean; reloadEmojis: () => void | Promise<void>; player: Player; showBadge: (badge: string) => void; giftNotice: string; clearGiftNotice: () => void; isGuest: boolean; onlinePlayers: { id: string; username: string; equippedBlook: string }[]; openPlayerProfile: (username: string) => void | Promise<void> }) {
  const [message, setMessage] = useState("");
  const [chatError, setChatError] = useState("");
  const [messages, setMessages] = useState<{ id?: string | number; user: string; text: string; badges?: string[]; equippedBlook?: string; clan?: ChatClan | null; isBreadletBot?: boolean; canDelete?: boolean; canMute?: boolean; evilAi?: boolean; profileId?: string; createdAt?: string; pending?: boolean; replyTo?: { id?: string | number; user: string; message: string } | null }[]>([
    { user: player.username, equippedBlook: player.equipped, badges: chatBadgesFor(player), text: "Welcome to Breadlet chat." },
  ]);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  // Messages that @mention this player get highlighted.
  const mentionPattern = useMemo(() => new RegExp(`(^|[^\\w@])@${player.username.replace(/[^a-zA-Z0-9_]/g, "")}\\b`, "i"), [player.username]);
  // Word game prizes are paid on the server; when the bot announces that this player won,
  // reload the balance so the Tokens show up right away instead of after a refresh.
  // Messages already in chat when it opens are only marked as seen.
  const seenWinMessages = useRef<Set<string> | null>(null);
  useEffect(() => {
    const winText = `@${player.username.toLowerCase()} won`;
    const wins = messages.filter((item) => item.isBreadletBot && item.id != null && item.text.toLowerCase().includes(winText)).map((item) => String(item.id));
    if (!seenWinMessages.current) {
      if (messages.some((item) => item.id != null)) seenWinMessages.current = new Set(wins);
      return;
    }
    const fresh = wins.filter((id) => !seenWinMessages.current!.has(id));
    if (!fresh.length) return;
    fresh.forEach((id) => seenWinMessages.current!.add(id));
    void refreshPlayer();
  }, [messages, player.username, refreshPlayer]);
  const [replyTarget, setReplyTarget] = useState<{ id?: string | number; user: string; message: string } | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [onlinePanelOpen, setOnlinePanelOpen] = useState(false);
  const supabase = useMemo(() => isGuest ? null : createSupabaseClient(), [isGuest]);
  const canSendImages = player.badges?.includes("Verified");
  // Commands this player can use, for the "/" pop-up (the server checks again).
  const lowerName = player.username.toLowerCase();
  const commandRole = lowerName === ADMIN_USERNAME ? "admin" : MODERATOR_USERNAMES.includes(lowerName) ? "full" : BAN_MODERATOR_USERNAMES.includes(lowerName) ? "ban" : LIMITED_MODERATOR_USERNAMES.includes(lowerName) ? "limited" : null;
  const availableCommands = commandsFor(commandRole);
  const [commandResult, setCommandResult] = useState("");
  // @mention and / command pop-up above the message box.
  const chatInputRef = useRef<HTMLInputElement>(null);
  const [caret, setCaret] = useState(0);
  const [pickerIndex, setPickerIndex] = useState(0);
  const [pickerDismissed, setPickerDismissed] = useState<string | null>(null);
  const [mentionResults, setMentionResults] = useState<{ username: string; equippedBlook: string }[]>([]);
  const mentionMatch = message.slice(0, caret).match(/(^|\s)@([a-zA-Z0-9_]{0,20})$/);
  const mentionQuery = mentionMatch ? mentionMatch[2] : null;
  const slashQuery = /^\/[a-z]*$/i.test(message) ? message.slice(1).toLowerCase() : null;
  useEffect(() => {
    if (mentionQuery === null || isGuest) { setMentionResults([]); return; }
    const typed = mentionQuery.toLowerCase();
    const seen = new Set<string>();
    const pick = (list: { username: string; equippedBlook: string }[]) => list.filter((entry) => {
      const key = String(entry.username || "").toLowerCase();
      if (!key || key === lowerName || !key.startsWith(typed) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    // People online or in chat first, then everyone else whose name starts with the letters typed.
    setMentionResults(pick([
      ...onlinePlayers.map((online) => ({ username: online.username, equippedBlook: online.equippedBlook })),
      ...messagesRef.current.filter((item) => !item.isBreadletBot).map((item) => ({ username: item.user, equippedBlook: item.equippedBlook || "" })),
    ]).slice(0, 8));
    setPickerIndex(0);
    if (!typed) return;
    const timer = window.setTimeout(() => {
      void fetch(`/api/players/search?light=1&q=${encodeURIComponent(typed)}`).then((response) => (response.ok ? response.json() : [])).then((rows) => {
        if (Array.isArray(rows)) setMentionResults((current) => [...current, ...pick(rows)].slice(0, 8));
      }).catch(() => undefined);
    }, 150);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentionQuery, isGuest]);
  const commandMatches = slashQuery === null ? [] : availableCommands.filter((command) => command.name.startsWith(slashQuery));
  const pickerOpen = pickerDismissed !== message && (mentionQuery !== null ? mentionResults.length > 0 : commandMatches.length > 0);
  const chooseMention = (username: string) => {
    const before = message.slice(0, caret).replace(/@([a-zA-Z0-9_]{0,20})$/, `@${username} `);
    const next = `${before}${message.slice(caret)}`.slice(0, 500);
    setMessage(next);
    setCaret(before.length);
    window.requestAnimationFrame(() => { chatInputRef.current?.focus(); chatInputRef.current?.setSelectionRange(before.length, before.length); });
  };
  const chooseCommand = (command: ChatCommand) => {
    const next = `/${command.name} `;
    setMessage(next);
    setCaret(next.length);
    window.requestAnimationFrame(() => chatInputRef.current?.focus());
  };
  const onChatKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!pickerOpen) return;
    const count = mentionQuery !== null ? mentionResults.length : commandMatches.length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setPickerIndex((index) => (index + (event.key === "ArrowDown" ? 1 : count - 1)) % count);
    } else if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      const index = Math.min(pickerIndex, count - 1);
      if (mentionQuery !== null) chooseMention(mentionResults[index].username);
      else chooseCommand(commandMatches[index]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setPickerDismissed(message);
    }
  };
  // @names in messages: yellow, or red when they're you.
  const renderMentions = (text: string, key: string) => {
    const emojiList = [...emojis, ...blookEmojis()];
    return text.split(/(@[A-Za-z0-9_]{3,20})/).map((part, index) => index % 2
      ? <span key={`${key}-${index}`} className={part.slice(1).toLowerCase() === lowerName ? "chat-at chat-at-me" : "chat-at"}>{part}</span>
      : <span key={`${key}-${index}`}>{renderEmojiText(part, emojiList)}</span>);
  };
  // Garden links show as a "Name's Garden" button that opens their garden.
  const renderWithMentions = (text: string) => {
    const parts: React.ReactNode[] = [];
    let last = 0;
    for (const match of Array.from(text.matchAll(GARDEN_TAG))) {
      const at = match.index || 0;
      if (at > last) parts.push(...renderMentions(text.slice(last, at), `t${at}`));
      const [, ownerId, owner] = match;
      parts.push(
        <button key={`g${at}`} type="button" className="chat-garden-link" disabled={isGuest} title={isGuest ? "Sign in to visit gardens" : `Visit ${owner}'s garden`} onClick={() => openGarden(ownerId)}>
          <Sprout size={14} aria-hidden="true" />{owner === player.username ? "Your" : `${owner}'s`} Garden
        </button>,
      );
      last = at + match[0].length;
    }
    if (last < text.length) parts.push(...renderMentions(text.slice(last), `t${last}`));
    return parts;
  };
  // Who's typing: Realtime broadcast pings (no database writes). Each typer pings at most every
  // 2.5s; a name drops off 4s after their last ping, or right away when they send.
  const [typers, setTypers] = useState<Record<string, number>>({});
  const typingChannel = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(null);
  const lastTypingPing = useRef(0);
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel("chat-typing", { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const name = String(payload?.username || "").slice(0, 20);
        if (!name || name === player.username) return;
        setTypers((current) => {
          const next = { ...current };
          if (payload?.stopped) delete next[name];
          else next[name] = Date.now() + 4000;
          return next;
        });
      })
      .subscribe();
    typingChannel.current = channel;
    const prune = window.setInterval(() => {
      setTypers((current) => {
        const now = Date.now();
        const live = Object.entries(current).filter(([, until]) => until > now);
        return live.length === Object.keys(current).length ? current : Object.fromEntries(live);
      });
    }, 1000);
    return () => {
      window.clearInterval(prune);
      typingChannel.current = null;
      void supabase.removeChannel(channel);
    };
  }, [supabase, player.username]);
  const announceTyping = (stopped = false) => {
    const now = Date.now();
    if (stopped ? !lastTypingPing.current : now - lastTypingPing.current < 2500) return;
    lastTypingPing.current = stopped ? 0 : now;
    void typingChannel.current?.send({ type: "broadcast", event: "typing", payload: { username: player.username, stopped } });
  };
  const typingNames = Object.keys(typers);
  const typingLabel = typingNames.length === 0 ? ""
    : typingNames.length > 5 ? "Several people are typing..."
    : `${typingNames.join(", ")} ${typingNames.length === 1 ? "is" : "are"} typing...`;

  const playerRef = useRef(player);
  playerRef.current = player;
  const loadMessages = useCallback(async () => {
    const player = playerRef.current;
    try {
      const response = await fetch("/api/chat", { cache: "no-store" });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
          setChatError(err.error || "Chat could not load. Check your connection and Supabase setup.");
        return;
      }
      setChatError("");
      const rows = await response.json();
      if (Array.isArray(rows)) {
        if (rows.length === 0) {
          setMessages([
            { user: player.username, equippedBlook: player.equipped, badges: chatBadgesFor(player), text: "Welcome to Breadlet chat." },
          ]);
        } else {
          setMessages((previous) => [
            ...rows.map((row: any) => {
              const username = row.user || (Array.isArray(row.profiles) ? row.profiles[0]?.username : row.profiles?.username) || "Player";
              return {
                id: row.id,
                user: username,
                text: row.message,
                equippedBlook: row.equippedBlook || "",
                clan: row.clan && typeof row.clan.name === "string" ? row.clan as ChatClan : null,
                isBreadletBot: row.isBreadletBot === true,
                canDelete: row.canDelete === true,
                canMute: row.canMute === true,
                evilAi: row.evilAi === true,
                profileId: row.profile_id,
                createdAt: row.created_at,
                replyTo: row.replyTo || null,
                badges: row.badges || (username === player.username ? chatBadgesFor(player) : []),
              };
            }),
            ...previous.filter((item) => item.pending),
          ]);
        }
      }
    } catch (err) {
      console.error('[CLIENT_CHAT] Error in loadMessages:', err);
    }
  }, []);

  useEffect(() => {
    loadMessages();
    if (!supabase) {
      return;
    }
    let refreshTimer: number | undefined;
    const channel = supabase
      .channel("global-chat")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "global_chat_messages" },
        (payload) => {
          const row = payload.new as { id: string; message: string; profile_id: string; created_at: string; reply_to_message_id: string | null; is_breadlet_bot?: boolean };
          const me = playerRef.current;
          // Decide from a snapshot: React may run the state updater below later, not right away.
          const senderKnown = row?.is_breadlet_bot === true || row?.profile_id === me.id || messagesRef.current.some((item) => item.profileId === row?.profile_id && !item.isBreadletBot);
          setMessages((current) => {
            if (!row?.id || current.some((item) => item.id === row.id)) return current;
            const isBot = row.is_breadlet_bot === true;
            const mine = !isBot && row.profile_id === me.id;
            // Reuse what we already know about the sender; unknown senders wait for the reload below.
            const known = isBot || mine ? null : [...current].reverse().find((item) => item.profileId === row.profile_id && !item.isBreadletBot);
            if (!isBot && !mine && !known) return current;
            const target = row.reply_to_message_id ? current.find((item) => String(item.id) === String(row.reply_to_message_id)) : null;
            const next = {
              id: row.id,
              user: isBot ? "Breadlet" : mine ? me.username : known!.user,
              text: row.message,
              equippedBlook: isBot ? "" : mine ? me.equipped : known!.equippedBlook,
              isBreadletBot: isBot,
              profileId: row.profile_id,
              createdAt: row.created_at,
              canDelete: mine,
              badges: isBot ? [] : mine ? chatBadgesFor(me) : known!.badges,
              replyTo: target ? { id: target.id, user: target.user, message: target.text } : null,
            };
            // Our own message: swap the "sending" copy for the real one.
            const pendingIndex = mine ? current.findIndex((item) => item.pending && item.text === row.message) : -1;
            if (pendingIndex >= 0) return current.map((item, index) => (index === pendingIndex ? { ...item, ...next, replyTo: item.replyTo, pending: false } : item));
            return [...current, next].slice(-60);
          });
          // A quiet full reload afterwards fills in profiles, badges and moderator buttons.
          if (refreshTimer) window.clearTimeout(refreshTimer);
          refreshTimer = window.setTimeout(loadMessages, senderKnown ? 2500 : 150);
        }
      )
      .subscribe((status) => {
      });

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [loadMessages, supabase]);

  const sendMessageText = async (textToSend: string, reply = replyTarget) => {
    if (!textToSend.trim()) return;
    if (textToSend.trim().startsWith("/")) window.dispatchEvent(new Event(GAMES_CHANGED_EVENT));
    if (supabase) {
      const tempId = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const dropPending = () => setMessages((current) => current.filter((item) => item.id !== tempId));
      setMessages((current) => [...current, { id: tempId, user: player.username, text: textToSend, equippedBlook: player.equipped, isBreadletBot: false, profileId: player.id, createdAt: new Date().toISOString(), replyTo: reply || null, badges: chatBadgesFor(player), pending: true }]);
      setReplyTarget(null);
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: textToSend, replyToMessageId: reply?.id == null ? null : String(reply.id) }),
        });
        if (response.ok) {
          const data = await response.json();
          setChatError("");
          setMessages((current) => {
            // Realtime may have delivered the real message already.
            if (data.id && current.some((item) => item.id === data.id)) return current.filter((item) => item.id !== tempId);
            return current.map((item) => (item.id === tempId ? { ...item, id: data.id ?? tempId, text: data.message || textToSend, createdAt: data.created_at || item.createdAt, replyTo: data.replyTo || item.replyTo, canDelete: true, pending: false } : item));
          });
        } else {
          dropPending();
          const result = await response.json().catch(() => ({}));
          setChatError(result.error || "Your message could not be sent.");
        }
      } catch (err) {
        dropPending();
        console.error('[CLIENT_CHAT] Error sending message:', err);
        setChatError("Could not reach chat. Check your connection and try again.");
      }
    } else {
      setMessages((current) => [...current, { id: `local-${Date.now()}`, user: player.username, equippedBlook: player.equipped, replyTo: reply || null, badges: chatBadgesFor(player), text: textToSend }]);
      setReplyTarget(null);
    }
  };

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    setMessage("");
    announceTyping(true);
    if (text.toLowerCase() === "/accept") {
      setChatError("To join a coin flip, press the Accept button under it in chat.");
      return;
    }
    if (text.toLowerCase() === "/cancel" && supabase) {
      const result = await postGameAction({ action: "cancel" });
      setChatError(result.ok ? "" : result.error || "Could not cancel the game.");
      return;
    }
    // Staff commands run on the server and are never posted to chat.
    const commandName = text.startsWith("/") ? text.slice(1).split(/\s+/)[0].toLowerCase() : "";
    if (commandName === "creator" && commandRole === "admin") {
      window.dispatchEvent(new Event(OPEN_CREATOR));
      setChatError("");
      setCommandResult("Creator opened.");
      return;
    }
    if (commandName === "edit" && commandRole === "admin") {
      window.dispatchEvent(new Event(TOGGLE_EDIT_MODE));
      setChatError("");
      setCommandResult("Edit mode switched. Type /edit again to switch it back.");
      return;
    }
    // Stats commands (/leaderboard, !me, !<player>, !mycoinflips, !coinflips <player>): the answer only
    // shows to you. A "!word" that isn't a player is sent to chat as a normal message.
    if ((commandName === "leaderboard" || /^![a-zA-Z0-9_@]/.test(text)) && supabase) {
      const response = await fetch("/api/chat/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
      const result = await response?.json().catch(() => ({}));
      if (response?.ok && result?.notCommand) { await sendMessageText(text); return; }
      if (response?.ok) { setChatError(""); setCommandResult(result?.message || "Done."); }
      else { setCommandResult(""); setChatError(result?.error || "That command didn't work."); }
      return;
    }
    if (SERVER_COMMANDS.has(commandName)) {
      const response = await fetch("/api/chat/command", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
      const result = await response?.json().catch(() => ({}));
      if (response?.ok) { setChatError(""); setCommandResult(result?.message || "Done."); }
      else { setCommandResult(""); setChatError(result?.error || "That command didn't work."); }
      return;
    }
    await sendMessageText(text);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      await sendMessageText(`[img]${await shrinkImage(file, { maxLength: 590000, maxSide: 1600 })}[/img]`);
    } catch (problem) {
      setChatError(problem instanceof Error ? problem.message : "Could not send that image.");
    }
  };

  const renderMessageContent = (text: string, isBreadletBot = false) => {
    // Klipy GIFs (lib/chat-gifs.ts): only links to Klipy's GIF files are shown.
    const gif = gifInMessage(text);
    if (gif) {
      return gif.endsWith(".mp4")
        ? <video src={gif} autoPlay loop muted playsInline aria-label="GIF" className="chat-gif mt-2 max-h-60 max-w-[min(18rem,100%)] rounded-xl" />
        : <img src={gif} alt="GIF" loading="lazy" referrerPolicy="no-referrer" className="chat-gif mt-2 max-h-60 max-w-[min(18rem,100%)] rounded-xl" />;
    }
    if (text.startsWith("[img]") && text.endsWith("[/img]")) {
      const src = text.slice(5, -6);
      return (
        <img
          src={src}
          alt="Chat attachment"
          className="mt-2 max-h-72 max-w-sm rounded-xl border border-[#3d91cd] object-contain bg-[#103f75] p-1 shadow-md"
        />
      );
    }
    // calmText: older messages (or ones that slipped past the server) can't stack accent marks over the page.
    return <p className={isBreadletBot ? "chat-breadlet-fact chat-message-text" : "chat-message-text text-[#d7b88c] whitespace-pre-wrap break-words"}>{renderWithMentions(calmText(text))}</p>;
  };

  const muteChatter = async (targetId: string, name: string) => {
    if (!window.confirm(`Time out ${name} from chat for 30 minutes?`)) return;
    const response = await fetch("/api/chat/mute", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetId }) }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    setChatError(response?.ok ? "" : result?.error || "Could not time out that player.");
    if (response?.ok && typeof result?.mutesLeft === "number") window.alert(`${name} is timed out for 30 minutes. You have ${result.mutesLeft} timeout${result.mutesLeft === 1 ? "" : "s"} left today.`);
  };

  // Admin only: turns a player's 30-minute evil AI mode on or off (works on yourself too).
  const toggleEvilAi = async (targetId: string, name: string) => {
    const response = await fetch("/api/chat/evil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope: "player", targetId }) }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    if (!response?.ok) return setChatError(result?.error || "Could not change evil AI mode.");
    setChatError("");
    setMessages((current) => current.map((item) => (item.profileId === targetId ? { ...item, evilAi: result.active } : item)));
    window.alert(result.active ? `😈 Evil AI mode is on for ${name} for 30 minutes.` : `😇 Evil AI mode is off for ${name}.`);
  };

  const giveWalterWhite = async (targetId: string, name: string) => {
    const response = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetId, operation: "add", blookName: "Walter White", notification: { title: "You got Walter White!", message: "An admin gave you the Walter White Breadlet. Check your Breadlets." } }),
    }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    window.alert(response?.ok ? `Gave Walter White to ${name}.` : result?.error || "Could not give Walter White.");
  };

  const chatListRef = useRef<HTMLDivElement>(null);
  const chatScrolledRef = useRef(false);
  const [chatAtBottom, setChatAtBottom] = useState(true);
  const lastSeenKey = `breadlet-chat-last-seen-${player.username}`;
  const [lastSeenAtOpen] = useState(() => (typeof window === "undefined" ? "" : window.localStorage.getItem(lastSeenKey) || ""));
  const newestCreatedAt = messages.reduce((latest, item) => (item.createdAt && item.createdAt > latest ? item.createdAt : latest), "");
  const firstUnreadId = lastSeenAtOpen
    ? messages.find((item) => item.createdAt && item.createdAt > lastSeenAtOpen && item.user !== player.username)?.id
    : undefined;
  useEffect(() => {
    const list = chatListRef.current;
    if (!list || !messages.length) return;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 160;
    if (!chatScrolledRef.current || nearBottom) {
      list.scrollTop = list.scrollHeight;
      chatScrolledRef.current = true;
      setChatAtBottom(true);
      if (newestCreatedAt) window.localStorage.setItem(lastSeenKey, newestCreatedAt);
    } else {
      setChatAtBottom(false);
    }
  }, [messages, newestCreatedAt, lastSeenKey]);
  const handleChatScroll = () => {
    const list = chatListRef.current;
    if (!list) return;
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    setChatAtBottom(atBottom);
    if (atBottom && newestCreatedAt) window.localStorage.setItem(lastSeenKey, newestCreatedAt);
  };
  const scrollChatToBottom = () => chatListRef.current?.scrollTo({ top: chatListRef.current.scrollHeight, behavior: "smooth" });
  // Jump to a message (an @mention), flashing it. Chat keeps only recent messages, so it may be gone.
  const jumpToMessage = useCallback((id: string) => {
    const element = document.getElementById(`chat-message-${id}`);
    if (!element) return false;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    element.classList.remove("chat-flash");
    void element.offsetWidth;
    element.classList.add("chat-flash");
    return true;
  }, []);
  useEffect(() => {
    if (!jumpTo || !messages.length) return;
    // Wait a beat so the list has rendered and scrolled to the bottom first.
    const timer = window.setTimeout(() => {
      if (!jumpToMessage(jumpTo)) setChatError("That message is no longer in chat.");
      clearJump();
    }, 400);
    return () => window.clearTimeout(timer);
  }, [jumpTo, messages.length, jumpToMessage, clearJump]);
  const { reactions, toggle: toggleReaction } = useReactions("chat", isGuest ? [] : messages.map((item) => String(item.id ?? "")));
  const react = async (id: string, emoji: string) => {
    const problem = await toggleReaction(id, emoji);
    if (problem) setChatError(problem);
  };
  const lastMentionId = [...messages].reverse().find((item) => !item.isBreadletBot && item.user !== player.username && mentionPattern.test(item.text || ""))?.id;

  const blockedIds = new Set((player.blockedPlayers || []).map((entry) => entry.id));
  const messageGroups = messages.reduce<Array<{ user: string; isBreadletBot: boolean; items: Array<{ item: (typeof messages)[number]; index: number }> }>>((groups, item, index) => {
    // Messages from players you blocked don't show.
    if (item.profileId && blockedIds.has(item.profileId)) return groups;
    const current = groups[groups.length - 1];
    if (current && current.user === item.user && current.isBreadletBot === Boolean(item.isBreadletBot)) {
      current.items.push({ item, index });
    } else {
      groups.push({ user: item.user, isBreadletBot: Boolean(item.isBreadletBot), items: [{ item, index }] });
    }
    return groups;
  }, []);
  const deleteMessage = async (item: (typeof messages)[number], index: number) => {
    if (item.id == null || String(item.id).startsWith("local-")) {
      setMessages((current) => current.filter((_, messageIndex) => messageIndex !== index));
      return;
    }
    try {
      const response = await fetch(`/api/chat?id=${encodeURIComponent(String(item.id))}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setChatError(result.error || "Your message could not be deleted.");
        return;
      }
      setMessages((current) => current.filter((messageItem) => messageItem.id !== item.id));
      setChatError("");
    } catch (error) {
      console.error("[CLIENT_CHAT] Error deleting message:", error);
      setChatError("Could not reach chat. Check your connection and try again.");
    }
  };
  const saveEditedMessage = async (item: (typeof messages)[number], index: number) => {
    const updatedMessage = editDraft.trim();
    if (!updatedMessage) {
      setChatError("Message cannot be empty.");
      return;
    }

    if (item.id == null || String(item.id).startsWith("local-")) {
      setMessages((current) => current.map((messageItem, messageIndex) =>
        messageIndex === index ? { ...messageItem, text: updatedMessage } : messageItem,
      ));
      setEditingMessageId(null);
      setEditDraft("");
      setChatError("");
      return;
    }

    try {
      const response = await fetch("/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, message: updatedMessage }),
      });
      const result = await response.json();
      if (!response.ok) {
        setChatError(result.error || "Your message could not be edited.");
        return;
      }
      setMessages((current) => current.map((messageItem) =>
        messageItem.id === result.id ? { ...messageItem, text: result.message } : messageItem,
      ));
      setEditingMessageId(null);
      setEditDraft("");
      setChatError("");
    } catch (error) {
      console.error("[CLIENT_CHAT] Error editing message:", error);
      setChatError("Could not reach chat. Check your connection and try again.");
    }
  };

  return (
    <div className="global-chat flex h-full min-h-0 w-full flex-col">
      <h1 className="sr-only">Global Chat</h1>
      {chatError && <p role="alert" className="mb-3 rounded-lg border border-orange-300/40 bg-black/20 px-3 py-2 text-sm text-orange-100">{chatError}</p>}
      {giftNotice && (
        <div className="modal-layer fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-black/55 px-5 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-[#73c8ff] bg-[#18558f] p-6 text-center shadow-2xl">
            <p className="text-lg font-black text-[#bde8ff]">Gift notification</p>
            <p className="mt-3 text-sm text-[#d9f3ff]">{giftNotice}</p>
            <button onClick={clearGiftNotice} className="mt-5 w-full rounded-xl bg-[#39a8f5] px-4 py-3 font-black text-[#031426]">Close</button>
          </div>
        </div>
      )}
      <div ref={chatListRef} onScroll={handleChatScroll} className="chat-message-list min-h-0 flex-1 overflow-y-auto py-4">
        {messageGroups.map((group) => {
          const latest = group.items[group.items.length - 1];
          const latestItem = latest.item;
          return (
            <div key={`${group.user}-${latest.index}`} className="chat-group">
              <button disabled={group.isBreadletBot} onClick={() => !group.isBreadletBot && void openPlayerProfile(group.user)} aria-label={group.isBreadletBot ? "Breadlet chat bot" : `Open ${group.user}'s profile`} title={group.isBreadletBot ? "Breadlet" : `View ${group.user}'s profile`} className="chat-avatar disabled:cursor-default">
                {group.isBreadletBot ? <img src="/assets/breadlets/bread-bag/robo-bread.svg" alt="Breadlet bot" className="h-full w-full object-contain" /> : latestItem.equippedBlook || (group.user === player.username && player.equipped) ? <BlookImg name={latestItem.equippedBlook || player.equipped} className="h-full w-full" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className="chat-group-header">
                  {latestItem.clan && <ChatClanTag clan={latestItem.clan} />}
                  <button disabled={group.isBreadletBot} onClick={() => !group.isBreadletBot && void openPlayerProfile(group.user)} className="chat-username hover:underline disabled:cursor-default disabled:no-underline">{group.user}{group.isBreadletBot ? " 🤖" : ""}</button>
                  {(group.user === player.username ? chatBadgesFor(player) : latestItem.badges || []).map((badge) => (
                    <button key={badge} onClick={() => showBadge(badge)} title={badge} className="chat-badge">
                      <img src={badgeIconFor(badge)} alt={badge} className="h-full w-full object-contain" />
                    </button>
                  ))}
                  {group.items[0].item.createdAt && <time className="chat-time" dateTime={group.items[0].item.createdAt}>{new Date(group.items[0].item.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>}
                  {latestItem.evilAi && <span title="Evil AI mode: Breadlet is rude to this player" className="text-sm" aria-label="Evil AI mode">😈</span>}
                  {latestItem.canMute && latestItem.profileId && (
                    <button type="button" onClick={() => void muteChatter(latestItem.profileId!, group.user)} className="rounded-md border-2 border-[#CC5500] bg-[#7a3300] px-2 py-0.5 text-[10px] font-black text-white hover:bg-[#9a4400]">Timeout 30m</button>
                  )}
                  {canManageEmojis && !isGuest && !group.isBreadletBot && latestItem.profileId && (
                    <button type="button" onClick={() => void toggleEvilAi(latestItem.profileId!, group.user)} className="rounded-md border-2 border-[#7a1f1f] bg-[#3a1512] px-2 py-0.5 text-[10px] font-black text-[#fca5a5] hover:bg-[#5a1f1a]">{latestItem.evilAi ? "😇 Stop evil AI" : "😈 Evil AI"}</button>
                  )}
                  {canManageEmojis && !isGuest && !group.isBreadletBot && latestItem.profileId && latestItem.user !== player.username && (
                    <button type="button" onClick={() => void giveWalterWhite(latestItem.profileId!, group.user)} className="rounded-md border-2 border-[#CC5500] bg-[#7a3300] px-2 py-0.5 text-[10px] font-black text-white hover:bg-[#9a4400]">Give Walter White</button>
                  )}
                </div>
                <div className="mt-1">
                  {group.items.map(({ item, index }) => {
                    const messageId = String(item.id ?? `local-${item.user}-${index}`);
                    const canEdit = !item.isBreadletBot && item.user === player.username && (item.id != null || isGuest);
                    return (
                      <div key={messageId} id={`chat-message-${messageId}`} className={`chat-group-message${item.pending ? " chat-pending" : ""}${!item.isBreadletBot && item.user !== player.username && mentionPattern.test(item.text) ? " chat-mention" : ""}`}>
                        {firstUnreadId != null && item.id === firstUnreadId && (
                          <div className="chat-new-divider" role="separator"><span /><b>NEW MESSAGES</b></div>
                        )}
                        {item.replyTo && (
                          <button type="button" onClick={() => item.replyTo?.id != null && document.getElementById(`chat-message-${String(item.replyTo.id)}`)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="chat-reply-preview">
                            <Reply size={14} aria-hidden="true" /><b>@{item.replyTo.user}</b><span>{item.replyTo.message.startsWith("[img]") ? "📷 Image" : gifInMessage(item.replyTo.message) ? "GIF" : gardenTagText(item.replyTo.message)}</span>
                          </button>
                        )}
                        {editingMessageId === messageId ? (
                          <div className="space-y-2">
                            <textarea value={editDraft} onChange={(event) => setEditDraft(event.target.value)} maxLength={500} aria-label="Edit message" className="w-full resize-y rounded-lg border border-[#5c574d] bg-[#13120F] p-2 text-sm text-white outline-none focus:border-[#e9bd67]" />
                            <div className="flex gap-2">
                              <button type="button" onClick={() => void saveEditedMessage(item, index)} className="rounded-lg bg-[#e9bd67] px-3 py-1.5 text-xs font-black text-[#29170c]">Save</button>
                              <button type="button" onClick={() => { setEditingMessageId(null); setEditDraft(""); }} className="rounded-lg border border-[#5c574d] px-3 py-1.5 text-xs font-bold">Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <>
                          <div className="chat-message-content-row">
                            {renderMessageContent(item.text, item.isBreadletBot)}
                            {item.isBreadletBot && !isGuest && isCoinFlipAnnouncement(item.text) && <CoinFlipChatAccept hostId={item.profileId} />}
                            {!isGuest && isReactionTarget(messageId) && <ReactionButton className="chat-message-icon-button" onPick={(emoji) => void react(messageId, emoji)} />}
                            {(item.id != null || isGuest) && (
                              <button type="button" onClick={() => setReplyTarget({ id: item.id ?? `local-${item.user}-${index}`, user: item.user, message: item.text })} aria-label="Reply" title="Reply" className="chat-message-icon-button">
                                <Reply size={16} />
                              </button>
                            )}
                            {(item.canDelete || (isGuest && !item.isBreadletBot && item.user === player.username)) && (
                              <button type="button" onClick={() => void deleteMessage(item, index)} aria-label="Delete message" title="Delete message" className="chat-message-icon-button">
                                <Trash2 size={14} />
                              </button>
                            )}
                            {canEdit && (
                              <button type="button" onClick={() => { setEditingMessageId(messageId); setEditDraft(item.text); }} aria-label="Edit message" title="Edit message" className="chat-message-icon-button">
                                <Pencil size={14} />
                              </button>
                            )}
                          </div>
                          <ReactionChips counts={reactions[messageId]} disabled={isGuest} onToggle={(emoji) => void react(messageId, emoji)} />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="relative z-10 h-0 shrink-0">
        {!chatAtBottom && <button type="button" onClick={scrollChatToBottom} className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border-2 border-[#CC5500] bg-[#3B1F0E] px-4 py-2 text-sm font-black text-white shadow-lg hover:bg-[#5a2f16]">Scroll to most recent message ↓</button>}
      </div>
      {/* Under the messages (not over them): who's typing, and a jump to your last mention. */}
      <div className="chat-status-row">
        <p className="chat-typing" aria-live="polite">{typingLabel && <><span className="chat-typing-dots" aria-hidden="true"><i /><i /><i /></span>{typingLabel}</>}</p>
        {lastMentionId != null && <button type="button" onClick={() => jumpToMessage(String(lastMentionId))} className="chat-mention-jump" title="Jump to the last message that mentioned you">@ Jump to my mention</button>}
      </div>
      <div className="chat-input-row mt-1 flex shrink-0 items-center gap-3">
      <form onSubmit={send} className="flex min-w-0 flex-1 items-center gap-3">
        {canSendImages && (
          <label
            title="Upload image"
            className="flex cursor-pointer items-center justify-center rounded-xl border border-[#3d91cd] bg-[#103f75] p-3 text-[#bde8ff] hover:bg-[#18558f] transition"
          >
            <ImageIcon size={20} />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>
        )}
        <EmojiPicker emojis={emojis} canManage={canManageEmojis} onPick={(text) => setMessage((current) => `${current}${text}`.slice(0, 500))} onChanged={reloadEmojis} />
        <div className="relative min-w-0 flex-1">
        {pickerOpen && <div className="chat-picker" role="listbox" aria-label={mentionQuery !== null ? "Mention a player" : "Commands"}>
          {mentionQuery !== null
            ? mentionResults.map((entry, index) => <button key={entry.username} type="button" role="option" aria-selected={index === pickerIndex} onMouseDown={(event) => { event.preventDefault(); chooseMention(entry.username); }} className="chat-picker-item"><span className="chat-picker-avatar">{entry.equippedBlook ? <BlookImg name={entry.equippedBlook} className="h-full w-full" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}</span><span className="truncate">{entry.username}</span></button>)
            : commandMatches.map((command, index) => <button key={command.name} type="button" role="option" aria-selected={index === pickerIndex} onMouseDown={(event) => { event.preventDefault(); chooseCommand(command); }} className="chat-picker-item"><span className="chat-picker-command">{command.usage}</span><span className="chat-picker-desc">{command.description}</span></button>)}
        </div>}
        {commandResult && <div role="status" className="chat-command-result"><span>{commandResult}</span><button type="button" aria-label="Dismiss" onClick={() => setCommandResult("")}>×</button></div>}
        {replyTarget && <div className="mb-2 flex items-center justify-between gap-3 rounded-lg border-l-2 border-sky-300 bg-sky-300/10 px-3 py-2 text-xs text-sky-100"><span className="min-w-0 truncate">Replying to <b>{replyTarget.user}</b>: {gardenTagText(replyTarget.message)}</span><button type="button" aria-label="Cancel reply" onClick={() => setReplyTarget(null)} className="shrink-0 px-2 text-base">×</button></div>}
        <input
          ref={chatInputRef}
          value={message}
          onChange={(event) => { setMessage(event.target.value); setCaret(event.target.selectionStart ?? event.target.value.length); setPickerDismissed(null); announceTyping(!event.target.value.trim()); }}
          onSelect={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
          onKeyDown={onChatKeyDown}
          onBlur={() => { announceTyping(true); window.setTimeout(() => setPickerDismissed(message), 150); }}
          placeholder={canSendImages ? "Write a message, upload an image or paste a Klipy GIF link..." : "Write a message or paste a Klipy GIF link..."}
          className="w-full rounded-xl bg-[#24170f] px-4 py-3 text-white outline-none focus:border-[#3d91cd]"
        />
        </div>
        <button type="submit" className="rounded-xl bg-[#e9bd67] px-5 py-3 font-black text-[#29170c]">
          Send
        </button>
      </form>
      <aside aria-label="Online players" className={`chat-side-actions relative flex shrink-0 items-center gap-2 ${onlinePanelOpen ? "chat-online-panel-open" : ""}`}>
        {!isGuest && <GamesMenu onError={setChatError} onAsk={(question) => sendMessageText(`/ai ${question}`, null)} />}
        {onlinePanelOpen && <div className="chat-online-list absolute bottom-full right-0 z-50 mb-2 max-h-[38vh] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-sky-300/40 bg-[#0c2947]/95 p-2 text-white shadow-2xl backdrop-blur-md"><header className="flex items-center justify-between border-b border-sky-200/20 px-3 py-2"><div><h2 className="font-black">Online Players</h2><p className="text-xs text-sky-100/70">{onlinePlayers.length} online now</p></div><span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" /></header>{onlinePlayers.map((online) => <button key={online.id} onClick={() => void openPlayerProfile(online.username)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/10"><span className="grid h-10 w-10 shrink-0 place-items-center">{online.equippedBlook ? <RewardArt name={online.equippedBlook} art={artFor(online.equippedBlook)} className="h-8 w-8" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-8 w-8 object-contain" />}</span><span className="min-w-0 flex-1 truncate text-sm font-bold">{online.username}</span><span className="h-2 w-2 rounded-full bg-emerald-400" /></button>)}{!onlinePlayers.length && <p className="px-3 py-5 text-center text-sm text-white/60">{isGuest ? "Sign in to see live players." : "No players detected yet."}</p>}</div>}
        <button type="button" aria-expanded={onlinePanelOpen} onClick={() => setOnlinePanelOpen((open) => !open)} className="chat-online-toggle flex items-center gap-2 rounded-xl border border-sky-300/45 bg-[#0c2947]/95 px-4 py-3 text-white hover:bg-[#103f75]"><CircleUserRound size={20} fill="currentColor" strokeWidth={1.5} /><span className="text-xl font-black">{onlinePlayers.length} online</span></button>
      </aside>
      </div>
    </div>
  );
}

/// Breadlets that belong with a bag in the collection and the Bazaar's bag filter, though the bag doesn't
// give them: the Fall Fiesta leaf shop prizes go with the Fall Bag, the Gnome with the Winter Bag.
// Retired bags shown in My Breadlets (tagged Retired), so their Breadlets aren't lumped into Misc.
const RETIRED_IN_COLLECTION = ["Fall Bag", "Breadlet Goes Mining", "Breadlet Casino", "Refer a Friend"];
// The Breadlet whose outline repeats faintly behind each bag's heading in My Breadlets (one with an
// easy-to-spot shape, not one drawn on a full square). Bags not listed use their first Breadlet.
// When each bag came out (first added to the game), for My Breadlets' "Newest bags first" sort.
const BAG_ADDED: Record<string, string> = {
  "Bread Bag": "2026-09-30", "Space Bag": "2026-09-30", "Lost and Found Bag": "2026-09-30", "Food Bag": "2026-09-30",
  "Artifact Bag": "2026-09-30", "Combat Bag": "2026-09-30", "Inventions Bag": "2026-10-05", "Winter Bag": "2026-10-24",
  "Fall Bag": "2026-10-25", "YouTube Bag": "2026-11-05", "Candy Bag": "2026-11-14", "Toxic Bag": "2026-11-22",
  "Backyard Bag": "2026-11-25", "Breadlet Goes Mining": "2026-11-30", "Retro Pack": "2026-12-06", "Breadlet Casino": "2026-12-18", "Refer a Friend": "2026-12-19",
};
const PACK_SYMBOL: Record<string, string> = {
  "Inventions Bag": "Gears", "Space Bag": "Sun", "Lost and Found Bag": "Car Keys", "Food Bag": "Carrot",
  "Artifact Bag": "Timeglass", "Combat Bag": "Sword", "YouTube Bag": "Microphone", "Bread Bag": "Sour Dough",
  "Candy Bag": "Lollipop", "Toxic Bag": "Toxic Mushroom", "Winter Bag": "Snowman", "Backyard Bag": "Shovel",
  "Breadlet Goes Mining": "Pickaxe", "Fall Bag": "Fall Leaf", "Retro Pack": "Joystick", "Breadlet Casino": "Dice", "Refer a Friend": "Breadlet Logo",
};
const PACK_EXTRAS: Record<string, string[]> = {
  "Fall Bag": FIESTA_SHOP.filter((item) => !item.badge).map((item) => item.name),
  "Winter Bag": ["Gnome"],
};

// Tradable Breadlets that no bag or recipe gives (admin gifts and leaf shop prizes) still get a Bazaar booth.
const BOOTH_EXTRAS = ["Skeleton Pirate", "Festive Skeleton Pirate", ...LIMITED_SHOP_NAMES, ...FIESTA_SHOP.filter((item) => !item.badge).map((item) => item.name)];

type LeaderboardEntry = { key: string; rank: number; name: string; value: number; art: string; blook?: string; badges: string[]; own: boolean; sub?: string; profileName?: string };
function LeaderboardTab({ player, showBadge, openPlayerProfile }: { player: Player; showBadge: (badge: string) => void; openPlayerProfile: (username: string) => void | Promise<void> }) {
  const [board, setBoard] = useState<"players" | "garden" | "clans">("players");
  const [gardenRows, setGardenRows] = useState<{ rank: number; id: string; username: string; tokens: number; equippedBlook: string; badges: string[] }[]>([]);
  const [playerRows, setPlayerRows] = useState<{ rank: number; id: string; username: string; tokens: number; equippedBlook: string; badges: string[] }[]>([]);
  const [clanRows, setClanRows] = useState<{ id: string; name: string; treasury: number; members: number; profileBlook: string; thumbnailUrl: string }[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [response, clanResponse, gardenResponse] = await Promise.all([fetch("/api/rankings", { cache: "no-store" }), fetch("/api/clans?summary=1", { cache: "no-store" }).catch(() => null), fetch("/api/rankings?board=garden", { cache: "no-store" }).catch(() => null)]);
      const data = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(data)) {
        setError((data && data.error) || "The leaderboard could not load.");
        setStatus("error");
        return;
      }
      setPlayerRows(data);
      const gardenData = gardenResponse?.ok ? await gardenResponse.json().catch(() => null) : null;
      if (Array.isArray(gardenData)) setGardenRows(gardenData);
      const clanData = clanResponse?.ok ? await clanResponse.json().catch(() => null) : null;
      if (clanData && Array.isArray(clanData.clans)) {
        setClanRows(clanData.clans.map((clan: Record<string, unknown>) => ({
          id: String(clan.id),
          name: String(clan.name || "Clan"),
          treasury: Number(clan.treasury) || 0,
          members: Number(clan.member_count) || 1,
          profileBlook: typeof clan.profile_blook === "string" ? clan.profile_blook : "",
          thumbnailUrl: typeof clan.thumbnail_url === "string" ? clan.thumbnail_url : "",
        })).sort((a: { treasury: number }, b: { treasury: number }) => b.treasury - a.treasury).slice(0, 50));
      }
      setStatus("ready");
    } catch {
      setError("Could not reach the leaderboard. Check your connection.");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 120000);
    return () => window.clearInterval(timer);
  }, [load]);

  const entries: LeaderboardEntry[] = board !== "clans"
    ? (board === "garden" ? gardenRows : playerRows).map((row) => ({ key: row.id, rank: row.rank, name: row.username, value: row.tokens, art: "", blook: row.equippedBlook, badges: row.badges, own: row.id === player.id, profileName: row.username }))
    : clanRows.map((row, index) => ({ key: row.id, rank: index + 1, name: row.name, value: row.treasury, art: row.profileBlook ? "" : row.thumbnailUrl, blook: row.profileBlook, badges: [], own: false, sub: `${row.members} members` }));
  const podium = [entries[1], entries[0], entries[2]].filter(Boolean) as LeaderboardEntry[];
  // The podium's top 3, then the next 15.
  const rest = entries.slice(3, 18);
  const ordinal = (rank: number) => (rank === 1 ? "1st" : rank === 2 ? "2nd" : "3rd");
  const openEntry = (entry: LeaderboardEntry) => { if (entry.profileName) void openPlayerProfile(entry.profileName); };
  const valueLabel = board === "players" ? "Tokens" : board === "garden" ? "Garden Tokens" : "treasury";
  const valueArt = board === "garden" ? "/assets/garden/garden-token.svg" : "/assets/token.svg";

  return (
    <div className="leaderboard-page mx-auto w-full max-w-5xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="page-sign text-5xl font-black text-white">Leaderboard</h1>
        <button onClick={() => void load()} className="rounded-xl border-2 border-[#CC5500] bg-[#27251F] px-4 py-2 text-sm font-black text-white hover:bg-[#13120F]">Refresh</button>
      </div>
      <div className="leaderboard-tabs mt-4 flex gap-3">
        {(["players", "garden", "clans"] as const).map((item) => (
          <button key={item} type="button" aria-pressed={board === item} onClick={() => setBoard(item)} className="leaderboard-tab rounded-full border-2 px-5 py-2 text-sm font-black">{item === "players" ? "Most Tokens" : item === "garden" ? "Most Garden Tokens" : "Top Clans"}</button>
        ))}
      </div>
      {status === "error" && <p role="alert" className="mt-4 rounded-lg border border-[#CC5500] bg-[#27251F] px-3 py-2 text-sm text-white">{error}</p>}
      {status === "loading" && <p className="mt-6 font-bold">Loading rankings...</p>}
      {status === "ready" && !entries.length && <p className="mt-6 font-bold">Nobody is ranked yet.</p>}
      {podium.length > 0 && (
        <div className="leaderboard-podium mt-8 flex items-end justify-center gap-4">
          {podium.map((entry) => (
            <div key={entry.key} className={`leaderboard-podium-card flex flex-col items-center rounded-2xl border-2 p-5 text-center ${entry.rank === 1 ? "leaderboard-first" : ""}`}>
              <p className="text-lg font-black">{ordinal(entry.rank)}</p>
              <button type="button" disabled={!entry.profileName} onClick={() => openEntry(entry)} className="mt-2 max-w-full truncate text-2xl font-black disabled:cursor-default">{entry.name}</button>
              <div className="my-4 flex h-28 w-28 items-center justify-center">{entry.blook ? <BlookImg name={entry.blook} className="h-full w-full" /> : entry.art ? <img src={entry.art} alt="" className="h-full w-full object-contain" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}</div>
              <p className="flex items-center gap-2 text-xl font-black" title={valueLabel}><img src={valueArt} alt="" className="h-6 w-6" />{entry.value.toLocaleString()}</p>
              {entry.sub && <p className="text-xs font-bold opacity-80">{entry.sub}</p>}
            </div>
          ))}
        </div>
      )}
      <ol className="mt-6 space-y-3">
        {rest.map((entry) => (
          <li key={entry.key} className={`leaderboard-row flex items-center gap-4 rounded-2xl border-2 px-4 py-2 ${entry.own ? "leaderboard-row-own" : ""}`}>
            <span className="w-10 shrink-0 text-center text-lg font-black">{entry.rank}</span>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center">{entry.blook ? <BlookImg name={entry.blook} className="h-full w-full" /> : entry.art ? <img src={entry.art} alt="" className="h-full w-full object-contain" /> : <img src="/assets/breadlet-icon.svg" alt="" className="h-full w-full object-contain" />}</span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <button type="button" disabled={!entry.profileName} onClick={() => openEntry(entry)} className="truncate text-lg font-black hover:underline disabled:cursor-default disabled:no-underline">{entry.name}{entry.own ? " (you)" : ""}</button>
              {entry.sub && <span className="text-xs font-bold opacity-80">{entry.sub}</span>}
              {entry.badges.map((badge) => <button key={badge} type="button" onClick={() => showBadge(badge)} title={badge} className="h-5 w-5"><img src={badgeIconFor(badge)} alt={badge} className="h-5 w-5 object-contain" /></button>)}
            </div>
            <span className="flex shrink-0 items-center gap-1.5 text-lg font-black" title={valueLabel}><img src={valueArt} alt="" className="h-5 w-5" />{entry.value.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}// On the "Reset your password" screen: when an admin has given this device recovery access (from
// the player's profile), the player can choose a new password here without an email.
// "Forgot password?" extras: find which accounts were used on this device, or ask the admin for help
// (app/api/auth/recovery-help). The admin then sets a new password from the player's profile.
function AccountHelp({ username, onPick }: { username: string; onPick: (username: string) => void }) {
  const [open, setOpen] = useState<"" | "names" | "ask">("");
  const [accounts, setAccounts] = useState<string[] | null>(null);
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState({ ok: false, text: "" });
  const [busy, setBusy] = useState(false);
  const call = async (body: Record<string, string>) => {
    const response = await fetch("/api/auth/recovery-help", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = await response?.json().catch(() => ({})) || {};
    return { ok: Boolean(response?.ok), data };
  };
  const findNames = async () => {
    setOpen("names");
    setAccounts(null);
    const { data } = await call({ action: "accounts" });
    setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
  };
  const ask = async () => {
    if (username.trim().length < 3) { setMessage({ ok: false, text: "Type the account's username above first." }); return; }
    setBusy(true);
    const { ok, data } = await call({ action: "request", username: username.trim(), contact, note });
    setBusy(false);
    setMessage(ok ? { ok: true, text: "Sent! The admin will check it and set a new password for you. Ask in the Breadlet Discord to find out what it is." } : { ok: false, text: data.error || "That didn't send. Try again." });
  };
  return (
    <div className="account-help">
      <div className="account-help-buttons">
        <button type="button" aria-pressed={open === "names"} onClick={() => void (open === "names" ? setOpen("") : findNames())}>Forgot your username?</button>
        <button type="button" aria-pressed={open === "ask"} onClick={() => { setOpen(open === "ask" ? "" : "ask"); setMessage({ ok: false, text: "" }); }}>Ask an admin for help</button>
      </div>
      {open === "names" && (
        <div className="account-help-box">
          {accounts === null ? <p>Looking...</p> : accounts.length
            ? <><p>Accounts used on this device. Tap one to fill it in:</p><div className="account-help-names">{accounts.map((name) => <button key={name} type="button" onClick={() => { onPick(name); setOpen(""); }}>{name}</button>)}</div></>
            : <p>No accounts have logged in on this device yet. Try the device you usually play on.</p>}
        </div>
      )}
      {open === "ask" && (
        <div className="account-help-box">
          <p>Type the account&apos;s username above. The admin gets your request and can set a new password for you. It helps to send this from the device you usually play on.</p>
          <input value={contact} onChange={(event) => setContact(event.target.value)} maxLength={120} placeholder="Your Discord name (so we can tell you)" />
          <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={400} rows={2} placeholder="Anything that proves it's yours (best Breadlets, when you made it...)" />
          <button type="button" className="account-help-send" disabled={busy || message.ok} onClick={() => void ask()}>{busy ? "Sending..." : message.ok ? "Sent" : "Send request"}</button>
          {message.text && <p role="status" className={message.ok ? "is-good" : "is-bad"}>{message.text}</p>}
        </div>
      )}
    </div>
  );
}

function BadgeModal({ badge, close }: { badge: string; close: () => void }) {
  return (
    <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 text-center shadow-2xl">
        <img
          src={badgeIconFor(badge)}
          alt={badge}
          className="mx-auto h-24 w-24 object-contain drop-shadow-md"
        />
        <h2 className="mt-4 text-2xl font-black text-white">{badge}</h2>
        <p className="mt-3 text-sm leading-6 text-[#9cc8e8]">{badgeDescriptions[badge]}</p>
        <button
          onClick={close}
          className="mt-6 w-full rounded-2xl bg-[#39a8f5] px-4 py-3 font-black text-[#031426] hover:bg-[#73c8ff] shadow-md transition"
        >
          Close
        </button>
      </div>
    </div>
  );
}
function PromoTab({
  code,
  setCode,
  redeem,
}: {
  code: string;
  setCode: (value: string) => void;
  redeem: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="max-w-xl rounded-3xl border border-[#d49a4a]/25 bg-[#3a2415] p-8">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#ffe2a0]">
        Rewards
      </p>
      <h1 className="page-sign mt-2 text-4xl font-black">Promo Codes</h1>
      <p className="mt-4 leading-7 text-[#d7b88c]">
        Enter an active Breadlet code to claim its reward.
      </p>
      <form onSubmit={redeem} className="mt-7 flex flex-col gap-3 sm:flex-row">
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Enter promo code"
          className="min-w-0 flex-1 rounded-xl bg-[#24170f] px-4 py-3 text-white outline-none focus:border-[#eac477]"
        />
        <button className="rounded-xl bg-[#e9bd67] px-5 py-3 font-black text-[#29170c]">
          Redeem
        </button>
      </form>
      <p className="mt-4 text-xs text-[#b58d68]">
        Prototype code available: Breadlet2.0
      </p>
    </div>
  );
}
function ResourcesTab({ open }: { open: (tab: "promo" | "bank") => void }) {
  const resources = [
    { title: "Promo Codes", description: "Redeem a Breadlet code for its reward.", icon: <Percent size={22} />, tab: "promo" as const },
    { title: "Tokens Bank", description: "See a running total of your Tokens spending.", icon: <img src="/assets/piggy bank.svg" alt="" className="h-7 w-7 object-contain" />, tab: "bank" as const },
  ];
  return (
    <div className="resources-workspace mx-auto w-full max-w-5xl">
      <header className="mb-7">
        <p className="resources-eyebrow text-xs font-black uppercase tracking-[0.25em]">Breadlet library</p>
        <h1 className="page-sign mt-2 text-4xl font-black">Resources</h1>
        <p className="resources-description mt-3 max-w-2xl leading-7">Guides, account tools, and the artwork behind Breadlet, all in one place.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {resources.map((resource) => (
          <button key={resource.title} type="button" onClick={() => open(resource.tab)} className="resource-card group flex min-h-36 items-start gap-4 rounded-2xl border p-5 text-left shadow-lg shadow-[#031426]/10">
            <span className="resource-icon grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10">{resource.icon}</span>
            <span className="min-w-0 flex-1">
              <strong className="resource-title block text-lg font-black">{resource.title}</strong>
              <span className="resource-description mt-1 block text-sm leading-6">{resource.description}</span>
              <span className="resource-open mt-4 inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider">Open <span aria-hidden="true">→</span></span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function TokenBankTab({ isGuest }: { isGuest: boolean }) {
  const [bank, setBank] = useState<{ historicalEstimate: number; trackedSpent: number; totalSpent: number; bankBalance?: number } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!isGuest);

  useEffect(() => {
    if (isGuest) return;
    const controller = new AbortController();
    fetch("/api/token-bank", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Token Bank could not load.");
        setBank(result);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Token Bank could not load.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [isGuest]);

  return (
    <div className="resources-workspace mx-auto w-full max-w-3xl">
      <p className="resources-eyebrow text-xs font-black uppercase tracking-[0.25em]">Resources / Token Bank</p>
      <h1 className="page-sign mt-2 text-4xl font-black">Token Bank</h1>
      <section className="bank-card mt-6 overflow-hidden rounded-3xl border p-6 sm:p-9">
        <div className="bank-total-block text-center">
          <p className="text-xs font-black uppercase tracking-[0.2em]">Total Tokens spent</p>
          <p className="mt-2 text-4xl font-black tabular-nums sm:text-5xl">{loading ? "…" : isGuest ? "0" : bank?.totalSpent.toLocaleString() || "0"}</p>
          <p className="mt-1 text-sm font-bold">Tokens</p>
          <p className="mt-3 text-sm font-black">Shared bank balance: {loading ? "…" : (bank?.bankBalance || 0).toLocaleString()} Tokens</p>
        </div>
        <img src="/assets/piggy bank.svg" alt="Piggy bank" className="mx-auto mt-5 h-48 w-48 object-contain drop-shadow-xl sm:h-56 sm:w-56" />
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="bank-breakdown rounded-xl border p-4"><p className="text-xs font-bold uppercase tracking-wide">Estimated past spending</p><p className="mt-1 text-2xl font-black tabular-nums">{loading ? "…" : (bank?.historicalEstimate || 0).toLocaleString()}</p></div>
          <div className="bank-breakdown rounded-xl border p-4"><p className="text-xs font-bold uppercase tracking-wide">Tracked since update</p><p className="mt-1 text-2xl font-black tabular-nums">{loading ? "…" : (bank?.trackedSpent || 0).toLocaleString()}</p></div>
        </div>
        <p className="bank-note mt-4 text-center text-xs leading-5">{isGuest ? "Sign in to keep a persistent spending total." : error || "Past spending is estimated from recorded bag openings and clan contributions. Every future token balance decrease is tracked automatically."}</p>
      </section>
    </div>
  );
}

type BanAppeal = { id: string; username: string; banReason: string; banEvidence: string; message: string; status: "pending" | "approved" | "declined"; note: string; createdAt: string };

// Ban appeals sent from the login screen; accepting one unbans the player.
function BanAppealsPanel() {
  const [appeals, setAppeals] = useState<BanAppeal[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/admin/appeals", { cache: "no-store" }).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (response?.ok && Array.isArray(result)) { setAppeals(result); setError(""); } else setError(result?.error || "Could not load appeals.");
  }, []);
  useEffect(() => { void load(); }, [load]);
  const decide = async (appeal: BanAppeal, decision: "approve" | "deny") => {
    setBusyId(appeal.id);
    const response = await fetch("/api/admin/appeals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: appeal.id, decision, note: notes[appeal.id] || "" }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setBusyId("");
    if (!response?.ok) return setError(result?.error || "Could not save that decision.");
    void load();
  };
  const pending = appeals.filter((appeal) => appeal.status === "pending");
  const decided = appeals.filter((appeal) => appeal.status !== "pending").slice(0, 10);
  return (
    <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-black text-[#bde8ff]">⚖️ Ban Appeals {pending.length > 0 && <span className="ml-1 rounded-full bg-rose-500 px-2 py-0.5 text-sm">{pending.length}</span>}</h2>
        <button type="button" onClick={() => void load()} className="sidebar-dark-action rounded-lg px-4 py-2 text-sm font-bold">Refresh</button>
      </div>
      {error && <p className="mt-2 text-sm font-bold text-rose-200">{error}</p>}
      <div className="mt-3 space-y-3">
        {pending.map((appeal) => (
          <div key={appeal.id} className="rounded-xl bg-[#0c3b70] p-4">
            <p className="font-black">{appeal.username} <small className="font-bold opacity-60">· {new Date(appeal.createdAt).toLocaleString()}</small></p>
            {appeal.banReason && <p className="mt-1 text-xs font-bold opacity-75">Banned for: {appeal.banReason}</p>}
            {appeal.banEvidence && <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-black/30 p-3 text-sm">Flagged message: {appeal.banEvidence}</p>}
            <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-black/30 p-3 text-sm">{appeal.message}</p>
            <input value={notes[appeal.id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [appeal.id]: event.target.value.slice(0, 300) }))} placeholder="Note to the player (optional, shown if denied)" className="mt-2 w-full rounded-lg bg-[#103f75] px-3 py-2 text-sm outline-none" />
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busyId === appeal.id} onClick={() => void decide(appeal, "approve")} className="flex-1 rounded-lg bg-emerald-300 px-4 py-2 text-sm font-black text-emerald-950 disabled:opacity-50">Accept · unban</button>
              <button type="button" disabled={busyId === appeal.id} onClick={() => void decide(appeal, "deny")} className="flex-1 rounded-lg bg-rose-300 px-4 py-2 text-sm font-black text-rose-950 disabled:opacity-50">Deny</button>
            </div>
          </div>
        ))}
        {!pending.length && <p className="text-sm opacity-70">No appeals waiting.</p>}
      </div>
      {decided.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-black">Recent decisions</summary>
          <div className="mt-2 space-y-1">{decided.map((appeal) => <p key={appeal.id} className="text-sm">{appeal.status === "approved" ? "✅" : "❌"} <b>{appeal.username}</b>: {appeal.message.slice(0, 80)}{appeal.message.length > 80 ? "…" : ""}</p>)}</div>
        </details>
      )}
    </div>
  );
}

type AltAccount = { id: string; username: string; created_at: string; is_banned: boolean; tokens: number; staff: boolean };

// Accounts seen on the same device / network (see /api/admin/alts), with ban buttons.
function AltSuspectsPanel() {
  const [groups, setGroups] = useState<{ sameDevice: AltAccount[][]; sameNetwork: AltAccount[][] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch("/api/admin/alts", { cache: "no-store" }).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (response?.ok) { setGroups(result); setError(""); } else setError(result?.error || "Could not load suspected alts.");
  }, []);
  useEffect(() => { void load(); }, [load]);

  const ban = async (accounts: AltAccount[]) => {
    const targets = accounts.filter((account) => !account.is_banned && !account.staff);
    if (!targets.length) return;
    setBusy(true);
    for (const account of targets) {
      const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "ban", targetId: account.id, reason: "Suspected alt account", permanent: true }) }).catch(() => null);
      if (!response?.ok) setError((await response?.json().catch(() => null))?.error || `Could not ban ${account.username}.`);
    }
    setBusy(false);
    void load();
  };

  const renderGroup = (group: AltAccount[], index: number, strong: boolean) => (
    <div key={index} className="rounded-xl bg-[#0c3b70] p-3">
      <div className="flex flex-wrap items-center gap-2">
        {group.map((account, position) => (
          <span key={account.id} className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-bold ${account.is_banned ? "bg-rose-900/60 line-through opacity-70" : "bg-[#103f75]"}`}>
            {account.username}{position === 0 ? " (oldest)" : ""}{account.staff ? " ⭐" : ""}
            <small className="opacity-60">{new Date(account.created_at).toLocaleDateString()}</small>
            {!account.is_banned && !account.staff && <button type="button" disabled={busy} onClick={() => void ban([account])} className="rounded bg-rose-500 px-1.5 text-xs font-black disabled:opacity-40">Ban</button>}
          </span>
        ))}
        {strong && group.slice(1).some((account) => !account.is_banned && !account.staff) && (
          <button type="button" disabled={busy} onClick={() => void ban(group.slice(1))} className="dark-action-button !py-1 text-xs disabled:opacity-40">Ban all alts (keep oldest)</button>
        )}
      </div>
    </div>
  );

  return (
    <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-black text-[#bde8ff]">🕵️ Suspected Alts</h2>
        <button type="button" onClick={() => void load()} className="sidebar-dark-action rounded-lg px-4 py-2 text-sm font-bold">Refresh</button>
      </div>
      <p className="mt-1 text-sm opacity-80">Accounts sharing a device are banned automatically the next time one of them logs in or loads the game (unless a staff ⭐ account is in the group or their appeal was accepted). Same-network groups are never auto-banned, since they could be a school or family.</p>
      {error && <p className="mt-2 text-sm font-bold text-rose-200">{error}</p>}
      {groups && (
        <>
          <h3 className="mt-4 font-black">Same device <span className="text-sm font-bold opacity-70">· strong sign of alts</span></h3>
          <div className="mt-2 space-y-2">{groups.sameDevice.length ? groups.sameDevice.map((group, index) => renderGroup(group, index, true)) : <p className="text-sm opacity-70">None found.</p>}</div>
          <h3 className="mt-4 font-black">Same network <span className="text-sm font-bold opacity-70">· could just be a school or family, check before banning</span></h3>
          <div className="mt-2 space-y-2">{groups.sameNetwork.length ? groups.sameNetwork.map((group, index) => renderGroup(group, index, false)) : <p className="text-sm opacity-70">None found.</p>}</div>
        </>
      )}
    </div>
  );
}

// Most players online at once (see /api/online-record), next to how many are on right now.
function OnlineRecordPanel({ onlineNow }: { onlineNow: number }) {
  const [record, setRecord] = useState<{ record: number; at: string | null } | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/online-record", { cache: "no-store" }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.ok && data) { setRecord(data); setError(""); } else setError(data?.error || "Could not load the record.");
  }, []);
  // Reload when the online count changes, so a new record shows up while you watch.
  useEffect(() => { void load(); }, [load, onlineNow]);
  const best = Math.max(record?.record || 0, onlineNow);
  return (
    <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
      <h2 className="text-2xl font-black text-[#bde8ff]">🏆 Most Players Online</h2>
      <p className="mt-1 text-sm text-[#9cc8e8]">The record for the most players online at the same time.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#13120F] p-4">
          <p className="text-xs font-black uppercase tracking-widest opacity-70">Record</p>
          <p className="mt-1 text-4xl font-black text-[#ffcb73]">{best.toLocaleString()}</p>
          <p className="mt-1 text-sm font-bold opacity-80">{record?.at ? `Set ${new Date(record.at).toLocaleString()}` : "Not set yet"}</p>
        </div>
        <div className="rounded-2xl bg-[#13120F] p-4">
          <p className="text-xs font-black uppercase tracking-widest opacity-70">Online right now</p>
          <p className="mt-1 text-4xl font-black text-emerald-300">{onlineNow.toLocaleString()}</p>
          <p className="mt-1 text-sm font-bold opacity-80">{best > 0 ? `${Math.round((onlineNow / best) * 100)}% of the record` : ""}</p>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-bold text-rose-200">{error}</p>}
    </div>
  );
}

// Evil AI mode for everyone for a set time, plus a quick toggle for the admin's own account.
function EvilAiAdminPanel() {
  const [globalUntil, setGlobalUntil] = useState<string | null>(null);
  const [selfActive, setSelfActive] = useState(false);
  const [minutes, setMinutes] = useState("30");
  const [status, setStatus] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const load = useCallback(async () => {
    const response = await fetch("/api/chat/evil", { cache: "no-store" }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.ok && data) {
      setGlobalUntil(data.globalUntil);
      setSelfActive(Boolean(data.selfActive));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const post = async (body: Record<string, unknown>) => {
    const response = await fetch("/api/chat/evil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = await response?.json().catch(() => ({}));
    if (!response?.ok) return setStatus(data?.error || "Could not change evil AI mode.");
    setStatus("");
    if (body.scope === "global") setGlobalUntil(data.globalUntil);
    else setSelfActive(Boolean(data.active));
  };
  const remaining = globalUntil ? Math.max(0, Date.parse(globalUntil) - now) : 0;
  const globalOn = remaining > 0;
  return (
    <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
      <h2 className="text-2xl font-black text-[#bde8ff]">😈 Evil AI Mode</h2>
      <p className="mt-1 text-sm text-[#9cc8e8]">While it's on, Breadlet answers /ai questions rudely.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${globalOn ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/20 text-emerald-200"}`}>
          {globalOn ? `On for everyone · ${Math.floor(remaining / 60000)}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0")} left` : "Off for everyone"}
        </span>
        <label className="flex items-center gap-2 text-sm font-bold text-[#bde8ff]">
          <input value={minutes} onChange={(event) => setMinutes(event.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" aria-label="Minutes of evil AI mode for everyone" className="w-20 rounded-xl bg-[#0c3b70] px-3 py-2 text-white outline-none" />
          minutes
        </label>
        <button onClick={() => void post({ scope: "global", minutes: Number(minutes) })} disabled={!Number(minutes)} className="rounded-xl bg-rose-300 px-5 py-3 text-sm font-black text-rose-950 hover:bg-rose-200 disabled:opacity-50">{globalOn ? "Restart for everyone" : "Turn on for everyone"}</button>
        {globalOn && <button onClick={() => void post({ scope: "global", minutes: 0 })} className="rounded-xl bg-emerald-300 px-5 py-3 text-sm font-black text-emerald-950 hover:bg-emerald-200">Turn off for everyone</button>}
        <button onClick={() => void post({ scope: "player" })} className="rounded-xl border border-[#3d91cd] px-5 py-3 text-sm font-black text-[#bde8ff] hover:bg-[#18558f]">{selfActive ? "😇 Turn off for me" : "😈 Turn on for me (30m)"}</button>
      </div>
      {status && <p role="alert" className="mt-3 text-sm font-bold text-rose-200">{status}</p>}
      <p className="mt-3 text-xs text-[#9cc8e8]">To turn it on for one player, use the 😈 Evil AI button next to their name in chat.</p>
    </div>
  );
}

function AdminTab({
  player,
  onlineNow,
  grantReward,
  moderateAccount,
  announcement,
  setAnnouncement,
  publishAnnouncement,
  maintenanceModeActive,
  toggleMaintenance,
  grantGift,
}: {
  player: Player;
  onlineNow: number;
  grantReward: (targetId: string, reward: { operation?: "add" | "remove"; tokens?: number; candy?: number; blookName?: string; badge?: string; material?: string; materialAmount?: number }) => Promise<void>;
  moderateAccount: (action: "ban" | "unban" | "delete", payload: Record<string, unknown>) => Promise<boolean>;
  announcement: string;
  setAnnouncement: (value: string) => void;
  publishAnnouncement: () => void;
  maintenanceModeActive: boolean;
  toggleMaintenance: (next: boolean) => Promise<void>;
  grantGift: (gift: { title: string; message: string; tokens: number; materials: Record<string, number>; badges: string[]; blooks: string[] }) => void;
}) {
  const [tokenAmount, setTokenAmount] = useState("100");
  const [candyAmount, setCandyAmount] = useState("10");
  const [blookSearch, setBlookSearch] = useState("");
  const [banReason, setBanReason] = useState("");
  const [banDuration, setBanDuration] = useState("24");
  const [banPermanent, setBanPermanent] = useState(false);
  // Device and IP bans that go with an account ban (app/api/admin).
  const [banDevices, setBanDevices] = useState(true);
  const [banIps, setBanIps] = useState<"none" | "week" | "full">("week");
  // Optional Star Wars style ban screen (title + one crime per line), and the admin's own preview of it.
  const [crawlTitle, setCrawlTitle] = useState("");
  const [crawlCrimes, setCrawlCrimes] = useState("");
  const [crawlPreview, setCrawlPreview] = useState<BanScreen | null>(null);
  const crawlCrimeList = crawlCrimes.split("\n").map((line) => line.trim()).filter(Boolean);
  // Read when clicked or rendered, after the player list below exists.
  const crawlScreenNow = () => crawlCrimeList.length ? { title: crawlTitle.trim() || `The Fall of ${players.find((profile) => profile.id === targetId)?.username || "a player"}`, crimes: crawlCrimeList } : null;
  const [giftTitle, setGiftTitle] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [giftBlook, setGiftBlook] = useState("");
  const [giftBadge, setGiftBadge] = useState("");
  const [giftMaterial, setGiftMaterial] = useState("Gold");
  const [giftMaterialAmount, setGiftMaterialAmount] = useState("0");
  const [resourceMaterial, setResourceMaterial] = useState("Gold");
  const [resourceMaterialAmount, setResourceMaterialAmount] = useState("10");
  const [players, setPlayers] = useState<{ id: string; username: string; is_banned?: boolean; ban_reason?: string | null }[]>([]);
  const [targetId, setTargetId] = useState("");
  const [targetSearch, setTargetSearch] = useState("");

  useEffect(() => {
    fetch("/api/admin").then(async (response) => {
      if (!response.ok) return;
      const rows = await response.json();
      if (Array.isArray(rows)) {
        setPlayers(rows);
        setTargetId((current) => current || rows[0]?.id || "");
        setTargetSearch((current) => current || rows[0]?.username || "");
      }
    }).catch(() => undefined);
  }, []);

  const allBlooks = Array.from(new Set(
    [...liveCapsules, ...legacyCapsules].flatMap((capsule) => capsule.pool.map((reward) => reward.name))
      .concat(craftRecipes.map((recipe) => recipe.name), BOOTH_EXTRAS, BREAKING_BAD_NAMES),
  )).sort((left, right) => left.localeCompare(right));

  const filteredBlooks = allBlooks.filter((b) =>
    b.toLowerCase().includes(blookSearch.toLowerCase())
  );
  // Exact name first, then names starting with what you typed, then the rest (shortest first).
  const filteredPlayers = (() => {
    const typed = targetSearch.trim().toLowerCase();
    const rank = (name: string) => (name === typed ? 0 : name.startsWith(typed) ? 1 : 2);
    return players
      .filter((profile) => profile.username.toLowerCase().includes(typed))
      .sort((a, b) => rank(a.username.toLowerCase()) - rank(b.username.toLowerCase()) || a.username.length - b.username.length || a.username.localeCompare(b.username));
  })();

  return (
    <div className="max-w-6xl space-y-6">
      <AdminAbusePanel />
      <BanAppealsPanel />
      <AltSuspectsPanel />
      <div className="rounded-3xl border border-[#73c8ff]/50 bg-[#18558f] p-8 shadow-xl">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#bde8ff]">
          Developer & Operator Controls
        </p>
        <h1 className="page-sign mt-2 text-4xl font-black text-white">Admin Panel</h1>
        <p className="mt-3 leading-7 text-[#d9f3ff]">
          Select a real player, then manage resources, Breadlets, and badges through the server-side admin role.
        </p>
        <label className="mt-5 block max-w-md text-sm font-bold text-white">Find player account
            <input value={targetSearch} onChange={(event) => { const query = event.target.value; setTargetSearch(query); const exact = players.find((profile) => profile.username.toLowerCase() === query.trim().toLowerCase()); setTargetId(exact?.id || ""); }} placeholder="Type a username" className="mt-2 w-full rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2 text-white" />
            <select aria-label="Matching player accounts" value={targetId} onChange={(event) => { const id = event.target.value; setTargetId(id); setTargetSearch(players.find((profile) => profile.id === id)?.username || ""); }} className="mt-2 w-full rounded-xl border border-[#3d91cd] bg-[#bde8ff] px-3 py-2 text-[#062443]">
            {filteredPlayers.map((profile) => <option className="text-[#062443]" key={profile.id} value={profile.id}>{profile.username}</option>)}
          </select>
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className={`text-xs font-bold ${players.find((profile) => profile.id === targetId)?.is_banned ? "text-rose-200" : "text-emerald-200"}`}>{players.find((profile) => profile.id === targetId)?.is_banned ? `Banned · ${players.find((profile) => profile.id === targetId)?.ban_reason || "No reason recorded"}` : "Active account"}</span>
          <button disabled={!targetId || targetId === player.id} onClick={async () => {
            const selected = players.find((profile) => profile.id === targetId);
            if (!selected || !window.confirm(`Permanently delete ${selected.username}? Their username will become available again.`)) return;
            const deleted = await moderateAccount("delete", { targetId });
            if (deleted) setPlayers((current) => current.filter((profile) => profile.id !== targetId));
          }} className="rounded-lg border border-rose-300/40 px-3 py-2 text-xs font-black text-rose-100 disabled:opacity-40">Delete account</button>
          <button disabled={!targetId} onClick={async () => {
            const selected = players.find((profile) => profile.id === targetId);
            const username = selected && window.prompt(`New username for ${selected.username} (3-20 letters, numbers or underscores):`, selected.username)?.trim();
            if (!selected || !username || username === selected.username) return;
            const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "rename", targetId, username }) }).catch(() => null);
            const result = await response?.json().catch(() => null);
            if (!response?.ok) return window.alert(result?.error || "Could not rename that player.");
            setPlayers((current) => current.map((profile) => profile.id === targetId ? { ...profile, username: result.to } : profile));
            setTargetSearch(result.to);
            window.alert(`Renamed ${result.from} to ${result.to}. They'll get an Inbox message with their new login name.`);
          }} className="rounded-lg border border-[#bde8ff]/40 px-3 py-2 text-xs font-black text-[#bde8ff] disabled:opacity-40">Rename player</button>
        </div>
      </div>

      {/* Quick Grants & Exact Token Grant */}
      <section className="border-y-2 border-[#CC5500] py-5">
        <h2 className="flex items-center gap-2 text-xl font-bold"><img src="/assets/Candy.svg" alt="" className="h-8 w-8 object-contain" />Contest of Spooky Candy</h2>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-0 text-sm font-bold">Candy amount
            <input aria-label="Candy amount" value={candyAmount} onChange={(event) => setCandyAmount(event.target.value)} type="number" min="1" max="1000000" step="1" className="mt-2 block w-40 rounded-lg border border-[#CC5500] bg-[#ED7117] px-3 py-3" />
          </label>
          <button disabled={!targetId || !Number.isSafeInteger(Number(candyAmount)) || Number(candyAmount) < 1 || Number(candyAmount) > 1000000} onClick={() => void grantReward(targetId, { operation: "add", candy: Number(candyAmount) })} className="sidebar-dark-action rounded-lg px-4 py-3 font-bold disabled:opacity-40">Add Candy</button>
          <button disabled={!targetId || !Number.isSafeInteger(Number(candyAmount)) || Number(candyAmount) < 1 || Number(candyAmount) > 1000000} onClick={() => void grantReward(targetId, { operation: "remove", candy: Number(candyAmount) })} className="sidebar-dark-action rounded-lg px-4 py-3 font-bold disabled:opacity-40">Remove Candy</button>
        </div>
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
          <h2 className="text-xl font-black text-[#bde8ff] flex items-center gap-2">
            <img src="/assets/token.svg" alt="" className="h-6 w-6" /> Token Controls
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[100, 1000, 10000, 100000].map((amt) => (
              <div key={amt} className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#3d91cd]/50">
                <button onClick={() => grantReward(targetId, { operation: "add", tokens: amt })} className="bg-[#18558f] p-3 font-black text-[#ffe2a0] hover:bg-[#24649c]">+{amt.toLocaleString()}</button>
                <button onClick={() => grantReward(targetId, { operation: "remove", tokens: amt })} className="bg-rose-950/50 p-3 font-black text-rose-100 hover:bg-rose-900">-{amt.toLocaleString()}</button>
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-3">
            <input
              value={tokenAmount}
              onChange={(e) => setTokenAmount(e.target.value)}
              type="number"
              min="0"
              placeholder="Custom Tokens amount"
              className="min-w-0 flex-1 rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-4 py-3 text-white outline-none"
            />
            <button onClick={() => grantReward(targetId, { operation: "add", tokens: Number(tokenAmount) || 0 })} className="rounded-xl bg-[#39a8f5] px-4 py-3 font-black text-[#031426] hover:bg-[#73c8ff]">Add</button>
            <button onClick={() => grantReward(targetId, { operation: "remove", tokens: Number(tokenAmount) || 0 })} className="rounded-xl bg-rose-300 px-4 py-3 font-black text-rose-950 hover:bg-rose-200">Remove</button>
          </div>
        </div>

        {/* Global Announcement */}
        <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
          <h2 className="text-xl font-black text-[#bde8ff]">Global Announcement</h2>
          <p className="mt-1 text-sm text-[#9cc8e8]">Broadcast a message to all active players.</p>
          <div className="mt-4 flex flex-col gap-3">
            <input
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="Type system announcement..."
              className="w-full rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-4 py-3 text-white outline-none"
            />
            <button
              onClick={publishAnnouncement}
              className="rounded-xl bg-[#39a8f5] px-5 py-3 font-black text-[#031426] hover:bg-[#73c8ff]"
            >
              Publish Announcement
            </button>
          </div>
        </div>
      </div>

      {/* Grant Blooks with Visual Grid & Search */}
      <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-[#bde8ff]">Bread Controls</h2>
            <p className="mt-1 text-sm text-[#9cc8e8]">Add or remove one copy from the selected player.</p>
          </div>
          <input
            value={blookSearch}
            onChange={(e) => setBlookSearch(e.target.value)}
            placeholder="Search Bread..."
            className="w-56 rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2 text-sm text-white outline-none"
          />
        </div>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-h-96 overflow-y-auto pr-1">
          {filteredBlooks.map((name) => (
            <div key={name} className="group flex flex-col items-center justify-between rounded-2xl border border-[#3d91cd]/40 bg-[#18558f] p-3 text-center">
              <div className="flex h-16 w-16 items-center justify-center">
                <RewardArt name={name} art={artFor(name)} className="h-full w-full object-contain" />
              </div>
              <span className="mt-2 text-xs font-black text-[#bde8ff] truncate w-full">{name}</span>
              <div className="mt-2 grid w-full grid-cols-2 gap-1"><button onClick={() => grantReward(targetId, { operation: "add", blookName: name })} className="rounded-md bg-sky-300 py-1 text-[10px] font-black text-sky-950">Add</button><button onClick={() => grantReward(targetId, { operation: "remove", blookName: name })} className="rounded-md bg-rose-300 py-1 text-[10px] font-black text-rose-950">Remove</button></div>
            </div>
          ))}
        </div>
      </div>

      <OnlineRecordPanel onlineNow={onlineNow} />
      <EvilAiAdminPanel />

      {/* Maintenance Mode */}
      <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
        <h2 className="text-2xl font-black text-[#bde8ff]">Maintenance Mode</h2>
        <p className="mt-1 text-sm text-[#9cc8e8]">Blocks every player behind the maintenance screen until you turn it back off.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${maintenanceModeActive ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/20 text-emerald-200"}`}>{maintenanceModeActive ? "Maintenance is ON" : "Maintenance is OFF"}</span>
          <button
            onClick={() => void toggleMaintenance(!maintenanceModeActive)}
            className={`rounded-xl px-5 py-3 text-sm font-black transition ${maintenanceModeActive ? "bg-emerald-300 text-emerald-950 hover:bg-emerald-200" : "bg-rose-300 text-rose-950 hover:bg-rose-200"}`}
          >
            {maintenanceModeActive ? "Turn maintenance off" : "Turn maintenance on"}
          </button>
        </div>
      </div>

      {/* Grant Badges */}
      <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
        <h2 className="text-2xl font-black text-[#bde8ff]">Badge Controls</h2>
        <p className="mt-1 text-sm text-[#9cc8e8]">Add or remove badges from the selected player.</p>
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {grantableBadges.map((name) => ({ name, icon: badgeIconFor(name), desc: name === "Verified" ? `${badgeDescriptions[name]} (Unlocks Chat Image Upload)` : badgeDescriptions[name] })).map((b) => (
            <div key={b.name} className="flex items-center gap-3 rounded-2xl border border-[#3d91cd]/40 bg-[#18558f] p-4 text-left">
              <img src={b.icon} alt={b.name} className="h-12 w-12 object-contain" />
              <div className="min-w-0 flex-1">
                <p className="font-black text-[#bde8ff]">{b.name}</p>
                <p className="text-xs text-[#9cc8e8]">{b.desc}</p>
                <div className="mt-2 flex gap-2"><button onClick={() => grantReward(targetId, { operation: "add", badge: b.name })} className="rounded-md bg-sky-300 px-3 py-1 text-xs font-black text-sky-950">Add</button><button onClick={() => grantReward(targetId, { operation: "remove", badge: b.name })} className="rounded-md bg-rose-300 px-3 py-1 text-xs font-black text-rose-950">Remove</button></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
        <h2 className="text-2xl font-black text-[#bde8ff]">Material Controls</h2>
        <p className="mt-1 text-sm text-[#9cc8e8]">Add or remove crafting materials from the selected player.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <select value={resourceMaterial} onChange={(event) => setResourceMaterial(event.target.value)} className="rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-4 py-3 text-white">
            {materialNames.map((material) => <option key={material}>{material}</option>)}
          </select>
          <input value={resourceMaterialAmount} onChange={(event) => setResourceMaterialAmount(event.target.value)} type="number" min="1" className="min-w-0 flex-1 rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-4 py-3 text-white" />
          <button onClick={() => grantReward(targetId, { operation: "add", material: resourceMaterial, materialAmount: Number(resourceMaterialAmount) || 0 })} className="rounded-xl bg-sky-300 px-5 py-3 font-black text-sky-950">Add</button>
          <button onClick={() => grantReward(targetId, { operation: "remove", material: resourceMaterial, materialAmount: Number(resourceMaterialAmount) || 0 })} className="rounded-xl bg-rose-300 px-5 py-3 font-black text-rose-950">Remove</button>
        </div>
      </div>

      {/* Gift Composer & Moderation */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Gift Composer */}
        <div className="rounded-3xl border border-[#3d91cd] bg-[#103f75] p-6 shadow-md">
          <h2 className="text-xl font-black text-[#bde8ff]">Admin Gift Composer</h2>
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input value={giftTitle} onChange={(e) => setGiftTitle(e.target.value)} placeholder="Gift Title" className="rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2.5 text-sm text-white" />
              <input value={giftMessage} onChange={(e) => setGiftMessage(e.target.value)} placeholder="Gift Message" className="rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2.5 text-sm text-white" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={giftBlook} onChange={(e) => setGiftBlook(e.target.value)} placeholder="Bread Name" className="rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2.5 text-sm text-white" />
              <input value={giftBadge} onChange={(e) => setGiftBadge(e.target.value)} placeholder="Badge Name" className="rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2.5 text-sm text-white" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={giftMaterial} onChange={(e) => setGiftMaterial(e.target.value)} className="rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2.5 text-sm text-white">
                {materialNames.map((m) => <option key={m}>{m}</option>)}
              </select>
              <input value={giftMaterialAmount} onChange={(e) => setGiftMaterialAmount(e.target.value)} type="number" min="0" placeholder="Qty" className="rounded-xl border border-[#3d91cd] bg-[#0c3b70] px-3 py-2.5 text-sm text-white" />
            </div>
            <button
              onClick={() => grantGift({ title: giftTitle, message: giftMessage, tokens: Number(tokenAmount) || 0, blooks: giftBlook ? [giftBlook] : [], badges: giftBadge ? [giftBadge] : [], materials: { [giftMaterial]: Number(giftMaterialAmount) || 0 } })}
              className="w-full rounded-xl bg-[#39a8f5] px-4 py-3 font-black text-[#031426] hover:bg-[#73c8ff]"
            >
              Send Gift Package
            </button>
          </div>
        </div>

        {/* Moderation */}
        <div className="rounded-3xl border border-[#ef8b9d]/40 bg-[#421f45] p-6 shadow-md">
          <h2 className="text-xl font-black text-[#ffd6df]">Moderation & Bans</h2>
          <p className="mt-1 text-sm text-[#f2b9c7]">Ban the selected account. Its reason is shown when the player next logs in.</p>
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input disabled={banPermanent} value={banDuration} onChange={(e) => setBanDuration(e.target.value)} type="number" min="1" placeholder="Duration (Hours)" className="rounded-xl border border-[#b85a77] bg-[#351c3a] px-3 py-2.5 text-sm text-white disabled:opacity-40" />
              <input value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder="Reason" className="rounded-xl border border-[#b85a77] bg-[#351c3a] px-3 py-2.5 text-sm text-white" />
            </div>
            <label className="flex items-center gap-2 text-sm font-bold text-rose-100"><input type="checkbox" checked={banPermanent} onChange={(event) => setBanPermanent(event.target.checked)} className="h-4 w-4 accent-rose-400" />Permanent ban</label>
            <div className="space-y-2 rounded-xl border border-[#b85a77]/60 p-3">
              <p className="text-sm font-black text-[#ffd6df]">Device and IP ban</p>
              <p className="text-xs text-[#f2b9c7]">Blocks new accounts and logins from every device and network this player used. IP bans can hit other people on shared Wi-Fi (schools, families).</p>
              <label className="flex items-center gap-2 text-sm font-bold text-rose-100"><input type="checkbox" checked={banDevices} onChange={(event) => setBanDevices(event.target.checked)} className="h-4 w-4 accent-rose-400" />Ban their devices (for the whole ban)</label>
              <label className="flex items-center gap-2 text-sm font-bold text-rose-100">IP ban
                <select value={banIps} onChange={(event) => setBanIps(event.target.value as "none" | "week" | "full")} className="rounded-lg border border-[#b85a77] bg-[#351c3a] px-2 py-1 text-sm text-white">
                  <option value="none">No IP ban</option>
                  <option value="week">Up to 7 days</option>
                  <option value="full">For the whole ban</option>
                </select>
              </label>
            </div>
            <div className="space-y-2 rounded-xl border border-[#b85a77]/60 p-3">
              <p className="text-sm font-black text-[#ffd6df]">Star Wars ban screen (optional)</p>
              <p className="text-xs text-[#f2b9c7]">Fill in the crimes and the player sees a Star Wars style crawl instead of the normal ban message, on every account and device the ban covers.</p>
              <input value={crawlTitle} maxLength={80} onChange={(e) => setCrawlTitle(e.target.value)} placeholder={`Title (e.g. The Fall of ${players.find((profile) => profile.id === targetId)?.username || "Player"})`} className="w-full rounded-xl border border-[#b85a77] bg-[#351c3a] px-3 py-2.5 text-sm text-white" />
              <textarea value={crawlCrimes} onChange={(e) => setCrawlCrimes(e.target.value)} rows={4} placeholder={"Crimes, one per line\nMaking alt accounts\nScamming other players"} className="w-full resize-y rounded-xl border border-[#b85a77] bg-[#351c3a] px-3 py-2.5 text-sm text-white" />
              <button type="button" disabled={!crawlCrimeList.length} onClick={() => setCrawlPreview(crawlScreenNow())} className="w-full rounded-xl border border-[#ef8b9d] px-4 py-2 text-sm font-black text-[#ffd6df] hover:bg-[#ef8b9d]/15 disabled:opacity-40">Preview it on yourself</button>
            </div>
            {crawlPreview && <BanCrawl screen={crawlPreview} onClose={() => setCrawlPreview(null)} />}
            <button
              disabled={!targetId || !banReason.trim() || (!banPermanent && Number(banDuration) < 1)}
              onClick={async () => {
                const selected = players.find((profile) => profile.id === targetId);
                if (!selected || !window.confirm(`Ban ${selected.username}${banPermanent ? " permanently" : ` for ${banDuration} hours`}?`)) return;
                const banned = await moderateAccount("ban", { targetId, reason: banReason.trim(), permanent: banPermanent, durationHours: Number(banDuration), banScreen: crawlScreenNow(), deviceBan: banDevices, ipBan: banIps });
                if (banned) {
                  setPlayers((current) => current.map((profile) => profile.id === targetId ? { ...profile, is_banned: true, ban_reason: banReason.trim() } : profile));
                  setBanReason("");
                  setCrawlTitle("");
                  setCrawlCrimes("");
                }
              }}
              className="w-full rounded-xl bg-[#ef8b9d] px-4 py-3 font-black text-[#351c3a] hover:bg-[#ffb3c1] disabled:opacity-40"
            >
              Issue Ban Sanction
            </button>
          </div>
          <div className="mt-6 border-t border-[#ef8b9d]/30 pt-4">
            <h3 className="font-black text-[#ffd6df]">Banned players ({players.filter((profile) => profile.is_banned).length})</h3>
            <p className="mt-1 text-xs text-[#f2b9c7]">Unbanning ends the ban, lifts its device and network bans, and keeps the alt check from banning them again.</p>
            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
              {players.filter((profile) => profile.is_banned).map((profile) => (
                <div key={profile.id} className="flex items-center gap-3 rounded-xl bg-[#351c3a] p-3">
                  <div className="min-w-0 flex-1"><p className="truncate font-black">{profile.username}</p><p className="truncate text-xs text-[#f2b9c7]" title={profile.ban_reason || ""}>{profile.ban_reason || "No reason given"}</p></div>
                  <button type="button" onClick={async () => {
                    if (!window.confirm(`Unban ${profile.username}?`)) return;
                    if (await moderateAccount("unban", { targetId: profile.id })) setPlayers((current) => current.map((entry) => entry.id === profile.id ? { ...entry, is_banned: false, ban_reason: null } : entry));
                  }} className="rounded-lg bg-emerald-300 px-3 py-2 text-xs font-black text-emerald-950">Unban</button>
                </div>
              ))}
              {!players.some((profile) => profile.is_banned) && <p className="text-sm text-[#f2b9c7]">Nobody is banned.</p>}
            </div>
          </div>
          <NetworkBansPanel />
        </div>
      </div>
    </div>
  );
}
function ClanTab({
  player,
  setClan,
  savePlayer,
  isGuest,
}: {
  player: Player;
  setClan: (tag: string) => void;
  savePlayer: (player: Player) => void;
  isGuest: boolean;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [profileBlook, setProfileBlook] = useState("");
  const [blookSearch, setBlookSearch] = useState("");
  const [availableBlooks, setAvailableBlooks] = useState<{ name: string; rarity: string; artworkKey?: string }[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [createError, setCreateError] = useState("");
  const [clan, setClanState] = useState<ClanRecord | null>(null);
  const [membershipClanId, setMembershipClanId] = useState("");
  const [filter, setFilter] = useState("");
  const [dbClans, setDbClans] = useState<ClanRecord[]>([]);
  const [clanMembers, setClanMembers] = useState<ClanMemberRecord[]>([]);
  const [requests, setRequests] = useState<ClanJoinRequest[]>([]);
  const [myRequests, setMyRequests] = useState<{ id: string; clanId: string; status: string }[]>([]);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [renamedClan, setRenamedClan] = useState("");

  const toClanRecord = (entry: Record<string, unknown>): ClanRecord => ({
    id: typeof entry.id === "string" ? entry.id : undefined,
    name: typeof entry.name === "string" ? entry.name : "Clan",
    description: typeof entry.description === "string" ? entry.description : "",
    tags: Array.isArray(entry.tags) ? entry.tags.filter((tag): tag is string => typeof tag === "string") : [],
    members: Number(entry.member_count) || 1,
    treasury: Number(entry.treasury) || 0,
    thumbnailUrl: typeof entry.thumbnail_url === "string" ? entry.thumbnail_url : "",
    profileBlook: typeof entry.profile_blook === "string" ? entry.profile_blook : "",
    bannerData: typeof entry.banner_data === "string" ? entry.banner_data : "",
    ownerProfileId: typeof entry.owner_profile_id === "string" ? entry.owner_profile_id : undefined,
    ownerName: typeof entry.owner_name === "string" ? entry.owner_name : "",
    role: typeof entry.role === "string" ? entry.role : undefined,
    memberCapacity: Number(entry.member_capacity) || 25,
    nameChangeUnlocked: Boolean(entry.name_change_unlocked),
    bannerUnlocked: Boolean(entry.banner_unlocked),
    colorsUnlocked: Boolean(entry.colors_unlocked),
    theme: typeof entry.theme === "string" ? entry.theme : "breadlet",
    animatedProfiles: Boolean(entry.animated_profiles),
    fallTheme: Boolean(entry.fall_theme),
  });

  const loadClans = useCallback(async () => {
    try {
      const res = await fetch("/api/clans", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Clans could not be loaded.");
      if (!Array.isArray(data.clans)) throw new Error("The clan service returned an invalid list.");
      setAvailableBlooks(Array.isArray(data.blooks) ? data.blooks.filter((blook: Record<string, unknown>) =>
        typeof blook.name === "string" && typeof blook.rarity === "string",
      ).map((blook: Record<string, unknown>) => ({
        name: String(blook.name),
        rarity: String(blook.rarity),
        artworkKey: typeof blook.artwork_key === "string" ? blook.artwork_key : undefined,
      })) : []);
      const joinedClanId = String(data.membership?.clan_id || "");
      const list = data.clans.map((entry: Record<string, unknown>) => toClanRecord({
        ...entry,
        role: entry.id === joinedClanId ? data.membership?.role : undefined,
      }));
      setDbClans(list);
      setMembershipClanId(joinedClanId);
      setClanMembers(Array.isArray(data.members) ? data.members.map((member: Record<string, unknown>) => ({
        profileId: String(member.profileId || ""),
        username: String(member.username || "Player"),
        role: String(member.role || "member"),
        tokenContributions: Number(member.tokenContributions) || 0,
        equippedBlook: typeof member.equippedBlook === "string" ? member.equippedBlook : "",
      })) : []);
      setRequests(Array.isArray(data.requests) ? data.requests.map((request: Record<string, unknown>) => ({
        id: String(request.id),
        clanId: String(request.clan_id),
        username: String(request.username || "Player"),
        createdAt: String(request.created_at || ""),
      })) : []);
      setMyRequests(Array.isArray(data.myRequests) ? data.myRequests.map((request: Record<string, unknown>) => ({
        id: String(request.id),
        clanId: String(request.clan_id),
        status: String(request.status),
      })) : []);
      const myClan: ClanRecord | undefined = list.find((entry: ClanRecord) => entry.id === joinedClanId)
        || list.find((entry: ClanRecord) => Boolean(player.clanTag && entry.name.toUpperCase().startsWith(player.clanTag)));
      setClanState(myClan || null);
      if (myClan) setRenamedClan(myClan.name);
      setCreateError("");
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Clans could not be loaded.");
    }
  }, [player.clanTag]);

  useEffect(() => {
    loadClans();
  }, [loadClans]);

  const allClans = dbClans;

  const clans = allClans.filter((item) => !filter || item.tags.some((tag) => tag.toLowerCase().includes(filter.toLowerCase())) || item.name.toLowerCase().includes(filter.toLowerCase()));
  const clanBlookArt = (name: string) => artForBlook(name, availableBlooks.find((blook) => blook.name === name)?.artworkKey);
  const selectableBlooks = availableBlooks.filter((blook) => blook.name.toLowerCase().includes(blookSearch.trim().toLowerCase()));
  const isOwner = Boolean(clan?.id && player.id && clan.ownerProfileId === player.id);
  const pendingByClan = new Map(myRequests.filter((request) => request.status === "pending").map((request) => [request.clanId, request.id]));
  const themeNames: Record<string, string> = { breadlet: "Breadlet", ocean: "Ocean", sunset: "Sunset", forest: "Forest", royal: "Royal", ember: "Ember", fall: "Fall 🍂" };

  const handleCreateClan = async () => {
    setCreateError("");
    if (!name.trim() || tags.length > 3) return;
    if (!availableBlooks.some((blook) => blook.name === profileBlook)) {
      setCreateError("Choose a Blook for your clan profile.");
      return;
    }
    if (!isGuest && player.tokens < 5000) {
      setCreateError("Creating a clan requires 5,000 Tokens.");
      return;
    }
    if (isGuest) {
      setClanState({
        name, description, tags, members: 1, treasury: 0, profileBlook,
        memberCapacity: 25, nameChangeUnlocked: false, bannerUnlocked: false,
        colorsUnlocked: false, theme: "breadlet", animatedProfiles: false,
      });
      setClanMembers([{ profileId: "guest", username: player.username, role: "leader", tokenContributions: 0, equippedBlook: player.equipped }]);
      setClan(name.slice(0, 5));
      setShowCreate(false);
      return;
    }
    try {
      const res = await fetch("/api/clans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description: description.trim(), tags, profileBlook }),
      });
      if (res.ok) {
        const data = await res.json();
        savePlayer({ ...player, tokens: player.tokens - 5000 });
        if (data.clan && typeof data.clan === "object") {
          setClanState(toClanRecord(data.clan));
        } else {
          throw new Error("The clan service returned an invalid clan.");
        }
        setClan(name.slice(0, 5));
        setShowCreate(false);
        loadClans();
        return;
      }
      const data = await res.json().catch(() => ({}));
      setCreateError(data.error || "The clan could not be created.");
      return;
    } catch {
      setCreateError("The clan server could not be reached. Try again.");
      return;
    }
  };

  const handleRequestClan = async (targetClan: ClanRecord) => {
    if (!targetClan.id || isGuest) return;
    if (membershipClanId) {
      setCreateError("Leave your current clan before requesting to join another.");
      return;
    }
    setCreateError("");
    try {
      const response = await fetch("/api/clans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", clanId: targetClan.id }),
      });
      const result = await response.json();
      if (!response.ok) {
        setCreateError(result.error || "The clan could not be joined.");
        return;
      }
      await loadClans();
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "The clan server could not be reached.");
    }
  };

  const reviewRequest = async (requestId: string, decision: "approved" | "declined") => {
    if (!clan?.id) return;
    const response = await fetch("/api/clans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "review_request", requestId, decision }),
    });
    const result = await response.json();
    if (!response.ok) {
      setCreateError(result.error || "The clan request could not be reviewed.");
      return;
    }
    if (decision === "approved") setClan(String(clan.name.slice(0, 5).toUpperCase()));
    await loadClans();
  };

  const upgradeClan = async (feature: string, value?: string) => {
    if (!clan?.id) return;
    const response = await fetch("/api/clans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upgrade", clanId: clan.id, feature, value }),
    });
    const result = await response.json();
    if (!response.ok) {
      setCreateError(result.error || "The clan upgrade could not be purchased.");
      return;
    }
    const updated = toClanRecord(result.clan);
    setClanState(updated);
    setDbClans((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
    setRenamedClan(updated.name);
  };

  const uploadClanBanner = async (file: File) => {
    if (!clan?.id) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setCreateError("Choose a PNG, JPEG, or WebP banner.");
      return;
    }
    if (file.size > 10_000_000) {
      setCreateError("Choose a source image smaller than 10 MB.");
      return;
    }
    try {
      const sourceUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("The banner image could not be read."));
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("The banner image could not be read."));
        reader.readAsDataURL(file);
      });
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const loadedImage = new Image();
        loadedImage.onerror = () => reject(new Error("The banner image could not be decoded."));
        loadedImage.onload = () => resolve(loadedImage);
        loadedImage.src = sourceUrl;
      });
      const scale = Math.min(1, 1800 / image.naturalWidth, 560 / image.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Your browser could not prepare the banner image.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.82);
      if (data.length > 1_400_000) throw new Error("The optimized banner is still over 1 MB. Choose a smaller image.");
      const response = await fetch("/api/clans/banner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clanId: clan.id, data }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The banner could not be uploaded.");
      const updated = { ...clan, bannerData: data };
      setClanState(updated);
      setDbClans((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "The banner could not be uploaded.");
    }
  };

  const renameClan = async () => {
    const trimmedName = renamedClan.trim();
    if (trimmedName === clan?.name) return;
    await upgradeClan("rename", trimmedName);
    if (trimmedName.length >= 2 && trimmedName.length <= 30) setClan(trimmedName.slice(0, 5).toUpperCase());
  };

  const handleDonate = async () => {
    if ((!isGuest && player.tokens < 100) || !clan) return;
    if (isGuest) {
      setClanState({ ...clan, treasury: clan.treasury + 100 });
      return;
    }
    if (clan.id) {
      try {
        const res = await fetch("/api/clans", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clanId: clan.id, amount: 100 }),
        });
        if (res.ok) {
          const data = await res.json();
          savePlayer({ ...player, tokens: player.tokens - 100 });
          setClanState({ ...clan, treasury: data.treasury });
          void loadClans();
          return;
        }
        setCreateError((await res.json().catch(() => ({}))).error || "Donation failed.");
        return;
      } catch {
        setCreateError("Could not reach the clan server.");
        return;
      }
    }
    setCreateError("Your clan could not be loaded. Refresh and retry.");
  };

  const handleLeaveClan = async () => {
    if (!clan?.id || isGuest) return;
    const response = await fetch("/api/clans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "leave", clanId: clan.id }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setCreateError(result.error || "The clan could not be left.");
      return;
    }
    setClanState(null);
    setClanMembers([]);
    setMembershipClanId("");
    setClan("");
    await loadClans();
  };

  // Leader only: split the clan bank between every member and delete the clan.
  const handleDisbandClan = async () => {
    if (!clan?.id || !isOwner || isGuest) return;
    const memberTotal = Math.max(1, clanMembers.length || clan.members || 1);
    const share = Math.floor(clan.treasury / memberTotal);
    if (!window.confirm(`Disband ${clan.name}? This deletes the clan for everyone. The ${clan.treasury.toLocaleString()} Tokens in the clan bank are split between all ${memberTotal} member${memberTotal === 1 ? "" : "s"} (about ${share.toLocaleString()} each).`)) return;
    if (window.prompt(`Type the clan name (${clan.name}) to disband it.`)?.trim().toLowerCase() !== clan.name.trim().toLowerCase()) return;
    const response = await fetch("/api/clans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disband", clanId: clan.id }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setCreateError(result.error || "The clan could not be disbanded.");
      return;
    }
    savePlayer({ ...player, tokens: player.tokens + (Number(result.share) || 0) + (Number(result.leftover) || 0) });
    setClanState(null);
    setClanMembers([]);
    setMembershipClanId("");
    setClan("");
    await loadClans();
    window.alert(`${result.name || "Your clan"} was disbanded. You got ${((Number(result.share) || 0) + (Number(result.leftover) || 0)).toLocaleString()} Tokens from the clan bank.`);
  };

  const kickClanMember = async (member: ClanMemberRecord) => {
    if (!clan?.id || !isOwner || !member.profileId || member.profileId === player.id) return;
    if (!window.confirm(`Kick ${member.username} from ${clan.name}?`)) return;
    const response = await fetch("/api/clans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "kick", clanId: clan.id, targetProfileId: member.profileId }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setCreateError(result.error || "That member could not be kicked.");
      return;
    }
    await loadClans();
  };

  const upgradeOptions = [
    { feature: "rename_unlock", title: "Custom clan name", detail: "Unlock the ability to rename your clan.", price: 5000, owned: clan?.nameChangeUnlocked || false },
    { feature: "banner_unlock", title: "Clan banner", detail: "Upload a wide banner visible to every clan member.", price: 10000, owned: clan?.bannerUnlocked || false },
    { feature: "colors_unlock", title: "Clan colors", detail: "Unlock six curated color themes for your clan profile.", price: 15000, owned: clan?.colorsUnlocked || false },
    { feature: "member_capacity", title: "More members", detail: "Add 5 places, up to 100 clan members.", price: 20000, owned: (clan?.memberCapacity || 25) >= 100, level: clan ? `${clan.memberCapacity}/100` : "" },
    { feature: "animated_profiles", title: "Animated profile", detail: "Add a subtle animated finish to your clan profile.", price: 30000, owned: clan?.animatedProfiles || false },
  ];
  const themeOptions = [...(clan?.colorsUnlocked ? ["breadlet", "ocean", "sunset", "forest", "royal", "ember"] : ["breadlet"]), ...(clan?.fallTheme ? ["fall"] : [])];

  return (
    <div className="clan-workspace space-y-6">
      {createError && <div role="alert" className="clan-error fixed bottom-5 left-1/2 z-[10001] flex w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm font-bold shadow-2xl"><span>{createError}</span><button type="button" onClick={() => setCreateError("")} aria-label="Dismiss clan error">×</button></div>}
      {clan ? (
        <div className="clan-header">
          <div className="clan-identity">
            <span className={`clan-emblem ${clan.profileBlook ? "clan-emblem-blook" : ""}`}>
              {clan.profileBlook
                ? <img src={clanBlookArt(clan.profileBlook)} alt={`${clan.profileBlook} clan profile`} className="clan-profile-blook" />
                : clan.thumbnailUrl ? <img src={clan.thumbnailUrl} alt="" /> : <span aria-hidden="true">{clan.name.slice(0, 1).toUpperCase()}</span>}
            </span>
            <div className="min-w-0">
              <h1 className="clan-name">{clan.name}</h1>
              <div className="clan-header-stats">
                <span className="clan-meta"><Users size={16} />{clan.members}/{clan.memberCapacity} members</span>
                <span className="clan-meta"><Wallet size={16} />{clan.treasury.toLocaleString()} tokens</span>
              </div>
            </div>
          </div>
          <div className="clan-actions">
            <button type="button" onClick={() => setDiscoverOpen((open) => !open)} className="clan-action clan-action-discover"><Search size={18} />{discoverOpen ? "Hide discovery" : "Discover"}</button>
            <button type="button" onClick={handleDonate} className="clan-action clan-action-deposit"><Wallet size={18} />Deposit 100</button>
            {isOwner && <button type="button" onClick={() => setUpgradesOpen(true)} className="clan-action clan-action-upgrades"><Sparkles size={18} />Upgrades</button>}
            {!isGuest && <button type="button" onClick={() => void handleLeaveClan()} className="clan-action clan-action-leave"><LogOut size={18} />Leave</button>}
            {isOwner && !isGuest && <button type="button" onClick={() => void handleDisbandClan()} className="clan-action clan-action-leave clan-action-disband"><Trash2 size={18} />Disband</button>}
            {!membershipClanId && <button type="button" aria-label="Create a clan" onClick={() => setShowCreate(true)} className="clan-action clan-action-discover"><Users size={18} />Create</button>}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="clan-eyebrow text-xs font-black uppercase tracking-[0.2em]">Breadlet communities</p><h1 className="page-sign mt-1 text-4xl font-black">Clans</h1></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setDiscoverOpen((open) => !open)} className="clan-primary-button flex items-center gap-2 rounded-xl px-4 py-3 font-black"><Search size={18} />{discoverOpen ? "Hide discovery" : "Discover clans"}</button>
            <button type="button" aria-label="Create a clan" onClick={() => setShowCreate(true)} className="clan-secondary-button flex items-center gap-2 rounded-xl px-4 py-3 font-black"><Users size={19} />Create Clan</button>
          </div>
        </div>
      )}

      {showCreate && <div className="modal-layer fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/75 px-5 py-6 backdrop-blur-sm">
        <div className="clan-panel w-full max-w-2xl rounded-3xl border p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-black">Create a clan · {isGuest ? "FREE" : "5,000 Tokens"}</h2>
            <button type="button" onClick={() => setShowCreate(false)} className="clan-text-muted">Close</button>
          </div>
          <label className="clan-text-muted mt-4 block text-sm font-bold" htmlFor="clan-profile-blook-search">Choose any Blook as your clan profile</label>
          <input
            id="clan-profile-blook-search"
            value={blookSearch}
            onChange={(event) => setBlookSearch(event.target.value)}
            placeholder="Search Blooks"
            className="clan-input mt-2 w-full rounded-xl border px-3 py-3"
          />
          {availableBlooks.length ? <div className="clan-blook-picker mt-3 grid max-h-64 grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-4">
            {selectableBlooks.map((blook) => <button
              key={blook.name}
              type="button"
              aria-pressed={profileBlook === blook.name}
              onClick={() => setProfileBlook(blook.name)}
              className={`clan-blook-choice flex min-w-0 flex-col items-center rounded-xl border p-2 text-center ${profileBlook === blook.name ? "clan-blook-choice-selected" : ""}`}
            >
              <img src={artForBlook(blook.name, blook.artworkKey)} alt="" className="h-14 w-14 object-contain" />
              <span className="mt-1 w-full truncate text-xs font-black">{blook.name}</span>
              <span className="clan-text-muted text-[10px]">{blook.rarity}</span>
            </button>)}
            {!selectableBlooks.length && <p className="clan-text-muted col-span-full py-6 text-center text-sm">No Blooks match that search.</p>}
          </div> : <p className="clan-text-muted mt-3 rounded-xl border border-white/10 p-4 text-sm">Loading the Blook collection…</p>}
          <div className="mt-4 grid gap-3">
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Clan name" className="clan-input rounded-xl border px-3 py-3" />
            <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Description" className="clan-input rounded-xl border px-3 py-3" />
            <input value={tags.join(", ")} onChange={(event) => setTags(event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 3))} placeholder="Up to 3 tags" className="clan-input rounded-xl border px-3 py-3" />
          </div>
          <button type="button" disabled={!profileBlook || !availableBlooks.some((blook) => blook.name === profileBlook)} onClick={handleCreateClan} className="clan-primary-button mt-4 w-full rounded-xl px-4 py-3 font-black disabled:cursor-not-allowed disabled:opacity-45">Create clan</button>
        </div>
      </div>}

      {clan && (
        <section className={`clan-profile clan-theme-${clan.theme} ${clan.animatedProfiles ? "clan-profile-animated" : ""}`}>
          {clan.bannerData && <img src={clan.bannerData} alt={`${clan.name} clan banner`} className="clan-banner" />}
          <div className="clan-profile-content">
            {clan.description && <p className="clan-text-muted mb-3">{clan.description}</p>}
            {clan.tags.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{clan.tags.map((tag) => <span key={tag} className="clan-tag rounded-full px-3 py-1 text-xs font-bold">#{tag}</span>)}</div>}
            <div className="clan-members-heading"><div><p className="clan-eyebrow text-xs font-black uppercase tracking-widest">The community</p><h2 className="mt-1 text-2xl font-black">Clan members</h2></div><span>{(clanMembers.length || clan.members).toLocaleString()} {(clanMembers.length || clan.members) === 1 ? "player" : "players"}</span></div>
            <div className="clan-member-grid">
              {clanMembers.map((member) => (
                <article key={member.profileId || member.username} className="clan-member-card">
                  <span className="clan-member-avatar">
                    {member.equippedBlook ? <img src={clanBlookArt(member.equippedBlook)} alt="" className="h-12 w-12 object-contain" /> : <span aria-hidden="true">{member.username.slice(0, 1).toUpperCase()}</span>}
                  </span>
                  <div className="clan-member-copy">
                    <span className="clan-member-contribution">Contributed ({member.tokenContributions.toLocaleString()})</span>
                    <strong>{member.username}</strong>
                    <span className="clan-member-role">{member.role === "leader" ? <><Crown size={14} /> Leader</> : member.role === "admin" ? "Admin" : "Member"}</span>
                  </div>
                  {isOwner && member.profileId !== player.id && <button
                    type="button"
                    onClick={() => void kickClanMember(member)}
                    aria-label={`Kick ${member.username} from clan`}
                    className="clan-secondary-button inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-black"
                  ><UserMinus size={14} />Kick</button>}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {isOwner && clan && (
        <>
          <section className="clan-panel rounded-3xl border p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="clan-eyebrow text-xs font-black uppercase tracking-widest">Owner controls</p><h2 className="mt-1 text-2xl font-black">Clan requests</h2></div><span className="clan-text-muted text-sm">{requests.length} waiting</span></div>
            {requests.length ? <div className="mt-4 divide-y divide-white/10">{requests.filter((request) => request.clanId === clan.id).map((request) => <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><strong>{request.username}</strong><p className="clan-text-muted text-xs">Requested {new Date(request.createdAt).toLocaleDateString()}</p></div><div className="flex gap-2"><button type="button" onClick={() => void reviewRequest(request.id, "approved")} className="clan-primary-button rounded-lg px-3 py-2 text-sm font-black">Approve</button><button type="button" onClick={() => void reviewRequest(request.id, "declined")} className="clan-secondary-button rounded-lg px-3 py-2 text-sm font-black">Decline</button></div></div>)}</div> : <p className="clan-text-muted mt-4 text-sm">No join requests right now.</p>}
          </section>

          {upgradesOpen && <div className="modal-layer fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/75 px-5 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Clan upgrades" onClick={() => setUpgradesOpen(false)}>
          <section id="clan-upgrades" onClick={(event) => event.stopPropagation()} className="clan-panel my-auto max-h-[calc(100vh-3rem)] w-full max-w-3xl overflow-y-auto rounded-3xl border p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="clan-eyebrow text-xs font-black uppercase tracking-widest">Chapter 2</p><h2 className="mt-1 text-2xl font-black">Clan upgrades</h2><p className="clan-text-muted mt-1 text-sm">Owners spend the shared treasury to unlock clan features.</p></div><div className="flex items-center gap-3"><span className="clan-treasury rounded-full px-3 py-1.5 text-sm font-black">{clan.treasury.toLocaleString()} tokens</span><button type="button" onClick={() => setUpgradesOpen(false)} className="clan-text-muted font-black">Close</button></div></div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {upgradeOptions.map((upgrade) => <article key={upgrade.feature} className="clan-upgrade-card rounded-2xl border p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-black">{upgrade.title}{upgrade.level ? <span className="clan-eyebrow ml-2 text-xs">{upgrade.level}</span> : null}</h3><p className="clan-text-muted mt-1 text-sm leading-5">{upgrade.detail}</p></div>{upgrade.owned && <span className="clan-owned-badge rounded-full px-2.5 py-1 text-[10px] font-black uppercase">Unlocked</span>}</div><button type="button" disabled={isGuest || upgrade.owned || clan.treasury < upgrade.price} onClick={() => void upgradeClan(upgrade.feature)} className="clan-upgrade-button mt-4 w-full rounded-lg px-3 py-2.5 text-sm font-black disabled:cursor-not-allowed disabled:opacity-45">{upgrade.owned ? "Purchased" : `Unlock · ${upgrade.price.toLocaleString()} Tokens`}</button></article>)}
            </div>
            {clan.nameChangeUnlocked && <div className="mt-5 flex flex-col gap-2 sm:flex-row"><input aria-label="New clan name" value={renamedClan} onChange={(event) => setRenamedClan(event.target.value)} maxLength={30} className="clan-input min-w-0 flex-1 rounded-xl border px-3 py-2.5" /><button type="button" onClick={() => void renameClan()} disabled={renamedClan.trim().length < 2 || renamedClan.trim() === clan.name} className="clan-primary-button rounded-xl px-4 py-2.5 font-black disabled:opacity-45">Save clan name</button></div>}
            {(clan.colorsUnlocked || clan.fallTheme) && <div className="mt-5"><label htmlFor="clan-theme" className="clan-text-muted mb-2 block text-sm font-bold">Clan color theme</label><select id="clan-theme" value={clan.theme} onChange={(event) => void upgradeClan("theme", event.target.value)} className="clan-input rounded-xl border px-4 py-3">{themeOptions.map((theme) => <option key={theme} value={theme}>{themeNames[theme]}</option>)}</select></div>}
            {clan.bannerUnlocked && <div className="mt-5"><label className="clan-text-muted mb-2 block text-sm font-bold">Clan banner · wide image visible to all members</label><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadClanBanner(file); event.currentTarget.value = ""; }} className="clan-input block max-w-full text-sm" /></div>}
          </section>
          </div>}
        </>
      )}

      {!clan && <section className="clan-panel rounded-3xl border p-6 text-center"><h2 className="text-2xl font-black">Find your people</h2><p className="clan-text-muted mt-2">Discover clans, browse their banners and themes, and request to join.</p><button type="button" onClick={() => setDiscoverOpen(true)} className="clan-primary-button mt-4 rounded-xl px-5 py-3 font-black"><Search className="mr-2 inline" size={18} />Discover clans</button></section>}

      {discoverOpen && <section className="clan-discover">
        <div className="clan-discover-head"><h2 className="page-sign text-4xl font-black">Discover Clans</h2></div>
        <label className="clan-discover-search"><Search size={20} aria-hidden="true" /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search clans..." aria-label="Search clans" /></label>
        <div className="clan-discover-grid">{clans.length ? clans.map((item) => {
          const pending = pendingByClan.has(item.id || "");
          const full = item.members >= item.memberCapacity;
          const ownClan = membershipClanId === item.id;
          const theme = item.colorsUnlocked || item.theme === "fall" ? item.theme : "breadlet";
          const canRequest = !(isGuest || ownClan || pending || full || Boolean(membershipClanId));
          const status = ownClan ? "Your clan" : pending ? "Request pending" : full ? "Clan full" : membershipClanId ? "" : isGuest ? "Sign in to join" : "Request to join";
          return <article key={item.id || item.name} className={`clan-discover-card clan-theme-${theme} ${item.animatedProfiles ? "clan-profile-animated" : ""}`}>
            <span className="clan-discover-art">
              {item.profileBlook ? <img src={clanBlookArt(item.profileBlook)} alt={`${item.profileBlook} clan profile`} /> : item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" /> : <Users size={44} aria-hidden="true" />}
            </span>
            <div className="clan-discover-info">
              <h3>{item.name}</h3>
              {item.ownerName && <p><Crown size={16} aria-hidden="true" />Owned by {item.ownerName}</p>}
              <p><Users size={16} aria-hidden="true" />{item.members}/{item.memberCapacity} members</p>
              <p><img src="/assets/token.svg" alt="" aria-hidden="true" />{item.treasury.toLocaleString()}</p>
              <p className="clan-discover-description" title={item.description}>{item.description || "A Breadlet community."}</p>
              {status && <button type="button" disabled={!canRequest} onClick={() => void handleRequestClan(item)} className="clan-discover-join">{status}</button>}
            </div>
          </article>;
        }) : <p className="clan-text-muted col-span-full py-10 text-center">No clans match that search.</p>}</div>
      </section>}
    </div>
  );
}
function CraftingTab({
  player,
  salvage,
  massDismantle,
  craft,
  isGuest,
}: {
  player: Player;
  salvage: (name: string) => void;
  massDismantle: (quantities: Record<string, number>) => Promise<boolean>;
  craft: (material: string) => void;
  isGuest: boolean;
}) {
  const [search, setSearch] = useState("");
  const [showRecycleStation, setShowRecycleStation] = useState(false);
  const [massRecycleOpen, setMassRecycleOpen] = useState(false);
  const [recycleQuantities, setRecycleQuantities] = useState<Record<string, number>>({});
  const ownedCounts = player.inventory.reduce<Record<string, number>>((counts, name) => ({ ...counts, [name]: (counts[name] || 0) + 1 }), {});
  const recyclable = Object.entries(ownedCounts).filter(([, count]) => count > 1);
  const recycleTotals = recyclable.reduce<Record<string, number>>((totals, [name]) => {
    bundleEntries(dismantleBundleFor(name, rarityFor(name))).forEach(([material, amount]) => { totals[material] = (totals[material] || 0) + amount * (recycleQuantities[name] || 0); });
    return totals;
  }, {});
  const recycleCount = Object.values(recycleQuantities).reduce((sum, value) => sum + value, 0);
  const unique = player.inventory.filter(
    (name, index, items) => items.indexOf(name) === index,
  ).filter((name) => name.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="crafting-workspace">
      <div className="crafting-page-heading">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#bde8ff]">Forge and recycle</p>
          <h1 className="page-sign mt-1 text-4xl font-black">Crafting</h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={() => { setRecycleQuantities({}); setMassRecycleOpen(true); }} disabled={!recyclable.length} className="crafting-dark-button rounded-xl px-4 py-3 text-sm font-black disabled:opacity-50">
            Mass recycle
          </button>
          <button type="button" onClick={() => setShowRecycleStation(true)} className="crafting-dark-button rounded-xl px-4 py-3 text-sm font-black">
            Open Recycle Station
          </button>
        </div>
      </div>
      <div className="crafting-workbench mt-5 grid gap-5">
        <div className="crafting-assembly-panel">
          <h2 className="text-2xl font-black">Craftable Breadlets</h2>
          <div className="crafting-recipe-grid mt-5 grid gap-3 sm:grid-cols-2">
            {craftRecipes.map((recipe) => { const missing = bundleEntries(recipe.ingredients).reduce((sum, [material, amount]) => sum + Math.max(0, amount - (player.materials[material] || 0)), 0); const enough = isGuest || missing === 0; return <button key={recipe.name} onClick={() => craft(recipe.name)} title={`Craft ${recipe.name}`} aria-label={`Craft ${recipe.name}`} className={`craft-process group flex w-full items-center gap-3 rounded-2xl bg-[#24170f] p-3 text-left ${enough ? "craft-ready" : ""}`}><span className="flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-0.5 rounded-xl bg-[#6c4328] p-1">{bundleEntries(recipe.ingredients).map(([material, amount]) => <span key={material} title={`${amount} ${material}`} className="relative"><img src={materialArtFor(material)} alt="" className="h-7 w-7 object-contain" /><b className="absolute -right-1 -top-1 rounded-full bg-[#e9bd67] px-1 text-[8px] text-[#29170c]">{amount}</b></span>)}</span><span className="h-px flex-1 bg-[#8e623c]" /><span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#d49a4a]/40 bg-[#3a2415]"><img src={artFor(recipe.name)} alt={recipe.name} className="h-14 w-14 object-contain" /></span><span className="min-w-0 flex-1"><strong className="block truncate">{recipe.name}</strong><small className={enough ? "text-[#e9bd67]" : "text-[#b58d68]"}>{isGuest ? "Free to craft" : enough ? "Ready to craft" : `Need ${missing} more material${missing === 1 ? "" : "s"}`}</small></span><span className={`text-2xl transition group-hover:translate-x-1 ${enough ? "text-[#ffe2a0]" : "text-[#8e623c]"}`}>→</span></button>; })}
          </div>
        </div>
      </div>
      {massRecycleOpen && (
        <div className="modal-layer fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-3xl border-4 border-[#CC5500] bg-[#FFD9B3] p-5 text-[#3B1F0E] shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black">Mass recycle</h2>
                <p className="mt-1 text-sm">Recycle extra copies into materials. One of each Breadlet is always kept.</p>
              </div>
              <button type="button" onClick={() => setMassRecycleOpen(false)} aria-label="Close mass recycle" className="rounded-lg px-3 py-2 text-xl hover:bg-[#FFB066]">×</button>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setRecycleQuantities(Object.fromEntries(recyclable.map(([name, count]) => [name, count - 1])))} className="rounded-lg bg-[#CC5500] px-3 py-1.5 text-xs font-black text-white hover:bg-[#A94500]">Max all</button>
              <button type="button" onClick={() => setRecycleQuantities({})} className="rounded-lg border-2 border-[#CC5500] px-3 py-1.5 text-xs font-black hover:bg-[#FFB066]">Clear</button>
            </div>
            <div className="mt-3 space-y-2 overflow-y-auto pr-1">
              {recyclable.map(([name, count]) => (
                <div key={name} className="flex items-center gap-3 rounded-xl border-2 border-[#CC5500] bg-[#ED7117] p-2">
                  <BlookImg name={name} className="h-10 w-10" />
                  <span className="min-w-0 flex-1 truncate text-sm font-black">{name} <span className="font-bold">· {count - 1} extra</span></span>
                  <input type="number" min={0} max={count - 1} value={recycleQuantities[name] || 0} onChange={(event) => setRecycleQuantities((current) => ({ ...current, [name]: Math.min(count - 1, Math.max(0, Math.floor(Number(event.target.value) || 0))) }))} aria-label={`Recycle ${name}`} className="w-20 rounded-lg border-2 border-[#CC5500] bg-[#FFF0E0] px-2 py-1 text-right font-black text-[#3B1F0E]" />
                  <button type="button" onClick={() => setRecycleQuantities((current) => ({ ...current, [name]: count - 1 }))} className="rounded-lg bg-[#CC5500] px-2 py-1 text-xs font-black text-white">Max</button>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[#FFF0E0] p-3">
              <span className="text-sm font-black">{recycleCount} Breadlets →</span>
              {Object.entries(recycleTotals).filter(([, amount]) => amount > 0).map(([material, amount]) => <span key={material} className="flex items-center gap-1 text-sm font-black"><img src={materialArtFor(material)} alt={material} className="h-6 w-6 object-contain" />{amount}</span>)}
            </div>
            <button type="button" disabled={!recycleCount} onClick={async () => { if (await massDismantle(recycleQuantities)) { setMassRecycleOpen(false); setRecycleQuantities({}); } }} className="mt-4 rounded-xl bg-[#CC5500] px-4 py-3 font-black text-white hover:bg-[#A94500] disabled:opacity-50">Recycle {recycleCount} Breadlets</button>
          </section>
        </div>
      )}
      {showRecycleStation && (
        <div className="modal-layer fixed inset-0 z-[9998] flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="recycle-station-title" className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl border-4 border-[#CC5500] bg-[#FFD9B3] p-5 text-[#3B1F0E] shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#e9bd67]">Recycle station</p>
                <h2 id="recycle-station-title" className="mt-1 text-2xl font-black">Dismantle Breadlets</h2>
                <p className="mt-1 text-sm text-[#3B1F0E]">Choose a Breadlet to preview the returned materials.</p>
              </div>
              <button type="button" onClick={() => setShowRecycleStation(false)} aria-label="Close recycle station" className="rounded-lg px-3 py-2 text-xl text-[#3B1F0E] hover:bg-[#FFB066]">×</button>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-xl border-2 border-[#CC5500] bg-[#FFF0E0] px-3 py-2"><span className="text-[#CC5500]">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a Bread" className="min-w-0 flex-1 bg-transparent text-[#3B1F0E] outline-none" /></div>
            <div className="mt-4 grid grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
              {unique.map((name) => (
                <div key={name} className="dismantle-item rounded-2xl p-3">
                  <BlookImg name={name} className="mx-auto h-16 w-16" />
                  <span className="mt-1 block truncate text-center text-[10px] font-bold text-[#3B1F0E]">{name} · ×{player.inventory.filter((item) => item === name).length}</span>
                  <span className="mt-2 flex justify-center gap-1">{bundleEntries(dismantleBundleFor(name, rarityFor(name))).map(([material, amount]) => <span key={material} title={`${amount} ${material}`} className="relative"><img src={materialArtFor(material)} alt="" className="h-5 w-5 object-contain" /><b className="absolute -right-1 -top-1 rounded-full bg-[#e9bd67] px-1 text-[8px] text-[#29170c]">{amount}</b></span>)}</span>
                  <button type="button" disabled={player.inventory.length <= 1} onClick={() => { setShowRecycleStation(false); salvage(name); }} title={player.inventory.length <= 1 ? "Keep at least one Bread in your collection" : `Dismantle ${name}`} className="dismantle-item-action mt-3 w-full rounded-lg px-2 py-2 text-xs font-black disabled:cursor-not-allowed disabled:opacity-35">Dismantle</button>
                </div>
              ))}
            </div>
            {!unique.length && <p className="mt-6 text-center text-sm text-[#b58d68]">No Breadlets found.</p>}
          </section>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#24170f]/70 p-4">
      <p className="text-xs uppercase tracking-widest text-[#b58d68]">
        {label}
      </p>
      <p className="mt-2 text-xl font-black text-[#ffe2a0]">{value}</p>
    </div>
  );
}


// The tab you were on last (Refreshing keeps you there). Not admin tools or the Inbox pop-up.
function savedTab(): Tab | null {
  try {
    const saved = window.localStorage.getItem("breadlet-last-tab") as Tab | null;
    return saved && !["admin", "inbox", "news", "other", "settings"].includes(saved) ? saved : null;
  } catch {
    return null;
  }
}

export default function Game() {
  // The owner's edit mode changes. Loading them re-renders the game with the edited packs.
  const siteEdits = useSiteEdits();
  return (
    <>
      <SiteVisualEdits visual={siteEdits.visual} />
      <MainPage />
    </>
  );
}
