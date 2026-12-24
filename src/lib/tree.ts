import * as THREE from "three";
import { mulberry32 } from "./rng";
import { PROJECT_Y, TL } from "./path";
import { projects } from "./projects";

interface BranchDef {
  pts: THREE.Vector3[];
  r0: number;
  r1: number;
  start: number;
  dur: number;
  depth: number;
  profile?: (t: number) => number;
}

export interface TreeNode {
  slug: string;
  pos: THREE.Vector3;
  base: THREE.Vector3;
  tip: THREE.Vector3;
  curve: THREE.CatmullRomCurve3;
  dir: THREE.Vector3;
  phi: number;
  p: number;
  s: number;
  e: number;
  appear: number;
  side: number;
}

export interface LeafData {
  positions: Float32Array;
  starts: Float32Array;
  sizes: Float32Array;
  seeds: Float32Array;
  count: number;
}

export interface StrandData {
  positions: Float32Array;
  us: Float32Array;
  seeds: Float32Array;
  starts: Float32Array;
  count: number;
}

export interface TreeData {
  geometry: THREE.BufferGeometry;
  leaves: LeafData;
  strands: StrandData;
  nodes: TreeNode[];
}

const UP = new THREE.Vector3(0, 1, 0);
const TRUNK_BOTTOM = -4.5;
const TRUNK_TOP = 33;

export const trunkCenter = (y: number) =>
  new THREE.Vector3(Math.sin(y * 0.21) * 0.9 + Math.sin(y * 0.52) * 0.25, y, Math.cos(y * 0.17) * 0.8);

export const trunkRadius = (y: number) => 1.15 + 2.9 * Math.exp(-((y - TRUNK_BOTTOM) / 37.5) * 5.4);

interface Leaf {
  p: THREE.Vector3;
  start: number;
  size: number;
}

function twig(
  out: BranchDef[],
  leaves: Leaf[],
  rand: () => number,
  start: THREE.Vector3,
  dir: THREE.Vector3,
  len: number,
  r0: number,
  depth: number,
  maxDepth: number,
  win: number,
  baseDur: number,
) {
  const n = 8;
  const seg = len / n;
  const d = dir.clone().normalize();
  const p = start.clone();
  const pts = [p.clone()];
  const wx = (rand() - 0.5) * 0.5;
  const wz = (rand() - 0.5) * 0.5;
  for (let i = 1; i <= n; i++) {
    d.x += (rand() - 0.5) * 0.16 + wx * 0.12;
    d.z += (rand() - 0.5) * 0.16 + wz * 0.12;
    d.y += (rand() - 0.5) * 0.1 + 0.045;
    d.normalize();
    p.addScaledVector(d, seg);
    pts.push(p.clone());
  }
  const dur = baseDur * (0.6 + len / 14);
  out.push({ pts, r0, r1: Math.max(r0 * 0.3, 0.045), start: win, dur, depth });

  if (depth < maxDepth) {
    for (let k = 0; k < 3; k++) {
      const t = 0.3 + k * 0.24 + rand() * 0.08;
      const idx = Math.min(n - 1, Math.floor(t * n));
      const tangent = pts[idx + 1].clone().sub(pts[idx]).normalize();
      const sign = k % 2 === 0 ? 1 : -1;
      const cd = tangent.clone().applyAxisAngle(UP, sign * (0.7 + rand() * 0.5));
      cd.y += 0.18;
      twig(out, leaves, rand, pts[idx], cd, len * (0.5 + rand() * 0.15), r0 * 0.58, depth + 1, maxDepth, win + dur * t, baseDur);
    }
  }

  const cluster = depth === 0 ? 24 : depth === 1 ? 34 : 18;
  const startT = depth === 0 ? 0.7 : 0.35;
  for (let k = 0; k < cluster; k++) {
    const t = startT + rand() * (1 - startT);
    const c = pts[Math.min(n, Math.round(t * n))];
    const rad = depth === 0 ? 1.2 : 1.6;
    leaves.push({
      p: new THREE.Vector3(c.x + (rand() - 0.5) * rad * 2, c.y + (rand() - 0.5) * rad * 1.4, c.z + (rand() - 0.5) * rad * 2),
      start: win + dur * t + 0.008,
      size: 0.7 + rand() * 0.8,
    });
  }
}

interface StrandPts {
  pts: THREE.Vector3[];
  seed: number;
  start: number;
}

const STRAND_N = 180;

function makeStrand(rand: () => number, q: THREE.Vector3, start: number, trunk: boolean): StrandPts {
  const R0 = Math.hypot(q.x, q.z);
  const a0 = Math.atan2(q.z, q.x);
  const turns = (rand() < 0.5 ? -1 : 1) * (trunk ? 1.2 + rand() * 1.6 : 0.5 + rand() * 1.1) * Math.PI * 2;
  const yEnd = 35 + rand() * 20;
  const Rend = 2 + rand() * (trunk ? 4 : 9);
  const bulge = trunk ? 0.5 + rand() * 1.2 : 2 + rand() * 6;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= STRAND_N; i++) {
    const t = i / STRAND_N;
    const e = t * t * (3 - 2 * t);
    const r = R0 + (Rend - R0) * e + bulge * Math.sin(Math.PI * t);
    const a = a0 + turns * e;
    const y = q.y + (yEnd - q.y) * Math.pow(t, 0.85) + Math.sin(t * 9 + start * 40) * 0.35;
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return { pts, seed: rand() * 6.283, start };
}

function packStrands(list: StrandPts[]): StrandData {
  const n = list.length * (STRAND_N + 1);
  const positions = new Float32Array(n * 3);
  const us = new Float32Array(n);
  const seeds = new Float32Array(n);
  const starts = new Float32Array(n);
  let k = 0;
  list.forEach((s) => {
    s.pts.forEach((p, i) => {
      positions[k * 3] = p.x;
      positions[k * 3 + 1] = p.y;
      positions[k * 3 + 2] = p.z;
      us[k] = i / STRAND_N;
      seeds[k] = s.seed;
      starts[k] = s.start;
      k++;
    });
  });
  return { positions, us, seeds, starts, count: n };
}

let cached: TreeData | null = null;
export function getTree(): TreeData {
  return (cached ??= buildTree(1337));
}

export function buildTree(seed = 1337): TreeData {
  const rand = mulberry32(seed);
  const branches: BranchDef[] = [];
  const leaves: Leaf[] = [];
  const nodes: TreeNode[] = [];
  const strands: StrandPts[] = [];

  const trunkPts: THREE.Vector3[] = [];
  for (let y = TRUNK_BOTTOM; y <= TRUNK_TOP + 0.1; y += 3) trunkPts.push(trunkCenter(y));
  branches.push({
    pts: trunkPts,
    r0: 3.9,
    r1: 1.1,
    start: 0,
    dur: 0.35,
    depth: 0,
    profile: (t) => 1.15 + 2.9 * Math.exp(-t * 5.4),
  });

  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + rand() * 0.35;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const pts = [
      new THREE.Vector3(cx * 1.6, 0.5, cz * 1.6),
      new THREE.Vector3(cx * 4.2, -2.0, cz * 4.2),
      new THREE.Vector3(cx * 8 + cz * 1.5, -3.4, cz * 8 - cx * 1.5),
      new THREE.Vector3(cx * 12.5 - cz * 1.2, -4.6, cz * 12.5 + cx * 1.2),
      new THREE.Vector3(cx * 17, -6.2, cz * 17),
    ];
    branches.push({ pts, r0: 1.7, r1: 0.14, start: 0, dur: TL.unit * 1.6, depth: 0 });
    for (let j = 0; j < 2; j++) {
      const t = 0.5 + j * 0.25;
      const base = pts[Math.round(t * 4)];
      const d = new THREE.Vector3(cx, -0.25, cz).applyAxisAngle(UP, (j === 0 ? 1 : -1) * (0.7 + rand() * 0.3));
      const sub: THREE.Vector3[] = [base.clone()];
      const cur = base.clone();
      for (let s = 1; s <= 4; s++) {
        d.y = Math.max(d.y - 0.05, -0.5);
        cur.addScaledVector(d.clone().normalize(), 2.2);
        cur.y = Math.max(cur.y - 0.3, -6.5);
        sub.push(cur.clone());
      }
      branches.push({ pts: sub, r0: 0.55, r1: 0.08, start: TL.unit * 0.3, dur: TL.unit * 1.4, depth: 1 });
    }
  }

  const total = projects.length;
  projects.forEach((proj, i) => {
    const p = TL.c[i];
    const y = PROJECT_Y[i];
    const side = i % 2 === 0 ? 1 : -1;
    const phi = 0.4 + i * 1.26;
    const dir = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi));
    const perp = new THREE.Vector3(-dir.z, 0, dir.x);
    const start = trunkCenter(y).addScaledVector(dir, trunkRadius(y) * 0.2);
    const len = 13;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 9; s++) {
      const t = s / 9;
      const q = start
        .clone()
        .addScaledVector(dir, len * Math.pow(t, 0.95))
        .addScaledVector(perp, Math.sin(t * 3 + i * 1.7) * 1.3 * t + Math.sin(t * 8.5 + i * 2.3) * 0.28 * t);
      q.y += 1.3 * t + 3.4 * Math.pow(t, 1.6) - 0.8 * Math.sin(t * Math.PI) + Math.sin(t * 7 + i) * 0.22 * t;
      pts.push(q);
    }
    const win = TL.s[i] - TL.travelP;
    const limbDur = TL.travelP * 0.85;
    branches.push({ pts, r0: trunkRadius(y) * 0.68, r1: 0.2, start: win, dur: limbDur, depth: 0 });

    [0.22, 0.4, 0.58, 0.76].forEach((t, k) => {
      const idx = Math.round(t * 9);
      const tangent = pts[Math.min(9, idx + 1)].clone().sub(pts[idx]).normalize();
      const sign = k % 2 === 0 ? 1 : -1;
      const cd = tangent.clone().applyAxisAngle(UP, sign * (0.75 + rand() * 0.25));
      cd.y += 0.3;
      const rAt = trunkRadius(y) * 0.68 * (1 - t) + 0.2 * t;
      twig(branches, leaves, rand, pts[idx], cd, 8 - k * 0.9, rAt * 0.4, 0, 2, win + limbDur * t, TL.unit * 0.5);
    });

    for (let k = 0; k < 16; k++) {
      const tq = 0.15 + rand() * 0.85;
      const q = pts[Math.min(9, Math.round(tq * 9))].clone();
      strands.push(makeStrand(rand, q, win + limbDur * tq + 0.01, false));
    }

    const tip = pts[9].clone();
    for (let k = 0; k < 110; k++) {
      leaves.push({
        p: new THREE.Vector3(tip.x + (rand() - 0.5) * 4.5, tip.y + (rand() - 0.2) * 2.6, tip.z + (rand() - 0.5) * 4.5),
        start: win + limbDur - 0.01,
        size: 0.8 + rand() * 0.9,
      });
    }

    nodes.push({
      slug: proj.slug,
      pos: tip.clone().add(new THREE.Vector3(0, 0.9, 0)),
      base: start.clone(),
      tip,
      curve: new THREE.CatmullRomCurve3(pts.map((q) => q.clone()), false, "centripetal"),
      dir: dir.clone(),
      phi,
      p,
      s: TL.s[i],
      e: TL.e[i],
      appear: TL.s[i] - TL.travelP * 0.5,
      side,
    });
  });

  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + rand() * 0.4;
    const y = 25 + rand() * 6;
    const base = trunkCenter(y);
    const dir = new THREE.Vector3(Math.cos(a) * 0.9, 0.75 + rand() * 0.35, Math.sin(a) * 0.9);
    twig(branches, leaves, rand, base, dir, 10 + rand() * 3, 0.7, 0, 2, TL.e[TL.e.length - 2] + rand() * TL.unit * 1.6, TL.unit * 0.9);
  }

  for (let k = 0; k < 3400; k++) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * 15;
    leaves.push({
      p: new THREE.Vector3(Math.cos(a) * rr, 26 + rand() * 11 - (rr / 15) * 4, Math.sin(a) * rr),
      start: TL.e[TL.e.length - 2] + rand() * (TL.fin - TL.e[TL.e.length - 2]),
      size: 0.8 + rand() * 1.0,
    });
  }

  for (let k = 0; k < 34; k++) {
    const y = -2 + rand() * 18;
    const a = rand() * Math.PI * 2;
    const c = trunkCenter(y);
    const r = trunkRadius(y) + 0.25;
    strands.push(makeStrand(rand, new THREE.Vector3(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r), 0.01 + rand() * 0.25, true));
  }

  return { geometry: bake(branches), leaves: packLeaves(leaves), strands: packStrands(strands), nodes };
}

function packLeaves(leaves: Leaf[]): LeafData {
  const n = leaves.length;
  const positions = new Float32Array(n * 3);
  const starts = new Float32Array(n);
  const sizes = new Float32Array(n);
  const seeds = new Float32Array(n);
  const rand = mulberry32(99);
  leaves.forEach((l, i) => {
    positions[i * 3] = l.p.x;
    positions[i * 3 + 1] = l.p.y;
    positions[i * 3 + 2] = l.p.z;
    starts[i] = l.start;
    sizes[i] = l.size;
    seeds[i] = rand() * 6.283;
  });
  return { positions, starts, sizes, seeds, count: n };
}

