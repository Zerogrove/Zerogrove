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

