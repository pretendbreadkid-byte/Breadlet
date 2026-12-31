"use client";

import { useCallback, useEffect, useState } from "react";
import { CASINO_ART, CASINO_BADGE, CASINO_BADGE_TOP, CASINO_ENDS_AT, CASINO_PRIZES, CHIP_NAME, HOURLY_CHIPS, casinoOver, casinoRunning, nextRollAt } from "../../lib/casino-event";
import { CoinFlipStarter, GAMES_CHANGED_EVENT, OpenCoinFlips } from "./chat-games";
import { playSfx } from "../../lib/sfx";
import { BREAKING_BAD_STARTS_AT } from "../../lib/breaking-bad";

// Breadlet Casino (lib/casino-event.ts): the Event tab page. Claim Lucky Chips once an hour, flip
// them against other players, the leaderboard and the prizes.

type Entry = { place: number; username: string; chips: number; you: boolean };
type CasinoState = { ready: boolean; chips: number; rolls: number; rank: number | null; claimedThisHour: boolean; leaderboard: Entry[] };
const EMPTY: CasinoState = { ready: false, chips: 0, rolls: 0, rank: null, claimedThisHour: false, leaderboard: [] };

const useNow = (every = 1000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), every); return () => window.clearInterval(timer); }, [every]);
  return now;
};

const clock = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return hours ? `${hours}h ${minutes}m` : `${minutes}:${String(seconds).padStart(2, "0")}`;
};

// The best prize a place wins, for the little icon on the leaderboard.
const prizeArtFor = (place: number) => CASINO_PRIZES.find((prize) => place <= prize.top)?.art || (place <= CASINO_BADGE_TOP ? CASINO_ART.badge : null);

export function CasinoEventTab({ isGuest }: { isGuest: boolean }) {
  const now = useNow();
  const [state, setState] = useState<CasinoState | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [won, setWon] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [flipError, setFlipError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/events/casino").catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.ok && data) setState(data.ready === false ? EMPTY : data);
  }, []);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 30000); return () => window.clearInterval(timer); }, [load]);
  // Coin flips change your Lucky Chips: reload after any flip action.
  useEffect(() => {
    const reload = () => { window.setTimeout(() => void load(), 800); window.setTimeout(() => void load(), 6000); };
    window.addEventListener(GAMES_CHANGED_EVENT, reload);
    return () => window.removeEventListener(GAMES_CHANGED_EVENT, reload);
  }, [load]);
  // A new hour: the claim unlocks again.
  const hourKey = Math.floor(now / 3600000);
  useEffect(() => { setWon(null); void load(); }, [hourKey, load]);

  const claim = async () => {
    if (claiming) return;
    setError("");
    setClaiming(true);
    const response = await fetch("/api/events/casino", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "claim" }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setClaiming(false);
    if (response?.ok && result) { playSfx("coin"); setWon(Number(result.won) || HOURLY_CHIPS); }
    else setError(result?.error || "The chips slipped off the table. Try again.");
    void load();
  };

  const over = casinoOver(now);
  const running = casinoRunning(now);
  const claimed = Boolean(state?.claimedThisHour);
  const canClaim = !isGuest && running && state?.ready && !claimed;
  return (
    <div className="casino-page mx-auto w-full max-w-5xl">
      <header className="casino-hero">
        <span className="casino-bulbs" aria-hidden="true" />
        <img src={CASINO_ART.logo} alt="Breadlet Casino" className="casino-logo" />
        <p className="casino-tagline">Claim {CHIP_NAME} every hour. Flip them. Top the table.</p>
        <div className="casino-timer">
          {over ? <><small>The casino has closed!</small><b>Prizes given out</b></> : <><small>Event ends in</small><b>{clock(CASINO_ENDS_AT - now)}</b></>}
        </div>
        {over && now < BREAKING_BAD_STARTS_AT && (
          <div className="casino-timer casino-next">
            <small>Breadlet Breaks Bad starts in</small><b>{clock(BREAKING_BAD_STARTS_AT - now)}</b>
          </div>
        )}
      </header>

      <div className="casino-top">
        <section className="casino-felt casino-roll" aria-labelledby="casino-claim-title">
          <img src={CASINO_ART.chips} alt="" className="casino-roll-chips" aria-hidden="true" />
          <h2 id="casino-claim-title">Hourly chips</h2>
          <div className={`casino-claim-stack${claimed ? " is-claimed" : ""}${won !== null ? " is-pop" : ""}`} aria-hidden="true">
            <img src={CASINO_ART.chips} alt="" />
            <b>+{HOURLY_CHIPS}</b>
          </div>
          {won !== null && <span key={won} className="casino-won">+{won} {CHIP_NAME}</span>}
          {isGuest ? <p className="casino-roll-note">Log in to claim {CHIP_NAME}.</p>
            : over ? <p className="casino-roll-note">The tables are closed and the prizes are in the winners&apos; collections. Thanks for playing!</p>
            : !state ? <p className="casino-roll-note">Counting the chips…</p>
            : !state.ready ? <p className="casino-roll-note">The casino is still being set up. Check back soon!</p>
            : (
              <>
                <button type="button" className="casino-roll-button" disabled={!canClaim || claiming} onClick={() => void claim()}>
                  {claiming ? "Claiming…" : claimed ? "Claimed!" : `Claim ${HOURLY_CHIPS} ${CHIP_NAME}`}
                </button>
                <p className="casino-roll-note">
                  {claimed ? <>Next claim in <b>{clock(nextRollAt(now) - now)}</b></> : <>Free every hour, on the hour.</>}
                </p>
              </>
            )}
          {error && <p className="casino-error" role="alert">{error}</p>}
        </section>

        <section className="casino-felt casino-flips" aria-labelledby="casino-flips-title">
          <h2 id="casino-flips-title">Coin Flip table</h2>
          <p className="casino-note">Until the event ends, every coin flip is played with <b>{CHIP_NAME}</b> instead of Tokens. Win the flip, take both bets.</p>
          {running && !isGuest && <CoinFlipStarter onError={setFlipError} />}
          {flipError && <p className="casino-error" role="alert">{flipError}</p>}
          <h3>Open flips</h3>
          <OpenCoinFlips isGuest={isGuest} />
        </section>
      </div>

      <div className="casino-grid">
        <section className="casino-felt casino-board" aria-labelledby="casino-board-title">
          <h2 id="casino-board-title">Leaderboard</h2>
          {!state?.leaderboard.length ? <p className="casino-empty">Nobody has claimed yet. Be the first at the table!</p> : (
            <ol>
              {state.leaderboard.map((row) => {
                const prize = prizeArtFor(row.place);
                return (
                  <li key={row.place} className={`${row.you ? "is-you" : ""}${row.place <= 3 ? ` is-top is-top-${row.place}` : ""}`}>
                    <span className="casino-place">{row.place}</span>
                    <span className="casino-name">{row.username}{row.you ? " (you)" : ""}</span>
                    {prize && <img src={prize} alt="" className="casino-row-prize" />}
                    <b><img src={CASINO_ART.chips} alt="" />{row.chips.toLocaleString()}</b>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="casino-side">
          {!isGuest && (
            <section className="casino-felt casino-you">
              <h2>Your {CHIP_NAME}</h2>
              <p className="casino-chip-count"><img src={CASINO_ART.chips} alt="" />{(state?.chips || 0).toLocaleString()}</p>
              <p className="casino-rank">{state?.rank ? `#${state.rank.toLocaleString()} on the leaderboard` : "Claim chips to get on the leaderboard"}</p>
              
            </section>
          )}
          <section className="casino-felt casino-prizes">
            <h2>Prizes</h2>
            {CASINO_PRIZES.map((prize) => <div key={prize.name} className="casino-prize"><img src={prize.art} alt="" /><span><b>{prize.name}</b><small>Top {prize.top}</small></span></div>)}
            <div className="casino-prize"><img src={CASINO_ART.badge} alt="" /><span><b>{CASINO_BADGE} badge</b><small>Top {CASINO_BADGE_TOP}</small></span></div>
            <p className="casino-note">Higher places get every prize below theirs too.</p>
          </section>
        </div>
      </div>

      <section className="casino-felt casino-how">
        <h2>How to play</h2>
        <ol>
          <li>Once every hour (it resets on the hour), come here and claim {HOURLY_CHIPS} {CHIP_NAME}.</li>
          <li>Start a coin flip here or from the Games button by the chat box, or press Accept on someone else&apos;s. You&apos;ll always see a warning first: you can lose your whole bet.</li>
          <li>The player who started the flip picks heads or tails. The winner takes both bets.</li>
          <li>Whoever has the most {CHIP_NAME} when the event ends (midnight Central at the end of December 30) wins. Ties go to whoever got there first. Prizes are given out as soon as it ends.</li>
        </ol>
      </section>
    </div>
  );
}
