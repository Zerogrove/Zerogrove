import * as THREE from "three";
import { trunkCenter, trunkRadius, type TreeNode } from "./tree";
import { TL } from "./path";

const UP = new THREE.Vector3(0, 1, 0);

export const START_POS = new THREE.Vector3(0, -2, 36);
export const START_LOOK = new THREE.Vector3(0, 8, 0);
export const RING_POS = new THREE.Vector3(0, 2.5, 24);

export interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fwd: THREE.Vector3;
  right: THREE.Vector3;
}

function finish(pos: THREE.Vector3, look: THREE.Vector3): Pose {
  const fwd = look.clone().sub(pos).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
  return { pos, look, fwd, right };
}

const perpOf = (n: TreeNode) => new THREE.Vector3(-n.dir.z, 0, n.dir.x);

export function holdPose(n: TreeNode, wide: boolean, focused: boolean): Pose {
  const d = n.dir;
  const mid = n.base.clone().lerp(n.tip, 0.5);
  const perp = perpOf(n);
  const rightOf = (pp: THREE.Vector3) => new THREE.Vector3().crossVectors(pp.clone().negate(), UP).normalize();
  if (Math.sign(d.dot(rightOf(perp))) !== n.side) perp.negate();
  const dist = wide ? 25 : 40;
  const pos = mid.clone().addScaledVector(perp, dist);
  pos.y += 3;
  const right = rightOf(perp);
  const look = mid.clone();
  if (wide) look.addScaledVector(right, -n.side * 3.2);
  else look.y -= 5;
  if (focused) pos.lerp(look, 0.18);
  return finish(pos, look);
}

export function poseA(n: TreeNode, wide: boolean): Pose {
  const pos = n.curve.getPointAt(0.07);
  pos.y += 2.5;
  pos.addScaledVector(perpOf(n), n.side * 2.0);
  const look = n.curve.getPointAt(1);
  look.y += wide ? 1.0 : -2;
  return finish(pos, look);
}

export function poseB(n: TreeNode, wide: boolean): Pose {
  const pos = n.curve.getPointAt(0.45);
  pos.y += 2.3;
  pos.addScaledVector(perpOf(n), n.side * 2.8);
  const look = n.tip.clone();
  look.y += wide ? 0.6 : -2;
  return finish(pos, look);
}

export function poseC(n: TreeNode, wide: boolean): Pose {
  const perp = perpOf(n);
  const dist = wide ? 11.5 : 12;
  const pos = n.tip.clone().addScaledVector(n.dir, -dist);
  pos.y += 1.4;
  pos.addScaledVector(perp, n.side * 1.2);
  const orb = n.pos.clone();
  const f0 = orb.clone().sub(pos).normalize();
  const r0 = new THREE.Vector3().crossVectors(f0, UP).normalize();
  const look = orb.clone();
  if (wide) look.addScaledVector(r0, 4.0);
  else look.y -= 2.3;
  return finish(pos, look);
}

export function facing(center: THREE.Vector3, fwd: THREE.Vector3) {
  const dummy = new THREE.Object3D();
  dummy.position.copy(center);
  dummy.lookAt(center.clone().sub(fwd));
  return dummy.quaternion.clone();
}

export function endPose(wide: boolean): Pose {
  return finish(new THREE.Vector3(0, -5, wide ? 50 : 88), new THREE.Vector3(0, 20, 0));
}

export function panelPlacement(n: TreeNode, wide: boolean, focused: boolean) {
  const h = holdPose(n, wide, focused);
  const k = focused ? 0.82 : 1;
  const center = h.pos.clone().addScaledVector(h.fwd, 13 * k);
  if (wide) center.addScaledVector(h.right, -n.side * 5.3 * k);
  else center.y -= 3.4 * k;
  const quat = facing(center, h.fwd);
  quat.multiply(new THREE.Quaternion().setFromAxisAngle(UP, -n.side * 0.1));
  return { pos: center, quat };
}

export function takeoverLayout(n: TreeNode, wide: boolean) {
  const C = poseC(n, wide);
  const D = n.pos.clone().sub(C.pos).dot(C.fwd);
  const center = C.pos.clone().addScaledVector(C.fwd, D);
  return { C, D, S: { pos: center, quat: facing(center, C.fwd) } };
}

const sstep = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * c * (c * (c * 6 - 15) + 10);
};

export interface PathOut {
  idx: number;
  wa: number;
  nextIdx: number;
  wb: number;
  orbOn: number;
  size: number;
  travel: number;
}

interface Seg {
  p0: number;
  p1: number;
  run: (u: number, pos: THREE.Vector3, look: THREE.Vector3, orb: THREE.Vector3, out: PathOut) => void;
}

const MINT_END = new THREE.Vector3(0, 27, 2);
const LAG = 9;

function trunkPts(yA: number, yB: number, aFrom: number, aTo: number, rad: number) {
  const pts: THREE.Vector3[] = [];
  const da = normAngle(aTo - aFrom);
  const steps = 8;
  for (let s = 0; s <= steps; s++) {
    const f = s / steps;
    const a = aFrom + da * f;
    const y = yA + (yB - yA) * f;
    const c = trunkCenter(y);
    pts.push(new THREE.Vector3(c.x + Math.sin(a) * (trunkRadius(y) + rad), y, c.z + Math.cos(a) * (trunkRadius(y) + rad)));
  }
  return pts;
}

function normAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const limbPts = (n: TreeNode, ts: number[]) =>
  ts.map((t) => {
    const q = n.curve.getPointAt(t);
    q.y += 1.2;
    return q;
  });

export function heroOrb() {
  return new THREE.Vector3(0, 15, 8);
}

function dwellSeg(p0: number, p1: number, i: number, n: TreeNode, C: Pose): Seg {
  const rel = C.pos.clone().sub(n.pos);
  const relLook = C.look.clone().sub(n.pos);
  const axis = UP;
  return {
    p0,
    p1,
    run: (u, pos, look, orb, out) => {
      const th = Math.PI * sstep((u - 0.8) / 0.2);
      pos.copy(rel).applyAxisAngle(axis, th).add(n.pos);
      look.copy(relLook).applyAxisAngle(axis, th).add(n.pos);
      orb.copy(n.pos);
      out.idx = i;
      out.wa = 1;
      out.wb = 0;
      out.orbOn = 1;
      out.size = 1;
      out.travel = 0;
    },
  };
}

function holdSeg(p0: number, p1: number, pose: Pose, at: THREE.Vector3, size: number): Seg {
  return {
    p0,
    p1,
    run: (_u, pos, look, orb, out) => {
      pos.copy(pose.pos);
      look.copy(pose.look);
      orb.copy(at);
      out.idx = -1;
      out.wa = 0;
      out.wb = 0;
      out.orbOn = 1;
      out.size = size;
      out.travel = 0;
    },
  };
}

function flightSeg(p0: number, p1: number, pts: THREE.Vector3[], startPose: Pose, from: number, to: number, endPose_: Pose | null, endOrb: THREE.Vector3 | null): Seg {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const L = curve.getLength();
  const u0 = pts[0].distanceTo(pts[1]) / L;
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  return {
    p0,
    p1,
    run: (u, pos, look, orb, out) => {
      const e = sstep(u);
      const uo = u0 + (1 - u0) * e;
      curve.getPointAt(Math.min(1, uo), orb);
      curve.getPointAt(Math.min(1, uo + 2.5 / L), tmpB);
      const uc = Math.max(0, uo - LAG / L);
      curve.getPointAt(uc, tmpA);
      tmpA.y += 2.6;
      look.copy(orb).lerp(tmpB, 0.35);
      pos.copy(tmpA);
      const bs = sstep(u / 0.3);
      pos.lerpVectors(startPose.pos, tmpA, bs);
      look.lerpVectors(startPose.look, look, bs);
      if (endPose_) {
        const be = sstep((u - 0.72) / 0.28);
        pos.lerp(endPose_.pos, be);
        look.lerp(endPose_.look, be);
        if (endOrb) orb.lerp(endOrb, be);
      }
      out.idx = from;
      out.wa = 1 - sstep(u / 0.3);
      out.nextIdx = to;
      out.wb = to >= 0 ? sstep((u - 0.6) / 0.4) : 0;
      out.orbOn = 1;
      out.size = 1 + 1.4 * (1 - sstep(u / 0.5)) * (from < 0 ? 1 : 0);
      out.travel = Math.pow(Math.sin(Math.PI * e), 0.6);
    },
  };
}

export function buildPath(nodes: TreeNode[], wide: boolean) {
  const hero = endPose(wide);
  const ho = heroOrb();
  const segs: Seg[] = [];
  const C = nodes.map((n) => poseC(n, wide));
  const HOLD = TL.ring * 0.35;

  segs.push(holdSeg(0, HOLD, hero, ho, 2.4));

  const first = nodes[0];
  {
    const aTo = first.phi;
    const lead = ho.clone().add(new THREE.Vector3(0, 1, 26));
    const pts = [lead, ho.clone(), ...trunkPts(ho.y, first.base.y + 1.2, 0, aTo, 4.2), ...limbPts(first, [0.08, 0.3, 0.55, 0.78]), first.pos.clone()];
    segs.push(flightSeg(HOLD, TL.s[0], pts, hero, -1, 0, C[0], first.pos));
  }

  nodes.forEach((n, i) => {
    segs.push(dwellSeg(TL.s[i], TL.e[i], i, n, C[i]));
    const last = i === nodes.length - 1;
    const outDir = n.dir.clone();
    const lead = n.pos.clone().addScaledVector(outDir, 11);
    lead.y += 2;
    const back = limbPts(n, [0.8, 0.55, 0.3, 0.08]);
    const tip = n.pos.clone();
    const pts: THREE.Vector3[] = [lead, tip, ...back];
    if (!last) {
      const m = nodes[i + 1];
      pts.push(...trunkPts(n.base.y + 1.2, m.base.y + 1.2, n.phi, m.phi, 4.2), ...limbPts(m, [0.08, 0.3, 0.55, 0.78]), m.pos.clone());
      const startPose = swingEnd(n, C[i]);
      segs.push(flightSeg(TL.e[i], TL.s[i + 1], pts, startPose, i, i + 1, C[i + 1], m.pos));
    } else {
      pts.push(...trunkPts(n.base.y + 1.2, 24, n.phi, n.phi + 2.2, 4.4), MINT_END.clone());
      const startPose = swingEnd(n, C[i]);
      segs.push(flightSeg(TL.e[i], TL.fin, pts, startPose, i, -1, endPose(wide), MINT_END));
    }
  });
  segs.push(holdSeg(TL.fin, 1.0001, endPose(wide), MINT_END, 2.2));
  return { segs };
}

function swingEnd(n: TreeNode, C: Pose): Pose {
  const pos = C.pos.clone().sub(n.pos).applyAxisAngle(UP, Math.PI).add(n.pos);
  const look = C.look.clone().sub(n.pos).applyAxisAngle(UP, Math.PI).add(n.pos);
  return finish(pos, look);
}

export function evalPath(path: { segs: Seg[] }, p: number, pos: THREE.Vector3, look: THREE.Vector3, orb: THREE.Vector3, out: PathOut) {
  const segs = path.segs;
  let seg = segs[segs.length - 1];
  for (let i = 0; i < segs.length; i++) {
    if (p <= segs[i].p1) {
      seg = segs[i];
      break;
    }
  }
  const u = Math.min(1, Math.max(0, (p - seg.p0) / Math.max(1e-6, seg.p1 - seg.p0)));
  seg.run(u, pos, look, orb, out);
}
