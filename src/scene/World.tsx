import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { live } from "@/lib/store";
import { mulberry32 } from "@/lib/rng";
import { getProject } from "@/lib/projects";
import { branches, buildDrift } from "./tree";
import { ribbonMaterial } from "./materials";
import { feed } from "./Tree";
import { shapesFor, type Paint } from "./shapes";
import { stage } from "./Rig";

function points(paint: Paint, count: number, width: number, cx: number, cy: number, font: string, seed: number) {
  const w = 600;
  const h = 360;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = "#fff";
  c.strokeStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  paint(c, w, h, font);
  const data = c.getImageData(0, 0, w, h).data;
  const filled: number[] = [];
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 128) filled.push(i);
  const rand = mulberry32(seed);
  const out = new Float32Array(count * 3);
  const s = width / w;
  for (let i = 0; i < count; i++) {
    const px = filled[Math.floor(rand() * filled.length)] ?? 0;
    out[i * 3] = ((px % w) + rand() - w / 2) * s + cx;
    out[i * 3 + 1] = (h / 2 - Math.floor(px / w) - rand()) * s + cy;
    out[i * 3 + 2] = (rand() - 0.5) * 1.1;
  }
  return out;
}

function atlas(font: string, glyphs: string[]) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 64;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `700 52px ${font}`;
  glyphs.forEach((g, i) => x.fillText(g, i * 64 + 32, 34));
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const glyphMaterial = (map: THREE.Texture, accent: THREE.Color) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uMap: { value: map }, uAccent: { value: accent }, uStage: { value: 0 }, uTime: { value: 0 }, uScale: { value: 500 }, uIn: { value: 1 }, uGain: { value: 1 } },
    vertexShader: `
      attribute vec3 aB;
      attribute vec3 aC;
      attribute vec4 aSeed;
      uniform float uStage;
      uniform float uTime;
      uniform float uScale;
      uniform float uIn;
      varying float vGlyph;
      varying float vHot;
      float leg(float from) {
        float t = clamp((uStage - from) * 1.6 - aSeed.x * 0.6, 0.0, 1.0);
        return t * t * (3.0 - 2.0 * t);
      }
      void main() {
        float a = leg(0.0);
        float b = leg(1.0);
        float c = leg(2.0);
        vec3 p = mix(mix(mix(position, aB, a), aC, b), position, c);
        float loose = 4.0 * (a * (1.0 - a) + b * (1.0 - b) + c * (1.0 - c)) + (1.0 - uIn) * 2.5;
        float t = uTime * 0.5;
        vec3 swirl = vec3(sin(p.y * 0.7 + t + aSeed.y * 6.0), cos(p.x * 0.6 - t + aSeed.z * 6.0), sin(p.x * 0.5 + p.y * 0.5 + aSeed.w * 6.0));
        p += swirl * (0.05 + loose * (1.0 + 2.2 * aSeed.y));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vGlyph = floor(aSeed.z * 8.0);
        float twinkle = 0.5 + 0.5 * sin(uTime * (1.0 + aSeed.w * 2.0) + aSeed.y * 40.0);
        vHot = 0.35 + 0.65 * twinkle * twinkle + loose * 0.35;
        gl_PointSize = clamp((0.13 + 0.12 * aSeed.x) * uScale / -mv.z, 3.0, 46.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uAccent;
      uniform float uIn;
      uniform float uGain;
      varying float vGlyph;
      varying float vHot;
      void main() {
        vec2 uv = vec2((vGlyph + gl_PointCoord.x) / 8.0, 1.0 - gl_PointCoord.y);
        float a = texture2D(uMap, uv).a;
        if (a < 0.05) discard;
        vec3 col = mix(uAccent, vec3(1.0), vHot * 0.22) * vHot;
        gl_FragColor = vec4(col * a * min(1.0, uIn * 1.4) * uGain, 1.0);
      }`,
  });

export default function World() {
  const [slug, setSlug] = useState(stage.slug);
  useFrame(() => {
    if (stage.slug !== slug) setSlug(stage.slug);
  });
  return <Inside key={slug} slug={slug} />;
}

function Inside({ slug }: { slug: string }) {
  const { gl, scene, camera, size } = useThree();
  const wide = size.width > size.height;
  const accent = useMemo(() => (branches.find((b) => b.slug === slug) ?? branches[0]).accent, [slug]);
  const group = useRef<THREE.Group>(null);
  const drift = useMemo(() => buildDrift(accent), [accent]);
  const driftMat = useMemo(() => ribbonMaterial("rope", 1.1, 18, 62), []);
  const [cloud, setCloud] = useState<THREE.Points | null>(null);

  useEffect(() => {
    let dead = false;
    let made: THREE.Points | null = null;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--f-body").trim() || "sans-serif";
    document.fonts
      .load(`700 40px ${family}`)
      .catch(() => [])
      .then(() => {
        if (dead) return;
        const n = wide ? 7600 : 4200;
        const { glyphs, paints } = shapesFor(slug, getProject(slug)?.name ?? "");
        const y = wide ? 1.9 : 2.8;
        const w = wide ? 13 : 6.2;
        const A = points(paints[0], n, wide ? 17 : 6.4, 0, y, family, 1);
        const B = points(paints[1], n, w, 0, y, family, 2);
        const C = points(paints[2], n, w, 0, y, family, 3);
        const seed = new Float32Array(n * 4);
        const rand = mulberry32(77);
        for (let i = 0; i < seed.length; i++) seed[i] = rand();
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(A, 3));
        g.setAttribute("aB", new THREE.BufferAttribute(B, 3));
        g.setAttribute("aC", new THREE.BufferAttribute(C, 3));
        g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
        made = new THREE.Points(g, glyphMaterial(atlas(family, glyphs), accent));
        made.frustumCulled = false;
        made.renderOrder = 4;
        gl.compile(made, camera, scene);
        setCloud(made);
      });
    return () => {
      dead = true;
      if (made) {
        const m = made.material as THREE.ShaderMaterial;
        made.geometry.dispose();
        m.uniforms.uMap.value.dispose();
        m.dispose();
      }
    };
  }, [slug, wide, accent, gl, scene, camera]);

  useEffect(
    () => () => {
      drift.dispose();
      driftMat.dispose();
    },
    [drift, driftMat],
  );

  const clock = useRef(0);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    g.visible = stage.world || !live.ready;
    if (!g.visible) return;
    const px = state.gl.getPixelRatio();
    feed(driftMat, state);
    driftMat.uniforms.uReveal.value = 1000;
    driftMat.uniforms.uFinale.value = 0.3;
    driftMat.uniforms.uWarm.value.copy(accent);
    if (cloud) {
      const m = cloud.material as THREE.ShaderMaterial;
      clock.current = stage.worldIn < 0.98 ? 0 : clock.current + (live.reduced ? 0 : Math.min(dt, 0.05));
      const beat = (clock.current % 18) / 6;
      const step = Math.floor(beat);
      m.uniforms.uStage.value = step + THREE.MathUtils.smoothstep(beat - step, 0.68, 1);
      m.uniforms.uTime.value = live.time;
      m.uniforms.uGain.value = wide ? 1 : 0.6;
      m.uniforms.uScale.value = state.size.height * px * 1.2;
      m.uniforms.uIn.value = stage.worldIn > 1 ? Math.max(0, 2 - stage.worldIn) : stage.worldIn;
    }
  });

  return (
    <group ref={group}>
      <mesh geometry={drift} material={driftMat} frustumCulled={false} />
      {cloud && <primitive object={cloud} />}
    </group>
  );
}
