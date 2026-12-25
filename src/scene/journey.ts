import * as THREE from "three";
import { at, FINALE, HEART_P, STOPS } from "@/lib/story";
import { live } from "@/lib/store";
import { branches, legs } from "./tree";

export interface Key {
  p: number;
  v: number[];
}

legs.forEach((l) => {
  l.arcLengthDivisions = 400;
});

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};

export function sampleKeys(keys: Key[], p: number, out: number[]) {
  const n = keys.length;
  if (p <= keys[0].p) return copy(keys[0].v, out);
  if (p >= keys[n - 1].p) return copy(keys[n - 1].v, out);
  let i = 0;
  while (p > keys[i + 1].p) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const h = b.p - a.p;
  const t = (p - a.p) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  for (let c = 0; c < a.v.length; c++) {
    const m0 = slope(keys, i, c) * h;
    const m1 = slope(keys, i + 1, c) * h;
    out[c] = (2 * t3 - 3 * t2 + 1) * a.v[c] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b.v[c] + (t3 - t2) * m1;
  }
  return out;
}

const copy = (v: number[], out: number[]) => {
  for (let i = 0; i < v.length; i++) out[i] = v[i];
  return out;
};

function slope(keys: Key[], i: number, c: number) {
  if (i === 0 || i === keys.length - 1) return 0;
  const a = (keys[i].v[c] - keys[i - 1].v[c]) / (keys[i].p - keys[i - 1].p);
  const b = (keys[i + 1].v[c] - keys[i].v[c]) / (keys[i + 1].p - keys[i].p);
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
}

export const flight = { on: false, fresh: false, u: 0, k: 0, from: 0 };

export const flown = (f: (p: number) => number) => (flight.on ? f(flight.from) + (f(live.p) - f(flight.from)) * flight.k : f(live.p));

export const light = { leg: 0, u: 0, on: 0 };

export function moveLight(p: number, pos: THREE.Vector3) {
  let i = 0;
  while (i < STOPS.length - 1 && p > STOPS[i].to) i++;
  const from = i === 0 ? HEART_P[1] - at(0.35) : STOPS[i - 1].to;
  const to = STOPS[i].from;
  const u = clamp((p - from) / (to - from));
  light.leg = i;
  light.u = u * 0.55 + smooth(u) * 0.45;
  light.on = smooth(u / 0.07) * (1 - smooth((u - 0.94) / 0.06));
  legs[i].getPointAt(light.u, pos);
  return light;
}

export const awake = (i: number, p: number) => {
  const s = STOPS[i];
  const near = smooth((p - s.from + at(0.18)) / at(0.35));
  return near * (1 - 0.45 * smooth((p - s.to - at(0.1)) / at(0.6)));
};

export const parted = (i: number, p: number) => {
  const s = STOPS[i];
  return smooth((p - s.from + at(0.8)) / at(0.85)) * (1 - smooth((p - s.to - at(0.35)) / at(0.9)));
};

export function cameraKeys(wide: boolean): Key[] {
  const spot = new THREE.Vector3();
  const near = wide ? 1 : 1.35;
  const follow = (p: number, dist: number, lead: number): Key => {
    moveLight(p, spot);
    const ahead = legs[light.leg].getTangentAt(Math.min(0.999, light.u)).multiplyScalar(lead * (wide ? 1 : 0.3));
    return { p, v: [spot.x - ahead.x * 0.7, spot.y + 1 - ahead.y * 0.3, spot.z + dist * near, spot.x + ahead.x, spot.y + ahead.y - (wide ? 0.2 : 1), spot.z - 1] };
  };
  const stop = (i: number, p: number, turn: number, dist: number): Key => {
    const o = branches[i].orb;
    const pos = new THREE.Vector3(Math.sin(turn), 0.06, Math.cos(turn)).multiplyScalar(dist).add(o);
    const look = o.clone().add(new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)).multiplyScalar(wide ? -2.5 : 0));
    look.y -= wide ? 0.1 : 1.8;
    return { p, v: [...pos.toArray(), ...look.toArray()] };
  };

  const far = wide ? [0, -3, 77, 0, 3.4, 0] : [0, -2, 122, 0, 1, 0];
  const end = wide ? [0, 1, 76, 0, 1.2, 0] : [0, 2, 122, 0, -5, 0];
  const keys: Key[] = [
    { p: 0, v: far },
    { p: at(0.35), v: far.map((x, i) => (i === 2 ? x - 1.5 : x)) },
    { p: HEART_P[0], v: wide ? [-3.6, 0.5, 14.6, -5, 0, 0] : [0, 0.4, 15.5, 0, -1.7, 0] },
    { p: HEART_P[1], v: wide ? [-2.8, 1, 13.6, -4.4, 0.3, 0] : [0, 0.9, 14.4, 0, -1, 0] },
  ];
  STOPS.forEach((s, i) => {
    const from = i === 0 ? HEART_P[1] : STOPS[i - 1].to;
    const span = s.from - from;
    keys.push(follow(from + span * 0.32, i === 0 ? 8.6 : 10, 1.8));
    keys.push(follow(from + span * 0.55, i === 0 ? 7.8 : 11, 2.2));
    keys.push(follow(from + span * 0.78, 7.6, 1.8));
    keys.push(stop(i, s.from + at(0.05), -0.18, wide ? 7.2 : 9.4));
    keys.push(stop(i, s.to, 0.16, wide ? 6.8 : 9));
  });
  const last = branches[branches.length - 1].orb;
  keys.push({ p: FINALE[0], v: [last.x * 0.45, last.y * 0.75 + 2, wide ? 38 : 66, last.x * 0.2, 7, 0] });
  keys.push({ p: FINALE[1], v: end });
  keys.push({ p: 1, v: end.map((x, i) => (i === 2 ? x + 1.5 : x)) });
  return keys;
}
