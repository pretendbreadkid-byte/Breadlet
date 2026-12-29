// Sound effects, made on the fly with Web Audio (no sound files to download). They follow the
// Sounds switch in Settings. playSfx("click") etc. from anywhere; installClickSfx() (mounted once in
// app/page.tsx) plays the click on every button.
import { readSettings } from "../app/components/settings-tab";

export type Sfx = "click" | "pop" | "coin" | "success" | "error" | "lose" | "jump" | "land" | "plant" | "reveal";

type Note = { at: number; from: number; to?: number; length: number; type?: OscillatorType; volume?: number };
const SOUNDS: Record<Sfx, Note[]> = {
  click: [{ at: 0, from: 1100, to: 700, length: 0.05, type: "triangle", volume: 0.07 }],
  pop: [{ at: 0, from: 420, to: 920, length: 0.09, type: "sine", volume: 0.14 }],
  coin: [{ at: 0, from: 988, length: 0.07, type: "square", volume: 0.05 }, { at: 0.07, from: 1319, length: 0.22, type: "square", volume: 0.05 }],
  success: [523, 659, 784, 1047].map((from, index) => ({ at: index * 0.08, from, length: index === 3 ? 0.32 : 0.12, type: "triangle" as const, volume: 0.12 })),
  error: [{ at: 0, from: 220, to: 150, length: 0.16, type: "square", volume: 0.045 }],
  lose: [440, 370, 294].map((from, index) => ({ at: index * 0.13, from, to: from * 0.96, length: 0.16, type: "triangle" as const, volume: 0.11 })),
  jump: [{ at: 0, from: 280, to: 760, length: 0.14, type: "sine", volume: 0.12 }],
  land: [{ at: 0, from: 170, to: 55, length: 0.11, type: "sine", volume: 0.2 }],
  plant: [{ at: 0, from: 240, to: 110, length: 0.08, type: "sine", volume: 0.2 }, { at: 0.06, from: 600, to: 900, length: 0.06, type: "triangle", volume: 0.05 }],
  reveal: [1175, 1568, 2093].map((from, index) => ({ at: index * 0.07, from, length: 0.25, type: "triangle" as const, volume: 0.08 })),
};

let context: AudioContext | null = null;
const lastPlayed: Partial<Record<Sfx, number>> = {};

const soundsOn = () => {
  try { return readSettings().sounds !== false; } catch { return true; }
};

export function playSfx(name: Sfx) {
  if (typeof window === "undefined" || !soundsOn()) return;
  // The same sound twice in a row within 40ms (a click that also starts an action) plays once.
  const now = performance.now();
  if (now - (lastPlayed[name] || 0) < 40) return;
  lastPlayed[name] = now;
  try {
    if (!context) {
      const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      context = new AudioContextClass();
    }
    if (context.state === "suspended") void context.resume();
    const start = context.currentTime + 0.005;
    for (const note of SOUNDS[name]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const begin = start + note.at;
      oscillator.type = note.type || "sine";
      oscillator.frequency.setValueAtTime(note.from, begin);
      if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, begin + note.length);
      gain.gain.setValueAtTime(0.0001, begin);
      gain.gain.exponentialRampToValueAtTime(note.volume ?? 0.1, begin + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, begin + note.length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(begin);
      oscillator.stop(begin + note.length + 0.02);
    }
  } catch {
    // Some browsers block audio until the player has clicked something.
  }
}

// A click sound on every button, link button, tab and toggle. data-sfx="none" turns it off for one.
export function installClickSfx() {
  const onClick = (event: MouseEvent) => {
    const target = (event.target as Element | null)?.closest?.("button, a[href], [role='button'], [role='tab'], [role='radio'], [role='switch'], summary, input[type='checkbox'], select");
    if (!target || (target as HTMLButtonElement).disabled || target.getAttribute("aria-disabled") === "true") return;
    if (target.closest("[data-sfx='none']")) return;
    playSfx("click");
  };
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}
