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

