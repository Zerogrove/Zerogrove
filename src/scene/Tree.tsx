import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree, type RootState } from "@react-three/fiber";
import { live } from "@/lib/store";
import { at, FINALE, STATIONS, stationOf, STOPS } from "@/lib/story";
import { mulberry32 } from "@/lib/rng";
import { branches, buildRopes, buildThreads, buildTrail, buildTunnel, detail, legs, runeTexture } from "./tree";
import { coreMaterial, dustMaterial, glowMaterial, orbMaterial, ribbonMaterial, runeMaterial, skyMaterial, sparkMaterial, trailMaterial } from "./materials";
import { awake, flight, flown, moveLight } from "./journey";
import { jumpTo } from "@/lib/steps";
import { stage } from "./Rig";

const smooth = THREE.MathUtils.smoothstep;
const quad = new THREE.PlaneGeometry(1, 1);
const ending = (p: number) => smooth(p, FINALE[0], FINALE[1]);
const overview = (p: number) => Math.max(1 - smooth(p, at(0.3), at(1.15)), ending(p));
const spot = new THREE.Vector3();

function nearest(x: number, y: number, state: Pick<RootState, "camera" | "size">) {
  const { camera, size } = state;
  const unit = size.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360));
  let best = -1;
  let score = 1;
  branches.forEach((b, i) => {
    const px = unit / camera.position.distanceTo(b.orb);
    spot.copy(b.orb).project(camera);
    if (spot.z > 1) return;
    const away = Math.hypot((spot.x * 0.5 + 0.5) * size.width - x, (0.5 - spot.y * 0.5) * size.height - y);
    const k = away / Math.max(36, px * (1.25 + 4.75 * live.vista));
    if (k < score) {
      score = k;
      best = i;
    }
  });
  return best;
}

function flyTo(slug: string) {
  const station = stationOf(slug);
  Object.assign(flight, { on: true, fresh: true, u: 0, k: 0, from: live.p });
  jumpTo(station);
  live.scrollHome = STATIONS[station];
}

function Pick({ onEnter }: { onEnter: (slug: string) => void }) {
  const get = useThree((s) => s.get);
  const mouse = useRef({ x: 0, y: 0, on: false });
  useEffect(() => {
    const free = () => stage.tree && live.ready && !live.focus && !flight.on;
    const control = (e: Event) => e.target instanceof Element && e.target.closest("a, button") !== null;
    const move = (e: PointerEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY, on: e.pointerType === "mouse" && !control(e) };
    };
    const click = (e: MouseEvent) => {
      if (!free() || control(e)) return;
      const i = nearest(e.clientX, e.clientY, get());
      if (i < 0) return;
      if (live.p > STOPS[i].from - at(0.4) && live.p < STOPS[i].to + at(0.3)) onEnter(branches[i].slug);
      else flyTo(branches[i].slug);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("click", click);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("click", click);
      document.body.style.cursor = "";
      live.hover = -1;
    };
  }, [get, onEnter]);
  useFrame((state) => {
    const m = mouse.current;
    const i = m.on && stage.tree && !live.focus && !flight.on ? nearest(m.x, m.y, state) : -1;
    const cursor = i < 0 ? "" : "pointer";
    if (document.body.style.cursor !== cursor) document.body.style.cursor = cursor;
    live.hover = i;
  });
  return null;
}

function useDispose(...items: { dispose: () => void }[]) {
  useEffect(() => () => items.forEach((i) => i.dispose()), items);
}

export function setPixel(m: THREE.ShaderMaterial, camera: THREE.PerspectiveCamera, height: number, dpr: number) {
  m.uniforms.uPixel.value = (Math.tan((camera.fov * Math.PI) / 360) * 2 * 0.6) / (height * dpr);
}

export function feed(m: THREE.ShaderMaterial, state: RootState) {
  setPixel(m, state.camera as THREE.PerspectiveCamera, state.size.height, state.gl.getPixelRatio());
  m.uniforms.uTime.value = live.time;
}

export default function Tree({ onEnter }: { onEnter: (slug: string) => void }) {
  const size = useThree((s) => s.size);
  const wide = size.width > size.height;
  const group = useRef<THREE.Group>(null);
  const ropeGeo = useMemo(buildRopes, []);
  const threadGeo = useMemo(buildThreads, []);
  const rope = useMemo(() => ribbonMaterial("rope"), []);
  const thread = useMemo(() => ribbonMaterial("thread"), []);
  const trailGeos = useMemo(() => legs.map(buildTrail), []);
  const trail = useMemo(trailMaterial, []);
  const core = useMemo(coreMaterial, []);
  const runeMap = useMemo(runeTexture, []);
  const rune = useMemo(() => runeMaterial(runeMap), [runeMap]);
  const spark = useMemo(sparkMaterial, []);
  const orbs = useMemo(() => branches.map((b, i) => orbMaterial(b.accent, i * 0.37)), []);
  const glows = useMemo(() => branches.map((b) => glowMaterial(b.accent)), []);
  const glowRef = useRef<THREE.Group>(null);
  const near = useRef(branches.map(() => 0));
  const threadRef = useRef<THREE.Mesh>(null);
  const sparkRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const trailRef = useRef<THREE.Mesh>(null);
  useDispose(ropeGeo, threadGeo, rope, thread, ...trailGeos, trail, core, runeMap, rune, spark, ...orbs, ...glows);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    g.visible = stage.tree || !live.ready;
    const beatT = live.time % 2.3;
    live.beat = Math.exp(-(((beatT - 0.16) / 0.1) ** 2)) + 0.65 * Math.exp(-(((beatT - 0.46) / 0.13) ** 2));
    if (live.ready && live.bloom < 500) {
      const step = Math.min(dt, 0.05) * (live.p > 0.05 ? 7 : 1);
      live.reveal = live.reduced ? 500 : live.reveal + step * (5 + live.reveal * 0.75);
      if (live.reveal > 12) live.bloom = live.reduced ? 500 : live.bloom + step * (7 + live.bloom * 0.5);
    }
    live.finale = flown(ending);
    live.vista = flown(overview);
    if (!g.visible) return;
    detail(ropeGeo, live.vista < 0.35);
    const strands = 1 - smooth(live.vista, 0.3, 0.75);
    thread.uniforms.uBoost.value = strands;
    if (threadRef.current) threadRef.current.visible = strands > 0.01;
    detail(threadGeo, live.vista < 0.35);

    const l = moveLight(live.p, live.light);
    live.lightOn = l.on;
    if (sparkRef.current) sparkRef.current.position.copy(live.light);
    if (trailRef.current && trailRef.current.geometry !== trailGeos[l.leg]) trailRef.current.geometry = trailGeos[l.leg];
    spark.uniforms.uOn.value = l.on;
    spark.uniforms.uSize.value = 4.6 + live.beat * 0.6;
    trail.uniforms.uHead.value = l.u;
    trail.uniforms.uOn.value = l.on;
    trail.uniforms.uTime.value = live.time;

    for (const m of [rope, thread]) {
      feed(m, state);
      const u = m.uniforms;
      if (m === thread) u.uPixel.value *= 2.1;
      u.uLight.value.copy(live.light);
      u.uLightOn.value = l.on;
      u.uVista.value = live.vista;
      u.uBeatFront.value = Math.max(0, beatT - 0.12) * 24;
      u.uBeatOn.value = (0.75 + live.finale * 0.6) * (1 - smooth(beatT, 1.7, 2.3));
      u.uReveal.value = live.reveal;
      u.uFinale.value = live.finale;
      u.uCore.value = 0.85 + 0.45 * live.beat;
      u.uFogNear.value = wide ? 44 : 84;
      u.uFogFar.value = wide ? 150 : 220;
    }

    core.uniforms.uSize.value = 11 * (1 + 0.7 * live.vista);
    core.uniforms.uBeat.value = live.beat;
    core.uniforms.uTime.value = live.time;
    rune.uniforms.uTime.value = live.time;
    rune.uniforms.uBeat.value = live.beat;
    rune.uniforms.uOn.value = Math.min(1, live.reveal / 20) * (0.7 + 0.5 * live.beat);
    if (ringRef.current) ringRef.current.rotation.y = live.time * 0.09;
    if (glowRef.current) glowRef.current.visible = live.vista > 0.01;
    glows.forEach((m, i) => {
      near.current[i] += ((live.hover === i ? 1 : 0) - near.current[i]) * (1 - Math.exp(-dt * 7));
      const breath = 0.5 + 0.5 * Math.sin(live.time * 0.9 + i * 1.9);
      m.uniforms.uOn.value = live.vista * smooth(live.bloom, 14, 50) * (0.2 + 0.12 * breath + 0.75 * near.current[i]);
      m.uniforms.uSize.value = 9 + 3 * near.current[i];
    });
    orbs.forEach((m, i) => {
      m.uniforms.uTime.value = live.time;
      m.uniforms.uWake.value = Math.max(0.2, flown((p) => awake(i, p)), live.vista * 1.15);
      m.uniforms.uOn.value = 0.12 + 0.88 * smooth(live.reveal, 14, 40);
    });
  });

  return (
    <group ref={group}>
      <Pick onEnter={onEnter} />
      <mesh geometry={ropeGeo} material={rope} frustumCulled={false} />
      <mesh ref={threadRef} geometry={threadGeo} material={thread} frustumCulled={false} renderOrder={1} />
      <mesh ref={trailRef} geometry={trailGeos[0]} material={trail} frustumCulled={false} renderOrder={3} />
      <mesh geometry={quad} material={core} frustumCulled={false} renderOrder={2} />
      <group rotation={[0.16, 0, -0.1]}>
        <mesh ref={ringRef} material={rune} renderOrder={2}>
          <cylinderGeometry args={[4.1, 4.1, 0.86, 96, 1, true]} />
        </mesh>
      </group>
      <mesh ref={sparkRef} geometry={quad} material={spark} frustumCulled={false} renderOrder={4} />
      <group ref={glowRef}>
        {branches.map((b, i) => (
          <mesh key={b.slug} position={b.orb} geometry={quad} material={glows[i]} frustumCulled={false} renderOrder={5} />
        ))}
      </group>
      {branches.map((b, i) => (
        <mesh key={b.slug} position={b.orb} geometry={quad} material={orbs[i]} frustumCulled={false} renderOrder={2} />
      ))}
    </group>
  );
}

export function Tunnel() {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(buildTunnel, []);
  const mat = useMemo(() => ribbonMaterial("rope", 1.5, 24, 105), []);
  useDispose(geo, mat);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.visible = stage.tunnel || !live.ready;
    if (!ref.current.visible) return;
    feed(mat, state);
    mat.uniforms.uTime.value = live.time * 5;
    mat.uniforms.uReveal.value = 1000;
    mat.uniforms.uFinale.value = 0.7;
    mat.uniforms.uLight.value.set(0, 0, state.camera.position.z - 14);
    mat.uniforms.uLightColor.value.copy(live.veilColor);
    mat.uniforms.uTone.value.copy(live.veilColor);
    mat.uniforms.uWarm.value.copy(live.veilColor);
    mat.uniforms.uLightOn.value = 1.6;
  });
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

export function Sky() {
  const mat = useMemo(skyMaterial, []);
  const tree = useMemo(() => new THREE.Color("#06351f"), []);
  const tint = useMemo(() => new THREE.Color(), []);
  useDispose(mat);
  useFrame(() => {
    mat.uniforms.uGlow.value = stage.world ? 0.6 + 0.4 * live.finale : 0.2;
    const b = branches.find((x) => x.slug === stage.slug) ?? branches[0];
    if (stage.world) mat.uniforms.uC.value.copy(b.accent).multiplyScalar(0.012);
    else mat.uniforms.uC.value.set("#3a2408");
    mat.uniforms.uB.value.copy(stage.world ? tint.copy(b.accent).multiplyScalar(0.035) : tree);
  });
  return (
    <mesh material={mat} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1, 24, 16]} />
    </mesh>
  );
}

export function Dust() {
  const geo = useMemo(() => {
    const rand = mulberry32(9);
    const n = 700;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos.set([(rand() - 0.5) * 70, (rand() - 0.5) * 20 + 6, (rand() - 0.5) * 60 + 6], i * 3);
      seed.set([rand(), rand(), rand(), rand()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    return g;
  }, []);
  const mat = useMemo(dustMaterial, []);
  useDispose(geo, mat);
  useFrame((s) => {
    mat.uniforms.uTime.value = live.time;
    mat.uniforms.uScale.value = s.size.height * s.gl.getPixelRatio() * 1.2;
    mat.uniforms.uOn.value = stage.tunnel ? 0 : 0.7;
    if (stage.world) mat.uniforms.uAlt.value.copy((branches.find((b) => b.slug === stage.slug) ?? branches[0]).accent);
    else mat.uniforms.uAlt.value.setRGB(1, 0.8, 0.4);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
}
