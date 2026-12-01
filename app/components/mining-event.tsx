"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BADGE_TOP, CHUNKS_PER_RUSH, GOLD_CHANCE, GOLD_POINTS, MINING_ART, MINING_BADGE, MINING_ENDS_AT, MINING_PRIZES, RUSH_MINUTES, SILVER_POINTS, miningOver, miningRunning, rushAt } from "../../lib/mining-event";

// Breadlet Goes Mining (lib/mining-event.ts): the chunks that drop during a rush (MiningLayer, on
// every page) and the Event tab page (MiningEventTab): your points, the leaderboard, the prizes and,
// at the bottom, how to play.

type Entry = { place: number; username: string; points: number; you: boolean };
// adminRush: an admin Mining Rush or Gold Rush that's on right now.
type MiningState = { ready: boolean; points: number; rank: number | null; rushChunks: number; adminRush?: { endsAt: number; goldRush: boolean } | null; leaderboard: Entry[] };
const EMPTY: MiningState = { ready: false, points: 0, rank: null, rushChunks: 0, leaderboard: [] };

const useNow = (every = 1000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), every); return () => window.clearInterval(timer); }, [every]);
  return now;
};

const useMining = (refreshKey: unknown) => {
  const [state, setState] = useState<MiningState | null>(null);
  const load = useCallback(async () => {
    const response = await fetch("/api/events/mining").catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.ok && data) setState(data.ready === false ? EMPTY : data);
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);
  // An admin rush just started: load straight away.
  useEffect(() => {
    const reload = () => void load();
    window.addEventListener(MINING_REFRESH, reload);
    return () => window.removeEventListener(MINING_REFRESH, reload);
  }, [load]);
  return { state, load };
};

const MINING_REFRESH = "breadlet-mining-refresh";
export const refreshMining = () => window.dispatchEvent(new Event(MINING_REFRESH));
// The admin rush that's on at `now`, if any.
const adminRushAt = (state: MiningState | null, now: number) => (state?.adminRush && now < state.adminRush.endsAt ? state.adminRush : null);

const clock = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return hours ? `${hours}h ${minutes}m` : `${minutes}:${String(seconds).padStart(2, "0")}`;
};

// The prize a place wins (the best one), for the little icon on the leaderboard.
const prizeArtFor = (place: number) => MINING_PRIZES.find((prize) => place <= prize.top)?.art || (place <= BADGE_TOP ? MINING_ART.badge : null);

const newChunk = (id: number, delay: number, goldRush = false) => ({ id, gold: goldRush || Math.random() < GOLD_CHANCE, left: 4 + Math.random() * 84, delay, duration: 2.8 + Math.random() * 1.6, size: 84 + Math.random() * 34, spin: Math.random() < 0.5 ? -1 : 1 });

// Chunks dropping during the hourly rush. Click one to mine it.
export function MiningLayer({ isGuest }: { isGuest: boolean }) {
  const now = useNow();
  const rush = rushAt(now);
  const { state } = useMining(rush.live ? rush.startsAt : null);
  const admin = adminRushAt(state, now);
  if (isGuest || (!rush.live && !admin) || !state?.ready || state.rushChunks >= CHUNKS_PER_RUSH) return null;
  return <ChunkRain key={admin ? `admin-${admin.endsAt}` : rush.startsAt} goldRush={Boolean(admin?.goldRush)} />;
}

function ChunkRain({ goldRush }: { goldRush: boolean }) {
  const count = useRef(5);
  const [chunks, setChunks] = useState(() => Array.from({ length: 5 }, (_, index) => newChunk(index, -Math.random() * 3, goldRush)));
  const [pops, setPops] = useState<{ id: number; x: number; y: number; gold: boolean; text: string }[]>([]);
  const [done, setDone] = useState(false);
  const busy = useRef(false);
  const pop = (x: number, y: number, gold: boolean, text: string) => {
    const id = Date.now() + Math.random();
    setPops((current) => [...current, { id, x, y, gold, text }]);
    window.setTimeout(() => setPops((current) => current.filter((item) => item.id !== id)), 1100);
  };
  const mine = async (chunkId: number, gold: boolean, x: number, y: number) => {
    if (busy.current) return;
    busy.current = true;
    setChunks((current) => current.map((chunk) => (chunk.id === chunkId ? newChunk(count.current++, 2, goldRush) : chunk)));
    const response = await fetch("/api/events/mining", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mine", gold }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    busy.current = false;
    if (response?.ok) {
      pop(x, y, Boolean(result.gold), `+${result.gold ? GOLD_POINTS : SILVER_POINTS}`);
      if (result.chunks >= CHUNKS_PER_RUSH) window.setTimeout(() => setDone(true), 900);
    } else if (String(result?.error || "").includes("every chunk")) setDone(true);
    else pop(x, y, false, "Missed!");
  };
  return (
    <>
      {!done && (
        <div className="admin-bread-rain" aria-label="Mining rush">
          {chunks.map((chunk) => (
            <button key={chunk.id} type="button" aria-label={chunk.gold ? "Mine this gold chunk" : "Mine this silver chunk"} className={`admin-bread mining-chunk${chunk.gold ? " is-gold" : ""}`}
              onClick={(click) => void mine(chunk.id, chunk.gold, click.clientX, click.clientY)}
              style={{ left: `${chunk.left}%`, width: chunk.size, height: chunk.size, animationDelay: `${chunk.delay}s`, animationDuration: `${chunk.duration}s`, "--bread-spin": chunk.spin } as React.CSSProperties}>
              <img src={chunk.gold ? MINING_ART.gold : MINING_ART.silver} alt="" draggable={false} />
            </button>
          ))}
        </div>
      )}
      {pops.map((item) => <span key={item.id} className={`mining-pop${item.gold ? " is-gold" : ""}`} style={{ left: item.x, top: item.y }}>{item.text}</span>)}
    </>
  );
}

// The Event tab page.
export function MiningEventTab({ isGuest }: { isGuest: boolean }) {
  const now = useNow();
  const rush = rushAt(now);
  const { state, load } = useMining(null);
  useEffect(() => { const timer = window.setInterval(() => void load(), 30000); return () => window.clearInterval(timer); }, [load]);
  const admin = adminRushAt(state, now);
  const over = miningOver(now);
  const running = miningRunning(now);
  return (
    <div className="mining-page mx-auto w-full max-w-5xl">
      <header className={`mining-hero${rush.live || admin ? " is-live" : ""}`}>
        <img src={MINING_ART.logo} alt="Breadlet Goes Mining" className="mining-logo" />
        <div className="mining-timer">
          {over ? <b>The event is over!</b> : admin ? <><small>{admin.goldRush ? "Gold Rush! Every chunk is gold" : "Bonus mining rush!"}</small><b>{clock(admin.endsAt - now)}</b></> : rush.live ? <><small>Mining rush!</small><b>{clock(rush.endsAt - now)}</b></> : <><small>Next rush in</small><b>{clock(rush.nextAt - now)}</b></>}
        </div>
        {running && <p className="mining-ends">Event ends in {clock(MINING_ENDS_AT - now)}</p>}
      </header>

      <div className="mining-grid">
        <section className="mining-card mining-board" aria-labelledby="mining-board-title">
          <h2 id="mining-board-title">Leaderboard</h2>
          {!state?.leaderboard.length ? <p className="mining-empty">Nobody has mined yet. Be first at the next rush!</p> : (
            <ol>
              {state.leaderboard.map((row) => {
                const prize = prizeArtFor(row.place);
                return (
                  <li key={row.place} className={`${row.you ? "is-you" : ""}${row.place <= 3 ? ` is-top is-top-${row.place}` : ""}`}>
                    <span className="mining-place">{row.place}</span>
                    <span className="mining-name">{row.username}{row.you ? " (you)" : ""}</span>
                    {prize && <img src={prize} alt="" className="mining-row-prize" />}
                    <b>{row.points.toLocaleString()}</b>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="mining-side">
          {!isGuest && (
            <section className="mining-card mining-you">
              <h2>Your points</h2>
              <p className="mining-points">{(state?.points || 0).toLocaleString()}</p>
              <p className="mining-rank">{state?.rank ? `#${state.rank.toLocaleString()} on the leaderboard` : "Mine a chunk to get on the leaderboard"}</p>
            </section>
          )}
          <section className="mining-card mining-prizes">
            <h2>Prizes</h2>
            {MINING_PRIZES.map((prize) => <div key={prize.name} className="mining-prize"><img src={prize.art} alt="" /><span><b>{prize.name}</b><small>Top {prize.top}</small></span></div>)}
            <div className="mining-prize"><img src={MINING_ART.badge} alt="" /><span><b>{MINING_BADGE} badge</b><small>Top {BADGE_TOP}</small></span></div>
            <p className="mining-note">Higher places get every prize below theirs too.</p>
          </section>
        </div>
      </div>

      <section className="mining-card mining-how">
        <h2>How to play</h2>
        <ol>
          <li>Every hour at <b>half past</b>, a {RUSH_MINUTES}-minute mining rush starts on every page.</li>
          <li>Click the falling chunks to mine them, up to {CHUNKS_PER_RUSH} per rush.</li>
          <li>The most points when the event ends wins.</li>
        </ol>
        <div className="mining-chunks">
          <span><img src={MINING_ART.silver} alt="" />Silver chunk <b>{SILVER_POINTS} point</b></span>
          <span><img src={MINING_ART.gold} alt="" />Gold chunk <b>{GOLD_POINTS} points</b></span>
        </div>
      </section>
    </div>
  );
}
