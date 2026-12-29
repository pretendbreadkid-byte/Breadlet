"use client";

// Everything you see in the Breadlet Garden that isn't game logic: the meadow, the fence,
// butterflies and every crop's growth stages. Outside the fence it's just grass.
// fields-world.tsx places these and handles walking, planting and harvesting.
import { memo, type CSSProperties } from "react";
import { AnimatedCrop, RIPE_ART } from "./crop-growth";
import { GARDEN, GATE, ROWS, propNamed, type PlacedProp, type SeedName } from "../../lib/fields";
export { GARDEN, GATE, ROWS };

export const WORLD = { width: 2600, height: 1700 };
export const FRONT = GARDEN.y + GARDEN.height;
// Where you can walk: the garden and a strip of meadow around it (no wandering off across the map).
export const WALK_AREA = { left: GARDEN.x - 190, right: GARDEN.x + GARDEN.width + 190, top: GARDEN.y - 140, bottom: FRONT + 210 };
export const SIGN = { x: GATE.x + 200, y: FRONT + 92 };

// Seeded random so the meadow looks the same for everyone in the garden.
export const seeded = (start: number) => {
  let value = start;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Things you can't walk through: the fence (except the gate), the sign, the gate posts,
// tree trunks and props. Points are where a Breadlet's feet are.
const SOLID_BOXES: [number, number, number, number][] = [
  [GARDEN.x - 24, GARDEN.y - 30, GARDEN.x + GARDEN.width + 24, GARDEN.y + 22],
  [GARDEN.x - 24, FRONT - 30, GATE.x - 50, FRONT + 22],
  [GATE.x + 50, FRONT - 30, GARDEN.x + GARDEN.width + 24, FRONT + 22],
  [GARDEN.x - 24, GARDEN.y - 30, GARDEN.x + 22, FRONT + 22],
  [GARDEN.x + GARDEN.width - 22, GARDEN.y - 30, GARDEN.x + GARDEN.width + 24, FRONT + 22],
  [SIGN.x - 45, SIGN.y - 28, SIGN.x + 45, SIGN.y + 6],
];
const SOLID_CIRCLES = [
  { x: GATE.x - 65, y: FRONT, r: 16 }, { x: GATE.x + 65, y: FRONT, r: 16 },
];
type Circle = { x: number; y: number; r: number };
export const propCircles = (props: PlacedProp[]): Circle[] => props.flatMap((prop) => (propNamed(prop.kind)?.solid || []).map((part) => ({ x: prop.x + part.dx * (prop.scale || 1) * (prop.flip ? -1 : 1), y: prop.y - 8, r: part.r * (prop.scale || 1) })));
// Walking into something solid slides you along it instead. extra: the props placed in the garden.
export const gardenCollide = (from: { x: number; y: number }, to: { x: number; y: number }, extra: Circle[] = []) => {
  const isSolid = (x: number, y: number) =>
    SOLID_BOXES.some(([left, top, right, bottom]) => x > left && x < right && y > top && y < bottom)
    || SOLID_CIRCLES.some((circle) => Math.hypot(x - circle.x, y - circle.y) < circle.r)
    || extra.some((circle) => Math.hypot(x - circle.x, y - circle.y) < circle.r);
  if (!isSolid(to.x, to.y) || isSolid(from.x, from.y)) return to;
  if (!isSolid(to.x, from.y)) return { x: to.x, y: from.y };
  if (!isSolid(from.x, to.y)) return { x: from.x, y: to.y };
  return from;
};

type DecorKind = "flower" | "tuft" | "bush" | "rock" | "pebble" | "mushroom" | "clover" | "tall";
type Decor = { kind: DecorKind; x: number; y: number; tint: number; flip: boolean };
const DECOR: Decor[] = (() => {
  const random = seeded(20261114);
  const list: Decor[] = [];
  // Outside the fence it's just grass, so the only decor is the flower borders inside the fence.
  // Flower borders along the inside of the garden fence.
  for (let x = GARDEN.x + 40; x < GARDEN.x + GARDEN.width - 20; x += 70 + random() * 30) {
    list.push({ kind: random() < 0.75 ? "flower" : "tuft", x, y: GARDEN.y + 44, tint: Math.floor(random() * 4), flip: random() < 0.5 });
    if (Math.abs(x + 8 - GATE.x) > GATE.width / 2 + 20) list.push({ kind: random() < 0.75 ? "flower" : "tuft", x: x + 8, y: FRONT - 8, tint: Math.floor(random() * 4), flip: random() < 0.5 });
  }
  return list;
})();

// Performance mode keeps just a couple of dozen of the bigger things.
const LITE_DECOR = DECOR.filter((item) => item.kind === "bush" || item.kind === "rock" || item.kind === "flower").slice(0, 24);

const FLOWER_COLORS = [["#fff", "#ffd23f"], ["#ffd23f", "#e07a12"], ["#ff8fb8", "#fff3a8"], ["#ff7a45", "#ffe066"]];

function DecorSprite({ item }: { item: Decor }) {
  const low = item.kind !== "bush" && item.kind !== "rock" && item.kind !== "tall";
  const style = { left: item.x, top: item.y, zIndex: Math.round(item.y) - (low ? 400 : 0), transform: `translate(-50%, -100%) scaleX(${item.flip ? -1 : 1})` };
  if (item.kind === "flower") {
    const [petal, middle] = FLOWER_COLORS[item.tint];
    return <svg className="garden-decor" style={style} width="30" height="38" viewBox="0 0 30 38" aria-hidden="true"><ellipse cx="15" cy="36" rx="7" ry="2" fill="rgba(0,0,0,.13)" /><path d="M15 36 C15 28 14 22 15 16" stroke="#2f8a2c" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M15 28 C9 26 7 22 8 20 C12 21 14 24 15 28Z" fill="#3fa53a" />{[0, 72, 144, 216, 288].map((angle) => <ellipse key={angle} cx="15" cy="8" rx="4.6" ry="6.4" fill={petal} stroke="rgba(0,0,0,.14)" strokeWidth="1" transform={`rotate(${angle} 15 13)`} />)}<circle cx="15" cy="13" r="4" fill={middle} /><circle cx="14" cy="12" r="1.4" fill="#fff" opacity=".7" /></svg>;
  }
  if (item.kind === "tuft") {
    const [dark, light] = [["#2a8a31", "#43b545"], ["#2f9a35", "#4fc04d"], ["#26802c", "#3aa83b"], ["#38a83b", "#5cc95a"]][item.tint];
    return <svg className="garden-decor" style={style} width="34" height="24" viewBox="0 0 34 24" aria-hidden="true"><g strokeWidth="3.4" strokeLinecap="round" fill="none"><path d="M17 23 C14 17 9 14 3 13" stroke={dark} /><path d="M17 23 C20 17 25 15 31 14" stroke={dark} /><path d="M17 23 C16 15 14 9 10 3" stroke={light} /><path d="M17 23 C17 14 19 8 24 2" stroke={light} /></g></svg>;
  }
  if (item.kind === "tall") {
    return <svg className="garden-decor garden-sway" style={{ ...style, animationDelay: `${-item.tint * 0.7}s` }} width="40" height="54" viewBox="0 0 40 54" aria-hidden="true"><ellipse cx="20" cy="52" rx="13" ry="2.5" fill="rgba(0,0,0,.14)" /><g strokeWidth="3.2" strokeLinecap="round" fill="none"><path d="M20 52 C18 38 12 24 4 14" stroke="#2a8a31" /><path d="M20 52 C21 36 24 20 30 4" stroke="#3aa83b" /><path d="M20 52 C20 40 19 28 18 10" stroke="#4fc04d" /><path d="M20 52 C24 42 30 34 37 30" stroke="#2f9a35" /></g><ellipse cx="18" cy="9" rx="2.6" ry="6" fill="#c9b36a" /><ellipse cx="30" cy="4" rx="2.4" ry="5" fill="#d8c27a" /></svg>;
  }
  if (item.kind === "clover") {
    return <svg className="garden-decor" style={style} width="34" height="20" viewBox="0 0 34 20" aria-hidden="true">{[[8, 12], [17, 8], [26, 12], [13, 16], [22, 16]].map(([cx, cy], index) => <circle key={index} cx={cx} cy={cy} r="4.4" fill={index % 2 ? "#3c9e3e" : "#4cb84a"} />)}{item.tint === 0 && <circle cx="17" cy="6" r="3" fill="#fff" />}</svg>;
  }
  if (item.kind === "bush") {
    return <img src="/assets/garden/berry-bush.svg" alt="" className="garden-decor garden-decor-img" style={{ ...style, width: 92 }} draggable={false} />;
  }
  if (item.kind === "rock") {
    return <img src="/assets/breadlets/food-bag/rock.svg" alt="" className="garden-decor garden-decor-img" style={{ ...style, width: 64 }} draggable={false} />;
  }
  if (item.kind === "pebble") {
    return <svg className="garden-decor" style={style} width="26" height="14" viewBox="0 0 26 14" aria-hidden="true"><ellipse cx="9" cy="9" rx="7" ry="4.5" fill="#a9a59c" /><ellipse cx="8" cy="7.5" rx="3" ry="1.5" fill="#d6d3cb" /><ellipse cx="20" cy="10" rx="4.5" ry="3" fill="#938f86" /></svg>;
  }
  return <svg className="garden-decor" style={style} width="30" height="32" viewBox="0 0 30 32" aria-hidden="true"><ellipse cx="15" cy="30" rx="10" ry="2.4" fill="rgba(0,0,0,.15)" /><rect x="11" y="14" width="8" height="15" rx="3" fill="#fff3df" /><path d="M2 16 C2 6 28 6 28 16Z" fill="#e5483b" /><path d="M2 16 C10 18 20 18 28 16" stroke="#b8322a" strokeWidth="2" fill="none" /><circle cx="9" cy="12" r="2.2" fill="#fff" /><circle cx="18" cy="9" r="2.6" fill="#fff" /><circle cx="23" cy="14" r="1.8" fill="#fff" /></svg>;
}

// The ground: a big grass field with soft light and dark patches and blades everywhere.
// Performance mode: flat grass with a few plain patches.
function LiteGround() {
  const random = seeded(77);
  const patches = Array.from({ length: 10 }, () => ({ x: random() * WORLD.width, y: random() * WORLD.height, rx: 180 + random() * 220, ry: 110 + random() * 130, light: random() < 0.55 }));
  return (
    <svg className="garden-decor" style={{ left: 0, top: 0, zIndex: -1000 }} width={WORLD.width} height={WORLD.height} aria-hidden="true">
      <rect width={WORLD.width} height={WORLD.height} fill="#5cbd40" />
      {patches.map((patch, index) => <ellipse key={index} cx={patch.x} cy={patch.y} rx={patch.rx} ry={patch.ry} fill={patch.light ? "#6cc94d" : "#52b038"} />)}
    </svg>
  );
}

function Ground() {
  const random = seeded(77);
  const patches = Array.from({ length: 30 }, () => ({ x: random() * WORLD.width, y: random() * WORLD.height, rx: 140 + random() * 260, ry: 90 + random() * 160, light: random() < 0.55 }));
  const blades = (size: number, count: number, salt: number) => {
    const local = seeded(salt);
    return Array.from({ length: count }, (_, index) => {
      const x = local() * size;
      const y = local() * size;
      const lean = (local() - 0.5) * 8;
      return <path key={index} d={`M${x} ${y} q${lean / 2} -5 ${lean} -9`} stroke={["#4aa634", "#6fcf4f", "#3f9a2e", "#7ad85a"][index % 4]} strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".8" />;
    });
  };
  return (
    <svg className="garden-decor" style={{ left: 0, top: 0, zIndex: -1000 }} width={WORLD.width} height={WORLD.height} aria-hidden="true">
      <defs>
        <radialGradient id="garden-patch-light"><stop offset="0" stopColor="#8ddc62" stopOpacity=".55" /><stop offset="1" stopColor="#8ddc62" stopOpacity="0" /></radialGradient>
        <radialGradient id="garden-patch-dark"><stop offset="0" stopColor="#3a952f" stopOpacity=".42" /><stop offset="1" stopColor="#3a952f" stopOpacity="0" /></radialGradient>
        <pattern id="garden-blades-a" width="96" height="96" patternUnits="userSpaceOnUse">{blades(96, 16, 5)}</pattern>
        <pattern id="garden-blades-b" width="151" height="151" patternUnits="userSpaceOnUse">{blades(151, 18, 9)}</pattern>
      </defs>
      <rect width={WORLD.width} height={WORLD.height} fill="#5cbd40" />
      {patches.map((patch, index) => <ellipse key={index} cx={patch.x} cy={patch.y} rx={patch.rx} ry={patch.ry} fill={`url(#garden-patch-${patch.light ? "light" : "dark"})`} />)}
      <rect width={WORLD.width} height={WORLD.height} fill="url(#garden-blades-a)" />
      <rect width={WORLD.width} height={WORLD.height} fill="url(#garden-blades-b)" />
    </svg>
  );
}

// The top and bottom fences: plain posts on two rails. Kept simple so it reads cleanly.
const FENCE_WOOD = "#d79b5c";
const FENCE_DARK = "#8a5428";
const FENCE_LINE = "#5a3317";
function FenceRun({ width }: { width: number }) {
  const count = Math.max(1, Math.round(width / 110));
  const posts = Array.from({ length: count + 1 }, (_, index) => (index * width) / count);
  return (
    <svg width={width + 24} height="60" viewBox={`-12 0 ${width + 24} 60`} aria-hidden="true">
      <rect x="-6" y="52" width={width + 12} height="6" rx="3" fill="rgba(0,0,0,.12)" />
      <rect x="-4" y="18" width={width + 8} height="9" rx="4.5" fill={FENCE_WOOD} stroke={FENCE_LINE} strokeWidth="2.5" />
      <rect x="-4" y="36" width={width + 8} height="9" rx="4.5" fill={FENCE_WOOD} stroke={FENCE_LINE} strokeWidth="2.5" />
      {posts.map((x) => <rect key={x} x={x - 8} y="6" width="16" height="48" rx="5" fill={FENCE_DARK} stroke={FENCE_LINE} strokeWidth="2.5" />)}
    </svg>
  );
}

// A side fence seen from above: one rail with a post every so often.
function FenceSide({ height }: { height: number }) {
  const count = Math.max(1, Math.round(height / 110));
  const posts = Array.from({ length: count + 1 }, (_, index) => (index * height) / count);
  return (
    <svg width="24" height={height + 12} viewBox={`-12 -6 24 ${height + 12}`} aria-hidden="true">
      <rect x="-4.5" y="0" width="9" height={height} rx="4.5" fill={FENCE_WOOD} stroke={FENCE_LINE} strokeWidth="2.5" />
      {posts.map((y) => <rect key={y} x="-8" y={y - 6} width="16" height="16" rx="5" fill={FENCE_DARK} stroke={FENCE_LINE} strokeWidth="2.5" />)}
    </svg>
  );
}

// The gateway: two posts like the fence's own, just a bit taller.
function GatePost({ x, y }: { x: number; y: number }) {
  return (
    <svg className="garden-decor" style={{ left: x, top: y, zIndex: y + 2, transform: "translate(-50%, -100%)" }} width="24" height="66" viewBox="0 0 24 66" aria-hidden="true">
      <rect x="2" y="2" width="20" height="62" rx="6" fill={FENCE_DARK} stroke={FENCE_LINE} strokeWidth="2.5" />
    </svg>
  );
}

function Fence({ isOwner }: { isOwner: boolean }) {
  const leftWidth = GATE.x - GATE.width / 2 - GARDEN.x;
  const rightStart = GATE.x + GATE.width / 2;
  return (
    <>
      <div className="garden-fence-run" style={{ left: GARDEN.x - 12, top: GARDEN.y - 46, zIndex: GARDEN.y }}><FenceRun width={GARDEN.width} /></div>
      <div className="garden-fence-run" style={{ left: GARDEN.x - 12, top: FRONT - 46, zIndex: FRONT }}><FenceRun width={leftWidth} /></div>
      <div className="garden-fence-run" style={{ left: rightStart - 12, top: FRONT - 46, zIndex: FRONT }}><FenceRun width={GARDEN.x + GARDEN.width - rightStart} /></div>
      <div className="garden-fence-run" style={{ left: GARDEN.x - 12, top: GARDEN.y - 6, zIndex: GARDEN.y }}><FenceSide height={GARDEN.height} /></div>
      <div className="garden-fence-run" style={{ left: GARDEN.x + GARDEN.width - 12, top: GARDEN.y - 6, zIndex: GARDEN.y }}><FenceSide height={GARDEN.height} /></div>
      <GatePost x={GATE.x - GATE.width / 2} y={FRONT + 9} />
      <GatePost x={GATE.x + GATE.width / 2} y={FRONT + 9} />
      <img src={`/assets/garden/sign-${isOwner ? "yours" : "theirs"}.svg`} alt={isOwner ? "Your Garden" : "Their Garden"} className="garden-sign" style={{ left: SIGN.x, top: SIGN.y, zIndex: SIGN.y }} draggable={false} />
    </>
  );
}

// A low fence around each dirt plot, with a gap in the front to walk in. It's only for looks (you
// can still step over it). ROW_FENCE: how far out from the dirt it stands; ROW_GAP: the gap's width.
export const ROW_FENCE = 10;
export const ROW_GAP = 60;
function LowRun({ width, gap = 0 }: { width: number; gap?: number }) {
  const count = Math.max(1, Math.round(width / 60));
  const posts = Array.from({ length: count + 1 }, (_, index) => (index * width) / count).filter((x) => !gap || Math.abs(x - width / 2) > gap / 2);
  const rail = (from: number, to: number, y: number) => <rect key={`${from}-${y}`} x={from} y={y} width={Math.max(0, to - from)} height="6" rx="3" fill={FENCE_WOOD} stroke={FENCE_LINE} strokeWidth="2" />;
  const spans = gap ? [[-2, width / 2 - gap / 2], [width / 2 + gap / 2, width + 2]] : [[-2, width + 2]];
  return (
    <svg width={width + 16} height="32" viewBox={`-8 0 ${width + 16} 32`} aria-hidden="true">
      {spans.map(([from, to]) => [rail(from, to, 8), rail(from, to, 18)])}
      {gap ? [width / 2 - gap / 2, width / 2 + gap / 2].map((x) => <rect key={`g${x}`} x={x - 5} y="2" width="10" height="28" rx="3" fill={FENCE_DARK} stroke={FENCE_LINE} strokeWidth="2" />) : null}
      {posts.map((x) => <rect key={x} x={x - 5} y="4" width="10" height="26" rx="3" fill={FENCE_DARK} stroke={FENCE_LINE} strokeWidth="2" />)}
    </svg>
  );
}
function LowSide({ height }: { height: number }) {
  const count = Math.max(1, Math.round(height / 60));
  const posts = Array.from({ length: count + 1 }, (_, index) => (index * height) / count);
  return (
    <svg width="16" height={height + 10} viewBox={`-8 -5 16 ${height + 10}`} aria-hidden="true">
      <rect x="-3" y="0" width="6" height={height} rx="3" fill={FENCE_WOOD} stroke={FENCE_LINE} strokeWidth="2" />
      {posts.map((y) => <rect key={y} x="-6" y={y - 5} width="12" height="12" rx="3" fill={FENCE_DARK} stroke={FENCE_LINE} strokeWidth="2" />)}
    </svg>
  );
}
// Where each plot's fence goes. Plots right next to each other share a side: the middle plot's
// fence runs between the two tall plots' fences instead of doubling up beside them.
export const ROW_FENCES = ROWS.map((row, index) => {
  const out = (other: (typeof ROWS)[number]) => ({ left: other.x - ROW_FENCE, right: other.x + other.width + ROW_FENCE });
  const mine = out(row);
  const covers = (other: (typeof ROWS)[number]) => other.y <= row.y && other.y + other.height >= row.y + row.height;
  const leftWall = ROWS.find((other, at) => at !== index && covers(other) && Math.abs(out(other).right - mine.left) < 40);
  const rightWall = ROWS.find((other, at) => at !== index && covers(other) && Math.abs(out(other).left - mine.right) < 40);
  return {
    left: leftWall ? out(leftWall).right : mine.left,
    right: rightWall ? out(rightWall).left : mine.right,
    top: row.y - ROW_FENCE,
    bottom: row.y + row.height + ROW_FENCE,
    leftSide: !leftWall,
    rightSide: !rightWall,
  };
});
function RowFences() {
  return (
    <>
      {ROW_FENCES.map((fence, index) => {
        const width = fence.right - fence.left;
        return (
          <span key={index}>
            <div className="garden-fence-run" style={{ left: fence.left - 8, top: fence.top - 30, zIndex: fence.top }}><LowRun width={width} /></div>
            <div className="garden-fence-run" style={{ left: fence.left - 8, top: fence.bottom - 30, zIndex: fence.bottom }}><LowRun width={width} gap={ROW_GAP} /></div>
            {fence.leftSide && <div className="garden-fence-run" style={{ left: fence.left - 8, top: fence.top - 5, zIndex: fence.top }}><LowSide height={fence.bottom - fence.top} /></div>}
            {fence.rightSide && <div className="garden-fence-run" style={{ left: fence.right - 8, top: fence.top - 5, zIndex: fence.top }}><LowSide height={fence.bottom - fence.top} /></div>}
          </span>
        );
      })}
    </>
  );
}

// lite: performance mode (a plainer map).
export const Meadow = memo(function Meadow({ isOwner, lite = false }: { isOwner: boolean; lite?: boolean }) {
  return (
    <>
      {lite ? <LiteGround /> : <Ground />}
      <div className="garden-lawn" style={{ left: GARDEN.x, top: GARDEN.y, width: GARDEN.width, height: GARDEN.height }} />
      {ROWS.map((row, index) => <div key={index} className="garden-row" style={{ left: row.x, top: row.y, width: row.width, height: row.height }} />)}
      <RowFences />
      {(lite ? LITE_DECOR : DECOR).map((item, index) => <DecorSprite key={index} item={item} />)}
      <Fence isOwner={isOwner} />
    </>
  );
});

// Butterflies drifting over the world (no cloud shadows: they made it laggy).
const BUTTERFLIES = [
  { x: 640, y: 520, color: "#ffb347", reach: 150, time: 9 }, { x: 1300, y: 420, color: "#fff3df", reach: 220, time: 12 },
  { x: 1980, y: 900, color: "#ff8fb8", reach: 120, time: 8 }, { x: 420, y: 1000, color: "#ffd23f", reach: 180, time: 11 },
  { x: 1500, y: 1380, color: "#ff7a45", reach: 160, time: 10 }, { x: 2200, y: 260, color: "#fff3df", reach: 140, time: 9.5 },
  { x: 900, y: 1380, color: "#ffd23f", reach: 130, time: 7.5 },
];
// The garden's butterfly, flapping its wings. Butterfly Catching uses the same one.
export function ButterflySvg({ color, width, height, className }: { color: string; width?: number; height?: number; className?: string }) {
  return (
    <svg width={width} height={height} viewBox="0 0 30 24" className={className} aria-hidden="true">
      <g className="garden-wing garden-wing-left"><path d="M14 12 C8 0 0 2 2 10 C0 16 8 20 14 13Z" fill={color} stroke="#3B1F0E" strokeWidth="1.6" /></g>
      <g className="garden-wing garden-wing-right"><path d="M16 12 C22 0 30 2 28 10 C30 16 22 20 16 13Z" fill={color} stroke="#3B1F0E" strokeWidth="1.6" /></g>
      <rect x="13.6" y="6" width="2.8" height="13" rx="1.4" fill="#3B1F0E" />
    </svg>
  );
}
export const Ambient = memo(function Ambient() {
  return (
    <>
      {BUTTERFLIES.map((fly, index) => (
        <div key={index} className="garden-fly" style={{ left: fly.x, top: fly.y, "--reach": `${fly.reach}px`, animationDuration: `${fly.time}s`, animationDelay: `${-index * 1.7}s` } as CSSProperties}>
          <div className="garden-fly-bob" style={{ animationDelay: `${-index * 0.5}s` }}>
            <ButterflySvg color={fly.color} width={30} height={24} />
          </div>
        </div>
      ))}
    </>
  );
});

// The raised bed every crop grows in.
export function BedArt() {
  return <img src="/assets/garden/plot.svg" alt="" className="garden-bed-art" draggable={false} />;
}

// Each crop's growth frames: the last one is the ready crop (the new pictures in /assets/garden/ripe),
// the others play out while it grows. With Plant growth animations on (Beta) crops grow with
// AnimatedCrop instead (crop-growth.tsx).
const frames = (name: string, count: number, seed: SeedName) => [...Array.from({ length: count - 1 }, (_, index) => `/assets/garden/${name}-${index + 1}.svg?v=2`), RIPE_ART[seed]];
const CROP_FRAMES: Record<SeedName, string[]> = {
  Carrot: frames("carrot", 5, "Carrot"),
  Potato: frames("potato", 3, "Potato"),
  Pumpkin: frames("pumpkin", 4, "Pumpkin"),
  Avocado: frames("avocado", 4, "Avocado"),
  // The Pumpkin Dragon seed grows a Jack o' Lantern: a pumpkin growing, then the carved one.
  "Pumpkin Dragon": frames("pumpkin", 4, "Pumpkin Dragon"),
  // Peppers: sprout, young plant, grown plant (shown again while the next peppers grow), with peppers.
  Pepper: ["/assets/garden/pepper-1.webp?v=2", "/assets/garden/pepper-2.svg?v=2", "/assets/garden/pepper-3.svg?v=2", RIPE_ART.Pepper],
  "Ghost Pepper": frames("ghost-pepper", 4, "Ghost Pepper"),
};

// The fully grown picture of a crop (for the basket and your hand).
export const cropImage = (seed: SeedName) => CROP_FRAMES[seed][CROP_FRAMES[seed].length - 1];

// Which growth frame shows at this progress (0 to 1), and how far through that frame it is.
const growthStage = (count: number, progress: number) => {
  if (progress >= 1) return { frame: count - 1, through: 1 };
  const growing = count - 1;
  const exact = Math.max(0, progress) * growing;
  const frame = Math.min(growing - 1, Math.floor(exact));
  return { frame, through: Math.min(1, exact - frame) };
};

// size: once it's grown the crop shows at its size (a bit toned down so giants still fit the bed).
// animated (Settings > Beta > Plant growth animations): each crop grows with its own animation
// instead of jumping from picture to picture (see crop-growth.tsx).
// regrow: for plants that keep fruiting, how far their next crop is (0 to 1).
export function CropArt({ seed, progress, size = 1, animated = false, regrow }: { seed: SeedName; progress: number; size?: number; animated?: boolean; regrow?: number }) {
  const list = CROP_FRAMES[seed];
  const ready = progress >= 1;
  if (animated) return <AnimatedCrop seed={seed} progress={progress} size={size} regrow={regrow} />;
  const { frame } = growthStage(list.length, progress);
  return <img src={list[frame]} alt="" className={`garden-growth${ready ? " is-ready" : ""}`} style={ready ? { scale: String(0.75 + size * 0.3) } : undefined} draggable={false} />;
}
