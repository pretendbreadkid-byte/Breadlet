"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BADGE_TOP, CHUNKS_PER_RUSH, GOLD_POINTS, MINING_ART, MINING_BADGE, MINING_ENDS_AT, MINING_PRIZES, RUSH_MINUTES, SILVER_POINTS, miningOver, miningRunning, rushAt } from "../../lib/mining-event";

// Breadlet Goes Mining (lib/mining-event.ts): the rocks that drop during a rush (MiningLayer, on
// every page) and the Event tab page (MiningEventTab) with your score and the leaderboard.

type Entry = { place: number; username: string; points: number; gold: number; silver: number; you: boolean };
type MiningState = { ready: boolean; points: number; gold: number; silver: number; rank: number | null; rushChunks: number; leaderboard: Entry[] };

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
    if (response?.ok && data) setState(data.ready === false ? { ready: false, points: 0, gold: 0, silver: 0, rank: null, rushChunks: 0, leaderboard: [] } : data);
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);
  return { state, setState, load };
};

const clock = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return hours ? `${hours}h ${minutes}m` : `${minutes}:${String(seconds).padStart(2, "0")}`;
};

const newRock = (id: number, delay: number) => ({ id, left: 4 + Math.random() * 84, delay, duration: 2.8 + Math.random() * 1.6, size: 96 + Math.random() * 40, spin: Math.random() < 0.5 ? -1 : 1 });

// Rocks dropping during the hourly rush. Click one to break it open.
export function MiningLayer({ isGuest }: { isGuest: boolean }) {
  const now = useNow();
  const rush = rushAt(now);
  const { state } = useMining(rush.live ? rush.startsAt : null);
  if (isGuest || !rush.live || !state?.ready || state.rushChunks >= CHUNKS_PER_RUSH) return null;
  return <RockRain key={rush.startsAt} broken={state.rushChunks} />;
}

function RockRain({ broken }: { broken: number }) {
  const count = useRef(5);
  const [rocks, setRocks] = useState(() => Array.from({ length: 5 }, (_, index) => newRock(index, -Math.random() * 3)));
  const [pops, setPops] = useState<{ id: number; x: number; y: number; gold: boolean; text: string }[]>([]);
  const [done, setDone] = useState(broken >= CHUNKS_PER_RUSH);
  const busy = useRef(false);
  const pop = (x: number, y: number, gold: boolean, text: string) => {
    const id = Date.now() + Math.random();
    setPops((current) => [...current, { id, x, y, gold, text }]);
    window.setTimeout(() => setPops((current) => current.filter((item) => item.id !== id)), 1300);
  };
  const mine = async (rockId: number, x: number, y: number) => {
    if (busy.current) return;
    busy.current = true;
    setRocks((current) => current.map((rock) => (rock.id === rockId ? newRock(count.current++, 2) : rock)));
    const response = await fetch("/api/events/mining", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mine" }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    busy.current = false;
    if (response?.ok) {
      pop(x, y, Boolean(result.gold), result.gold ? `+${GOLD_POINTS} Gold!` : `+${SILVER_POINTS}`);
      if (result.chunks >= CHUNKS_PER_RUSH) window.setTimeout(() => setDone(true), 900);
    } else if (String(result?.error || "").includes("every rock")) setDone(true);
    else pop(x, y, false, "Missed!");
  };
  return (
    <>
      {!done && (
        <div className="admin-bread-rain" aria-label="Mining rush">
          {rocks.map((rock) => (
            <button key={rock.id} type="button" aria-label="Break this rock" className="admin-bread mining-rock"
              onClick={(click) => void mine(rock.id, click.clientX, click.clientY)}
              style={{ left: `${rock.left}%`, width: rock.size, height: rock.size, animationDelay: `${rock.delay}s`, animationDuration: `${rock.duration}s`, "--bread-spin": rock.spin } as React.CSSProperties}>
              <img src={MINING_ART.rock} alt="" draggable={false} />
            </button>
          ))}
        </div>
      )}
      {pops.map((item) => (
        <span key={item.id} className={`mining-pop${item.gold ? " is-gold" : ""}`} style={{ left: item.x, top: item.y }}>
          <img src={item.gold ? MINING_ART.gold : MINING_ART.silver} alt="" />{item.text}
        </span>
      ))}
    </>
  );
}

// The Event tab page.
export function MiningEventTab({ isGuest }: { isGuest: boolean }) {
  const now = useNow();
  const rush = rushAt(now);
  const { state, load } = useMining(null);
  // Refresh the score and leaderboard every 30 seconds while the page is open.
  useEffect(() => { const timer = window.setInterval(() => void load(), 30000); return () => window.clearInterval(timer); }, [load]);
  const over = miningOver(now);
  const running = miningRunning(now);
  return (
    <div className="mining-page mx-auto w-full max-w-4xl">
      <header className="mining-hero">
        <img src={MINING_ART.logo} alt="Breadlet Goes Mining" className="mining-logo" />
        <p className="mining-status">
          {over ? "The event is over! Prizes have been handed out." : rush.live ? <><b>Mining rush now!</b> Break the falling rocks · {clock(rush.endsAt - now)} left</> : <>Next mining rush in <b>{clock(rush.nextAt - now)}</b></>}
        </p>
        {running && <p className="mining-ends">Event ends in {clock(MINING_ENDS_AT - now)} (midnight Central, Sunday Dec 14)</p>}
      </header>

      <section className="mining-card mining-how">
        <h2>How it works</h2>
        <p>Every hour at half past, a {RUSH_MINUTES}-minute <b>mining rush</b> starts on every page. Click the falling rocks to break them, up to {CHUNKS_PER_RUSH} per rush.</p>
        <div className="mining-chunks">
          <span><img src={MINING_ART.silver} alt="" />Silver chunk <b>+{SILVER_POINTS} point</b></span>
          <span><img src={MINING_ART.gold} alt="" />Gold chunk <b>+{GOLD_POINTS} points</b></span>
        </div>
      </section>

      <section className="mining-card mining-prizes">
        <h2>Prizes</h2>
        <div className="mining-prize-row">
          {MINING_PRIZES.map((prize) => <div key={prize.name}><img src={prize.art} alt="" /><b>{prize.name}</b><small>Top {prize.top}</small></div>)}
          <div><img src={MINING_ART.badge} alt="" /><b>{MINING_BADGE} badge</b><small>Top {BADGE_TOP}</small></div>
        </div>
        <p className="mining-note">A higher place gets every prize below it too, so first place gets all four.</p>
      </section>

      {!isGuest && (
        <section className="mining-card mining-you">
          <h2>You</h2>
          {!state ? <p>Loading…</p> : !state.ready ? <p>The event is still being set up. Check back in a minute!</p> : (
            <div className="mining-stats">
              <p><b>{state.points.toLocaleString()}</b><small>Points</small></p>
              <p><b>{state.rank ? `#${state.rank.toLocaleString()}` : "–"}</b><small>Place</small></p>
              <p><b><img src={MINING_ART.gold} alt="" />{state.gold.toLocaleString()}</b><small>Gold</small></p>
              <p><b><img src={MINING_ART.silver} alt="" />{state.silver.toLocaleString()}</b><small>Silver</small></p>
            </div>
          )}
        </section>
      )}

      <section className="mining-card mining-board">
        <h2>Leaderboard</h2>
        {!state?.leaderboard.length ? <p className="mining-note">Nobody has mined yet. Be the first at the next rush!</p> : (
          <ol>
            {state.leaderboard.map((row) => (
              <li key={row.place} className={`${row.you ? "is-you" : ""}${row.place <= 3 ? " is-top" : ""}`}>
                <span className="mining-place">{row.place}</span>
                <span className="mining-name">{row.username}{row.you ? " (you)" : ""}</span>
                <span className="mining-small"><img src={MINING_ART.gold} alt="" />{row.gold} <img src={MINING_ART.silver} alt="" />{row.silver}</span>
                <b>{row.points.toLocaleString()}</b>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
