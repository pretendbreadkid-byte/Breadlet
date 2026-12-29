"use client";

// The 3D Garden (owner test, v2.3): the ground, dirt rows, fence, gate, sign, trees and sky are
// real 3D (three.js). Plants, props and Breadlets stay the 2D pictures they always were: they're
// HTML on top of the 3D view, stood up at their spot and sized by how far away they are
// (useWalkWorld moves them every frame through the view this sets up).
//
// HTML always draws over the 3D picture, so anything 2D that should go BEHIND a 3D thing (walking
// behind the front fence) needs that 3D thing drawn again above it. Those things are split into
// bands: each band is drawn on its own see-through canvas whose z-index sits in the same order
// as the 2D sprites (a sprite's z-index is its y), so a Breadlet north of the front fence is under it.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { WalkView } from "./walk-world";
import { FRONT, GARDEN, GATE, ROWS, SIGN, WALK_AREA, WORLD, seeded } from "./garden-art";

type Point = { x: number; y: number };
export type Garden3DView = WalkView & { pick: (clientX: number, clientY: number) => Point | null };

// How high the dirt rows stand (plants are drawn on top of them).
export const ROW_HEIGHT = 8;
const FOV = 45;
const PITCH = (40 * Math.PI) / 180;

// Bands of 3D drawn above the 2D sprites, by z-index (see the note at the top).
const BANDS = [
  { layer: 1, z: GARDEN.y },          // the back fence
  { layer: 2, z: FRONT + 3 },         // the front fence and the gate
  { layer: 3, z: SIGN.y },            // the sign
  { layer: 4, z: 99990 },             // bushes in front of everything
];

const WOOD = "#d79b5c";
const WOOD_DARK = "#8a5428";
const LEAVES = ["#3f9a2e", "#4aa634", "#2f8a2c", "#57b83d"];
const FLOWERS = ["#ffffff", "#ffd23f", "#ff8fb8", "#ff7a45"];

// Gives a shape one colour (so many shapes can be merged into one mesh) and lifts it to (x, h, y).
function piece(geometry: THREE.BufferGeometry, color: string, x: number, h: number, y: number, turn = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (turn) g.rotateY(turn);
  g.translate(x, h, y);
  const tint = new THREE.Color(color);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let index = 0; index < colors.length; index += 3) { colors[index] = tint.r; colors[index + 1] = tint.g; colors[index + 2] = tint.b; }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat?: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(repeat, repeat); }
  texture.anisotropy = 4;
  return texture;
}

function grassTexture(base: string, salt: number) {
  return canvasTexture(256, (ctx) => {
    const random = seeded(salt);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let index = 0; index < 26; index += 1) {
      const light = random() < 0.5;
      ctx.fillStyle = light ? "rgba(141,220,98,.16)" : "rgba(40,120,30,.14)";
      ctx.beginPath();
      ctx.ellipse(random() * 256, random() * 256, 20 + random() * 40, 12 + random() * 26, random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let index = 0; index < 220; index += 1) {
      const x = random() * 256, y = random() * 256, lean = (random() - 0.5) * 6;
      ctx.strokeStyle = ["#4aa634", "#6fcf4f", "#3f9a2e", "#7ad85a"][index % 4];
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean / 2, y - 4, x + lean, y - 7); ctx.stroke();
    }
  });
}

function dirtTexture() {
  return canvasTexture(128, (ctx) => {
    const random = seeded(31);
    ctx.fillStyle = "#8a5a32";
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 8; y < 128; y += 22) { ctx.fillStyle = "rgba(60,32,12,.35)"; ctx.fillRect(0, y, 128, 5); ctx.fillStyle = "rgba(190,130,80,.25)"; ctx.fillRect(0, y + 6, 128, 3); }
    for (let index = 0; index < 90; index += 1) { ctx.fillStyle = random() < 0.5 ? "rgba(60,32,12,.4)" : "rgba(200,150,100,.35)"; ctx.fillRect(random() * 128, random() * 128, 2, 2); }
  });
}

// The sign's face (150 x 62 in the world, so the picture is the same shape), redrawn once the
// game's font has loaded.
function signTexture(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 248;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const draw = () => {
    ctx.fillStyle = WOOD;
    ctx.fillRect(0, 0, 600, 248);
    ctx.fillStyle = "rgba(90,51,23,.2)";
    for (let y = 60; y < 248; y += 62) ctx.fillRect(0, y, 600, 5);
    ctx.strokeStyle = "#5a3317";
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 586, 234);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let size = 110;
    const font = () => `${size}px DynaPuff, Nunito, system-ui, sans-serif`;
    ctx.font = font();
    while (ctx.measureText(text).width > 520 && size > 36) { size -= 4; ctx.font = font(); }
    ctx.lineWidth = size / 6;
    ctx.strokeStyle = "#3B1F0E";
    ctx.lineJoin = "round";
    ctx.strokeText(text, 300, 128);
    ctx.fillStyle = "#fff3df";
    ctx.fillText(text, 300, 128);
    texture.needsUpdate = true;
  };
  draw();
  void document.fonts?.load("110px DynaPuff").then(draw, () => undefined);
  return texture;
}

function skyTexture() {
  return canvasTexture(256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#ffc98a");
    gradient.addColorStop(0.55, "#ffe2b8");
    gradient.addColorStop(1, "#fff4de");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  });
}

// A rounded rectangle lying flat on the ground (x, y in garden pixels), raised to height.
function roundedSlab(x: number, y: number, width: number, depth: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const r = Math.min(radius, width / 2, depth / 2);
  shape.moveTo(r, 0);
  shape.lineTo(width - r, 0); shape.quadraticCurveTo(width, 0, width, r);
  shape.lineTo(width, depth - r); shape.quadraticCurveTo(width, depth, width - r, depth);
  shape.lineTo(r, depth); shape.quadraticCurveTo(0, depth, 0, depth - r);
  shape.lineTo(0, r); shape.quadraticCurveTo(0, 0, r, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelThickness: 2, bevelSize: 3, bevelSegments: 2, curveSegments: 6 });
  // The shape is drawn in x/y; turn it so it lies on the ground with its top facing up.
  geometry.rotateX(Math.PI / 2);
  geometry.translate(x, height, y);
  return geometry;
}

function buildScene(lite: boolean, signText: string) {
  const scene = new THREE.Scene();
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(thing: T) => { disposables.push(thing); return thing; };
  const sky = keep(skyTexture());
  scene.fog = new THREE.Fog("#ffe8c4", 1500, 4600);

  const hemi = new THREE.HemisphereLight("#fff4dc", "#4a7a2a", 1.5);
  hemi.layers.enableAll();
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff0d0", 2.4);
  sun.layers.enableAll();
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1100, right: 1100, top: 1100, bottom: -1100, near: 10, far: 4000 });
  sun.shadow.camera.layers.enableAll();
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  const solid = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const add = (geometries: THREE.BufferGeometry[], layer: number, shadows = true) => {
    if (!geometries.length) return;
    const merged = keep(mergeGeometries(geometries)!);
    geometries.forEach((geometry) => geometry.dispose());
    const mesh = new THREE.Mesh(merged, solid);
    mesh.layers.set(layer);
    mesh.castShadow = shadows && !lite;
    mesh.receiveShadow = !lite;
    scene.add(mesh);
  };

  // The ground: grass far past the edges of the map, fading into the fog.
  const grass = keep(grassTexture("#5cbd40", 77));
  grass.repeat.set(9000 / 260, 7000 / 260);
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(9000, 7000)), keep(new THREE.MeshLambertMaterial({ map: grass })));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD.width / 2, 0, WORLD.height / 2);
  ground.receiveShadow = !lite;
  scene.add(ground);

  // The lawn inside the fence (mowed stripes) and the dirt edge around it.
  const lawnMap = keep(canvasTexture(256, (ctx) => {
    ctx.fillStyle = "#63c447"; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.fillRect(0, 0, 128, 256);
  }, 1));
  lawnMap.repeat.set(GARDEN.width / 280, 1);
  const flat = (width: number, depth: number, x: number, y: number, lift: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(width, depth)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x + width / 2, lift, y + depth / 2);
    mesh.receiveShadow = !lite;
    scene.add(mesh);
    return mesh;
  };
  flat(GARDEN.width, GARDEN.height, GARDEN.x, GARDEN.y, 0.8, keep(new THREE.MeshLambertMaterial({ map: lawnMap, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  const edge = keep(new THREE.MeshLambertMaterial({ color: "#7a4a22", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  flat(GARDEN.width, 30, GARDEN.x, GARDEN.y, 1.2, edge);
  flat(GATE.x - GATE.width / 2 - GARDEN.x, 30, GARDEN.x, FRONT - 30, 1.2, edge);
  flat(GARDEN.x + GARDEN.width - GATE.x - GATE.width / 2, 30, GATE.x + GATE.width / 2, FRONT - 30, 1.2, edge);
  flat(30, GARDEN.height, GARDEN.x, GARDEN.y, 1.2, edge);
  flat(30, GARDEN.height, GARDEN.x + GARDEN.width - 30, GARDEN.y, 1.2, edge);
  // The path out of the gate, with stepping stones.
  flat(GATE.width - 20, WALK_AREA.bottom + 600 - FRONT, GATE.x - GATE.width / 2 + 10, FRONT - 30, 1.0, keep(new THREE.MeshLambertMaterial({ color: "#c9a06a", polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  const stones: THREE.BufferGeometry[] = [];
  for (let y = FRONT + 30; y < WALK_AREA.bottom + 560; y += 64) stones.push(piece(new THREE.CylinderGeometry(22, 24, 3, 9), "#e3cfa6", GATE.x + ((y / 64) % 2 ? -18 : 18), 2, y));
  add(stones, 0, false);

  // The dirt rows, raised a little, with furrows.
  const dirt = keep(dirtTexture());
  dirt.wrapS = dirt.wrapT = THREE.RepeatWrapping;
  dirt.repeat.set(1 / 128, 1 / 128);
  const dirtTop = keep(new THREE.MeshLambertMaterial({ map: dirt }));
  const dirtSide = keep(new THREE.MeshLambertMaterial({ color: "#6b4122" }));
  ROWS.forEach((row) => {
    const mesh = new THREE.Mesh(keep(roundedSlab(row.x, row.y, row.width, row.height, ROW_HEIGHT, 26)), [dirtTop, dirtSide]);
    mesh.receiveShadow = !lite;
    mesh.castShadow = !lite;
    scene.add(mesh);
  });

  // The fence: posts with pointed caps every ~110px, two rails, and a gap for the gate.
  const fence: Record<number, THREE.BufferGeometry[]> = { 0: [], 1: [], 2: [] };
  const post = (x: number, y: number, layer: number) => {
    fence[layer].push(piece(new THREE.BoxGeometry(16, 56, 16), WOOD_DARK, x, 28, y));
    fence[layer].push(piece(new THREE.ConeGeometry(11.5, 12, 4), WOOD_DARK, x, 62, y, Math.PI / 4));
  };
  const railX = (from: number, to: number, y: number, layer: number) => {
    [20, 40].forEach((h) => fence[layer].push(piece(new THREE.BoxGeometry(to - from, 9, 6), WOOD, (from + to) / 2, h, y)));
  };
  const railY = (from: number, to: number, x: number, layer: number) => {
    [20, 40].forEach((h) => fence[layer].push(piece(new THREE.BoxGeometry(6, 9, to - from), WOOD, x, h, (from + to) / 2)));
  };
  const run = (from: number, to: number, place: (at: number) => void) => {
    const count = Math.max(1, Math.round((to - from) / 110));
    for (let index = 0; index <= count; index += 1) place(from + ((to - from) * index) / count);
  };
  const left = GARDEN.x, right = GARDEN.x + GARDEN.width, gateLeft = GATE.x - GATE.width / 2, gateRight = GATE.x + GATE.width / 2;
  run(left, right, (x) => post(x, GARDEN.y, 1));
  railX(left, right, GARDEN.y, 1);
  run(left, gateLeft, (x) => { if (x < gateLeft - 20) post(x, FRONT, 2); });
  run(gateRight, right, (x) => { if (x > gateRight + 20) post(x, FRONT, 2); });
  railX(left, gateLeft, FRONT, 2);
  railX(gateRight, right, FRONT, 2);
  run(GARDEN.y + 110, FRONT - 110, (y) => { post(left, y, 0); post(right, y, 0); });
  railY(GARDEN.y, FRONT, left, 0);
  railY(GARDEN.y, FRONT, right, 0);
  // The gateway: two tall posts with knobs and a sign board across the top.
  [gateLeft, gateRight].forEach((x) => {
    fence[2].push(piece(new THREE.BoxGeometry(22, 96, 22), WOOD_DARK, x, 48, FRONT));
    fence[2].push(piece(new THREE.SphereGeometry(13, 10, 8), WOOD, x, 104, FRONT));
  });
  fence[2].push(piece(new THREE.BoxGeometry(GATE.width + 40, 12, 10), WOOD, GATE.x, 86, FRONT));
  Object.entries(fence).forEach(([layer, list]) => add(list, Number(layer)));

  // Flowers along the inside of the fence (the front row is drawn over Breadlets behind it).
  const random = seeded(20261114);
  const flowers: Record<number, THREE.BufferGeometry[]> = { 0: [], 2: [] };
  const flower = (x: number, y: number, layer: number) => {
    const height = 16 + random() * 10;
    flowers[layer].push(piece(new THREE.CylinderGeometry(1.6, 1.6, height, 4), "#2f8a2c", x, height / 2, y));
    flowers[layer].push(piece(new THREE.IcosahedronGeometry(6 + random() * 2, 0), FLOWERS[Math.floor(random() * FLOWERS.length)], x, height + 3, y));
    flowers[layer].push(piece(new THREE.SphereGeometry(2.6, 6, 4), "#ffd23f", x, height + 4, y + 5));
  };
  for (let x = GARDEN.x + 46; x < GARDEN.x + GARDEN.width - 30; x += 46 + random() * 30) {
    flower(x, GARDEN.y + 44, 0);
    if (Math.abs(x - GATE.x) > GATE.width / 2 + 24) flower(x + 8, FRONT - 14, 2);
  }
  Object.entries(flowers).forEach(([layer, list]) => add(list, Number(layer), false));

  // The sign by the gate: a board on two legs with the garden's name.
  const signLegs = [piece(new THREE.BoxGeometry(10, 70, 10), WOOD_DARK, SIGN.x - 52, 35, SIGN.y), piece(new THREE.BoxGeometry(10, 70, 10), WOOD_DARK, SIGN.x + 52, 35, SIGN.y)];
  add(signLegs, 3);
  const words = keep(signTexture(signText));
  const plank = keep(new THREE.MeshLambertMaterial({ color: WOOD }));
  const board = new THREE.Mesh(keep(new THREE.BoxGeometry(150, 62, 10)), [plank, plank, plank, plank, keep(new THREE.MeshLambertMaterial({ map: words })), plank]);
  board.position.set(SIGN.x, 74, SIGN.y + 2);
  board.castShadow = !lite;
  board.layers.set(3);
  scene.add(board);

  // Trees all around (none in front of the camera), and bushes.
  const trees: THREE.BufferGeometry[] = [];
  const bushes: Record<number, THREE.BufferGeometry[]> = { 0: [], 4: [] };
  const tree = (x: number, y: number) => {
    const height = 60 + random() * 50, size = 55 + random() * 30;
    trees.push(piece(new THREE.CylinderGeometry(10, 15, height, 7), WOOD_DARK, x, height / 2, y));
    for (let index = 0; index < 3; index += 1) {
      trees.push(piece(new THREE.IcosahedronGeometry(size * (1 - index * 0.18), 1), LEAVES[Math.floor(random() * LEAVES.length)], x + (random() - 0.5) * size * 0.6, height + size * 0.5 + index * size * 0.45, y + (random() - 0.5) * size * 0.4));
    }
  };
  const bush = (x: number, y: number, layer: number) => {
    const size = 20 + random() * 14;
    bushes[layer].push(piece(new THREE.IcosahedronGeometry(size, 1), LEAVES[Math.floor(random() * LEAVES.length)], x, size * 0.6, y));
    bushes[layer].push(piece(new THREE.IcosahedronGeometry(size * 0.7, 1), LEAVES[Math.floor(random() * LEAVES.length)], x + size * 0.7, size * 0.45, y + 4));
  };
  const keepClear = (x: number, y: number, pad: number) => x > WALK_AREA.left - pad && x < WALK_AREA.right + pad && y > WALK_AREA.top - pad && y < WALK_AREA.bottom + pad;
  let placed = 0;
  for (let tries = 0; placed < (lite ? 45 : 110) && tries < 3000; tries += 1) {
    const x = -900 + random() * (WORLD.width + 1800), y = -1100 + random() * (WALK_AREA.bottom + 1300);
    if (keepClear(x, y, 140)) continue;
    // Nothing tall south of the walking area and in line with it: it would block the view.
    if (y > WALK_AREA.bottom - 300 && x > WALK_AREA.left - 500 && x < WALK_AREA.right + 500) continue;
    tree(x, y);
    placed += 1;
  }
  add(trees, 0);
  for (let index = 0; index < (lite ? 14 : 34); index += 1) {
    const x = WALK_AREA.left - 120 + random() * (WALK_AREA.right - WALK_AREA.left + 240), y = WALK_AREA.top - 60 - random() * 140;
    bush(x, y, 0);
  }
  for (let x = WALK_AREA.left + 20; x < WALK_AREA.right; x += 110 + random() * 90) {
    if (Math.abs(x - GATE.x) < 110) continue;
    bush(x, WALK_AREA.bottom + 50 + random() * 60, 4);
  }
  Object.entries(bushes).forEach(([layer, list]) => add(list, Number(layer)));

  // A few soft clouds far off.
  const clouds: THREE.BufferGeometry[] = [];
  if (!lite) for (let index = 0; index < 9; index += 1) {
    const x = -1200 + random() * (WORLD.width + 2400), y = -2600 - random() * 900, h = 700 + random() * 400;
    for (let puff = 0; puff < 4; puff += 1) clouds.push(piece(new THREE.IcosahedronGeometry(80 + random() * 60, 1), "#fffaf0", x + puff * 90, h + random() * 40, y + random() * 60));
  }
  const cloudMesh = clouds.length ? new THREE.Mesh(keep(mergeGeometries(clouds)!), keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))) : null;
  clouds.forEach((geometry) => geometry.dispose());
  if (cloudMesh) scene.add(cloudMesh);

  return { scene, sun, sky, cloudMesh, dispose: () => disposables.forEach((thing) => thing.dispose()) };
}

export default function Garden3D({ viewRef, bandHostRef, lite, signText, onFail }: {
  viewRef: { current: Garden3DView | null };
  // The element the 2D sprites live in: the band canvases go in there, between them.
  bandHostRef: { current: HTMLElement | null };
  lite: boolean;
  signText: string;
  // No WebGL on this device: go back to the 2D garden.
  onFail: () => void;
}) {
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = bandHostRef.current;
    if (!canvas || !host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: "high-performance" });
    } catch {
      failRef.current();
      return;
    }
    const ratio = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
    renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled = !lite;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const built = buildScene(lite, signText);
    const { scene, sun, sky, cloudMesh } = built;
    const camera = new THREE.PerspectiveCamera(FOV, 1, 20, 9000);
    const bands = BANDS.map((band) => {
      const layer = document.createElement("canvas");
      layer.className = "garden-3d-band";
      layer.style.zIndex = String(band.z);
      host.appendChild(layer);
      return { ...band, canvas: layer, ctx: layer.getContext("2d")! };
    });

    const size = { width: 1, height: 1, focal: 1 };
    const resize = () => {
      const width = canvas.parentElement?.clientWidth || window.innerWidth;
      const height = canvas.parentElement?.clientHeight || window.innerHeight;
      size.width = width; size.height = height;
      size.focal = height / 2 / Math.tan((FOV * Math.PI) / 360);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      bands.forEach((band) => { band.canvas.width = Math.round(width * ratio); band.canvas.height = Math.round(height * ratio); });
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    // The camera sits behind and above you, far enough back that things near you are drawn at
    // about their usual 2D size.
    const look = new THREE.Vector3();
    let ready = false;
    const scratch = new THREE.Vector3();
    const inView = new THREE.Vector3();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const raycaster = new THREE.Raycaster();
    const hit = new THREE.Vector3();
    let time = 0;

    const view: Garden3DView = {
      frame: (me, seconds) => {
        time += seconds;
        const blend = ready ? 1 - Math.exp(-seconds * 9) : 1;
        ready = true;
        look.x += (me.x - look.x) * blend;
        look.z += (me.y - 40 - look.z) * blend;
        look.y = 20;
        const back = size.focal;
        camera.position.set(look.x, look.y + Math.sin(PITCH) * back, look.z + Math.cos(PITCH) * back);
        camera.lookAt(look);
        camera.updateMatrixWorld();
        sun.position.set(look.x - 700, 1400, look.z + 500);
        sun.target.position.set(look.x, 0, look.z);
        sun.target.updateMatrixWorld();
        if (cloudMesh) cloudMesh.position.x = Math.sin(time / 40) * 200;
        renderer.shadowMap.needsUpdate = true;
        // The bands first (each copied to its canvas), then the ground and the rest stay on the main canvas.
        scene.background = null;
        renderer.setClearColor(0x000000, 0);
        for (const band of bands) {
          camera.layers.set(band.layer);
          renderer.render(scene, camera);
          band.ctx.clearRect(0, 0, band.canvas.width, band.canvas.height);
          band.ctx.drawImage(canvas, 0, 0);
        }
        camera.layers.set(0);
        scene.background = sky;
        renderer.render(scene, camera);
      },
      project: (x, y, lift = 0) => {
        if (!ready) return null;
        inView.set(x, lift, y).applyMatrix4(camera.matrixWorldInverse);
        const depth = -inView.z;
        if (depth < 40) return null;
        scratch.set(x, lift, y).project(camera);
        return { x: ((scratch.x + 1) / 2) * size.width, y: ((1 - scratch.y) / 2) * size.height, scale: size.focal / depth };
      },
      pick: (clientX, clientY) => {
        const box = canvas.getBoundingClientRect();
        raycaster.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1), camera);
        return raycaster.ray.intersectPlane(ground, hit) ? { x: hit.x, y: hit.z } : null;
      },
    };
    viewRef.current = view;

    return () => {
      if (viewRef.current === view) viewRef.current = null;
      observer.disconnect();
      bands.forEach((band) => band.canvas.remove());
      built.dispose();
      renderer.dispose();
    };
  }, [bandHostRef, viewRef, lite, signText]);

  return <canvas ref={canvasRef} className="garden-3d-canvas" aria-hidden="true" />;
}
