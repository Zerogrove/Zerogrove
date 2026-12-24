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

