import * as THREE from "three";
import { mulberry32 } from "./rng";

const SIZE = 1024;

function makeNoise(seed: number, gx: number, gy: number) {
  const r = mulberry32(seed);
  const g = new Float32Array(gx * gy);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const fade = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xf = x * gx;
    const yf = y * gy;
    const x0 = Math.floor(xf);
    const y0 = Math.floor(yf);
    const tx = fade(xf - x0);
    const ty = fade(yf - y0);
    const ix0 = ((x0 % gx) + gx) % gx;
    const iy0 = ((y0 % gy) + gy) % gy;
    const ix1 = (ix0 + 1) % gx;
    const iy1 = (iy0 + 1) % gy;
    const a = g[iy0 * gx + ix0];
    const b = g[iy0 * gx + ix1];
    const c = g[iy1 * gx + ix0];
    const d = g[iy1 * gx + ix1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

export interface BarkTextures {
  map: THREE.Texture;
  normal: THREE.Texture;
  rough: THREE.Texture;
}

let cache: BarkTextures | null = null;

export function getBarkTextures(): BarkTextures {
  if (cache) return cache;
  const n1 = makeNoise(11, 10, 3);
  const n2 = makeNoise(23, 22, 6);
  const n3 = makeNoise(37, 46, 12);
  const n4 = makeNoise(51, 96, 26);
  const n5 = makeNoise(67, 8, 8);
  const n6 = makeNoise(83, 160, 160);
  const h = new Float32Array(SIZE * SIZE);
  const moss = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const wu = u + (n3(u, v) - 0.5) * 0.06;
      const a = Math.abs(n1(wu, v) - 0.5) * 2;
      const b = Math.abs(n2(wu, v) - 0.5) * 2;
      const c = Math.abs(n3(wu, v) - 0.5) * 2;
      const ridge = 1 - (a * 0.5 + b * 0.32 + c * 0.18);
      const fiss = Math.pow(Math.max(0, ridge), 2.2);
      const plates = n5(u, v);
      const grain = n4(u, v) * 0.6 + n6(u, v) * 0.4;
      const i = y * SIZE + x;
      h[i] = fiss * 0.78 + grain * 0.16 + plates * 0.06;
      moss[i] = Math.max(0, n5(u + 0.31, v + 0.17) * 1.3 - 0.45) * (0.5 + 0.5 * (1 - fiss));
    }
  }
  const mk = () => {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    return c;
  };
  const cm = mk();
  const cn = mk();
  const cr = mk();
  const im = cm.getContext("2d")!.createImageData(SIZE, SIZE);
  const inn = cn.getContext("2d")!.createImageData(SIZE, SIZE);
  const ir = cr.getContext("2d")!.createImageData(SIZE, SIZE);
  const at = (x: number, y: number) => h[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  const S = 5.5;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const o = i * 4;
      const dx = (at(x + 1, y) - at(x - 1, y)) * S;
      const dy = (at(x, y + 1) - at(x, y - 1)) * S;
      const l = Math.hypot(dx, dy, 1);
      inn.data[o] = ((-dx / l) * 0.5 + 0.5) * 255;
      inn.data[o + 1] = ((-dy / l) * 0.5 + 0.5) * 255;
      inn.data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      inn.data[o + 3] = 255;
      const hv = h[i];
      const m = Math.min(1, moss[i]);
      const k = Math.pow(Math.min(1, Math.max(0, hv)), 1.4);
      let r = 0.09 + 0.32 * k;
      let g = 0.1 + 0.3 * k;
      let b = 0.06 + 0.16 * k;
      r = r * (1 - m) + (0.05 + 0.04 * k) * m;
      g = g * (1 - m) + (0.14 + 0.2 * k) * m;
      b = b * (1 - m) + (0.04 + 0.04 * k) * m;
      im.data[o] = Math.pow(r, 0.7) * 255;
      im.data[o + 1] = Math.pow(g, 0.7) * 255;
      im.data[o + 2] = Math.pow(b, 0.7) * 255;
      im.data[o + 3] = 255;
      const rough = Math.min(1, 0.72 + (1 - k) * 0.25 + m * 0.05);
      ir.data[o] = 255;
      ir.data[o + 1] = rough * 255;
      ir.data[o + 2] = 0;
      ir.data[o + 3] = 255;
    }
  }
  cm.getContext("2d")!.putImageData(im, 0, 0);
  cn.getContext("2d")!.putImageData(inn, 0, 0);
  cr.getContext("2d")!.putImageData(ir, 0, 0);
  const wrap = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  cache = { map: wrap(cm, true), normal: wrap(cn, false), rough: wrap(cr, false) };
  return cache;
}
