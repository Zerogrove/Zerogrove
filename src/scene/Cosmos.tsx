import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { live } from "@/lib/store";
import { mulberry32 } from "@/lib/rng";
import { ribbonMaterial } from "./materials";
import { flown, parted } from "./journey";
import { branches, buildCrown, detail } from "./tree";
import { stage } from "./Rig";
import { feed } from "./Tree";

function noiseTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = mulberry32(404);
  for (let ch = 0; ch < 2; ch++) {
    const sum = new Float32Array(size * size);
    let amp = 0.5;
    for (let cells = 4; cells <= 64; cells *= 2) {
      const grid = Float32Array.from({ length: cells * cells }, rand);
      const step = cells / size;
      for (let y = 0; y < size; y++) {
        const gy = y * step;
        const y0 = Math.floor(gy);
        const fy = gy - y0;
        const v = fy * fy * (3 - 2 * fy);
        const r0 = y0 * cells;
        const r1 = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < size; x++) {
          const gx = x * step;
          const x0 = Math.floor(gx);
          const fx = gx - x0;
          const u = fx * fx * (3 - 2 * fx);
          const x1 = (x0 + 1) % cells;
          const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * u;
          const b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * u;
          sum[y * size + x] += (a + (b - a) * v) * amp;
        }
      }
      amp *= 0.5;
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + ch] = Math.min(255, Math.max(0, ((sum[i] - 0.2) / 0.57) * 255));
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const uniforms = (map: THREE.Texture) => ({
  uMap: { value: map },
  uTime: { value: 0 },
  uOn: { value: 0 },
  uEnd: { value: 0 },
  uVista: { value: 1 },
  uOpen: { value: branches.map(() => 0) },
  uBeat: { value: 0 },
  uScale: { value: 900 },
  uBloom: { value: 0 },
});

const skyMaterial = (map: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: uniforms(map),
    vertexShader: `
      varying vec2 vPos;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vPos = world.xy;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOn;
      uniform float uEnd;
      uniform float uBeat;
      uniform float uVista;
      uniform float uBloom;
      varying vec2 vPos;
      void main() {
        vec2 q = vPos;
        float t = uTime * 0.0035;
        vec2 warp = texture2D(uMap, q * 0.0062 + vec2(t, -t * 0.6)).rg - 0.5;
        vec2 big = texture2D(uMap, q * 0.0085 + warp * 0.34 + vec2(-t, t * 0.4)).rg;
        vec2 fine = texture2D(uMap, q * 0.024 + warp * 0.8 + vec2(t * 1.6, t)).rg;
        vec2 grit = texture2D(uMap, q * 0.07 + big * 0.5).rg;
        float cloud = big.r * 0.55 + fine.r * 0.32 + grit.r * 0.13;
        float shade = big.g * 0.55 + fine.g * 0.33 + grit.g * 0.12;
        float lit = smoothstep(0.32, 0.8, cloud);

        float up = smoothstep(-2.0, 24.0, q.y + (big.g - 0.5) * 16.0);
        vec3 low = vec3(0.012, 0.21, 0.13);
        vec3 mid = vec3(0.012, 0.23, 0.29);
        vec3 high = vec3(0.045, 0.1, 0.46);
        vec3 col = mix(mix(low, mid, smoothstep(0.0, 0.5, up)), high, smoothstep(0.4, 1.0, up));
        col = mix(col, vec3(0.2, 0.07, 0.42), smoothstep(0.55, 0.85, fine.g) * up * 0.6);
        col *= 0.18 + 1.25 * lit;

        vec2 c = (q - vec2(0.0, 18.0)) / vec2(31.0, 19.0);
        float crown = exp(-dot(c, c) * 1.5);
        col += mix(vec3(0.12, 0.2, 0.74), vec3(0.42, 0.42, 0.95), smoothstep(0.45, 0.8, fine.r)) * crown * (0.18 + 0.95 * lit);
        vec2 e = (q - vec2(0.0, 11.0)) / vec2(8.0, 12.0);
        col += vec3(0.32, 1.0, 0.72) * exp(-dot(e, e)) * (0.3 + 0.5 * cloud);

        vec2 h = (vec2(abs(q.x), q.y) - vec2(8.5, -1.5)) / vec2(9.5, 8.5);
        float halo = exp(-pow(dot(h, h), 1.4));
        col += vec3(0.24, 0.86, 0.46) * halo * (0.22 + 0.62 * cloud) * (1.0 + 0.12 * uBeat);

        vec2 d = q - vec2(0.0, -2.0);
        float r = length(d);
        float a = atan(d.x, d.y);
        float beam = texture2D(uMap, vec2(a * 0.55 + t * 1.5, 0.13 + t)).r * 0.6 + texture2D(uMap, vec2(a * 1.7 - t * 2.0, 0.61)).g * 0.4;
        beam = pow(smoothstep(0.4, 0.86, beam), 1.6) * smoothstep(2.0, 0.7, abs(a)) * exp(-r * 0.028);
        col += mix(vec3(0.3, 1.0, 0.6), vec3(0.5, 0.75, 1.0), smoothstep(8.0, 45.0, r)) * beam * (0.2 + 0.42 * uEnd);

        float away = length(q / vec2(48.0, 30.0) - vec2(0.0, 0.12));
        float dark = smoothstep(0.46, 0.64, shade + away * 0.16 - crown * 0.14 - halo * 0.1);
        col *= 1.0 - dark * 0.9;
        col += vec3(0.03, 0.3, 0.27) * smoothstep(0.34, 0.5, shade + away * 0.16 - crown * 0.14) * (1.0 - dark) * 0.35;
        col *= mix(1.0, smoothstep(1.75, 0.55, away), uVista);
        col *= mix(0.44, 0.95 + 0.08 * uEnd, uVista);
        float seen = smoothstep(0.0, 20.0, uBloom - length(q * vec2(0.6, 0.85)) + (big.g - 0.5) * 22.0);
        col *= mix(0.03, 1.0, seen);
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
  });

const puffMaterial = (map: THREE.Texture, dark: boolean) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: uniforms(map),
    vertexShader: `
      attribute vec4 aSpot;
      attribute vec4 aSeed;
      attribute vec3 aCol;
      uniform float uTime;
      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vCol;
      varying vec2 vIn;
      varying float vNear;
      void main() {
        vUv = uv - 0.5;
        vSeed = aSeed;
        vCol = aCol;
        vec3 p = aSpot.xyz;
        p.x += sin(uTime * 0.07 + aSeed.x * 20.0) * aSpot.w * 0.09;
        p.y += cos(uTime * 0.05 + aSeed.y * 20.0) * aSpot.w * 0.06;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec4 mid = modelViewMatrix * vec4(0.0, 6.0, 0.0, 1.0);
        vIn = normalize(mid.xy / -mid.z - mv.xy / -mv.z + 1e-4);
        vNear = smoothstep(3.0, 16.0, -mv.z);
        mv.xy += position.xy * aSpot.w * vec2(1.0 + aSeed.z * 0.6, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOn;
      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vCol;
      varying vec2 vIn;
      varying float vNear;
      void main() {
        float r = length(vUv) * 2.0;
        vec2 at = vUv * 0.42 + vSeed.xy;
        vec2 warp = texture2D(uMap, at * 0.7 + uTime * 0.004).rg - 0.5;
        vec2 n = texture2D(uMap, at + warp * 0.3 - uTime * 0.003).rg;
        float g = texture2D(uMap, at * 3.1 + warp * 0.5).g;
        ${
          dark
            ? `float body = n.r * 0.7 + g * 0.3 + (1.0 - r) * 0.55 - 0.45;
        float a = smoothstep(0.02, 0.3, body) * smoothstep(1.0, 0.72, r);
        float edge = smoothstep(0.34, 0.06, body) * (0.35 + 0.65 * max(0.0, dot(normalize(vUv + 1e-4), vIn)));
        vec3 col = mix(vec3(0.0015, 0.008, 0.008), vCol, edge * (0.25 + 0.75 * g));
        gl_FragColor = vec4(col, a * uOn * vNear * 0.95);`
            : `float a = smoothstep(0.3, 0.85, n.r * 0.65 + g * 0.35) * pow(max(0.0, 1.0 - r), 1.4);
        gl_FragColor = vec4(vCol * a * uOn * vNear, 1.0);`
        }
      }`,
  });

const sparkleMaterial = (map: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: uniforms(map),
    vertexShader: `
      attribute vec4 aSeed;
      attribute vec3 aCol;
      uniform float uTime;
      uniform float uScale;
      uniform float uEnd;
      varying vec3 vCol;
      void main() {
        vec3 p = position;
        float t = uTime * (0.25 + 0.3 * aSeed.y);
        p += vec3(sin(t + aSeed.x * 40.0), cos(t * 0.8 + aSeed.y * 40.0), sin(t * 0.7 + aSeed.z * 40.0)) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float wink = pow(0.5 + 0.5 * sin(uTime * (0.7 + 2.0 * aSeed.z) + aSeed.x * 60.0), 3.0);
        vCol = aCol * (0.35 + 1.1 * wink + 0.35 * uEnd) * smoothstep(3.0, 14.0, -mv.z);
        float size = (0.1 + 0.3 * aSeed.w * aSeed.w * aSeed.w) * uScale / -mv.z;
        vCol *= min(1.0, size / 1.6);
        gl_PointSize = clamp(size, 1.6, 26.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOn;
      varying vec3 vCol;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r);
        gl_FragColor = vec4(vCol * a * uOn, 1.0);
      }`,
  });

const streamMaterial = (map: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: uniforms(map),
    vertexShader: `
      attribute vec4 aOrbit;
      attribute vec4 aSeed;
      attribute vec3 aCol;
      uniform float uTime;
      uniform float uScale;
      uniform float uEnd;
      varying vec3 vCol;
      void main() {
        float turn = aSeed.x * 6.2832 + uTime * aOrbit.w;
        float wob = sin(turn * 3.0 + aOrbit.x) * 1.5 + sin(turn * 5.0 - aOrbit.x * 2.0) * 0.6;
        float r = aOrbit.x + wob + (aSeed.y - 0.5) * (1.0 + 2.4 * aSeed.z);
        vec3 p = vec3(cos(turn) * r, sin(turn * 2.0 + aOrbit.x) * 1.6 + (aSeed.w - 0.5) * 1.8, sin(turn) * r);
        float a = aOrbit.y;
        p.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.yz;
        p.xy = mat2(cos(aOrbit.z), -sin(aOrbit.z), sin(aOrbit.z), cos(aOrbit.z)) * p.xy;
        p.y += 7.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float run = fract(aSeed.x * 2.0 - uTime * 0.05 + aOrbit.x * 0.37);
        float comet = pow(run, 14.0);
        vCol = mix(aCol, vec3(0.85, 1.0, 0.92), comet * 0.7) * (0.55 + 0.3 * uEnd + 2.4 * comet) * smoothstep(4.0, 16.0, -mv.z);
        float size = (0.13 + 0.2 * aSeed.z + 0.16 * comet) * uScale / -mv.z;
        vCol *= min(1.0, size / 1.6);
        gl_PointSize = clamp(size, 1.6, 20.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOn;
      varying vec3 vCol;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vCol * exp(-r * r * 4.0) * smoothstep(1.0, 0.7, r) * uOn, 1.0);
      }`,
  });

const OPEN = `
  uniform float uOpen[${branches.length}];
  attribute float aHome;
  float openness() { return aHome < 0.0 ? 0.0 : uOpen[int(aHome + 0.5)]; }
`;

const hazeMaterial = (map: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: uniforms(map),
    vertexShader: `
      ${OPEN}
      attribute vec4 aSpot;
      attribute vec4 aSeed;
      attribute vec3 aCol;
      uniform float uTime;
      uniform float uVista;
      uniform float uBloom;
      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vCol;
      varying float vShow;
      void main() {
        float open = openness();
        vUv = uv - 0.5;
        vSeed = aSeed;
        vCol = aCol;
        vec3 p = aSpot.xyz;
        float grown = smoothstep(0.0, 16.0, uBloom - length(p) + (aSeed.z - 0.5) * 9.0);
        p *= mix(0.72, 1.0, grown);
        p.x += sin(uTime * 0.13 + aSeed.x * 20.0) * 0.4 + (aSeed.x - 0.5) * open * 11.0;
        p.y += cos(uTime * 0.1 + aSeed.y * 20.0) * 0.3 + (aSeed.y - 0.5) * open * 9.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vShow = aHome < 0.0 ? smoothstep(0.15, 0.9, uVista) * smoothstep(16.0, 34.0, -mv.z) : (1.0 - open) * smoothstep(3.0, 14.0, -mv.z);
        vShow *= grown;
        mv.xy += position.xy * aSpot.w * mix(0.4, 1.0, grown) * (1.0 + open * 0.8) * step(0.01, vShow);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOn;
      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vCol;
      varying float vShow;
      void main() {
        float r = length(vUv) * 2.0;
        vec2 at = vUv * 0.5 + vSeed.xy;
        vec2 warp = texture2D(uMap, at * 0.8 + uTime * 0.006).rg - 0.5;
        vec2 n = texture2D(uMap, at + warp * 0.35).rg;
        vec2 g = texture2D(uMap, at * 3.4 + warp * 0.6 - uTime * 0.008).rg;
        vec2 f = texture2D(uMap, at * 6.0 + warp * 1.4 + uTime * 0.01).rg;
        float body = n.r * 0.55 + g.r * 0.33 + f.r * 0.12 + (1.0 - r) * 0.75 - 0.6;
        float a = smoothstep(0.0, 0.62, body) * smoothstep(1.0, 0.25, r);
        vec3 col = vCol * (0.3 + 0.8 * g.g + 0.3 * f.g);
        float bloom = smoothstep(0.42, 0.98, f.r * 0.4 + g.r * 0.6);
        col += mix(vec3(0.3, 0.42, 1.0), vec3(0.78, 0.55, 1.0), n.g) * bloom * 0.62;
        gl_FragColor = vec4(col, a * 0.62 * vShow * uOn);
      }`,
  });

type Spot = { at: number[]; size: number; col: THREE.Color; home?: number };

function puffs(spots: Spot[], seed: number) {
  const rand = mulberry32(seed);
  const base = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.attributes.position);
  g.setAttribute("uv", base.attributes.uv);
  g.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => [...s.at, s.size])), 4));
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(() => [rand(), rand(), rand(), rand()])), 4));
  g.setAttribute("aCol", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => s.col.toArray())), 3));
  if (spots[0].home !== undefined) g.setAttribute("aHome", new THREE.InstancedBufferAttribute(new Float32Array(spots.map((s) => s.home ?? -1)), 1));
  g.instanceCount = spots.length;
  return g;
}

const BLUES = ["#2f7bff", "#38c6ff", "#6f5bff", "#2fe0b4", "#b79bff"].map((c) => new THREE.Color(c));
const BLOOMS = ["#ffc4ee", "#d8c2ff", "#c4f6ff", "#ffe2a8"].map((c) => new THREE.Color(c));

function buildMist() {
  const rand = mulberry32(31);
  const spots: Spot[] = [];
  for (let i = 0; i < 64; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand());
    spots.push({
      at: [Math.cos(a) * r * 29, 17 + Math.sin(a) * r * 14, (rand() - 0.5) * 22],
      size: 9 + rand() * 13,
      col: BLUES[Math.floor(rand() * BLUES.length)].clone().multiplyScalar(0.2 + rand() * 0.22),
    });
  }
  branches.forEach((b) => {
    for (let i = 0; i < 3; i++) {
      const p = b.orb.clone().addScaledVector(b.out, i * 3.4);
      spots.push({ at: [p.x + (rand() - 0.5) * 4, p.y + (rand() - 0.5) * 4, p.z + (rand() - 0.5) * 5], size: 11 + rand() * 6, col: b.accent.clone().multiplyScalar(0.34) });
    }
  });
  return puffs(spots, 5);
}

const VIOLETS = ["#2b4be0", "#4a48e6", "#6a4cf0", "#2f78ee", "#8a62f5", "#9f7cff"].map((c) => new THREE.Color(c));

function buildHaze(tips: THREE.Vector3[]) {
  const rand = mulberry32(212);
  const spots: Spot[] = [];
  const shade = (y: number) => VIOLETS[Math.floor(rand() * VIOLETS.length)].clone().multiplyScalar(0.42 + 0.3 * rand() + 0.012 * Math.max(0, y - 10));
  for (let i = 0; i < 54; i++) {
    const a = Math.PI * (-0.06 + 1.12 * ((i + rand() * 0.8) / 54));
    const r = 0.34 + 0.72 * Math.sqrt(((i * 7) % 54) / 54);
    const y = 9 + Math.sin(a) * 19 * r;
    spots.push({ at: [Math.cos(a) * 32 * r, y, (rand() - 0.42) * 15], size: 13 + rand() * 9, col: shade(y).lerp(new THREE.Color("#2fb8d8"), 0.5 * Math.exp(-(((Math.cos(a) * r) / 0.3) ** 2) - ((y - 11) / 6) ** 2)), home: -1 });
  }
  for (let i = 0; i < 22; i++) {
    const t = tips[Math.floor(rand() * tips.length)];
    spots.push({ at: [t.x * 0.95, Math.min(t.y, 30), t.z + 1.5], size: 9 + rand() * 7, col: shade(t.y).multiplyScalar(1.15), home: -1 });
  }
  branches.forEach((b, home) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rand();
      const r = i === 0 ? 0 : 2 + rand() * 2.6;
      const col = VIOLETS[Math.floor(rand() * 4)].clone().lerp(b.accent, i < 2 ? 0.45 : 0.14).multiplyScalar(0.55);
      spots.push({ at: [b.orb.x + Math.cos(a) * r * 1.4, b.orb.y + Math.sin(a) * r * 0.8, b.orb.z + 1.6 + rand() * 1.8], size: 6.5 + rand() * 4.5, col, home });
    }
  });
  spots.sort((a, b) => a.at[2] - b.at[2]);
  return puffs(spots, 8);
}

function buildSmoke(wide: boolean) {
  const rand = mulberry32(wide ? 77 : 78);
  const tint = ["#0b4a44", "#0c3b5c", "#0d5a38"].map((c) => new THREE.Color(c));
  const spots: Spot[] = [];
  const eye = wide ? 74 : 120;
  const half = wide ? 0.68 : 0.22;
  const n = wide ? 26 : 20;
  for (let i = 0; i < n; i++) {
    const z = wide ? 6 + (i / n) * 44 : 8 + (i / n) * 78;
    const reach = eye - z;
    const side = i % 2 ? 1 : -1;
    const high = rand();
    const lift = high < 0.6 ? -0.95 + rand() * (wide ? 0.75 : 0.5) : (wide ? -0.1 : 0.35) + rand() * (wide ? 1.2 : 0.75);
    const x = side * reach * half * (wide ? (lift > -0.45 ? 1.08 : 0.8) + rand() * 0.35 : 0.75 + rand() * 0.5);
    const y = 5 + reach * 0.41 * lift;
    spots.push({ at: [x, y, z], size: reach * (wide ? 0.24 + rand() * 0.22 : 0.14 + rand() * 0.12), col: tint[i % 3] });
  }
  return puffs(spots, 6);
}

function pointCloud(pos: number[], extra: Record<string, [number[], number]>) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  for (const [name, [data, size]] of Object.entries(extra)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(data), size));
  return g;
}

function buildSparkles(tips: THREE.Vector3[], n: number) {
  const rand = mulberry32(1313);
  const pos: number[] = [];
  const seed: number[] = [];
  const col: number[] = [];
  const gauss = () => rand() + rand() + rand() - 1.5;
  for (let i = 0; i < n; i++) {
    const t = tips[Math.floor(rand() * tips.length)];
    const wide = rand() < 0.3 ? 4.6 : 1.7;
    pos.push(t.x + gauss() * wide, t.y + gauss() * wide, t.z + gauss() * wide);
    const bloom = rand() < 0.09;
    seed.push(rand(), rand(), rand(), bloom ? 0.8 + rand() * 0.2 : rand() * 0.72);
    const list = bloom ? BLOOMS : BLUES;
    col.push(...list[Math.floor(rand() * list.length)].toArray());
  }
  return pointCloud(pos, { aSeed: [seed, 4], aCol: [col, 3] });
}

function buildStreams(n: number) {
  const rand = mulberry32(99);
  const orbits = [
    [27, 0.16, 0.1, 0.035],
    [33, -0.1, -0.24, -0.026],
    [22, 0.34, -0.12, 0.045],
    [30, 1.15, 0.3, 0.022],
    [25, 1.35, -0.5, -0.03],
  ];
  const tints = ["#35e893", "#ffc766", "#4fd8ff"].map((c) => new THREE.Color(c));
  const orbit: number[] = [];
  const seed: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < n; i++) {
    orbit.push(...orbits[i % orbits.length]);
    seed.push(rand(), rand(), rand(), rand());
    col.push(...tints[rand() < 0.55 ? 0 : rand() < 0.6 ? 1 : 2].toArray());
  }
  return pointCloud(new Array(n * 3).fill(0), { aOrbit: [orbit, 4], aSeed: [seed, 4], aCol: [col, 3] });
}

const screen = new THREE.PlaneGeometry(2, 2);

const layerMaterial = (front: boolean) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: !front,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uMap: { value: null as THREE.Texture | null }, uOn: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOn;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        ${front ? "gl_FragColor = c * uOn;" : "gl_FragColor = vec4(max(c.rgb + dither / 220.0, 0.0) * uOn, uOn);"}
      }`,
  });

const layer = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => {
  const m = new THREE.Mesh(geometry, material);
  m.frustumCulled = false;
  m.renderOrder = order;
  return m;
};

export default function Cosmos() {
  const [born, setBorn] = useState(false);
  useFrame(() => {
    if (!born && live.ready && stage.tree) setBorn(true);
  });
  return born ? <Vista /> : null;
}

function Vista() {
  const size = useThree((s) => s.size);
  const wide = size.width > size.height;
  const group = useRef<THREE.Group>(null);
  const fade = useRef(0);
  const crownRef = useRef<THREE.Mesh>(null);
  const smokeRef = useRef<THREE.Mesh>(null);
  const plane = useMemo(() => new THREE.PlaneGeometry(260, 170), []);
  const map = useMemo(noiseTexture, []);
  const crown = useMemo(buildCrown, []);
  const crownMat = useMemo(() => ribbonMaterial("rope"), []);
  const geos = useMemo(() => ({ mist: buildMist(), sparkles: buildSparkles(crown.tips, 3800), streams: buildStreams(3000), haze: buildHaze(crown.tips) }), [crown]);
  const smoke = useMemo(() => buildSmoke(wide), [wide]);
  const mats = useMemo(
    () => ({ sky: skyMaterial(map), mist: puffMaterial(map, false), smoke: puffMaterial(map, true), sparkles: sparkleMaterial(map), streams: streamMaterial(map), haze: hazeMaterial(map) }),
    [map],
  );
  const layers = useMemo(() => ({ back: layerMaterial(false), front: layerMaterial(true) }), []);
  const targets = useMemo(() => {
    const make = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    return { back: make(), front: make() };
  }, []);
  const scenes = useMemo(() => {
    const back = new THREE.Scene();
    const sky = layer(plane, mats.sky, 0);
    sky.position.set(0, 6, -34);
    back.add(sky, layer(geos.mist, mats.mist, 1));
    const front = new THREE.Scene();
    front.add(layer(smoke, mats.smoke, 0));
    return { back, front };
  }, [plane, mats, geos, smoke]);

  useEffect(
    () => () => [plane, map, crown.geometry, crownMat, ...Object.values(geos), ...Object.values(mats), ...Object.values(layers), ...Object.values(targets)].forEach((x) => x.dispose()),
    [plane, map, crown, crownMat, geos, mats, layers, targets],
  );
  useEffect(() => () => smoke.dispose(), [smoke]);
  useEffect(() => {
    const k = 540 / Math.max(540, Math.min(size.width, size.height));
    for (const t of Object.values(targets)) t.setSize(Math.round(size.width * k), Math.round(size.height * k));
  }, [size, targets]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    fade.current = live.reduced ? 1 : Math.min(1, fade.current + Math.min(dt, 0.05) * 0.8);
    g.visible = stage.tree;
    if (!g.visible) return;
    const born = THREE.MathUtils.smoothstep(fade.current, 0, 1);
    const late = born * THREE.MathUtils.smoothstep(live.bloom, 12, 58);
    const vista = live.vista;
    const grand = vista > 0.002;
    const open = branches.map((_, i) => flown((p) => parted(i, p)));
    const scale = (state.size.height * state.gl.getPixelRatio()) / (2 * Math.tan((45 * Math.PI) / 360));
    for (const m of Object.values(mats)) {
      m.uniforms.uTime.value = live.time;
      m.uniforms.uOn.value = m === mats.sky || m === mats.smoke ? 1 : m === mats.mist ? vista * late : m === mats.streams ? late * (0.3 + 0.7 * vista) : m === mats.sparkles ? late * (0.45 + 0.55 * vista) : born;
      m.uniforms.uVista.value = vista;
      m.uniforms.uOpen.value = open;
      m.uniforms.uEnd.value = live.finale;
      m.uniforms.uBeat.value = live.beat;
      m.uniforms.uScale.value = scale;
      m.uniforms.uBloom.value = live.bloom;
    }
    if (crownRef.current) crownRef.current.visible = grand;
    if (smokeRef.current) smokeRef.current.visible = grand;
    scenes.back.children[1].visible = grand;
    detail(crown.geometry, false);
    feed(crownMat, state);
    const u = crownMat.uniforms;
    u.uGrow.value = live.vista;
    u.uVista.value = live.vista;
    u.uReveal.value = live.reveal;
    u.uFinale.value = live.finale;
    u.uCore.value = 0.85 + 0.45 * live.beat;
    u.uBeatFront.value = Math.max(0, (live.time % 2.3) - 0.12) * 24;
    u.uBeatOn.value = 0.8 * (1 - THREE.MathUtils.smoothstep(live.time % 2.3, 1.7, 2.3));
    u.uFogNear.value = wide ? 50 : 90;
    u.uFogFar.value = wide ? 170 : 230;

    scenes.front.rotation.y = live.sway * 0.8;
    const { gl, camera } = state;
    const before = gl.getRenderTarget();
    const alpha = gl.getClearAlpha();
    gl.setClearAlpha(0);
    for (const k of ["back", "front"] as const) {
      if (k === "front" && !grand) continue;
      gl.setRenderTarget(targets[k]);
      gl.clear();
      gl.render(scenes[k], camera);
      layers[k].uniforms.uMap.value = targets[k].texture;
      layers[k].uniforms.uOn.value = k === "front" ? late * vista : born;
    }
    gl.setClearAlpha(alpha);
    gl.setRenderTarget(before);
  }, -1);

  return (
    <group ref={group} visible={false}>
      <mesh geometry={screen} material={layers.back} frustumCulled={false} renderOrder={-5} />
      <mesh ref={crownRef} geometry={crown.geometry} material={crownMat} frustumCulled={false} />
      <points geometry={geos.sparkles} material={mats.sparkles} frustumCulled={false} renderOrder={1} />
      <points geometry={geos.streams} material={mats.streams} frustumCulled={false} renderOrder={1} />
      <mesh geometry={geos.haze} material={mats.haze} frustumCulled={false} renderOrder={3} />
      <mesh ref={smokeRef} geometry={screen} material={layers.front} frustumCulled={false} renderOrder={6} />
    </group>
  );
}
