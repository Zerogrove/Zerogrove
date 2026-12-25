import * as THREE from "three";
import { mulberry32 } from "@/lib/rng";
import { projects } from "@/lib/projects";

const UP = new THREE.Vector3(0, 1, 0);
const MINT = new THREE.Color("#35e893");
const DEEP = new THREE.Color("#1fae7a");
const GOLD = new THREE.Color("#ffcf66");
const TONED = new THREE.Color(0, 0, 0);

type Rand = () => number;

export interface Branch {
  slug: string;
  accent: THREE.Color;
  orb: THREE.Vector3;
  curve: THREE.CatmullRomCurve3;
  out: THREE.Vector3;
}

const spine = (y: number) => new THREE.Vector3(Math.sin(y * 0.24) * 0.5, y, Math.cos(y * 0.19) * 0.4 - 0.4);

const trunkRadius = (y: number) => 1.2 + 1.5 * Math.exp(-((y / 2.6) ** 2)) + 0.035 * Math.max(0, -y - 4) ** 2;

export function place(i: number, n: number) {
  const f = n === 1 ? 0.12 : i / (n - 1);
  const angle = (0.5 - f) * 2.42;
  const far = n > 7 && i % 2 === 1 ? 6.5 : 0;
  const reach = 17.5 + 4.5 * Math.cos(angle) + far;
  return new THREE.Vector3(Math.sin(angle) * reach, 4.2 + Math.cos(angle) * reach, 6 * Math.abs(Math.sin(angle)) + (i % 2 ? -2.5 : 1));
}

export const branches: Branch[] = projects.map((p, i) => {
  const orb = place(i, projects.length);
  const root = spine(4.4);
  const span = orb.clone().sub(root);
  const bow = (s: number, lift: number) => root.clone().addScaledVector(span, s).add(new THREE.Vector3(-span.x * 0.06, lift, 0));
  const curve = new THREE.CatmullRomCurve3([spine(3.2), root, bow(0.3, Math.abs(span.x) * 0.055), bow(0.66, Math.abs(span.x) * 0.075), orb.clone()], false, "centripetal");
  return { slug: p.slug, accent: new THREE.Color(p.accent), orb, curve, out: span.normalize() };
});

const openFront = (a: number, gap: number) => {
  let t = a % (Math.PI * 2);
  if (t > Math.PI) t -= Math.PI * 2;
  if (t < -Math.PI) t += Math.PI * 2;
  const s = t < 0 ? -1 : 1;
  return s * (gap + (Math.PI - gap) * (Math.abs(t) / Math.PI));
};

interface Strand {
  pts: THREE.Vector3[];
  rad: number[];
  heartAt: number;
  offset?: number;
  a: THREE.Color;
  b: THREE.Color;
  seed: number;
  segments: number;
}

function frame(tangent: THREE.Vector3) {
  const n = new THREE.Vector3().crossVectors(tangent, UP);
  if (n.lengthSq() < 1e-3) n.set(1, 0, 0);
  n.normalize();
  return { n, b: new THREE.Vector3().crossVectors(n, tangent).normalize() };
}

function rootAndTrunk(rand: Rand, weave: number, a0: number, shell: number, r0: number) {
  const pts: THREE.Vector3[] = [];
  const rad: number[] = [];
  const far = 9 + rand() ** 1.8 * 30;
  const curl = (rand() - 0.5) * 1.7;
  const dip = rand() * 1.4;
  const phase = rand() * 6.28;
  const sink = (phase * 7.31 + dip * 3.7) % 1;
  const drop = 5 + dip + sink ** 1.4 * 21;
  const reach = far * (1 - 0.6 * sink);
  for (let k = 0; k < 9; k++) {
    const f = k / 9;
    const r = 1.8 + reach * (1 - f) ** 1.5;
    const a = a0 - weave * 1.4 + (1 - f) * curl + Math.sin(f * 7 + phase) * 0.09 + Math.sin(f * 11 + phase * 2) * 0.24 * (1 - f);
    pts.push(new THREE.Vector3(Math.sin(a) * r, -6.4 - drop * (1 - f) ** 1.25 + Math.sin(f * 10 + phase) * 1.3 * (1 - f), Math.cos(a) * r));
    rad.push(r0 * (0.08 + 1.05 * f ** 0.8));
  }
  for (let k = 0; k <= 10; k++) {
    const y = -6 + k * 0.92;
    const c = spine(y);
    const r = trunkRadius(y) * shell;
    const a = openFront(a0 + weave * Math.sign(y) * Math.max(0, Math.abs(y) - 1.9) * 0.34, 0.8 * Math.exp(-((y / 2.2) ** 2)));
    pts.push(new THREE.Vector3(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r));
    rad.push(r0 * (1.1 - 0.28 * Math.exp(-((y / 2.4) ** 2))));
  }
  return { pts, rad };
}

const HEART_AT = 9 + 6.5;

function limb(list: Strand[], rand: Rand, from: THREE.Vector3, dir: THREE.Vector3, length: number, r0: number, depth: number, a: THREE.Color, b: THREE.Color, offset: number, pull: number) {
  const steps = 7;
  const d = dir.clone().normalize();
  const { n, b: up } = frame(d);
  const turn = (rand() < 0.5 ? -1 : 1) * (0.1 + rand() * 0.22);
  const roll = (rand() - 0.5) * 0.25;
  const p = from.clone();
  const pts = [p.clone()];
  const rad = [r0];
  const dirs = [d.clone()];
  for (let k = 1; k <= steps; k++) {
    d.addScaledVector(n, turn + (rand() - 0.5) * 0.2)
      .addScaledVector(up, roll + (rand() - 0.5) * 0.16);
    d.y += pull;
    d.normalize();
    p.addScaledVector(d, length / steps);
    for (const br of branches) {
      const gap = p.distanceTo(br.orb);
      if (gap < 3) p.addScaledVector(p.clone().sub(br.orb).normalize(), 3 - gap);
    }
    pts.push(p.clone());
    dirs.push(d.clone());
    rad.push(r0 * (1 - k / steps) ** 0.8 + 0.006);
  }
  list.push({ pts, rad, heartAt: 0, offset, a, b, seed: rand(), segments: Math.round(14 + length * 2.4) });
  if (depth > 0) {
    const kids = 2 + Math.floor(rand() * 2);
    for (let k = 0; k < kids; k++) {
      const i = 2 + Math.floor(rand() * 3);
      const side = frame(dirs[i]);
      const fork = dirs[i]
        .clone()
        .addScaledVector(side.n, (k % 2 ? -1 : 1) * (0.45 + rand() * 0.4))
        .addScaledVector(side.b, (rand() - 0.4) * 0.7);
      limb(list, rand, pts[i], fork, length * (0.42 + rand() * 0.25), rad[i] * 0.7, depth - 1, a, b, offset + (length * i) / steps, pull);
    }
  }
}

export function buildRopes() {
  const rand = mulberry32(2077);
  const list: Strand[] = [];
  const per = Math.max(7, Math.min(13, Math.round(62 / branches.length)));

  branches.forEach((br) => {
    const tint = MINT.clone().lerp(br.accent, 0.92);
    const spin = rand() * 6.28;
    for (let i = 0; i < per; i++) {
      const weave = i % 2 ? 1 : -1;
      const r0 = 0.17 + rand() ** 1.6 * 0.15;
      const { pts, rad } = rootAndTrunk(rand, weave, rand() * Math.PI * 2, i % 3 === 0 ? 0.7 : 0.94 + rand() * 0.14, r0);
      const a1 = spin + (i / per) * Math.PI * 2;
      const shell = 0.8 + rand() * 0.35;
      for (let k = 1; k <= 13; k++) {
        const s = 1 - (1 - k / 13) ** 1.5;
        const c = br.curve.getPointAt(s);
        const { n, b } = frame(br.curve.getTangentAt(s));
        const cage = Math.exp(-(((s - 1) / 0.1) ** 2));
        const r = (0.95 - 0.5 * s) * shell + cage * 1.18;
        const a = Math.atan2(b.z, n.z) + openFront(a1 + weave * Math.min(s, 0.8) * 6.5, cage * 0.85);
        pts.push(c.addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r));
        rad.push(r0 * (0.95 - 0.42 * s));
        if (i % 2 === 0 && (k === 5 || k === 8)) {
          const away = pts[pts.length - 1].clone().sub(br.curve.getPointAt(s)).normalize();
          const dir = br.curve.getTangentAt(s).multiplyScalar(0.8).addScaledVector(away, 0.75);
          limb(list, rand, pts[pts.length - 1].clone(), dir, 3.5 + rand() * 5, r0 * 0.42, 1, MINT.clone().lerp(tint, s), tint, 6 + s * 20, 0.05);
        }
      }
      const tip = br.curve.getTangentAt(1);
      const ring = pts[pts.length - 1].clone().sub(br.orb);
      pts.push(br.orb.clone().addScaledVector(ring, 0.86).addScaledVector(tip, 0.95));
      pts.push(br.orb.clone().addScaledVector(ring, 0.6).addScaledVector(tip, 1.9));
      rad.push(r0 * 0.5, r0 * 0.47);
      const d = tip.clone().addScaledVector(ring.normalize(), 0.42 + rand() * 0.3);
      const side = frame(d);
      const bend = (rand() - 0.5) * 0.4;
      const len = 6 + rand() * 9;
      const p = pts[pts.length - 1].clone();
      for (let k = 1; k <= 7; k++) {
        d.addScaledVector(side.n, bend * 0.5 + (rand() - 0.5) * 0.2).normalize();
        d.y += 0.07;
        p.addScaledVector(d, len / 7);
        pts.push(p.clone());
        rad.push(r0 * 0.46 * (1 - k / 7) ** 0.85 + 0.006);
        if (k === 2 || k === 4) {
          const fork = d.clone().addScaledVector(side.n, (rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.4)).addScaledVector(side.b, (rand() - 0.5) * 0.8);
          limb(list, rand, p.clone(), fork, len * (0.45 + rand() * 0.35), rad[rad.length - 1] * 0.75, k === 2 ? 1 : 0, tint, tint, 28 + k, 0.05);
        }
      }
      list.push({ pts, rad, heartAt: HEART_AT, a: rand() < 0.2 ? DEEP : MINT, b: i % 3 === 1 ? MINT : tint, seed: rand(), segments: 340 });
    }
  });

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.4;
    const from = spine(4.2).add(new THREE.Vector3(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6 - 0.4));
    const tilt = 0.25 + rand() * 0.55;
    limb(list, rand, from, new THREE.Vector3(Math.sin(a) * tilt, 1, Math.cos(a) * tilt - 0.3), 11 + rand() * 9, 0.15, 2, MINT, DEEP, 5, 0.03);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.3;
    const r = 3.2 + rand() * 3;
    limb(list, rand, new THREE.Vector3(Math.sin(a) * r * 0.75, -9.6 - (i % 3), Math.cos(a) * r * 0.75), new THREE.Vector3(Math.sin(a), -0.25 - (i % 4) * 0.4, Math.cos(a)), 8 + rand() * 11, 0.13, 1, DEEP, DEEP, 12, -0.004);
  }
  return ribbons(list);
}

export function buildCrown() {
  const rand = mulberry32(909);
  const list: Strand[] = [];
  const TEAL = new THREE.Color("#1fb89a");
  const BLUE = new THREE.Color("#2b63d8");
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const weave = i % 2 ? 1 : -1;
    const r0 = 0.26 + rand() * 0.2;
    const { pts, rad } = rootAndTrunk(rand, weave * 0.7, a0, 1.3 + rand() * 0.45, r0);
    const from = pts[pts.length - 1];
    const a = Math.atan2(from.x, from.z);
    const lean = 0.35 + rand() * 1.15;
    const d = new THREE.Vector3(Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35).normalize();
    const goal = new THREE.Vector3(Math.sin(a) * lean, 0.62 + rand() * 0.5, Math.cos(a) * lean * 0.75).normalize();
    const p = from.clone();
    const len = 17 + rand() * 11;
    for (let k = 1; k <= 9; k++) {
      d.lerp(goal, 0.24).add(new THREE.Vector3((rand() - 0.5) * 0.34, (rand() - 0.5) * 0.24, (rand() - 0.5) * 0.34)).normalize();
      p.addScaledVector(d, len / 9);
      pts.push(p.clone());
      rad.push(r0 * 0.9 * (1 - k / 9) ** 0.75 + 0.012);
      if (k === 2 || k === 4 || k === 6) {
        const side = frame(d);
        const fork = d.clone().addScaledVector(side.n, (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6)).addScaledVector(side.b, (rand() - 0.4) * 0.9);
        limb(list, rand, p.clone(), fork, len * (0.34 + rand() * 0.2), rad[rad.length - 1] * 0.72, 1, TEAL, BLUE, 6 + k * 2, 0.02);
      }
    }
    list.push({ pts, rad, heartAt: HEART_AT, a: i % 3 ? MINT : DEEP, b: BLUE, seed: rand(), segments: 170 });
  }
  const tips = list.flatMap((s) => s.pts.slice(Math.floor(s.pts.length * 0.55))).filter((p) => p.y > 7);
  branches.forEach((b) => {
    for (let k = 0; k < 40; k++) tips.push(b.orb.clone().addScaledVector(b.out, 1 + rand() * 9).add(new THREE.Vector3((rand() - 0.5) * 7, (rand() - 0.5) * 7, (rand() - 0.5) * 7)));
  });
  return { geometry: ribbons(list), tips };
}

export function buildThreads() {
  const rand = mulberry32(88);
  const list: Strand[] = [];
  branches.forEach((br) => {
    const tint = MINT.clone().lerp(br.accent, 0.7);
    for (let i = 0; i < 16; i++) {
      const weave = rand() < 0.5 ? 1 : -1;
      const { pts, rad } = rootAndTrunk(rand, weave, rand() * 6.28, 1.12 + rand() * 0.16, 0.03);
      const a1 = rand() * 6.28;
      for (let k = 1; k <= 16; k++) {
        const s = 1 - (1 - k / 16) ** 1.5;
        const c = br.curve.getPointAt(s);
        const { n, b } = frame(br.curve.getTangentAt(s));
        const r = 1.25 - 0.45 * s + Math.exp(-(((s - 1) / 0.1) ** 2)) * 1.1;
        const a = a1 + weave * s * 5;
        pts.push(c.addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r));
        rad.push(0.03);
      }
      const d = br.curve.getTangentAt(1).add(new THREE.Vector3((rand() - 0.5) * 0.9, 0.15 + rand() * 0.3, (rand() - 0.5) * 0.9)).normalize();
      const side = frame(d);
      const curl = (rand() - 0.5) * 0.45;
      const p = pts[pts.length - 1].clone();
      const len = 9 + rand() * 12;
      for (let k = 1; k <= 6; k++) {
        d.addScaledVector(side.n, curl).normalize();
        p.addScaledVector(d, len / 6);
        pts.push(p.clone());
        rad.push(0.03 * (1 - k / 6) + 0.004);
      }
      list.push({ pts, rad, heartAt: HEART_AT, a: MINT, b: rand() < 0.25 ? GOLD : tint, seed: rand(), segments: 300 });
    }
  });
  shuffle(list, rand);
  return ribbons(list, false);
}

export function buildTunnel() {
  const rand = mulberry32(616);
  const list: Strand[] = [];
  for (let i = 0; i < 64; i++) {
    const a = rand() * Math.PI * 2;
    const r = 2.5 + rand() ** 1.4 * 7;
    const tw = (rand() - 0.5) * 3.4;
    const thick = 0.12 + rand() ** 2 * 0.34;
    const pts: THREE.Vector3[] = [];
    const rad: number[] = [];
    for (let k = 0; k <= 16; k++) {
      const f = k / 16;
      const rr = r * (1 + 0.24 * Math.sin(f * 13 + a * 3));
      pts.push(new THREE.Vector3(Math.cos(a + tw * f) * rr, Math.sin(a + tw * f) * rr, 20 - f * 200));
      rad.push(thick);
    }
    const c = rand() < 0.45 ? TONED : rand() < 0.5 ? DEEP : MINT;
    list.push({ pts, rad, heartAt: 0, a: c, b: c, seed: rand(), segments: 110 });
  }
  return ribbons(list);
}

export function buildDrift(accent: THREE.Color) {
  const rand = mulberry32(42);
  const list: Strand[] = [];
  for (let i = 0; i < 26; i++) {
    const y = (rand() - 0.5) * 34;
    const z = -16 - rand() * 24;
    const amp = 1.5 + rand() * 4;
    const ph = rand() * 6.28;
    const thick = 0.05 + rand() ** 2 * 0.3;
    const pts: THREE.Vector3[] = [];
    const rad: number[] = [];
    for (let k = 0; k <= 12; k++) {
      const x = -58 + (k / 12) * 116;
      pts.push(new THREE.Vector3(x, y + Math.sin(x * 0.07 + ph) * amp + x * 0.08, z + Math.cos(x * 0.05 + ph) * 4));
      rad.push(thick);
    }
    const c = accent.clone().multiplyScalar(0.6 + rand() * 0.4);
    list.push({ pts, rad, heartAt: 6, a: c, b: c, seed: rand(), segments: 90 });
  }
  return ribbons(list);
}

function shuffle<T>(list: T[], rand: Rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

const FLAT = [-1, 1];
const SLIM = [-1, 0, 1];
const ROUND = [-1, -0.72, 0, 0.72, 1];

function ribbons(list: Strand[], round = true) {
  const across = (s: Strand) => (!round ? FLAT : Math.max(...s.rad) < 0.09 ? SLIM : ROUND);
  let total = 0;
  let quads = 0;
  for (const s of list) {
    const n = across(s).length;
    total += (s.segments + 1) * n;
    quads += s.segments * (n - 1);
  }
  const position = new Float32Array(total * 3);
  const tangent = new Float32Array(total * 3);
  const tint = new Float32Array(total * 3);
  const info = new Float32Array(total * 4);
  const lay = new Float32Array(total);
  const index = new Uint32Array(quads * 6);
  const far: number[] = [];
  let v = 0;
  let q = 0;
  const t = new THREE.Vector3();
  const c = new THREE.Color();
  for (const s of list) {
    const m = s.segments;
    const sides = across(s);
    const n = sides.length;
    const samples = new THREE.CatmullRomCurve3(s.pts, false, "centripetal").getPoints(m);
    const dist = [0];
    for (let i = 1; i <= m; i++) dist.push(dist[i - 1] + samples[i].distanceTo(samples[i - 1]));
    const zero = dist[Math.round((s.heartAt / (s.pts.length - 1)) * m)] - (s.offset ?? 0);
    const thick = Math.max(...s.rad);
    const first = v;
    for (let i = 0; i <= m; i++) {
      t.copy(samples[Math.min(m, i + 1)]).sub(samples[Math.max(0, i - 1)]).normalize();
      const x = (i / m) * (s.rad.length - 1);
      const j = Math.min(s.rad.length - 2, Math.floor(x));
      const r = s.rad[j] + (s.rad[j + 1] - s.rad[j]) * (x - j);
      const d = dist[i] - zero;
      c.copy(s.a).lerp(s.b, Math.min(1, Math.max(0, (d - 3) / 14)));
      for (let k = 0; k < n; k++) {
        samples[i].toArray(position, v * 3);
        t.toArray(tangent, v * 3);
        c.toArray(tint, v * 3);
        info[v * 4] = sides[k];
        info[v * 4 + 1] = d;
        info[v * 4 + 2] = r;
        info[v * 4 + 3] = s.seed;
        lay[v] = 1 / Math.max(0.09, thick);
        v++;
      }
    }
    for (let i = 0; i < m; i++) {
      for (let k = 0; k < n - 1; k++) {
        const a = first + i * n + k;
        index[q++] = a;
        index[q++] = a + 1;
        index[q++] = a + n;
        index[q++] = a + 1;
        index[q++] = a + n + 1;
        index[q++] = a + n;
      }
    }
    const cols = n === 5 ? [0, 2, 4] : sides.map((_, k) => k);
    for (let i = 0; i < m; i += 3) {
      const a = first + i * n;
      const b = first + Math.min(m, i + 3) * n;
      for (let k = 0; k < cols.length - 1; k++) far.push(a + cols[k], a + cols[k + 1], b + cols[k], a + cols[k + 1], b + cols[k + 1], b + cols[k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("aTangent", new THREE.BufferAttribute(tangent, 3));
  g.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
  g.setAttribute("aInfo", new THREE.BufferAttribute(info, 4));
  g.setAttribute("aLay", new THREE.BufferAttribute(lay, 1));
  g.userData.near = new THREE.BufferAttribute(index, 1);
  g.userData.far = new THREE.BufferAttribute(new Uint32Array(far), 1);
  g.setIndex(g.userData.near);
  return g;
}

export const detail = (g: THREE.BufferGeometry, near: boolean) => {
  const want = near ? g.userData.near : g.userData.far;
  if (g.index !== want) g.setIndex(want);
};

export const legs = branches.map((b, i) => {
  const along = (br: Branch, s: number) => {
    const c = br.curve.getPointAt(s);
    c.z += 1.5;
    c.y += 0.5;
    return c;
  };
  const pts: THREE.Vector3[] = [];
  if (i === 0) {
    pts.push(new THREE.Vector3(0, 0, 0.8), new THREE.Vector3(0.6, 1.4, 3), new THREE.Vector3(1.2, 3.6, 3));
    pts.push(along(b, 0.26), along(b, 0.45), along(b, 0.64), along(b, 0.82));
  } else {
    const a = branches[i - 1];
    pts.push(a.orb.clone(), along(a, 0.84), along(a, 0.62), along(a, 0.46).lerp(along(b, 0.46), 0.5), along(b, 0.62), along(b, 0.84));
  }
  pts.push(b.orb.clone());
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
});

export function buildTrail(curve: THREE.CatmullRomCurve3) {
  const n = 160;
  const samples = curve.getSpacedPoints(n);
  const position = new Float32Array((n + 1) * 6);
  const tangent = new Float32Array((n + 1) * 6);
  const info = new Float32Array((n + 1) * 4);
  const index: number[] = [];
  const t = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    t.copy(samples[Math.min(n, i + 1)]).sub(samples[Math.max(0, i - 1)]).normalize();
    for (let k = 0; k < 2; k++) {
      const v = i * 2 + k;
      samples[i].toArray(position, v * 3);
      t.toArray(tangent, v * 3);
      info[v * 2] = k * 2 - 1;
      info[v * 2 + 1] = i / n;
    }
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("aTangent", new THREE.BufferAttribute(tangent, 3));
  g.setAttribute("aInfo", new THREE.BufferAttribute(info, 2));
  g.setIndex(index);
  return g;
}

const RUNES: Record<string, number[][]> = {
  Z: [[0.5, 0, 0.5, 1], [0.5, 0.52, 0.08, 0.96], [0.5, 0.52, 0.92, 0.96]],
  E: [[0.1, 0, 0.1, 1], [0.9, 0, 0.9, 1], [0.1, 1, 0.5, 0.62], [0.5, 0.62, 0.9, 1]],
  R: [[0.18, 0, 0.18, 1], [0.18, 1, 0.78, 0.76], [0.78, 0.76, 0.18, 0.5], [0.18, 0.5, 0.84, 0]],
  O: [[0.5, 1, 0.9, 0.64], [0.5, 1, 0.1, 0.64], [0.9, 0.64, 0.14, 0], [0.1, 0.64, 0.86, 0]],
  G: [[0.08, 0, 0.92, 1], [0.08, 1, 0.92, 0]],
  F: [[0.24, 0, 0.24, 1], [0.24, 0.42, 0.86, 0.78], [0.24, 0.7, 0.86, 1.06]],
  L: [[0.3, 0, 0.3, 1], [0.3, 1, 0.8, 0.68]],
  I: [[0.5, 0, 0.5, 1]],
  V: [[0.22, 0, 0.22, 1], [0.22, 1, 0.82, 0.77], [0.82, 0.77, 0.22, 0.52]],
};

const RING = ["ZEROGROVE", "z*f", "ZEROGROVE", "*feli*", "ZEROGROVE", "z*f"];

export function runeTexture() {
  const wide = (ch: string) => (ch === "i" ? 0.42 : ch === "*" ? 0.6 : ch === ch.toLowerCase() ? 0.58 : 1);
  const gap = 0.32;
  const total = RING.reduce((sum, part) => sum + gap + [...part].reduce((s, ch) => s + wide(ch), 0), 0);
  const cell = 3072 / total;
  const canvas = document.createElement("canvas");
  canvas.width = 3072;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.strokeStyle = "#fff";
  c.fillStyle = "#f00";
  c.lineCap = "round";
  let x = (gap * cell) / 2;
  for (const part of RING) {
    for (const ch of part) {
      const w = wide(ch) * cell;
      const m = x + w / 2;
      if (ch === "*") {
        c.beginPath();
        c.moveTo(m, 78);
        c.bezierCurveTo(m - 23, 62, m - 15, 45, m, 56);
        c.bezierCurveTo(m + 15, 45, m + 23, 62, m, 78);
        c.fill();
      } else {
        const small = ch !== ch.toUpperCase();
        const tall = small ? 42 : 84;
        const pad = small ? 8 : 20;
        c.lineWidth = small ? 4.5 : 6.5;
        for (const [x0, y0, x1, y1] of RUNES[ch.toUpperCase()]) {
          c.beginPath();
          c.moveTo(x + pad + x0 * (w - pad * 2), 64 + tall / 2 - y0 * tall);
          c.lineTo(x + pad + x1 * (w - pad * 2), 64 + tall / 2 - y1 * tall);
          c.stroke();
        }
      }
      x += w;
    }
    x += gap * cell;
  }
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  return t;
}
