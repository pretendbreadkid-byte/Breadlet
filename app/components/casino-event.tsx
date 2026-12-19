"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CASINO_ART, CASINO_BADGE, CASINO_BADGE_TOP, CASINO_ENDS_AT, CASINO_PRIZES, CHIPS_PER_DOT, CHIP_NAME, casinoOver, casinoRunning, nextRollAt } from "../../lib/casino-event";

// Breadlet Casino (lib/casino-event.ts): the Event tab page. Roll the dice once an hour for Lucky
// Chips, the leaderboard, the prizes and the Coin Flip memorial.

type Entry = { place: number; username: string; chips: number; you: boolean };
type CasinoState = { ready: boolean; chips: number; rolls: number; rank: number | null; rolledThisHour: { face: number; won: number } | null; leaderboard: Entry[] };
const EMPTY: CasinoState = { ready: false, chips: 0, rolls: 0, rank: null, rolledThisHour: null, leaderboard: [] };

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

// Which pips show for each face, on a 3x3 grid (0 = top left, 8 = bottom right).
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function Die({ face, rolling }: { face: number; rolling: boolean }) {
  return (
    <div className={`casino-die${rolling ? " is-rolling" : " is-landed"}`} aria-label={rolling ? "Rolling" : `You rolled a ${face}`}>
      {Array.from({ length: 9 }, (_, cell) => <i key={cell} className={PIPS[face]?.includes(cell) ? "on" : ""} />)}
    </div>
  );
}

// The best prize a place wins, for the little icon on the leaderboard.
const prizeArtFor = (place: number) => CASINO_PRIZES.find((prize) => place <= prize.top)?.art || (place <= CASINO_BADGE_TOP ? CASINO_ART.badge : null);

export function CasinoEventTab({ isGuest }: { isGuest: boolean }) {
  const now = useNow();
  const [state, setState] = useState<CasinoState | null>(null);
  const [face, setFace] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [won, setWon] = useState<number | null>(null);
  const [error, setError] = useState("");
  const shuffle = useRef<number | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/events/casino").catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.ok && data) setState(data.ready === false ? EMPTY : data);
  }, []);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 30000); return () => window.clearInterval(timer); }, [load]);
  // A new hour: the roll unlocks again.
  const hourKey = Math.floor(now / 3600000);
  useEffect(() => { setWon(null); void load(); }, [hourKey, load]);
  useEffect(() => { if (state?.rolledThisHour && !rolling) setFace(state.rolledThisHour.face); }, [state?.rolledThisHour, rolling]);
  useEffect(() => () => { if (shuffle.current) window.clearInterval(shuffle.current); }, []);

  const roll = async () => {
    if (rolling) return;
    setError("");
    setWon(null);
    setRolling(true);
    shuffle.current = window.setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 90);
    const started = Date.now();
    const response = await fetch("/api/events/casino", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "roll" }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    // Let the die tumble for at least a second, whatever the network does.
    await new Promise((done) => window.setTimeout(done, Math.max(0, 1200 - (Date.now() - started))));
    if (shuffle.current) window.clearInterval(shuffle.current);
    shuffle.current = null;
    setRolling(false);
    if (response?.ok && result) {
      setFace(Number(result.face) || 1);
      setWon(Number(result.won) || 0);
    } else setError(result?.error || "The dice slipped off the table. Try again.");
    void load();
  };

  const over = casinoOver(now);
  const running = casinoRunning(now);
  const rolled = Boolean(state?.rolledThisHour);
  const canRoll = !isGuest && running && state?.ready && !rolled;
  return (
    <div className="casino-page mx-auto w-full max-w-5xl">
      <header className="casino-hero">
        <span className="casino-bulbs" aria-hidden="true" />
        <img src={CASINO_ART.logo} alt="Breadlet Casino" className="casino-logo" />
        <p className="casino-tagline">Roll the dice every hour. Stack up {CHIP_NAME}. Top the table.</p>
        <div className="casino-timer">
          {over ? <b>The casino has closed!</b> : <><small>Event ends in</small><b>{clock(CASINO_ENDS_AT - now)}</b></>}
        </div>
      </header>

      <section className="casino-felt casino-roll" aria-labelledby="casino-roll-title">
        <img src={CASINO_ART.chips} alt="" className="casino-roll-chips" aria-hidden="true" />
        <h2 id="casino-roll-title">Hourly dice roll</h2>
        <div className="casino-die-stage">
          <Die face={face} rolling={rolling} />
          <span className="casino-die-shadow" aria-hidden="true" />
        </div>
        {won !== null && <span key={`${face}-${won}`} className="casino-won">+{won} {CHIP_NAME}</span>}
        {isGuest ? <p className="casino-roll-note">Log in to roll the dice.</p>
          : over ? <p className="casino-roll-note">The tables are closed. Thanks for playing!</p>
          : !state ? <p className="casino-roll-note">Shuffling the deck…</p>
          : !state.ready ? <p className="casino-roll-note">The casino is still being set up. Check back soon!</p>
          : (
            <>
              <button type="button" className="casino-roll-button" disabled={!canRoll || rolling} onClick={() => void roll()}>
                {rolling ? "Rolling…" : rolled ? "Rolled!" : "Roll the dice"}
              </button>
              <p className="casino-roll-note">
                {rolled ? <>Next roll in <b>{clock(nextRollAt(now) - now)}</b></> : <>Every dot is worth <b>{CHIPS_PER_DOT}</b> {CHIP_NAME}, so a 6 wins {6 * CHIPS_PER_DOT}.</>}
              </p>
            </>
          )}
        {error && <p className="casino-error" role="alert">{error}</p>}
      </section>

      <div className="casino-grid">
        <section className="casino-felt casino-board" aria-labelledby="casino-board-title">
          <h2 id="casino-board-title">Leaderboard</h2>
          {!state?.leaderboard.length ? <p className="casino-empty">Nobody has rolled yet. Be the first at the table!</p> : (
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
              <p className="casino-rank">{state?.rank ? `#${state.rank.toLocaleString()} on the leaderboard` : "Roll the dice to get on the leaderboard"}</p>
              {Boolean(state?.rolls) && <p className="casino-rolls">{state!.rolls} roll{state!.rolls === 1 ? "" : "s"} so far</p>}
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

      <section className="casino-felt casino-memorial">
        <span className="casino-coin" aria-hidden="true"><i>B</i></span>
        <div>
          <h2>In memory of Coin Flip</h2>
          <p>Breadlet Casino is a memorial to Coin Flip, which has been retired. For months it was the fastest way to win (and lose) Tokens in chat: pick heads or tails, double or nothing. This event keeps the spirit alive with a roll of the dice, minus the risk: you can only win Lucky Chips, never lose them. Thanks to everyone who ever typed <b>/accept</b>.</p>
        </div>
      </section>

      <section className="casino-felt casino-how">
        <h2>How to play</h2>
        <ol>
          <li>Once every hour (it resets on the hour), come here and roll the dice.</li>
          <li>You win {CHIPS_PER_DOT} {CHIP_NAME} for every dot you roll. The roll is made on the server, so it&apos;s fair for everyone.</li>
          <li>Whoever has the most {CHIP_NAME} when the event ends wins. Ties go to whoever got there first.</li>
        </ol>
      </section>
    </div>
  );
}
