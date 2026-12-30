"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { playSfx } from "../../lib/sfx";

// Chat games: the Games menu (Ask the AI, Word Race, Unscramble, Coin Flip) and Coin Flip v2
// (migration 0129, app/api/games). Coin flips:
// - Starting or accepting one always shows a warning first (you can lose the whole bet).
// - You join someone's flip with the Accept button under their chat message (no more /accept).
// - While Breadlet Casino runs, flips are played with Lucky Chips instead of Tokens.

export type FlipCurrency = "tokens" | "chips";
type CoinGame = {
  id: string;
  status: "active" | "done";
  bet: number;
  currency: FlipCurrency;
  isHost: boolean;
  hostName: string;
  opponentName: string;
  updated_at: string;
  result?: { pick: string; flip: "heads" | "tails"; winnerId: string; winnerName: string } | null;
};
export type OpenFlip = { id: string; hostId: string; hostName: string; bet: number; currency: FlipCurrency; mine: boolean };

const seenKey = "breadlet-coinflip-seen";
// Fired when this player starts, joins or acts in a game, so the coin flip popup starts watching.
export const GAMES_CHANGED_EVENT = "breadlet:games-changed";
const WATCH_MS = 150000;

export const currencyName = (currency: FlipCurrency, amount?: number) =>
  `${amount == null ? "" : `${amount.toLocaleString()} `}${currency === "chips" ? "Lucky Chip" : "Token"}${amount === 1 ? "" : "s"}`;
export const currencyIcon = (currency: FlipCurrency) => (currency === "chips" ? "/assets/events/casino/chips.svg" : "/assets/token.svg");
// Bot messages that announce a new flip (the wording comes from coinflip_start in migration 0129).
export const isCoinFlipAnnouncement = (text: string) => /started a coin flip for/i.test(text || "");

// ---------- Shared store of /api/games (your flip, open flips, this week's currency) ----------
type GamesSnapshot = { game: CoinGame | null; openFlips: OpenFlip[]; currency: FlipCurrency };
let snapshot: GamesSnapshot = { game: null, openFlips: [], currency: "tokens" };
const listeners = new Set<() => void>();
let lastFetch = 0;
let inFlight: Promise<GamesSnapshot | null> | null = null;

export function fetchGames(force = true): Promise<GamesSnapshot | null> {
  if (inFlight) return inFlight;
  if (!force && Date.now() - lastFetch < 2500) return Promise.resolve(snapshot);
  lastFetch = Date.now();
  inFlight = fetch("/api/games", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) return null;
      const data = await response.json();
      snapshot = { game: data.game || null, openFlips: Array.isArray(data.openFlips) ? data.openFlips : [], currency: data.currency === "chips" ? "chips" : "tokens" };
      listeners.forEach((listener) => listener());
      return snapshot;
    })
    .catch(() => null)
    .finally(() => { inFlight = null; });
  return inFlight;
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useGamesSnapshot = () => useSyncExternalStore(subscribe, () => snapshot, () => snapshot);

export async function postGameAction(body: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch("/api/games", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (response.ok) window.dispatchEvent(new Event(GAMES_CHANGED_EVENT));
    else void fetchGames();
    return response.ok ? { ok: true } : { ok: false, error: data.error || "That game action failed." };
  } catch {
    return { ok: false, error: "Could not reach the games server." };
  }
}

// ---------- The coin (used in the warning, the flip pop-up and the starter) ----------
function Coin({ size = 96, state = "idle", side = "heads" }: { size?: number; state?: "idle" | "spinning" | "landed"; side?: "heads" | "tails" }) {
  return (
    <div className={`flip-coin is-${state} lands-${side}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.5) }} aria-hidden="true">
      <div className="flip-coin-inner">
        <span className="flip-coin-face flip-coin-heads"><i>♛</i></span>
        <span className="flip-coin-face flip-coin-tails"><i>★</i></span>
      </div>
    </div>
  );
}

// ---------- Warning before any coin flip ----------
export function CoinFlipWarning({ bet, currency, hostName, onConfirm, onCancel }: { bet: number; currency: FlipCurrency; hostName?: string; onConfirm: () => void | Promise<void>; onCancel: () => void }) {
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  const body = (
    <div className="modal-layer flip-modal-layer" onClick={onCancel}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="flip-warning-title" className="flip-card flip-warning" onClick={(event) => event.stopPropagation()}>
        <span className="flip-warning-sign" aria-hidden="true">!</span>
        <p className="flip-eyebrow">Before you flip</p>
        <h2 id="flip-warning-title">This is a gamble</h2>
        <div className="flip-stake"><img src={currencyIcon(currency)} alt="" /><b>{currencyName(currency, bet)}</b></div>
        <ul className="flip-warning-list">
          <li>{hostName ? `You're betting against ${hostName}. ` : ""}It&apos;s a 50/50 coin flip.</li>
          <li>If you lose, the whole <b>{currencyName(currency, bet)}</b> goes to the other player. You don&apos;t get it back.</li>
          {currency === "chips"
            ? <li>Until Breadlet Casino ends, coin flips use <b>Lucky Chips</b>, not Tokens. Losing chips can drop you down the event leaderboard.</li>
            : <li>Only bet what you&apos;re happy to lose.</li>}
        </ul>
        <label className="flip-understand">
          <input type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} />
          <span>I understand I could lose {currencyName(currency, bet)}</span>
        </label>
        <div className="flip-actions">
          <button type="button" className="flip-button flip-button-quiet" onClick={onCancel}>Never mind</button>
          <button type="button" className="flip-button" disabled={!understood || busy} onClick={async () => { setBusy(true); await onConfirm(); setBusy(false); }}>
            {busy ? "…" : hostName ? "Accept flip" : "Start flip"}
          </button>
        </div>
      </section>
    </div>
  );
  return typeof document === "undefined" ? null : createPortal(body, document.body);
}

// ---------- Start a flip (Games menu and the Event tab) ----------
export function CoinFlipStarter({ onError, onStarted, compact = false }: { onError: (message: string) => void; onStarted?: () => void; compact?: boolean }) {
  const { currency } = useGamesSnapshot();
  const [bet, setBet] = useState(currency === "chips" ? "50" : "100");
  const [warning, setWarning] = useState(false);
  useEffect(() => { void fetchGames(false); }, []);
  const amount = Math.floor(Number(bet) || 0);
  const start = async () => {
    const result = await postGameAction({ action: "coinflip_start", bet: amount });
    setWarning(false);
    if (!result.ok) onError(result.error || "Could not start the coin flip.");
    else { onError(""); onStarted?.(); }
  };
  return (
    <div className={`flip-starter${compact ? " is-compact" : ""}`}>
      <div className="flip-starter-head">
        <Coin size={compact ? 34 : 46} />
        <span><b>Coin Flip</b><small>Both players put in the bet. Winner takes the pot{currency === "chips" ? ". Played with Lucky Chips during Breadlet Casino." : "."}</small></span>
      </div>
      <div className="flip-starter-row">
        <label className="flip-bet">
          <img src={currencyIcon(currency)} alt="" />
          <input value={bet} onChange={(event) => setBet(event.target.value.replace(/[^0-9]/g, "").slice(0, 7))} inputMode="numeric" aria-label={`Bet in ${currencyName(currency)}`} />
        </label>
        <button type="button" className="flip-button" disabled={amount < 1} onClick={() => setWarning(true)}>Start</button>
      </div>
      {warning && <CoinFlipWarning bet={amount} currency={currency} onConfirm={start} onCancel={() => setWarning(false)} />}
    </div>
  );
}

// ---------- Accept button for someone's flip ----------
function AcceptFlip({ flip, onError }: { flip: OpenFlip; onError?: (message: string) => void }) {
  const [warning, setWarning] = useState(false);
  const [error, setError] = useState("");
  const accept = async () => {
    const result = await postGameAction({ action: "coinflip_accept", gameId: flip.id });
    setWarning(false);
    const message = result.ok ? "" : result.error || "Could not accept that coin flip.";
    setError(message);
    onError?.(message);
  };
  if (flip.mine) {
    return <span className="flip-accept-row"><span className="flip-waiting">Waiting for someone to accept…</span><button type="button" className="flip-button flip-button-quiet flip-button-small" onClick={() => void postGameAction({ action: "cancel" })}>Cancel</button></span>;
  }
  return (
    <span className="flip-accept-row">
      <button type="button" className="flip-button flip-button-small flip-accept" onClick={() => setWarning(true)}>
        <img src={currencyIcon(flip.currency)} alt="" />Accept · {currencyName(flip.currency, flip.bet)}
      </button>
      {error && <span className="flip-inline-error" role="alert">{error}</span>}
      {warning && <CoinFlipWarning bet={flip.bet} currency={flip.currency} hostName={flip.hostName} onConfirm={accept} onCancel={() => setWarning(false)} />}
    </span>
  );
}

// Under a "… started a coin flip" chat message: Accept (or Cancel, if it's yours) while it's open.
export function CoinFlipChatAccept({ hostId }: { hostId?: string }) {
  const { openFlips } = useGamesSnapshot();
  // A new announcement: fetch right away (several mounting at once share one request).
  useEffect(() => { void fetchGames(); }, []);
  const flip = hostId ? openFlips.find((entry) => entry.hostId === hostId) : undefined;
  if (!flip) return null;
  return <div className="flip-chat-accept"><AcceptFlip flip={flip} /></div>;
}

// Every open flip with its Accept button (the Event tab).
export function OpenCoinFlips({ isGuest }: { isGuest: boolean }) {
  const { openFlips } = useGamesSnapshot();
  useEffect(() => {
    void fetchGames(false);
    const timer = window.setInterval(() => { if (!document.hidden) void fetchGames(false); }, 8000);
    return () => window.clearInterval(timer);
  }, []);
  if (!openFlips.length) return <p className="flip-empty">No open coin flips right now. Start one!</p>;
  return (
    <ul className="flip-open-list">
      {openFlips.map((flip) => (
        <li key={flip.id}>
          <span className="flip-open-name"><b>{flip.hostName}</b><small>{currencyName(flip.currency, flip.bet)}</small></span>
          {isGuest ? <small>Log in to play</small> : <AcceptFlip flip={flip} />}
        </li>
      ))}
    </ul>
  );
}

// ---------- Games menu by the chat box ----------
export function GamesMenu({ onError, onAsk }: { onError: (message: string) => void; onAsk: (question: string) => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);

  // Posts "/ai <question>" in chat; Breadlet answers there for everyone to see.
  const ask = async () => {
    const text = question.trim();
    if (!text) return;
    setBusy(true);
    await onAsk(text);
    setBusy(false);
    setQuestion("");
    setOpen(false);
  };

  const run = async (body: Record<string, unknown>) => {
    setBusy(true);
    const result = await postGameAction(body);
    setBusy(false);
    if (!result.ok) onError(result.error || "That game action failed.");
    else {
      onError("");
      setOpen(false);
    }
  };

  const option = "w-full rounded-xl bg-[#27251F] px-3 py-2 text-left text-sm font-black text-white hover:bg-[#3c3a34] disabled:opacity-50";
  return (
    <div className="relative">
      {open && (
        <div className="absolute bottom-full right-0 z-50 mb-2 w-[min(18rem,calc(100vw-1.5rem))] space-y-2 rounded-2xl border border-[#3c3a34] bg-[#13120F] p-3 text-white shadow-2xl">
          <h2 className="font-black text-[#e9bd67]">Chat games</h2>
          <form onSubmit={(event) => { event.preventDefault(); void ask(); }} className="rounded-xl bg-[#27251F] p-2">
            <p className="px-1 text-sm font-black">Ask the AI</p>
            <p className="px-1 pb-2 text-xs font-bold text-white/60">Breadlet answers your question in chat</p>
            <div className="flex gap-2">
              <input value={question} onChange={(event) => setQuestion(event.target.value.slice(0, 300))} placeholder="How do I trade?" aria-label="Question for the AI" className="min-w-0 flex-1 rounded-lg bg-[#13120F] px-3 py-2 text-sm font-bold text-white outline-none" />
              <button type="submit" disabled={busy || !question.trim()} className="rounded-lg bg-[#e9bd67] px-3 py-2 text-sm font-black text-[#13120F] disabled:opacity-50">Ask</button>
            </div>
          </form>
          <button disabled={busy} className={option} onClick={() => void run({ action: "wordrace_start" })}>Word Race<span className="block text-xs font-bold text-white/60">First to type the word wins 5 Tokens</span></button>
          <button disabled={busy} className={option} onClick={() => void run({ action: "unscramble_start" })}>Unscramble<span className="block text-xs font-bold text-white/60">Unscramble the word for 5 Tokens</span></button>
          <CoinFlipStarter compact onError={onError} onStarted={() => setOpen(false)} />
        </div>
      )}
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="rounded-xl border border-[#3c3a34] bg-[#13120F] px-4 py-3 font-black text-[#e9bd67] hover:bg-[#27251F]">Games</button>
    </div>
  );
}

// ---------- The flip itself: pick a side, watch it spin, see who won ----------
export function CoinFlipPopup({ onFinished }: { onFinished: () => void }) {
  const [game, setGame] = useState<CoinGame | null>(null);
  const [error, setError] = useState("");
  const [animating, setAnimating] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const handled = useRef<string | null>(null);
  const watchUntil = useRef(0);
  const activeGame = useRef(false);
  useEffect(() => { activeGame.current = game?.status === "active"; }, [game]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (game?.status !== "active" || !game.isHost) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [game?.status, game?.isHost]);

  const load = useCallback(async () => {
    const data = await fetchGames();
    if (!data) return;
    const next = data.game;
    if (!next) {
      setGame((current) => (current?.status === "done" ? current : null));
      return;
    }
    if (next.status === "done") {
      if (window.localStorage.getItem(seenKey) === next.id || handled.current === next.id) return;
      handled.current = next.id;
      setGame(next);
      setRevealed(false);
      setAnimating(true);
      window.setTimeout(() => {
        setAnimating(false);
        setRevealed(true);
        onFinished();
      }, 2600);
      return;
    }
    setGame((current) => (current?.status === "done" ? current : next));
  }, [onFinished]);

  // Only polls quickly while this player is in a coin flip or just started/joined one, with a slow
  // safety check otherwise.
  useEffect(() => {
    void load();
    const wake = () => { watchUntil.current = Date.now() + WATCH_MS; void load(); };
    window.addEventListener(GAMES_CHANGED_EVENT, wake);
    const fast = window.setInterval(() => {
      if (!document.hidden && (activeGame.current || Date.now() < watchUntil.current)) void load();
    }, 3000);
    const slow = window.setInterval(() => { if (!document.hidden) void load(); }, 90000);
    return () => {
      window.removeEventListener(GAMES_CHANGED_EVENT, wake);
      window.clearInterval(fast);
      window.clearInterval(slow);
    };
  }, [load]);

  const pick = async (choice: "heads" | "tails") => {
    setError("");
    const result = await postGameAction({ action: "coinflip_pick", choice });
    if (!result.ok) setError(result.error || "Could not pick.");
    else void load();
  };

  const close = () => {
    if (game) window.localStorage.setItem(seenKey, game.id);
    setGame(null);
    setRevealed(false);
  };

  // A win jingle or a sad trombone when the coin lands.
  const outcome = revealed && game?.result ? (game.result.winnerName === (game.isHost ? game.hostName : game.opponentName) ? "win" : "lose") : null;
  useEffect(() => { if (outcome) playSfx(outcome === "win" ? "success" : "lose"); }, [outcome, game?.id]);

  if (!game) return null;
  // The game's updated_at is when the opponent joined; the host has 30 seconds from then.
  const pickSecondsLeft = Math.max(0, Math.ceil((new Date(game.updated_at).getTime() + 30000 - now) / 1000));
  const currency = game.currency || "tokens";
  const pot = currencyName(currency, game.bet * 2);
  const myName = game.isHost ? game.hostName : game.opponentName;
  const iWon = revealed && game.result?.winnerName === myName;
  const iLost = revealed && game.result && !iWon;
  return (
    <div className="modal-layer flip-modal-layer">
      <section role="dialog" aria-modal="true" aria-labelledby="flip-title" className={`flip-card flip-game${iWon ? " is-win" : ""}${iLost ? " is-lose" : ""}`}>
        {iWon && <span className="flip-confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index} style={{ "--i": index } as React.CSSProperties} />)}</span>}
        <p className="flip-eyebrow">Coin Flip</p>
        <div className="flip-pot"><img src={currencyIcon(currency)} alt="" /><span><small>Pot</small><b>{pot}</b></span></div>
        <h2 id="flip-title" className="flip-versus">
          <span className={game.result?.winnerName === game.hostName && revealed ? "is-winner" : ""}>{game.hostName}</span>
          <i>VS</i>
          <span className={game.result?.winnerName === game.opponentName && revealed ? "is-winner" : ""}>{game.opponentName}</span>
        </h2>
        {game.status === "active" && (
          game.isHost ? (
            <>
              <p className="flip-note">Pick a side. {game.opponentName} gets the other one.</p>
              <div className="flip-timer" style={{ "--left": `${(pickSecondsLeft / 30) * 100}%` } as React.CSSProperties}><span /><b>{pickSecondsLeft}s</b></div>
              <div className="flip-sides">
                <button type="button" onClick={() => void pick("heads")} className="flip-side"><Coin size={74} side="heads" /><b>Heads</b></button>
                <button type="button" onClick={() => void pick("tails")} className="flip-side"><Coin size={74} side="tails" state="landed" /><b>Tails</b></button>
              </div>
              <p className="flip-small">If you don&apos;t pick in time, the flip is cancelled and both bets are refunded.</p>
            </>
          ) : (
            <>
              <div className="flip-stage"><Coin size={120} state="idle" /></div>
              <p className="flip-note">{game.hostName} is choosing heads or tails…</p>
            </>
          )
        )}
        {game.status === "done" && (
          <>
            <div className="flip-stage"><Coin size={130} state={animating ? "spinning" : "landed"} side={game.result?.flip || "heads"} /></div>
            {revealed && game.result && (
              <>
                <p className="flip-result">It landed on <b>{game.result.flip}</b>!</p>
                <p className={`flip-outcome${iWon ? " is-win" : " is-lose"}`}>{iWon ? `You won ${pot}!` : `${game.result.winnerName} won ${pot}.`}</p>
                <button type="button" onClick={close} className="flip-button flip-button-wide">{iWon ? "Collect" : "Close"}</button>
              </>
            )}
            {!revealed && <p className="flip-note">Flipping…</p>}
          </>
        )}
        {error && <p role="alert" className="flip-inline-error">{error}</p>}
      </section>
    </div>
  );
}
