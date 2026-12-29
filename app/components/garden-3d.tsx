"use client";

// The 3D Garden (everyone since v2.6): the ground, dirt rows, fence, gate, sign, trees and sky are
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
import { FRONT, GARDEN, GATE, ROWS, ROW_FENCES, ROW_GAP, SIGN, WALK_AREA, WORLD, seeded } from "./garden-art";

type Point = { x: number; y: number };
export type Garden3DView = WalkView & { pick: (clientX: number, clientY: number) => Point | null };

// How high the dirt rows stand (plants are drawn on top of them).
export const ROW_HEIGHT = 10;
const FOV = 45;
const PITCH = (40 * Math.PI) / 180;

// Bands of 3D drawn above the 2D sprites, by z-index (see the note at the top).
const BANDS = [
  { layer: 1, z: GARDEN.y },          // the back fence
  { layer: 2, z: FRONT + 3 },         // the front fence and the gate
  { layer: 3, z: SIGN.y },            // the sign
  { layer: 4, z: 99990 },             // bushes in front of everything
  // The front of each plot's fence (one band per distinct front line).
  ...Array.from(new Set(ROW_FENCES.map((fence) => fence.bottom))).map((z, index) => ({ layer: 5 + index, z: z + 1 })),
];
const rowFrontLayer = (bottom: number) => BANDS.find((band) => band.layer >= 5 && band.z === bottom + 1)!.layer;

// Block colours. Everything in the 3D Garden is made of square blocks with studs on top.
const WOOD = "#c98a4e";
const WOOD_DARK = "#7c4a24";
const LEAVES = ["#3e9c35", "#4bb040", "#2f8a2c", "#58bf45"];
const FLOWERS = ["#ffffff", "#ffd23f", "#ff8fb8", "#ff7a45", "#c86bff"];
const GRASS = "#55b83c";
const LAWN = "#64c447";
const DIRT = "#8a5a32";
const PATH = ["#d9b77e", "#c9a06a", "#e3c992"];
// One stud is 20 garden pixels across.
const STUD = 20;
// The plain (no stud) spot of the stud picture, used for the sides of blocks.
const SIDE_UV = [0.5, 0.05];

// A block (x, y: where its middle sits on the ground; h: how high its bottom is), in one colour so
// many blocks can be merged into one mesh. Tops get studs lined up on the world's stud grid.
function block(width: number, height: number, depth: number, color: string, x: number, bottom: number, y: number) {
  const g = new THREE.BoxGeometry(width, height, depth).toNonIndexed();
  g.translate(x, bottom + height / 2, y);
  const tint = new THREE.Color(color);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const position = g.attributes.position, normal = g.attributes.normal;
  for (let index = 0; index < count; index += 1) {
    colors.set([tint.r, tint.g, tint.b], index * 3);
    if (Math.abs(normal.getY(index)) > 0.5) uvs.set([position.getX(index) / STUD, -position.getZ(index) / STUD], index * 2);
    else uvs.set(SIDE_UV, index * 2);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return g;
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// One stud, grey so it takes on each block's colour: a rounded square bump with a darker "L" of
// shadow down its left and bottom edges and a light edge on the top and right, on a flat base.
function studTexture() {
  const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, radius: number) => {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + size, y, x + size, y + size, radius);
    ctx.arcTo(x + size, y + size, x, y + size, radius);
    ctx.arcTo(x, y + size, x, y, radius);
    ctx.arcTo(x, y, x + size, y, radius);
    ctx.closePath();
  };
  const texture = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = "#eeeeee";
    ctx.fillRect(0, 0, 64, 64);
    // The shadow "L": the same square, nudged left and down.
    ctx.fillStyle = "#9a9a9a";
    roundRect(ctx, 13, 19, 34, 7);
    ctx.fill();
    // A light rim on the top and right.
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, 19, 13, 34, 7);
    ctx.fill();
    // The stud's face.
    ctx.fillStyle = "#f2f2f2";
    roundRect(ctx, 16, 16, 34, 7);
    ctx.fill();
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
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
  return canvasTexture(4, 256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#ffc98a");
    gradient.addColorStop(0.55, "#ffe2b8");
    gradient.addColorStop(1, "#fff4de");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 4, 256);
  });
}

function buildScene(lite: boolean, signText: string) {
  const scene = new THREE.Scene();
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(thing: T) => { disposables.push(thing); return thing; };
  const sky = keep(skyTexture());
  scene.fog = new THREE.Fog("#ffe8c4", 1600, 4800);

  // Bright, even light, like a toy world.
  const hemi = new THREE.HemisphereLight("#fff8ea", "#6a8a4a", 1.9);
  hemi.layers.enableAll();
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff2dc", 2.1);
  sun.layers.enableAll();
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1100, right: 1100, top: 1100, bottom: -1100, near: 10, far: 4000 });
  sun.shadow.camera.layers.enableAll();
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  const studs = keep(studTexture());
  const solid = keep(new THREE.MeshLambertMaterial({ vertexColors: true, map: studs }));
  const groups: Record<number, THREE.BufferGeometry[]> = {};
  const put = (layer: number, geometry: THREE.BufferGeometry) => (groups[layer] ||= []).push(geometry);

  // The ground: studded grass far past the edges of the map, fading into the fog.
  const groundStuds = keep(studs.clone());
  groundStuds.needsUpdate = true;
  const GROUND_W = 9000, GROUND_D = 7100;
  groundStuds.repeat.set(GROUND_W / STUD, GROUND_D / STUD);
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(GROUND_W, GROUND_D)), keep(new THREE.MeshLambertMaterial({ map: groundStuds, color: GRASS })));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD.width / 2, 0, WORLD.height / 2);
  ground.receiveShadow = !lite;
  scene.add(ground);

  // The lawn inside the fence, a slightly lighter green, with a dirt edge.
  const left = GARDEN.x, right = GARDEN.x + GARDEN.width, gateLeft = GATE.x - GATE.width / 2, gateRight = GATE.x + GATE.width / 2;
  const slab = (x0: number, y0: number, x1: number, y1: number, height: number, color: string, layer = 0) => put(layer, block(x1 - x0, height, y1 - y0, color, (x0 + x1) / 2, 0, (y0 + y1) / 2));
  slab(left, GARDEN.y, right, FRONT, 2, LAWN);
  slab(left, GARDEN.y, right, GARDEN.y + 30, 3, "#7a4a22");
  slab(left, FRONT - 30, gateLeft, FRONT, 3, "#7a4a22");
  slab(gateRight, FRONT - 30, right, FRONT, 3, "#7a4a22");
  slab(left, GARDEN.y, left + 30, FRONT, 3, "#7a4a22");
  slab(right - 30, GARDEN.y, right, FRONT, 3, "#7a4a22");

  // The dirt rows: raised blocks.
  ROWS.forEach((row) => slab(row.x, row.y, row.x + row.width, row.y + row.height, ROW_HEIGHT, DIRT));

  // A low fence around each plot, with a gap in the front.
  const lowPost = (x: number, y: number, layer: number) => {
    put(layer, block(10, 26, 10, WOOD_DARK, x, 0, y));
    put(layer, block(14, 5, 14, WOOD, x, 26, y));
  };
  const lowRailX = (from: number, to: number, y: number, layer: number) => { if (to - from > 1) [8, 17].forEach((h) => put(layer, block(to - from, 5, 5, WOOD, (from + to) / 2, h, y))); };
  const lowRailY = (from: number, to: number, x: number) => [8, 17].forEach((h) => put(0, block(5, 5, to - from, WOOD, x, h, (from + to) / 2)));
  const lowRun = (from: number, to: number, place: (at: number) => void) => {
    const count = Math.max(1, Math.round((to - from) / 60));
    for (let index = 0; index <= count; index += 1) place(from + ((to - from) * index) / count);
  };
  ROW_FENCES.forEach((fence) => {
    const front = rowFrontLayer(fence.bottom);
    const middle = (fence.left + fence.right) / 2, gapLeft = middle - ROW_GAP / 2, gapRight = middle + ROW_GAP / 2;
    lowRun(fence.left, fence.right, (x) => lowPost(x, fence.top, 0));
    lowRailX(fence.left, fence.right, fence.top, 0);
    lowRun(fence.left, fence.right, (x) => { if (Math.abs(x - middle) > ROW_GAP / 2 + 8) lowPost(x, fence.bottom, front); });
    lowPost(gapLeft, fence.bottom, front);
    lowPost(gapRight, fence.bottom, front);
    lowRailX(fence.left, gapLeft, fence.bottom, front);
    lowRailX(gapRight, fence.right, fence.bottom, front);
    [fence.leftSide && fence.left, fence.rightSide && fence.right].forEach((x) => {
      if (x === false) return;
      lowRun(fence.top, fence.bottom, (y) => lowPost(x, y, 0));
      lowRailY(fence.top, fence.bottom, x);
    });
  });

  // The path out of the gate: square tiles in a checker of sandy colours.
  const random = seeded(20261114);
  for (let y = FRONT - 30; y < WALK_AREA.bottom + 600; y += 40) {
    for (let x = gateLeft + 10; x < gateRight - 10; x += 40) {
      put(0, block(38, 3 + Math.floor(random() * 2), 38, PATH[Math.floor(random() * PATH.length)], x + 20, 0, y + 20));
    }
  }

  // The fence: square posts with a flat cap every ~110px, two rails, and a gap for the gate.
  const post = (x: number, y: number, layer: number) => {
    put(layer, block(16, 58, 16, WOOD_DARK, x, 0, y));
    put(layer, block(22, 8, 22, WOOD, x, 58, y));
  };
  const railX = (from: number, to: number, y: number, layer: number) => [16, 36].forEach((h) => put(layer, block(to - from, 10, 8, WOOD, (from + to) / 2, h, y)));
  const railY = (from: number, to: number, x: number, layer: number) => [16, 36].forEach((h) => put(layer, block(8, 10, to - from, WOOD, x, h, (from + to) / 2)));
  const run = (from: number, to: number, place: (at: number) => void) => {
    const count = Math.max(1, Math.round((to - from) / 110));
    for (let index = 0; index <= count; index += 1) place(from + ((to - from) * index) / count);
  };
  run(left, right, (x) => post(x, GARDEN.y, 1));
  railX(left, right, GARDEN.y, 1);
  run(left, gateLeft, (x) => { if (x < gateLeft - 20) post(x, FRONT, 2); });
  run(gateRight, right, (x) => { if (x > gateRight + 20) post(x, FRONT, 2); });
  railX(left, gateLeft, FRONT, 2);
  railX(gateRight, right, FRONT, 2);
  run(GARDEN.y + 110, FRONT - 110, (y) => { post(left, y, 0); post(right, y, 0); });
  railY(GARDEN.y, FRONT, left, 0);
  railY(GARDEN.y, FRONT, right, 0);
  // The gateway: two tall posts with block caps and a beam across the top.
  [gateLeft, gateRight].forEach((x) => {
    put(2, block(24, 96, 24, WOOD_DARK, x, 0, FRONT));
    put(2, block(30, 14, 30, WOOD, x, 96, FRONT));
  });
  put(2, block(GATE.width + 50, 14, 12, WOOD, GATE.x, 80, FRONT));

  // Flowers along the inside of the fence: a stem block and a flower cube
  // (the front row is drawn over Breadlets behind it).
  const flower = (x: number, y: number, layer: number) => {
    const height = 14 + Math.floor(random() * 3) * 4;
    put(layer, block(4, height, 4, "#2f8a2c", x, 0, y));
    put(layer, block(12, 10, 12, FLOWERS[Math.floor(random() * FLOWERS.length)], x, height, y));
    put(layer, block(5, 2, 5, "#ffd23f", x, height + 10, y));
  };
  for (let x = GARDEN.x + 46; x < GARDEN.x + GARDEN.width - 30; x += 40 + Math.floor(random() * 2) * 20) {
    flower(x, GARDEN.y + 44, 0);
    if (Math.abs(x - GATE.x) > GATE.width / 2 + 24) flower(x + 8, FRONT - 14, 2);
  }

  // The sign by the gate: a board on two block legs with the garden's name.
  put(3, block(10, 74, 10, WOOD_DARK, SIGN.x - 52, 0, SIGN.y));
  put(3, block(10, 74, 10, WOOD_DARK, SIGN.x + 52, 0, SIGN.y));
  const words = keep(signTexture(signText));
  const plank = keep(new THREE.MeshLambertMaterial({ color: WOOD }));
  const board = new THREE.Mesh(keep(new THREE.BoxGeometry(150, 62, 10)), [plank, plank, plank, plank, keep(new THREE.MeshLambertMaterial({ map: words })), plank]);
  board.position.set(SIGN.x, 74, SIGN.y + 2);
  board.castShadow = !lite;
  board.layers.set(3);
  scene.add(board);

  // Block trees all around (none in front of the camera), and block bushes.
  const snap = (value: number) => Math.round(value / STUD) * STUD;
  const tree = (x: number, y: number) => {
    const trunk = 60 + Math.floor(random() * 4) * 15, size = 80 + Math.floor(random() * 3) * 20;
    const leaves = () => LEAVES[Math.floor(random() * LEAVES.length)];
    put(0, block(24, trunk, 24, WOOD_DARK, x, 0, y));
    put(0, block(size, size * 0.7, size, leaves(), x, trunk, y));
    put(0, block(size * 0.65, size * 0.45, size * 0.65, leaves(), x + snap((random() - 0.5) * 20), trunk + size * 0.7, y + snap((random() - 0.5) * 20)));
  };
  const bush = (x: number, y: number, layer: number) => {
    const size = 30 + Math.floor(random() * 3) * 10;
    put(layer, block(size, size * 0.75, size, LEAVES[Math.floor(random() * LEAVES.length)], x, 0, y));
    if (random() < 0.6) put(layer, block(size * 0.6, size * 0.5, size * 0.6, LEAVES[Math.floor(random() * LEAVES.length)], x + size * 0.55, 0, y + 6));
  };
  const keepClear = (x: number, y: number, pad: number) => x > WALK_AREA.left - pad && x < WALK_AREA.right + pad && y > WALK_AREA.top - pad && y < WALK_AREA.bottom + pad;
  let placed = 0;
  for (let tries = 0; placed < (lite ? 45 : 110) && tries < 3000; tries += 1) {
    const x = snap(-900 + random() * (WORLD.width + 1800)), y = snap(-1100 + random() * (WALK_AREA.bottom + 1300));
    if (keepClear(x, y, 140)) continue;
    // Nothing tall south of the walking area and in line with it: it would block the view.
    if (y > WALK_AREA.bottom - 300 && x > WALK_AREA.left - 500 && x < WALK_AREA.right + 500) continue;
    tree(x, y);
    placed += 1;
  }
  for (let index = 0; index < (lite ? 14 : 34); index += 1) bush(snap(WALK_AREA.left - 120 + random() * (WALK_AREA.right - WALK_AREA.left + 240)), snap(WALK_AREA.top - 60 - random() * 140), 0);
  for (let x = WALK_AREA.left + 20; x < WALK_AREA.right; x += 110 + random() * 90) {
    if (Math.abs(x - GATE.x) < 110) continue;
    bush(snap(x), snap(WALK_AREA.bottom + 50 + random() * 60), 4);
  }

  Object.entries(groups).forEach(([layer, list]) => {
    if (!list.length) return;
    const mesh = new THREE.Mesh(keep(mergeGeometries(list)!), solid);
    list.forEach((geometry) => geometry.dispose());
    mesh.layers.set(Number(layer));
    mesh.castShadow = !lite;
    mesh.receiveShadow = !lite;
    scene.add(mesh);
  });

  // A few flat block clouds far off.
  const clouds: THREE.BufferGeometry[] = [];
  if (!lite) for (let index = 0; index < 9; index += 1) {
    const x = -1200 + random() * (WORLD.width + 2400), y = -2600 - random() * 900, h = 700 + random() * 400;
    for (let puff = 0; puff < 3; puff += 1) clouds.push(block(160 + random() * 120, 50 + puff * 10, 100 + random() * 60, "#fffaf0", x + puff * 110, h + (puff === 1 ? 30 : 0), y + random() * 60));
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
