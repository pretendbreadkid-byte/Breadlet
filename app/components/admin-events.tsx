"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient as createSupabaseClient } from "../../lib/supabase/client";
import { SHOWER_MINUTES } from "../../lib/fall-fiesta";
import { refreshFiesta } from "./fall-fiesta";
import { refreshMining } from "./mining-event";
import { GOLD_RUSH_SECONDS, RUSH_MINUTES } from "../../lib/mining-event";
import { CHIP_RAIN_MAX, CHIP_RAIN_SECONDS, CHIP_RAIN_VALUE } from "../../lib/casino-event";
import { GAMES_CHANGED_EVENT } from "./chat-games";
import { playSfx } from "../../lib/sfx";

// "Admin abuse": live events the owner starts for everyone online (see migration 0058).

type EventKind = "disco" | "barrel_roll" | "announcement" | "bread_rain" | "leaf_shower"
  | "upside_down" | "earthquake" | "snowstorm" | "confetti" | "lights_out" | "ted_jumpscare" | "parade"
  | "mining_rush" | "gold_rush" | "chip_rain"
  | "fireworks" | "balloons" | "shrink_ray" | "dizzy" | "comic_sans" | "mirror";
type AdminEvent = { id: string; kind: EventKind; message: string; created_at: string; ends_at: string };

const MAX_CATCHES = 5;
const isLive = (event: AdminEvent) => new Date(event.ends_at).getTime() > Date.now();
const isFresh = (event: AdminEvent) => Date.now() - new Date(event.created_at).getTime() < 5000;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function AdminEventsLayer({ onReward }: { onReward: () => void }) {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const rolled = useRef(new Set<string>());

  const add = useCallback((event: AdminEvent) => {
    if (!isLive(event)) return;
    if (event.kind === "leaf_shower") refreshFiesta();
    // Breadlet Goes Mining: chunks start falling straight away (app/components/mining-event.tsx).
    if (event.kind === "mining_rush" || event.kind === "gold_rush") refreshMining();
    setEvents((current) => (current.some((item) => item.id === event.id) ? current : [...current, event]));
  }, []);

  useEffect(() => {
    fetch("/api/events", { cache: "no-store" }).then((response) => (response.ok ? response.json() : [])).then((rows) => Array.isArray(rows) && rows.forEach(add)).catch(() => undefined);
    const supabase = createSupabaseClient();
    const channel = supabase?.channel("admin-events")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "admin_events" }, (payload) => add(payload.new as AdminEvent))
      .subscribe();
    return () => { if (channel) void supabase?.removeChannel(channel); };
  }, [add]);

  // Drop events once they end (only ticks while something is running).
  useEffect(() => {
    if (!events.length) return;
    const timer = window.setInterval(() => setEvents((current) => current.filter(isLive)), 1000);
    return () => window.clearInterval(timer);
  }, [events.length]);

  // Barrel roll: spin the page once, only for events that just started (not on page load).
  useEffect(() => {
    events.filter((event) => event.kind === "barrel_roll" && !rolled.current.has(event.id)).forEach((event) => {
      rolled.current.add(event.id);
      if (isFresh(event) && !reducedMotion()) document.body.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 1400, easing: "ease-in-out" });
    });
  }, [events]);

  // Whole-page effects stay on <html> while their event runs.
  const live = (kind: EventKind) => events.some((event) => event.kind === kind);
  const motion = !reducedMotion();
  const upsideDown = live("upside_down");
  const earthquake = live("earthquake") && motion;
  const shrink = live("shrink_ray");
  const dizzy = live("dizzy") && motion;
  const comic = live("comic_sans");
  const mirror = live("mirror");
  useEffect(() => {
    const classes: [string, boolean][] = [["admin-upside-down", upsideDown], ["admin-earthquake", earthquake], ["admin-shrink", shrink], ["admin-dizzy", dizzy], ["admin-comic", comic], ["admin-mirror", mirror]];
    classes.forEach(([name, on]) => document.documentElement.classList.toggle(name, on));
    return () => document.documentElement.classList.remove(...classes.map(([name]) => name));
  }, [upsideDown, earthquake, shrink, dizzy, comic, mirror]);

  const disco = live("disco") && motion;
  const confetti = events.find((event) => event.kind === "confetti");
  const jumpscare = events.find((event) => event.kind === "ted_jumpscare" && isFresh(event));
  const parade = events.find((event) => event.kind === "parade");
  const announcement = [...events].reverse().find((event) => event.kind === "announcement");
  const rain = events.find((event) => event.kind === "bread_rain");
  const chipRain = events.find((event) => event.kind === "chip_rain");
  const fireworks = events.find((event) => event.kind === "fireworks");
  const balloons = events.find((event) => event.kind === "balloons");

  return (
    <>
      {disco && <div className="admin-disco-overlay" aria-hidden="true" />}
      {announcement && (
        <div key={announcement.id} className="admin-announcement" role="status" aria-live="assertive">
          <p className="admin-announcement-tag">📢 Announcement</p>
          <p className="admin-announcement-text">{announcement.message}</p>
        </div>
      )}
      {rain && <BreadRain key={rain.id} event={rain} onReward={onReward} />}
      {chipRain && <ChipRain key={chipRain.id} event={chipRain} />}
      {live("snowstorm") && <Snowstorm />}
      {confetti && <Confetti key={confetti.id} />}
      {live("lights_out") && <LightsOut />}
      {jumpscare && <div key={jumpscare.id} className="admin-jumpscare" aria-hidden="true"><img src="/assets/breadlets/other/ted.svg" alt="" /><span>BOO!</span></div>}
      {parade && <Parade key={parade.id} />}
      {fireworks && <Fireworks key={fireworks.id} long />}
      {balloons && <Balloons key={balloons.id} />}
    </>
  );
}

function BreadRain({ event, onReward }: { event: AdminEvent; onReward: () => void }) {
  const breads = useMemo(() => Array.from({ length: 18 }, (_, index) => ({
    id: index,
    left: 3 + Math.random() * 90,
    delay: Math.random() * 6,
    duration: 4 + Math.random() * 3,
    size: 52 + Math.random() * 28,
    spin: Math.random() < 0.5 ? -1 : 1,
  })), []);
  const [caught, setCaught] = useState<number[]>([]);
  const [count, setCount] = useState(0);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string }[]>([]);
  const busy = useRef(false);

  const pop = (x: number, y: number, text: string) => {
    const id = Date.now() + Math.random();
    setPops((current) => [...current, { id, x, y, text }]);
    window.setTimeout(() => setPops((current) => current.filter((item) => item.id !== id)), 1100);
  };

  const catchBread = async (breadId: number, x: number, y: number) => {
    if (busy.current || count >= MAX_CATCHES) return;
    busy.current = true;
    setCaught((current) => [...current, breadId]);
    const response = await fetch("/api/events/catch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId: event.id }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    busy.current = false;
    if (response?.ok) {
      setCount(Number(result?.catches) || count + 1);
      playSfx("pop");
      pop(x, y, "+10 🍞");
      onReward();
    } else {
      pop(x, y, result?.error ? "Too slow!" : "Missed!");
      if (result?.error?.includes("most breads")) setCount(MAX_CATCHES);
    }
  };

  const done = count >= MAX_CATCHES;
  return (
    <div className="admin-bread-rain" aria-label="Bread rain">
      {!done && breads.filter((bread) => !caught.includes(bread.id)).map((bread) => (
        <button
          key={bread.id}
          type="button"
          aria-label="Catch bread"
          className="admin-bread"
          onClick={(click) => void catchBread(bread.id, click.clientX, click.clientY)}
          style={{ left: `${bread.left}%`, width: bread.size, height: bread.size, animationDelay: `${bread.delay}s`, animationDuration: `${bread.duration}s`, "--bread-spin": bread.spin } as React.CSSProperties}
        >
          <img src="/assets/Bread.svg" alt="" draggable={false} />
        </button>
      ))}
      {pops.map((item) => <span key={item.id} className="admin-bread-pop" style={{ left: item.x, top: item.y }}>{item.text}</span>)}
      <p className="admin-rain-counter">🍞 Bread Rain! {done ? "You caught the max: +50 Tokens!" : `Click the breads · ${count}/${MAX_CATCHES} caught`}</p>
    </div>
  );
}

// Chip Rain (migration 0130): poker chips fall; each one caught is Lucky Chips for Breadlet Casino.
const RAIN_CHIPS = ["/assets/breadlets/casino/red-chip.svg", "/assets/breadlets/casino/black-chip.svg"];
function ChipRain({ event }: { event: AdminEvent }) {
  const chips = useMemo(() => Array.from({ length: 22 }, (_, index) => ({
    id: index,
    art: RAIN_CHIPS[index % RAIN_CHIPS.length],
    left: 3 + Math.random() * 90,
    delay: Math.random() * 6,
    duration: 3.5 + Math.random() * 3,
    size: 48 + Math.random() * 26,
    spin: Math.random() < 0.5 ? -1 : 1,
  })), []);
  const [caught, setCaught] = useState<number[]>([]);
  const [count, setCount] = useState(0);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string }[]>([]);
  const busy = useRef(false);

  const pop = (x: number, y: number, text: string) => {
    const id = Date.now() + Math.random();
    setPops((current) => [...current, { id, x, y, text }]);
    window.setTimeout(() => setPops((current) => current.filter((item) => item.id !== id)), 1100);
  };

  const catchChip = async (chipId: number, x: number, y: number) => {
    if (busy.current || count >= CHIP_RAIN_MAX) return;
    busy.current = true;
    setCaught((current) => [...current, chipId]);
    const response = await fetch("/api/events/catch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId: event.id, kind: "chip" }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    busy.current = false;
    if (response?.ok) {
      setCount(Number(result?.catches) || count + 1);
      playSfx("coin");
      pop(x, y, `+${CHIP_RAIN_VALUE} Lucky Chips`);
      // The Event tab reloads your Lucky Chips.
      window.dispatchEvent(new Event(GAMES_CHANGED_EVENT));
    } else {
      pop(x, y, result?.error?.includes("over") ? "Too slow!" : "Missed!");
      if (result?.error?.includes("most chips")) setCount(CHIP_RAIN_MAX);
    }
  };

  const done = count >= CHIP_RAIN_MAX;
  return (
    <div className="admin-bread-rain admin-chip-rain" aria-label="Chip rain">
      {!done && chips.filter((chip) => !caught.includes(chip.id)).map((chip) => (
        <button
          key={chip.id}
          type="button"
          aria-label="Catch chip"
          className="admin-bread admin-chip"
          onClick={(click) => void catchChip(chip.id, click.clientX, click.clientY)}
          style={{ left: `${chip.left}%`, width: chip.size, height: chip.size, animationDelay: `${chip.delay}s`, animationDuration: `${chip.duration}s`, "--bread-spin": chip.spin } as React.CSSProperties}
        >
          <img src={chip.art} alt="" draggable={false} />
        </button>
      ))}
      {pops.map((item) => <span key={item.id} className="admin-bread-pop admin-chip-pop" style={{ left: item.x, top: item.y }}>{item.text}</span>)}
      <p className="admin-rain-counter admin-chip-counter">
        <img src="/assets/events/casino/chips.svg" alt="" />
        Chip Rain! {done ? `Max caught: +${CHIP_RAIN_MAX * CHIP_RAIN_VALUE}!` : `${count}/${CHIP_RAIN_MAX} caught`}
      </p>
    </div>
  );
}

function Snowstorm() {
  const flakes = useMemo(() => Array.from({ length: 70 }, (_, index) => ({ id: index, left: Math.random() * 100, size: 4 + Math.random() * 9, delay: -Math.random() * 10, duration: 6 + Math.random() * 7, drift: (Math.random() - 0.5) * 120 })), []);
  return (
    <div className="admin-snow" aria-hidden="true">
      {flakes.map((flake) => <i key={flake.id} style={{ left: `${flake.left}%`, width: flake.size, height: flake.size, animationDelay: `${flake.delay}s`, animationDuration: `${flake.duration}s`, "--drift": `${flake.drift}px` } as React.CSSProperties} />)}
    </div>
  );
}

const CONFETTI_COLORS = ["#ff4d6d", "#ffd23f", "#3bceac", "#4cc9f0", "#b388ff", "#ff8c42"];
export function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 140 }, (_, index) => ({ id: index, left: Math.random() * 100, color: CONFETTI_COLORS[index % CONFETTI_COLORS.length], delay: Math.random() * 0.8, duration: 2.6 + Math.random() * 2.4, spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720), drift: (Math.random() - 0.5) * 260, wide: Math.random() < 0.5 })), []);
  return (
    <div className="admin-confetti" aria-hidden="true">
      {pieces.map((piece) => <i key={piece.id} style={{ left: `${piece.left}%`, background: piece.color, width: piece.wide ? 12 : 7, height: piece.wide ? 7 : 14, animationDelay: `${piece.delay}s`, animationDuration: `${piece.duration}s`, "--spin": `${piece.spin}deg`, "--drift": `${piece.drift}px` } as React.CSSProperties} />)}
    </div>
  );
}

// Fireworks: bursts of sparks all over the screen (one round, or repeating for the admin abuse).
const SPARK_COLORS = ["#ffd23f", "#ff4d6d", "#ffffff", "#ff8c42", "#3bceac", "#b388ff"];
export function Fireworks({ long = false }: { long?: boolean }) {
  const bursts = useMemo(() => Array.from({ length: long ? 14 : 6 }, (_, index) => ({
    id: index, left: 10 + Math.random() * 80, top: 12 + Math.random() * 45, delay: index * (long ? 1.3 : 0.45) + Math.random() * 0.4,
    color: SPARK_COLORS[index % SPARK_COLORS.length], size: 110 + Math.random() * 90,
  })), [long]);
  return (
    <div className="admin-fireworks" aria-hidden="true">
      {bursts.map((burst) => (
        <span key={burst.id} className="admin-firework" style={{ left: `${burst.left}%`, top: `${burst.top}%`, animationDelay: `${burst.delay}s`, "--size": `${burst.size}px`, "--color": burst.color } as React.CSSProperties}>
          {Array.from({ length: 14 }, (_, spark) => <i key={spark} style={{ "--angle": `${spark * (360 / 14)}deg`, animationDelay: `${burst.delay}s` } as React.CSSProperties} />)}
        </span>
      ))}
    </div>
  );
}

// Balloons float up the screen; click one to pop it (just for fun, no reward).
const BALLOON_COLORS = ["#ff4d6d", "#ffd23f", "#3bceac", "#ff8c42", "#b388ff", "#ED7117"];
function Balloons() {
  const balloons = useMemo(() => Array.from({ length: 24 }, (_, index) => ({
    id: index, left: 2 + Math.random() * 92, delay: Math.random() * 10, duration: 7 + Math.random() * 5,
    color: BALLOON_COLORS[index % BALLOON_COLORS.length], size: 46 + Math.random() * 30, sway: (Math.random() - 0.5) * 80,
  })), []);
  const [popped, setPopped] = useState<number[]>([]);
  return (
    <div className="admin-balloons">
      {balloons.filter((balloon) => !popped.includes(balloon.id)).map((balloon) => (
        <button key={balloon.id} type="button" aria-label="Pop balloon" className="admin-balloon"
          onClick={() => { playSfx("pop"); setPopped((current) => [...current, balloon.id]); }}
          style={{ left: `${balloon.left}%`, width: balloon.size, height: balloon.size * 1.2, background: balloon.color, animationDelay: `${balloon.delay}s`, animationDuration: `${balloon.duration}s`, "--sway": `${balloon.sway}px` } as React.CSSProperties} />
      ))}
      <p className="admin-rain-counter">🎈 Balloons! Pop as many as you can · {popped.length} popped</p>
    </div>
  );
}

// Lights out: the screen goes dark except a flashlight that follows the mouse or finger.
function LightsOut() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const move = (event: PointerEvent) => {
      ref.current?.style.setProperty("--x", `${event.clientX}px`);
      ref.current?.style.setProperty("--y", `${event.clientY}px`);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", move);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerdown", move); };
  }, []);
  return <div ref={ref} className="admin-lights-out" aria-hidden="true"><span>🔦 Lights out!</span></div>;
}

const PARADE = ["/assets/Bread.svg", "/assets/breadlets/other/american-flag.svg", "/assets/breadlets/winter-bag/frozen-ted.svg", "/assets/breadlets/crafted/megalodon.svg", "/assets/breadlets/youtube-bag/gold-play-button.svg", "/assets/breadlets/crafted/sugar-glider.svg", "/assets/breadlets/remix-bag/crimson-octopus.svg", "/assets/breadlets/youtube-bag/camera.svg", "/assets/breadlets/winter-bag/fireplace.svg", "/assets/breadlets/other/ted.svg"];
function Parade() {
  return (
    <div className="admin-parade" aria-hidden="true">
      <div className="admin-parade-line">
        {PARADE.map((art, index) => <img key={art} src={art} alt="" style={{ animationDelay: `${index * 0.12}s` }} />)}
      </div>
    </div>
  );
}

type EventButton = { kind: EventKind; emoji: string; label: string; detail: string; tone: string };
const EVENT_GROUPS: { title: string; buttons: EventButton[] }[] = [
  { title: "Rewards", buttons: [
    { kind: "bread_rain", emoji: "🍞", label: "Bread Rain", detail: "45s of falling breads · +10 each, max 50", tone: "gold" },
    { kind: "leaf_shower", emoji: "🍂", label: "Leaf Shower", detail: `${SHOWER_MINUTES} min of leaves for the Fall Fiesta`, tone: "orange" },
    { kind: "mining_rush", emoji: "⛏️", label: "Mining Rush", detail: `An extra ${RUSH_MINUTES}-min rush for Breadlet Goes Mining`, tone: "orange" },
    { kind: "gold_rush", emoji: "🪙", label: "Gold Rush", detail: `${GOLD_RUSH_SECONDS}s where every chunk is gold (5 points)`, tone: "gold" },
    { kind: "chip_rain", emoji: "🎰", label: "Chip Rain", detail: `${CHIP_RAIN_SECONDS}s of falling chips · +${CHIP_RAIN_VALUE} Lucky Chips each, max ${CHIP_RAIN_MAX * CHIP_RAIN_VALUE}`, tone: "red" },
  ] },
  { title: "Screen chaos", buttons: [
    { kind: "disco", emoji: "🪩", label: "Disco Mode", detail: "Rainbow colors for 60s", tone: "pink" },
    { kind: "barrel_roll", emoji: "🌀", label: "Barrel Roll", detail: "Everyone's screen spins once", tone: "blue" },
    { kind: "upside_down", emoji: "🙃", label: "Upside Down", detail: "The whole site flips for 15s", tone: "purple" },
    { kind: "earthquake", emoji: "🌋", label: "Earthquake", detail: "Screens shake for 8s", tone: "red" },
    { kind: "lights_out", emoji: "🔦", label: "Lights Out", detail: "Pitch black + a flashlight for 30s", tone: "dark" },
  ] },
  { title: "Party", buttons: [
    { kind: "confetti", emoji: "🎉", label: "Confetti", detail: "A big confetti blast", tone: "green" },
    { kind: "snowstorm", emoji: "❄️", label: "Snowstorm", detail: "Snow falls for 60s", tone: "ice" },
    { kind: "parade", emoji: "🎺", label: "Breadlet Parade", detail: "Breadlets march across the screen", tone: "gold" },
    { kind: "ted_jumpscare", emoji: "👻", label: "Ted Jumpscare", detail: "Ted pops up. BOO!", tone: "dark" },
    { kind: "fireworks", emoji: "🎆", label: "Fireworks", detail: "Fireworks go off for 20s", tone: "purple" },
    { kind: "balloons", emoji: "🎈", label: "Balloons", detail: "Poppable balloons float up for 20s", tone: "pink" },
  ] },
  { title: "Pranks", buttons: [
    { kind: "shrink_ray", emoji: "🔬", label: "Shrink Ray", detail: "The whole site shrinks for 15s", tone: "green" },
    { kind: "dizzy", emoji: "😵‍💫", label: "Dizzy", detail: "Screens wobble and blur for 12s", tone: "purple" },
    { kind: "comic_sans", emoji: "🤡", label: "Comic Sans", detail: "Every word turns Comic Sans for 30s", tone: "gold" },
    { kind: "mirror", emoji: "🪞", label: "Mirror World", detail: "The site flips left to right for 15s", tone: "ice" },
  ] },
];

// Owner controls in the Admin Panel.
export function AdminAbusePanel() {
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState<EventKind | null>(null);

  const start = async (kind: EventKind) => {
    setBusy(kind);
    setStatus(null);
    const response = await fetch("/api/admin/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, message }) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setBusy(null);
    if (!response?.ok) return setStatus({ text: result?.error || "Could not start that event.", ok: false });
    if (kind === "announcement") setMessage("");
    setStatus({ text: "Started for everyone online!", ok: true });
  };

  return (
    <section className="abuse-panel">
      <header className="abuse-panel-header">
        <span className="abuse-panel-icon" aria-hidden="true">😈</span>
        <div>
          <h2>Admin Abuse</h2>
          <p>Live events for every player online right now.</p>
        </div>
      </header>
      <form onSubmit={(submit) => { submit.preventDefault(); void start("announcement"); }} className="abuse-announce">
        <span aria-hidden="true">📢</span>
        <input value={message} onChange={(change) => setMessage(change.target.value)} maxLength={120} placeholder="Mega announcement for everyone…" aria-label="Announcement" />
        <button type="submit" disabled={Boolean(busy) || !message.trim()}>{busy === "announcement" ? "Sending…" : "Announce"}</button>
      </form>
      {EVENT_GROUPS.map((group) => (
        <div key={group.title} className="abuse-group">
          <h3>{group.title}</h3>
          <div className="abuse-grid">
            {group.buttons.map((button) => (
              <button key={button.kind} type="button" disabled={Boolean(busy)} onClick={() => void start(button.kind)} className={`abuse-card abuse-${button.tone}`}>
                <span className="abuse-card-emoji" aria-hidden="true">{button.emoji}</span>
                <span className="abuse-card-label">{busy === button.kind ? "Starting…" : button.label}</span>
                <span className="abuse-card-detail">{button.detail}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      {status && <p role="status" className={`abuse-status ${status.ok ? "is-ok" : "is-error"}`}>{status.text}</p>}
    </section>
  );
}
