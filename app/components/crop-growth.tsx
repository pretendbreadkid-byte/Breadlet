"use client";

// Plant growth animations (Settings > Beta > Plant growth animations). Every crop grows its own way,
// drawn here in code in the same flat style as the crop pictures (a soft highlight on each leaf), and
// ends on its finished picture (/assets/garden/ripe). Every crop starts as a seed in a little crack of
// soil that wiggles and splits, and a shadow under it grows with the plant.
//  - Carrot: feathery fronds unfold, then the carrot pushes up out of the soil and gets tugged.
//  - Potato: a leafy bush with little white flowers, the soil heaves and cracks, then the potato
//    wriggles its way out and rolls.
//  - Pumpkin: a vine crawls out both ways with curly tendrils and big leaves, a yellow flower opens,
//    then a green pumpkin swells and turns orange.
//  - Jack o' Lantern: a dark vine with purple sparks, the pumpkin swells and starts glowing inside,
//    then the face is carved with a shake and it flickers like a candle.
//  - Avocado: the pit splits and sends up a shoot, a little tree grows long leaves, and the avocado
//    hangs from it and swings.
//  - Pepper: a stem with pairs of leaves and a white flower, then a pepper hangs down and ripens from
//    green to red. After each pick the plant stays and a new pepper grows.
//  - Ghost Pepper: a dark stem with ghostly wisps, and the pepper fades in see-through and floats,
//    then goes "boo".
// When a crop turns ready while you watch, a ring of light pops around it.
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
// Overshoots a little before settling, for things that pop open.
const easeBack = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const n = (value: number) => value.toFixed(3);

// One layer of a plant. The box fills the crop's square; pictures sit on the soil line.
function Layer({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return <span className={`crop-layer ${className}`} style={style}>{children}</span>;
}
const Art = ({ src }: { src: string }) => <img src={src} alt="" draggable={false} className="crop-art" />;
// Code-drawn parts: a 100 x 100 box with the soil along the bottom edge.
const Draw = ({ children, className = "" }: { children: ReactNode; className?: string }) => <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" className={`crop-draw ${className}`} aria-hidden="true">{children}</svg>;

// A leaf whose stalk end sits at (x, y), pointing up when angle is 0, with a vein and a highlight.
// round: a wider, rounder leaf (pumpkin, potato).
function Leaf({ x, y, angle, size, grow, fill, round = false }: { x: number; y: number; angle: number; size: number; grow: number; fill: string; round?: boolean }) {
  const w = round ? 11 : 7;
  return (
    <g className="crop-ease" style={{ transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${n(size * grow)})` }}>
      <path d={`M0 0 C${w} -4 ${w + 1} -15 0 -21 C${-w - 1} -15 ${-w} -4 0 0Z`} fill={fill} />
      <path d="M0 -1 L0 -17" stroke="#000" strokeOpacity=".18" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx={-w * 0.35} cy="-13" rx="1.6" ry="4" fill="#fff" opacity=".22" />
    </g>
  );
}

// A five-petal flower at (x, y).
function Flower({ x, y, open, petal, middle, size = 1 }: { x: number; y: number; open: number; petal: string; middle: string; size?: number }) {
  return (
    <g className="crop-ease" style={{ transform: `translate(${x}px, ${y}px) scale(${n(open * size)}) rotate(${(1 - open) * -90}deg)` }}>
      {[0, 72, 144, 216, 288].map((angle) => <ellipse key={angle} cx="0" cy="-5.5" rx="3.6" ry="5.6" fill={petal} transform={`rotate(${angle})`} />)}
      <circle r="3" fill={middle} />
      <circle cx="-.8" cy="-.8" r="1" fill="#fff" opacity=".6" />
    </g>
  );
}

// The seed in a crack of soil: it wiggles, splits and fades as the sprout takes over.
function Seed({ p, color = "#8c5a3c", pit = false }: { p: number; color?: string; pit?: boolean }) {
  const gone = span(p, 0.08, 0.18);
  if (gone >= 1) return null;
  const split = span(p, 0.02, 0.08);
  return (
    <Layer className="crop-seed" style={{ opacity: 1 - gone }}>
      <Draw>
        <path d="M36 99 Q43 95 50 98 Q57 95 64 99" fill="none" stroke="#5a3317" strokeWidth="2" strokeLinecap="round" opacity=".7" />
        <g transform={`translate(50 ${pit ? 91 : 94}) scale(${pit ? 1 : 1.6})`}>
          <ellipse cx={-split * 2.5} cy="0" rx={pit ? 6 : 3.4} ry={pit ? 7 : 2.4} fill={color} stroke="#3B1F0E" strokeOpacity=".35" strokeWidth=".8" />
          {split > 0 && <ellipse cx={split * 2.5} cy="0" rx={pit ? 6 : 3.4} ry={pit ? 7 : 2.4} fill={color} opacity=".9" />}
          <ellipse cx={-1.5} cy={pit ? -3 : -1} rx="1.2" ry={pit ? 2.2 : .8} fill="#fff" opacity=".35" />
        </g>
      </Draw>
    </Layer>
  );
}

// The plant's shadow on the soil, growing with it.
const Shadow = ({ width }: { width: number }) => <span className="crop-shadow" style={{ width: pct(0.2 + 0.6 * width) }} />;

function Carrot({ p, ready }: { p: number; ready: boolean }) {
  const tops = easeOut(span(p, 0.06, 0.5));
  const root = easeOut(span(p, 0.42, 1));
  // Feathery fronds: a stalk with little leaflets along it.
  const frond = (angle: number, length: number, index: number) => (
    <g key={index} className="crop-ease" style={{ transform: `translate(50px, 99px) rotate(${angle}deg) scale(${n(0.15 + 0.85 * tops)})` }}>
      <path d={`M0 0 Q${angle > 0 ? 3 : -3} ${-length / 2} 0 ${-length}`} fill="none" stroke="#108e80" strokeWidth="2.6" strokeLinecap="round" />
      {[0.35, 0.55, 0.75, 0.95].map((t, leaflet) => (
        <g key={leaflet}>
          <Leaf x={-0.5} y={-length * t} angle={-55} size={0.3 + 0.1 * leaflet} grow={1} fill="#109484" />
          <Leaf x={0.5} y={-length * t} angle={55} size={0.3 + 0.1 * leaflet} grow={1} fill="#108e80" />
        </g>
      ))}
    </g>
  );
  return (
    <>
      <Shadow width={Math.max(tops * 0.5, root)} />
      <Seed p={p} color="#c98b4a" />
      <Layer className="crop-flutter" style={{ opacity: ready ? 0 : 1 - span(p, 0.6, 0.88) }}>
        <Draw>{[[-28, 34], [0, 42], [28, 34]].map(([angle, length], index) => frond(angle, length, index))}</Draw>
      </Layer>
      {/* The carrot comes up out of the soil (what's below the soil line is cut off). */}
      <span className="crop-soilclip">
        <Layer className={ready ? "crop-carrot-pop" : "crop-carrot-tug"} style={{ transform: `translateY(${pct((1 - root) * 0.72)})`, opacity: span(p, 0.38, 0.5) }}>
          <Art src={RIPE_ART.Carrot} />
        </Layer>
      </span>
    </>
  );
}

function Potato({ p, ready }: { p: number; ready: boolean }) {
  const bush = easeOut(span(p, 0.06, 0.5));
  const flowers = easeBack(span(p, 0.3, 0.45)) * (1 - span(p, 0.6, 0.75));
  const heave = span(p, 0.35, 0.65);
  const tuber = easeOut(span(p, 0.5, 1));
  const fade = ready ? 0 : 1 - span(p, 0.85, 1);
  const leaves: [number, number, number, number][] = [[50, 98, -50, 1], [50, 98, -20, 1.15], [50, 98, 15, 1.2], [50, 98, 48, 1], [44, 80, -40, 0.8], [56, 78, 38, 0.8]];
  return (
    <>
      <Shadow width={Math.max(bush * 0.6, tuber)} />
      <Seed p={p} color="#b88e32" />
      <Layer className="crop-flutter" style={{ opacity: fade }}>
        <Draw>
          <path d="M50 99 L50 72 M50 90 L43 80 M50 86 L57 78" stroke="#0b8e7f" strokeWidth="2.6" strokeLinecap="round" className="crop-ease" style={{ transformOrigin: "50px 99px", transform: `scaleY(${n(bush)})` }} />
          {leaves.map(([x, y, angle, size], index) => <Leaf key={index} x={x} y={y} angle={angle} size={size} grow={easeBack(span(bush, index * 0.1, 0.5 + index * 0.1))} fill={index % 2 ? "#0e9f8e" : "#109484"} round />)}
          <Flower x={44} y={70} open={flowers} petal="#fff" middle="#ffd23f" size={0.7} />
          <Flower x={57} y={66} open={flowers} petal="#f3e8ff" middle="#ffd23f" size={0.6} />
        </Draw>
      </Layer>
      {/* The soil heaves up and cracks as the potato grows underneath. */}
      <Layer style={{ opacity: fade * (heave > 0 ? 1 : 0) }}>
        <Draw>
          <g className="crop-ease" style={{ transformOrigin: "50px 100px", transform: `scale(${n(0.4 + 0.6 * heave)}, ${n(heave)})` }}>
            <ellipse cx="50" cy="99" rx="30" ry="9" fill="#7a4a24" />
            <ellipse cx="43" cy="95" rx="10" ry="3" fill="#94603a" />
            <path d="M40 96 L46 99 L44 101 M58 95 L54 99 L59 100" stroke="#4a2a12" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity={heave} />
          </g>
        </Draw>
      </Layer>
      <Layer className={ready ? "crop-potato-roll" : tuber > 0 ? "crop-potato-wriggle" : ""} style={{ transform: `scale(${n(0.08 + 0.92 * tuber)})`, opacity: span(p, 0.5, 0.58) }}>
        <Art src={RIPE_ART.Potato} />
      </Layer>
    </>
  );
}

// The pumpkin vine: it crawls out both ways along the ground, curling tendrils and opening big
// leaves as it reaches them.
function Vine({ p, dark }: { p: number; dark?: boolean }) {
  const grow = span(p, 0.06, 0.45);
  const stem = dark ? "#2f4f3a" : "#0b8e7f";
  const leaf = dark ? ["#24443a", "#3a2e4a"] : ["#0e9f8e", "#109484"];
  const leaves: [number, number, number, number][] = [[34, 96, -70, 0.25], [66, 96, 70, 0.45], [20, 86, -35, 0.7], [80, 86, 35, 0.9]];
  return (
    <Draw>
      <path d="M50 99 C40 96 30 99 23 92 C17 86 21 78 28 80 M50 99 C60 96 71 99 77 92 C83 86 79 78 72 80" fill="none" stroke={stem} strokeWidth="3" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - 100 * grow} className="crop-ease" />
      <path d="M28 80 c-4 -3 -1 -8 3 -6 c2 1 1 4 -1 3 M72 80 c4 -3 1 -8 -3 -6 c-2 1 -1 4 1 3" fill="none" stroke={stem} strokeWidth="1.6" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - 100 * span(grow, 0.8, 1)} className="crop-ease" />
      {leaves.map(([x, y, angle, at], index) => <Leaf key={index} x={x} y={y} angle={angle} size={1.25} grow={easeBack(span(grow, at - 0.25, at + 0.05))} fill={leaf[index % 2]} round />)}
    </Draw>
  );
}

function Pumpkin({ p, ready }: { p: number; ready: boolean }) {
  const swell = easeOut(span(p, 0.45, 1));
  const flower = easeBack(span(p, 0.28, 0.46)) * (1 - span(p, 0.52, 0.66));
  return (
    <>
      <Shadow width={Math.max(span(p, 0.06, 0.45) * 0.8, swell)} />
      <Seed p={p} color="#f3e3c3" />
      <Layer style={{ opacity: ready ? 0 : 1 }}><Vine p={p} /></Layer>
      <Layer><Draw><Flower x={50} y={86} open={flower} petal="#ffd23f" middle="#e07a12" size={1.3} /></Draw></Layer>
      <Layer className={ready ? "crop-ripe-pop" : "crop-breathe"} style={{ transform: `scale(${n(0.1 + 0.9 * swell)})`, opacity: span(p, 0.45, 0.52), filter: `hue-rotate(${(70 * (1 - swell)).toFixed(0)}deg) saturate(${(0.75 + 0.25 * swell).toFixed(2)})` }}>
        <Art src={RIPE_ART.Pumpkin} />
      </Layer>
    </>
  );
}

function JackOLantern({ p, ready }: { p: number; ready: boolean }) {
  const swell = easeOut(span(p, 0.42, 1));
  return (
    <>
      <Shadow width={Math.max(span(p, 0.06, 0.45) * 0.8, swell)} />
      <Seed p={p} color="#f3e3c3" />
      <Layer style={{ opacity: ready ? 0 : 1 }}><Vine p={p} dark /></Layer>
      {/* Little purple sparks drift up around it while it grows. */}
      {!ready && p > 0.3 && <span className="crop-wisps crop-wisps-purple" aria-hidden="true"><i /><i /><i /></span>}
      {ready ? (
        <Layer className="crop-jack-carve"><Art src={RIPE_ART["Pumpkin Dragon"]} /></Layer>
      ) : (
        <Layer className={p > 0.8 ? "crop-jack-glow" : "crop-creep"} style={{ transform: `scale(${n(0.1 + 0.85 * swell)})`, opacity: span(p, 0.42, 0.5), filter: `hue-rotate(${(70 * (1 - swell)).toFixed(0)}deg) brightness(${(0.8 + 0.2 * swell).toFixed(2)})` }}>
          <Art src={RIPE_ART.Pumpkin} />
        </Layer>
      )}
    </>
  );
}

function Avocado({ p, ready }: { p: number; ready: boolean }) {
  const trunk = easeOut(span(p, 0.1, 0.4));
  const crown = span(p, 0.25, 0.6);
  const fruit = easeOut(span(p, 0.52, 1));
  const tree = ready ? 0 : 1 - span(p, 0.88, 1);
  const leaves: [number, number, number][] = [[50, 34, -70], [50, 34, 70], [50, 30, -30], [50, 30, 30], [50, 28, 0], [44, 46, -95], [56, 44, 95], [50, 38, -140], [50, 38, 140]];
  return (
    <>
      <Shadow width={Math.max(crown * 0.7, fruit)} />
      {/* An avocado pit: it splits and sends up a shoot. */}
      <Seed p={p} color="#c9a27a" pit />
      <Layer style={{ opacity: tree }}>
        <Draw>
          <g className="crop-ease" style={{ transformOrigin: "50px 100px", transform: `scaleY(${n(trunk)})` }}>
            <path d="M46.5 100 C48 80 46 58 50 30 C54 58 52 80 53.5 100Z" fill="#8c5a3c" />
            <path d="M48.5 92 C49 78 48 62 50 40" stroke="#fff" strokeOpacity=".18" strokeWidth="1.2" fill="none" />
          </g>
          <g className="crop-flutter-svg">
            {leaves.map(([x, y, angle], index) => <Leaf key={index} x={x} y={y} angle={angle} size={1.15} grow={easeBack(span(crown, index * 0.07, 0.45 + index * 0.07))} fill={index % 2 ? "#0b8e7f" : "#0e9f8e"} />)}
          </g>
        </Draw>
      </Layer>
      {/* The avocado hangs from the middle of the tree and swings. */}
      <Layer className={ready ? "crop-ripe-pop" : "crop-swing"} style={{ transformOrigin: "50% 22%", transform: `translateY(${pct(0.2 * (1 - fruit))}) scale(${n(0.08 + 0.92 * fruit)})`, opacity: span(p, 0.52, 0.58) }}>
        <Art src={RIPE_ART.Avocado} />
      </Layer>
    </>
  );
}

// The pepper plants: a stem, pairs of leaves and a flower the pepper grows from.
function PepperBush({ p, dark }: { p: number; dark?: boolean }) {
  const stem = easeOut(span(p, 0.08, 0.35));
  const leaves = span(p, 0.15, 0.5);
  const flower = easeBack(span(p, 0.35, 0.5)) * (1 - span(p, 0.55, 0.65));
  const green = dark ? ["#2b1d33", "#3d2a48"] : ["#0e9f8e", "#109484"];
  const pairs: [number, number][] = [[80, 0.1], [64, 0.35], [48, 0.6]];
  return (
    <Draw>
      <path d="M50 100 C50 80 48 60 50 22" stroke={dark ? "#1a1320" : "#0b8e7f"} strokeWidth="3.6" strokeLinecap="round" fill="none" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - 100 * stem} className="crop-ease" />
      <g className="crop-flutter-svg">
        {pairs.map(([y, at], index) => (
          <g key={index}>
            <Leaf x={49} y={y} angle={-58} size={1.05 - index * 0.1} grow={easeBack(span(leaves, at, at + 0.4))} fill={green[0]} />
            <Leaf x={51} y={y - 3} angle={58} size={1.05 - index * 0.1} grow={easeBack(span(leaves, at + 0.05, at + 0.45))} fill={green[1]} />
          </g>
        ))}
      </g>
      <Flower x={50} y={22} open={flower} petal={dark ? "#e9dcf2" : "#fff"} middle="#ffd23f" />
      {dark && p > 0.2 && p < 0.95 && <g className="crop-wisp-lines" fill="none" stroke="#e9dcf2" strokeWidth="1.6" strokeLinecap="round" opacity=".5"><path d="M30 80 C26 70 34 64 30 54" /><path d="M72 76 C76 66 68 60 72 50" /></g>}
    </Draw>
  );
}

function Pepper({ p, ready }: { p: number; ready: boolean }) {
  const fruit = easeOut(span(p, 0.5, 1));
  return (
    <>
      <Shadow width={Math.max(span(p, 0.1, 0.5) * 0.5, fruit)} />
      <Seed p={p} color="#f3e3a0" />
      <Layer style={{ opacity: ready ? 0 : 1 - span(p, 0.9, 1) }}><PepperBush p={p} /></Layer>
      <Layer className={ready ? "crop-ripe-pop" : "crop-bob"} style={{ transformOrigin: "50% 8%", transform: `scale(${n(0.06 + 0.94 * fruit)})`, opacity: span(p, 0.5, 0.56), filter: `hue-rotate(${(115 * (1 - fruit)).toFixed(0)}deg) saturate(${(1 + 0.5 * (1 - fruit)).toFixed(2)}) brightness(${(1.08 - 0.08 * fruit).toFixed(2)})` }}>
        <Art src={RIPE_ART.Pepper} />
      </Layer>
    </>
  );
}

function GhostPepper({ p, ready }: { p: number; ready: boolean }) {
  const fruit = easeOut(span(p, 0.48, 1));
  return (
    <>
      <Shadow width={Math.max(span(p, 0.1, 0.5) * 0.5, fruit)} />
      <Seed p={p} color="#e9dcf2" />
      <Layer style={{ opacity: ready ? 0 : 1 - span(p, 0.9, 1) }}><PepperBush p={p} dark /></Layer>
      {!ready && p > 0.45 && <span className="crop-wisps" aria-hidden="true"><i /><i /><i /></span>}
      {/* It doesn't get much bigger, it fades in like a ghost and floats. */}
      <Layer className={ready ? "crop-ghost-boo" : "crop-ghost-float"} style={{ transformOrigin: "50% 8%", transform: `scale(${n(0.45 + 0.55 * fruit)})`, opacity: ready ? 1 : 0.85 * span(p, 0.48, 1) }}>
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
  // Dirt puffs when it reaches a new stage (quarters), and the ring pops when it turns ready, but
  // not for what was already there when the garden loaded.
  const stage = Math.min(4, Math.floor(p * 4));
  const firstStage = useRef(stage);
  const wasReady = useRef(ready);
  return (
    <span className={`garden-growth crop-anim crop-${seed.toLowerCase().replace(/ /g, "-")}${ready ? " is-ready" : ""}`} style={{ "--ripe": ready ? Math.min(1.25, 0.8 + size * 0.22) : 1 } as CSSProperties} aria-hidden="true">
      <span className="crop-anim-body"><Plant p={p} ready={ready} /></span>
      {stage !== firstStage.current && !ready && <span key={stage} className="garden-grow-dirt"><i /><i /><i /><i /><i /></span>}
      {ready && !wasReady.current && <span className="crop-ready-ring" />}
    </span>
  );
}
