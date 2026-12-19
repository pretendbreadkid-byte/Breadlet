"use client";

// Plant growth animations (Settings > Beta > Plant growth animations). Every crop grows its own way,
// drawn here in code, and ends on its finished picture (/assets/garden/ripe):
//  - Carrot: feathery tops sprout, then the carrot pushes up out of the soil and gets tugged.
//  - Potato: a leafy clump and a dirt mound grow, then the potato wriggles its way out and rolls.
//  - Pumpkin: a curly vine crawls along the ground, a flower blooms, then a green pumpkin swells
//    and turns orange.
//  - Jack o' Lantern: a dark vine, a pumpkin that swells and starts to glow, then the face is
//    carved with a shake and it flickers like a candle.
//  - Avocado: a little tree shoots up and leafs out, the avocado hangs from it and swings.
//  - Pepper: a stem, leaves and a white flower, then a pepper hangs down and ripens green to red.
//    After each pick the plant stays and a new pepper grows.
//  - Ghost Pepper: a dark stem with wisps, and the pepper fades in like a ghost, floating, then
//    goes "boo".
// progress (0 to 1) only changes once a second, so every layer eases between values (crop-layer).
import { useRef, type CSSProperties, type ReactNode } from "react";
import type { SeedName } from "../../lib/fields";

export const RIPE_ART: Record<SeedName, string> = {
  Carrot: "/assets/garden/ripe/carrot.svg",
  Potato: "/assets/garden/ripe/potato.svg",
  Pumpkin: "/assets/garden/ripe/pumpkin.svg",
  Avocado: "/assets/garden/ripe/avocado.svg",
  // The Pumpkin Dragon seed grows a Jack o' Lantern (it can still hatch the Pumpkin Dragon Breadlet).
  "Pumpkin Dragon": "/assets/garden/ripe/jack-o-lantern.svg",
  Pepper: "/assets/garden/ripe/pepper.svg",
  "Ghost Pepper": "/assets/garden/ripe/ghost-pepper.svg",
};

const clamp = (value: number) => Math.max(0, Math.min(1, value));
// How far p is through the part of growing from a to b (0 to 1).
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

// One layer of a plant. The box fills the crop's square; pictures sit on the soil line.
function Layer({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return <span className={`crop-layer ${className}`} style={style}>{children}</span>;
}
const Art = ({ src }: { src: string }) => <img src={src} alt="" draggable={false} className="crop-art" />;
// Code-drawn parts: a 100 x 100 box with the soil along the bottom edge.
const Draw = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" className="crop-draw" aria-hidden="true">{children}</svg>;

function Carrot({ p, ready }: { p: number; ready: boolean }) {
  const tops = easeOut(span(p, 0, 0.5));
  const root = easeOut(span(p, 0.4, 1));
  return (
    <>
      <Layer className="crop-flutter" style={{ transform: `scale(${0.15 + 0.85 * tops})`, opacity: ready ? 0 : 1 - span(p, 0.55, 0.85) }}>
        <Draw>
          <g fill="none" stroke="#108e80" strokeWidth="3.4" strokeLinecap="round">
            <path d="M50 100 C49 86 44 76 36 66" /><path d="M50 100 C50 84 51 72 52 60" /><path d="M50 100 C52 86 58 76 66 68" />
          </g>
          {[[36, 66, -40], [52, 60, 0], [66, 68, 40], [42, 76, -30], [60, 78, 30]].map(([x, y, angle], index) => (
            <ellipse key={index} cx={x} cy={y} rx="5" ry="10" fill={index % 2 ? "#109484" : "#108e80"} transform={`rotate(${angle} ${x} ${y})`} />
          ))}
        </Draw>
      </Layer>
      {/* The carrot comes up out of the soil (what's below the soil line is cut off). */}
      <span className="crop-soilclip">
        <Layer className={ready ? "crop-carrot-pop" : "crop-carrot-tug"} style={{ transform: `translateY(${pct((1 - root) * 0.72)})`, opacity: span(p, 0.35, 0.5) }}>
          <Art src={RIPE_ART.Carrot} />
        </Layer>
      </span>
    </>
  );
}

function Potato({ p, ready }: { p: number; ready: boolean }) {
  const leaves = easeOut(span(p, 0, 0.55));
  const mound = span(p, 0.25, 0.6);
  const tuber = easeOut(span(p, 0.45, 1));
  const fade = ready ? 0 : 1 - span(p, 0.85, 1);
  return (
    <>
      <Layer className="crop-flutter" style={{ transform: `scale(${0.2 + 0.8 * leaves})`, opacity: fade }}>
        <Draw>
          <g stroke="#0b8e7f" strokeWidth="3" strokeLinecap="round"><path d="M50 98 L40 70" /><path d="M50 98 L50 62" /><path d="M50 98 L62 72" /></g>
          {[[38, 66, 9], [50, 56, 11], [63, 68, 9], [30, 76, 7], [70, 78, 7]].map(([x, y, r], index) => (
            <circle key={index} cx={x} cy={y} r={r} fill={index % 2 ? "#0e9f8e" : "#109484"} />
          ))}
        </Draw>
      </Layer>
      <Layer style={{ transform: `scale(${0.3 + 0.7 * mound}, ${mound})`, opacity: fade }}>
        <Draw><ellipse cx="50" cy="99" rx="30" ry="9" fill="#7a4a24" /><ellipse cx="44" cy="96" rx="9" ry="3" fill="#94603a" /></Draw>
      </Layer>
      <Layer className={ready ? "crop-potato-roll" : tuber > 0 ? "crop-potato-wriggle" : ""} style={{ transform: `scale(${0.08 + 0.92 * tuber})`, opacity: span(p, 0.45, 0.55) }}>
        <Art src={RIPE_ART.Potato} />
      </Layer>
    </>
  );
}

// The pumpkin vine: it draws itself along the ground, with leaves opening as it reaches them.
function Vine({ p, dark }: { p: number; dark?: boolean }) {
  const grow = span(p, 0, 0.42);
  const stem = dark ? "#2f4f3a" : "#0b8e7f";
  const leaf = dark ? ["#24443a", "#3a2e4a"] : ["#0e9f8e", "#109484"];
  const leaves: [number, number, number][] = [[30, 86, 0.25], [70, 84, 0.5], [18, 74, 0.75], [84, 72, 0.9]];
  return (
    <Draw>
      <path d="M50 99 C40 94 30 98 24 90 C18 82 24 74 32 78 M50 99 C60 94 72 98 78 88 C84 78 76 72 70 78" fill="none" stroke={stem} strokeWidth="3.2" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - 100 * grow} className="crop-ease" />
      {leaves.map(([x, y, at], index) => {
        const open = easeOut(span(grow, at - 0.25, at));
        return <ellipse key={index} cx={x} cy={y} rx="9" ry="7" fill={leaf[index % 2]} className="crop-ease" style={{ transformOrigin: `${x}px ${y + 6}px`, transform: `scale(${open})` }} />;
      })}
    </Draw>
  );
}

function Pumpkin({ p, ready }: { p: number; ready: boolean }) {
  const swell = easeOut(span(p, 0.45, 1));
  const flower = easeOut(span(p, 0.28, 0.48)) * (1 - span(p, 0.52, 0.68));
  return (
    <>
      <Layer style={{ opacity: ready ? 0 : 1 }}><Vine p={p} /></Layer>
      <Layer style={{ opacity: flower > 0.01 ? 1 : 0 }}>
        <Draw>
          <g className="crop-ease" style={{ transformOrigin: "50px 86px", transform: `scale(${flower})` }}>
            {[0, 72, 144, 216, 288].map((angle) => <ellipse key={angle} cx="50" cy="78" rx="5" ry="8" fill="#ffd23f" transform={`rotate(${angle} 50 86)`} />)}
            <circle cx="50" cy="86" r="4" fill="#e07a12" />
          </g>
        </Draw>
      </Layer>
      <Layer className={ready ? "crop-ripe-pop" : "crop-breathe"} style={{ transform: `scale(${0.1 + 0.9 * swell})`, opacity: span(p, 0.45, 0.52), filter: `hue-rotate(${(70 * (1 - swell)).toFixed(0)}deg) saturate(${(0.75 + 0.25 * swell).toFixed(2)})` }}>
        <Art src={RIPE_ART.Pumpkin} />
      </Layer>
    </>
  );
}

function JackOLantern({ p, ready }: { p: number; ready: boolean }) {
  const swell = easeOut(span(p, 0.42, 1));
  return (
    <>
      <Layer style={{ opacity: ready ? 0 : 1 }}><Vine p={p} dark /></Layer>
      {/* Little purple sparks drift up around it while it grows. */}
      {!ready && p > 0.3 && <span className="crop-wisps crop-wisps-purple" aria-hidden="true"><i /><i /><i /></span>}
      {ready ? (
        <Layer className="crop-jack-carve"><Art src={RIPE_ART["Pumpkin Dragon"]} /></Layer>
      ) : (
        <Layer className={p > 0.8 ? "crop-jack-glow" : "crop-creep"} style={{ transform: `scale(${0.1 + 0.85 * swell})`, opacity: span(p, 0.42, 0.5), filter: `hue-rotate(${(70 * (1 - swell)).toFixed(0)}deg) brightness(${(0.8 + 0.2 * swell).toFixed(2)})` }}>
          <Art src={RIPE_ART.Pumpkin} />
        </Layer>
      )}
    </>
  );
}

function Avocado({ p, ready }: { p: number; ready: boolean }) {
  const trunk = easeOut(span(p, 0, 0.35));
  const crown = easeOut(span(p, 0.22, 0.55));
  const fruit = easeOut(span(p, 0.5, 1));
  const tree = ready ? 0 : 1 - span(p, 0.88, 1);
  return (
    <>
      <Layer style={{ opacity: tree }}>
        <Draw>
          <g className="crop-ease" style={{ transformOrigin: "50px 100px", transform: `scaleY(${trunk})` }}>
            <path d="M47 100 C48 80 46 60 50 30 C54 60 52 80 53 100Z" fill="#8c5a3c" />
            <path d="M50 52 L38 40 M50 44 L62 34" stroke="#8c5a3c" strokeWidth="3" strokeLinecap="round" />
          </g>
          <g className="crop-ease crop-flutter-svg" style={{ transformOrigin: "50px 34px", transform: `scale(${crown})` }}>
            {[[36, 36, 12], [64, 32, 12], [50, 22, 14], [42, 26, 10], [60, 44, 9], [38, 46, 8]].map(([x, y, r], index) => (
              <circle key={index} cx={x} cy={y} r={r} fill={index % 2 ? "#0b8e7f" : "#0e9f8e"} />
            ))}
          </g>
        </Draw>
      </Layer>
      {/* The avocado hangs from the middle of the tree and swings. */}
      <Layer className={ready ? "crop-ripe-pop" : "crop-swing"} style={{ transformOrigin: "50% 22%", transform: `translateY(${pct(0.2 * (1 - fruit))}) scale(${0.08 + 0.92 * fruit})`, opacity: span(p, 0.5, 0.56) }}>
        <Art src={RIPE_ART.Avocado} />
      </Layer>
    </>
  );
}

// The pepper plants: a stem, pairs of leaves and a white flower the pepper grows from.
function PepperBush({ p, dark }: { p: number; dark?: boolean }) {
  const stem = easeOut(span(p, 0, 0.3));
  const leaves = easeOut(span(p, 0.15, 0.5));
  const flower = easeOut(span(p, 0.35, 0.5)) * (1 - span(p, 0.55, 0.65));
  const green = dark ? ["#2b1d33", "#3d2a48"] : ["#0e9f8e", "#109484"];
  return (
    <Draw>
      <path d="M50 100 C50 80 48 60 50 22" stroke={dark ? "#1a1320" : "#0b8e7f"} strokeWidth="4" strokeLinecap="round" fill="none" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - 100 * stem} className="crop-ease" />
      <g className="crop-ease crop-flutter-svg" style={{ transformOrigin: "50px 70px", transform: `scale(${leaves})` }}>
        {[[38, 74, -35], [62, 70, 35], [40, 52, -30], [60, 48, 30]].map(([x, y, angle], index) => (
          <ellipse key={index} cx={x} cy={y} rx="11" ry="5.5" fill={green[index % 2]} transform={`rotate(${angle} ${x} ${y})`} />
        ))}
      </g>
      <g className="crop-ease" style={{ transformOrigin: "50px 22px", transform: `scale(${flower})` }}>
        {[0, 72, 144, 216, 288].map((angle) => <ellipse key={angle} cx="50" cy="16" rx="3.6" ry="6" fill={dark ? "#e9dcf2" : "#fff"} transform={`rotate(${angle} 50 22)`} />)}
        <circle cx="50" cy="22" r="3" fill="#ffd23f" />
      </g>
      {dark && p > 0.2 && p < 0.95 && <g className="crop-wisp-lines" fill="none" stroke="#e9dcf2" strokeWidth="1.6" strokeLinecap="round" opacity=".5"><path d="M30 80 C26 70 34 64 30 54" /><path d="M72 76 C76 66 68 60 72 50" /></g>}
    </Draw>
  );
}

function Pepper({ p, ready }: { p: number; ready: boolean }) {
  const fruit = easeOut(span(p, 0.5, 1));
  return (
    <>
      <Layer style={{ opacity: ready ? 0 : 1 - span(p, 0.9, 1) }}><PepperBush p={p} /></Layer>
      <Layer className={ready ? "crop-ripe-pop" : "crop-bob"} style={{ transformOrigin: "50% 8%", transform: `scale(${0.06 + 0.94 * fruit})`, opacity: span(p, 0.5, 0.56), filter: `hue-rotate(${(115 * (1 - fruit)).toFixed(0)}deg)` }}>
        <Art src={RIPE_ART.Pepper} />
      </Layer>
    </>
  );
}

function GhostPepper({ p, ready }: { p: number; ready: boolean }) {
  const fruit = easeOut(span(p, 0.48, 1));
  return (
    <>
      <Layer style={{ opacity: ready ? 0 : 1 - span(p, 0.9, 1) }}><PepperBush p={p} dark /></Layer>
      {!ready && p > 0.45 && <span className="crop-wisps" aria-hidden="true"><i /><i /><i /></span>}
      {/* It doesn't get much bigger, it fades in like a ghost and floats. */}
      <Layer className={ready ? "crop-ghost-boo" : "crop-ghost-float"} style={{ transformOrigin: "50% 8%", transform: `scale(${0.45 + 0.55 * fruit})`, opacity: ready ? 1 : 0.85 * span(p, 0.48, 1) }}>
        <Art src={RIPE_ART["Ghost Pepper"]} />
      </Layer>
    </>
  );
}

const PLANTS: Record<SeedName, (props: { p: number; ready: boolean }) => JSX.Element> = {
  Carrot, Potato, Pumpkin, Avocado, "Pumpkin Dragon": JackOLantern, Pepper, "Ghost Pepper": GhostPepper,
};

// regrow: for plants that keep fruiting, how far the next crop is (0 to 1); the plant itself stays
// fully grown and only the fruit grows again.
export function AnimatedCrop({ seed, progress, size, regrow }: { seed: SeedName; progress: number; size: number; regrow?: number }) {
  const ready = progress >= 1;
  const p = ready ? 1 : regrow !== undefined ? 0.5 + 0.5 * clamp(regrow) : clamp(progress);
  const Plant = PLANTS[seed];
  // Dirt puffs when it reaches a new stage (quarters), not when the garden first loads.
  const stage = Math.min(4, Math.floor(p * 4));
  const firstStage = useRef(stage);
  return (
    <span className={`garden-growth crop-anim crop-${seed.toLowerCase().replace(/ /g, "-")}${ready ? " is-ready" : ""}`} style={{ "--ripe": ready ? 0.75 + size * 0.3 : 1 } as CSSProperties} aria-hidden="true">
      <span className="crop-anim-body"><Plant p={p} ready={ready} /></span>
      {stage !== firstStage.current && <span key={stage} className="garden-grow-dirt"><i /><i /><i /><i /><i /></span>}
    </span>
  );
}
