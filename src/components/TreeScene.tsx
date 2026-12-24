"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Environment, Lightformer, Stars, Text } from "@react-three/drei";
import { getTree, type TreeNode } from "@/lib/tree";
import { store } from "@/lib/store";
import { Bloom, DepthOfField, EffectComposer, N8AO, Vignette } from "@react-three/postprocessing";
import { projects } from "@/lib/projects";
import { anim } from "@/lib/anim";
import { buildPath, evalPath, endPose, holdPose, type PathOut } from "@/lib/camera";
import { TL } from "@/lib/path";
import Panels from "./Panels";
import { getBarkTextures } from "@/lib/barkTex";
import { flyFragment, flyVertex, leafFragment, leafVertex } from "./shaders";
import { Aura, Belts, Nebula, Rays, RuneRing, Sky, Strands } from "./World";
import Hero from "./Hero";
import Takeovers from "./Takeover";

const BG = new THREE.Color("#020a06");



function Tree() {
  const data = useMemo(() => getTree(), []);

  const bark = useMemo(() => {
    const tx = getBarkTextures();
    const m = new THREE.MeshStandardMaterial({
      map: tx.map,
      normalMap: tx.normal,
      normalScale: new THREE.Vector2(1.7, 1.7),
      roughnessMap: tx.rough,
      roughness: 1,
      metalness: 0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.9,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uG = { value: 0 };
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uPulse = { value: new THREE.Vector3(0, -50, 0) };
      shader.uniforms.uTravel = { value: 0 };
      shader.uniforms.uPulseCol = { value: new THREE.Color("#ffe9b0") };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uG;
          attribute vec3 aCenter;
          attribute float aT;
          attribute float aStart;
          attribute float aDur;
          attribute float aDepth;
          attribute float aAng;
          attribute float aSeed;
          varying float vT;
          varying float vShow;
          varying float vFront;
          varying float vAng;
          varying float vSeed;
          varying float vDepth;
          varying vec3 vWP;`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float gg = clamp((uG - aStart) / aDur, 0.0, 1.0);
          float kk = gg <= 0.0 ? 0.0 : clamp((gg - aT) / 0.09, 0.0, 1.0);
          transformed = mix(aCenter, position, kk);
          vT = aT; vShow = kk; vAng = aAng; vSeed = aSeed; vDepth = aDepth; vWP = transformed;
          vFront = (gg > 0.0 && gg < 0.999) ? (1.0 - kk) * step(0.001, kk) : 0.0;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uTime;
          uniform vec3 uPulse;
          uniform float uTravel;
          uniform vec3 uPulseCol;
          varying float vT;
          varying float vShow;
          varying float vFront;
          varying float vAng;
          varying float vSeed;
          varying float vDepth;
          varying vec3 vWP;`,
        )
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n if (vShow <= 0.001) discard;")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          {
            float rn = vDepth < 0.5 ? 5.0 : 3.0;
            float line = smoothstep(0.88, 1.0, sin(vAng * 6.2831 * rn + sin(vT * 9.0 + vSeed) * 1.5));
            float flow = pow(0.5 + 0.5 * sin(vT * 7.0 - uTime * 1.5 + vSeed * 3.0), 5.0);
            float flow2 = pow(0.5 + 0.5 * sin(vWP.y * 0.35 - uTime * 0.9 + vSeed), 8.0);
            vec3 en = mix(vec3(0.22, 1.0, 0.52), vec3(1.0, 0.78, 0.32), clamp(flow2 + vT * 0.35, 0.0, 1.0));
            totalEmissiveRadiance += en * line * (0.05 + 0.6 * flow);
            totalEmissiveRadiance += vec3(1.0, 0.78, 0.32) * vFront * 2.0;
            float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
            float farF = smoothstep(14.0, 55.0, length(vViewPosition));
            totalEmissiveRadiance += mix(vec3(0.1, 0.8, 0.4), en, 0.4) * rimF * (0.03 + 0.32 * farF);
            float pd = distance(vWP, uPulse);
            totalEmissiveRadiance += uPulseCol * exp(-pd * pd / 6.0) * uTravel * 0.1;
          }`,
        );
      m.userData.sh = shader;
    };
    return m;
  }, []);

  const leafGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(data.leaves.positions, 3));
    g.setAttribute("aStart", new THREE.BufferAttribute(data.leaves.starts, 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(data.leaves.sizes, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(data.leaves.seeds, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 12, 0), 120);
    return g;
  }, [data]);

  const leafMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: leafVertex,
        fragmentShader: leafFragment,
        uniforms: { uG: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 }, uCalm: { value: 0 } },
      }),
    [],
  );

  const flyGeo = useMemo(() => {
    const n = 420;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 5 + Math.random() * 34;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 50 - 12;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.7;
      seed[i] = Math.random() * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 12, 0), 80);
    return g;
  }, []);

  const flyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: flyVertex,
        fragmentShader: flyFragment,
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uCalm: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  const { size, gl } = useThree();
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const scale = (size.height * gl.getPixelRatio()) / 900;
    const sh = bark.userData.sh;
    if (sh) {
      sh.uniforms.uG.value = anim.G;
      sh.uniforms.uTime.value = t;
      sh.uniforms.uPulse.value.copy(anim.pulse);
      sh.uniforms.uTravel.value = anim.travel;
      sh.uniforms.uPulseCol.value.copy(anim.orbCol);
    }
    leafMat.uniforms.uCalm.value = anim.calm;
    flyMat.uniforms.uCalm.value = anim.calm;
    leafMat.uniforms.uG.value = anim.G;
    leafMat.uniforms.uTime.value = t;
    leafMat.uniforms.uScale.value = scale;
    flyMat.uniforms.uTime.value = t;
    flyMat.uniforms.uScale.value = scale;
  });

  return (
    <>
      <mesh geometry={data.geometry} material={bark} frustumCulled={false} castShadow receiveShadow />
      <points geometry={leafGeo} material={leafMat} frustumCulled={false} />
      <points geometry={flyGeo} material={flyMat} frustumCulled={false} />
      <Strands data={data.strands} />
      {data.nodes.map((n) => (
        <Orb key={n.slug} slug={n.slug} pos={n.pos} appearAt={n.appear} accent={projects.find((x) => x.slug === n.slug)!.accent} index={projects.findIndex((x) => x.slug === n.slug)} />
      ))}
    </>
  );
}

let haloTexture: THREE.CanvasTexture | null = null;
function getHalo() {
  if (haloTexture) return haloTexture;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  haloTexture = new THREE.CanvasTexture(c);
  return haloTexture;
}

const SelectContext = { current: (_slug: string) => {} };
export function setSelectHandler(fn: (slug: string) => void) {
  SelectContext.current = fn;
}

function Orb({ slug, pos, appearAt, accent, index }: { slug: string; pos: THREE.Vector3; appearAt: number; accent: string; index: number }) {
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const ring1 = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const labelRef = useRef<any>(null);
  const hoverRef = useRef(false);
  const [hover, setHover] = useState(false);
  const label = projects.find((x) => x.slug === slug)!.name;
  const coreColor = useMemo(() => new THREE.Color(accent).lerp(new THREE.Color("#ffffff"), 0.55), [accent]);
  const haloMat = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: getHalo(),
        color: accent,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        transparent: true,
      }),
    [],
  );
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  );
  const tmp = useRef(0);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const appear = THREE.MathUtils.smoothstep(anim.G, appearAt - 0.004, appearAt + 0.014);
    tmp.current += (appear - tmp.current) * Math.min(1, dt * 6);
    const dw = TL.e[index] - TL.s[index];
    const reach = THREE.MathUtils.smoothstep(anim.p, TL.s[index] - 0.3 * TL.travelP, TL.s[index]) * (1 - 0.35 * THREE.MathUtils.smoothstep(anim.p, TL.e[index], TL.e[index] + 0.3 * TL.travelP + dw * 0));
    const lit = store.get().focus ? 0.9 : 0.18 + 0.82 * reach;
    haloMat.opacity = 0.2 + 0.8 * lit;
    ringMat.opacity = 0.15 + 0.5 * lit;
    const s = tmp.current * (hoverRef.current ? 1.3 : 1) * (0.55 + 0.45 * lit);
    const pulse = 1 + Math.sin(t * 2 + appearAt * 90) * 0.08;
    if (group.current) group.current.scale.setScalar(Math.max(0.0001, s));
    if (halo.current) halo.current.scale.setScalar(3.4 * pulse * (hoverRef.current ? 1.25 : 1));
    if (core.current) core.current.scale.setScalar(pulse);
    if (ring1.current) {
      ring1.current.rotation.x = t * 0.9 + appearAt * 40;
      ring1.current.rotation.y = t * 0.5;
    }
    if (ring2.current) {
      ring2.current.rotation.z = -t * 0.7;
      ring2.current.rotation.x = 1.1 + Math.sin(t * 0.6) * 0.4;
    }
    if (labelRef.current) {
      const target = (hoverRef.current ? 1 : 0) * tmp.current;
      labelRef.current.fillOpacity += (target - labelRef.current.fillOpacity) * Math.min(1, dt * 8);
    }
  });

  useEffect(() => {
    document.body.style.cursor = hover ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hover]);

  return (
    <group ref={group} position={pos}>
      <mesh
        ref={core}
        renderOrder={10}
        onClick={(e) => {
          e.stopPropagation();
          SelectContext.current(slug);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoverRef.current = true;
          setHover(true);
        }}
        onPointerOut={() => {
          hoverRef.current = false;
          setHover(false);
        }}
      >
        <sphereGeometry args={[0.42, 24, 24]} />
        <meshBasicMaterial color={coreColor} depthTest={false} transparent toneMapped={false} />
      </mesh>
      <mesh ref={ring1} material={ringMat} renderOrder={9} raycast={() => null}>
        <torusGeometry args={[0.95, 0.012, 8, 72]} />
      </mesh>
      <mesh ref={ring2} material={ringMat} renderOrder={9} raycast={() => null}>
        <torusGeometry args={[1.35, 0.008, 8, 72]} />
      </mesh>
      <sprite ref={halo} material={haloMat} renderOrder={9} raycast={() => null} />
      <Billboard position={[0, -1.35, 0]}>
        <Text
          ref={labelRef}
          font="/fonts/body-medium.woff"
          fontSize={0.34}
          color="#e8f3f0"
          anchorX="center"
          anchorY="middle"
          fillOpacity={0}
          renderOrder={11}
        >
          {label}
        </Text>
      </Billboard>
    </group>
  );
}

function Wisp() {
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const h1 = useRef<THREE.Sprite>(null);
  const h2 = useRef<THREE.Sprite>(null);
  const r1 = useRef<THREE.Mesh>(null);
  const r2 = useRef<THREE.Mesh>(null);
  const trail = useRef<THREE.Points>(null);
  const plight = useRef<THREE.PointLight>(null);
  const N = 70;
  const hist = useMemo(() => Array.from({ length: N }, () => new THREE.Vector3(0, -80, 0)), []);
  const acc = useRef(0);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 12, 0), 200);
    return g;
  }, []);
  const m1 = useMemo(() => new THREE.SpriteMaterial({ map: getHalo(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }), []);
  const m2 = useMemo(() => new THREE.SpriteMaterial({ map: getHalo(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }), []);
  const rm = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }), []);
  const cm = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color("#ffffff") }, uTime: { value: 0 } },
        transparent: true,
        depthTest: false,
        vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
          void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uCol; uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
          void main(){
            float nv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
            float f = pow(1.0 - nv, 1.6);
            float sw = 0.5 + 0.5 * sin(vP.x * 9.0 + vP.y * 7.0 + uTime * 2.2) * sin(vP.z * 8.0 - uTime * 1.7);
            vec3 hot = vec3(1.0, 0.98, 0.92);
            vec3 c = mix(hot * 1.6, uCol * 1.5, clamp(f * 1.25 + sw * 0.18, 0.0, 1.0));
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  );
  const tm = useMemo(() => new THREE.PointsMaterial({ map: getHalo(), size: 0.9, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }), []);
  const tc = useMemo(() => new THREE.Color(), []);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const on = anim.orbOn * THREE.MathUtils.smoothstep(anim.t, 0.4, 2.4);
    g.visible = on > 0.01;
    g.position.copy(anim.orb);
    const lit = anim.orbLit;
    const sz = anim.orbSize * (1 + 0.5 * lit) * on;
    const pulse = 1 + Math.sin(t * 3) * 0.07;
    g.scale.setScalar(Math.max(0.001, sz));
    if (plight.current) {
      plight.current.color.copy(anim.orbCol);
      plight.current.intensity = (9 + 16 * lit) * on * Math.min(anim.orbSize, 1.6);
    }
    cm.uniforms.uCol.value.copy(anim.orbCol);
    cm.uniforms.uTime.value = t;
    m1.color.copy(anim.orbCol);
    m2.color.copy(anim.orbCol);
    rm.color.copy(anim.orbCol);
    m1.opacity = 0.9;
    m2.opacity = 0.2 + 0.12 * lit;
    if (h1.current) h1.current.scale.setScalar(2.6 * pulse);
    if (h2.current) h2.current.scale.setScalar(7 + 2 * lit);
    if (core.current) core.current.scale.setScalar(pulse);
    if (r1.current) {
      r1.current.rotation.x = t * 1.1;
      r1.current.rotation.y = t * 0.6;
      r1.current.scale.setScalar(0.7 + 0.8 * lit);
    }
    if (r2.current) {
      r2.current.rotation.z = -t * 0.8;
      r2.current.rotation.x = 1.1 + Math.sin(t * 0.7) * 0.4;
      r2.current.scale.setScalar(0.7 + 0.8 * lit);
    }
    acc.current += dt;
    if (acc.current > 0.028) {
      acc.current = 0;
      hist.pop();
      hist.unshift(anim.orb.clone());
    }
    const pa = geo.attributes.position as THREE.BufferAttribute;
    const ca = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const h = hist[i];
      pa.setXYZ(i, h.x, h.y, h.z);
      const f = Math.pow(1 - i / N, 2.2) * on * 0.8;
      tc.copy(anim.orbCol);
      ca.setXYZ(i, tc.r * f, tc.g * f, tc.b * f);
    }
    pa.needsUpdate = true;
    ca.needsUpdate = true;
  });

  return (
    <>
      <points ref={trail} geometry={geo} material={tm} frustumCulled={false} renderOrder={8} />
      <group ref={group} visible={false}>
        <mesh ref={core} material={cm} renderOrder={12} raycast={() => null}>
          <sphereGeometry args={[0.42, 24, 24]} />
        </mesh>
        <pointLight ref={plight} distance={46} decay={2} />
        <sprite ref={h1} material={m1} renderOrder={11} raycast={() => null} />
        <sprite ref={h2} material={m2} renderOrder={9} raycast={() => null} />
        <mesh ref={r1} material={rm} renderOrder={10} raycast={() => null}>
          <torusGeometry args={[0.95, 0.014, 8, 72]} />
        </mesh>
        <mesh ref={r2} material={rm} renderOrder={10} raycast={() => null}>
          <torusGeometry args={[1.35, 0.01, 8, 72]} />
        </mesh>
      </group>
    </>
  );
}

function Rig({ nodes }: { nodes: TreeNode[] }) {
  const { camera, size } = useThree();
  const aspect = size.width / size.height;
  const wide = aspect > 1;
  const path = useMemo(() => buildPath(nodes, wide), [nodes, wide]);
  const st = useRef({
    p: 0,
    pos: endPose(true).pos.clone(),
    look: endPose(true).look.clone(),
    travel: 0,
    fov: 45,
  });
  const fwdTmp = useMemo(() => new THREE.Vector3(), []);
  const tPos = useMemo(() => new THREE.Vector3(), []);
  const tLook = useMemo(() => new THREE.Vector3(), []);
  const out = useMemo<PathOut>(() => ({ idx: -1, wa: 0, nextIdx: -1, wb: 0, orbOn: 1, size: 1, travel: 0 }), []);
  const accents = useMemo(() => projects.map((x) => new THREE.Color(x.accent)), []);
  const gold = useMemo(() => new THREE.Color("#ffe9b0"), []);
  const mint = useMemo(() => new THREE.Color("#8dffc0"), []);
  const orbT = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = store.get();
    const r = st.current;

    r.p += (s.p - r.p) * (1 - Math.exp(-dt * (s.reduced ? 30 : 4)));
    anim.p = r.p;
    anim.t += dt;
    anim.intro = Math.min(1, anim.intro + dt / 7);
    const introG = 1 - Math.pow(1 - anim.intro, 2.2);
    const gTarget = s.reduced || s.focus ? 1 : introG;
    anim.G += (gTarget - anim.G) * (1 - Math.exp(-dt * (s.focus ? 1.6 : 8)));

    let travel = 0;
    const focusIdx = s.focus ? nodes.findIndex((n) => n.slug === s.focus) : -1;
    if (focusIdx >= 0) {
      const h = holdPose(nodes[focusIdx], wide, true);
      tPos.copy(h.pos);
      tLook.copy(h.look);
    } else {
      evalPath(path, r.p, tPos, tLook, orbT, out);
      travel = out.travel;
      anim.orb.copy(orbT);
      anim.orbOn = out.orbOn;
      anim.orbSize = out.size;
      const col = anim.orbCol.copy(out.idx < 0 && out.wa === 0 && out.wb === 0 && r.p > TL.fin ? mint : gold);
      if (out.wa > 0 && out.idx >= 0) col.lerp(accents[out.idx], out.wa);
      if (out.wb > 0 && out.nextIdx >= 0) col.lerp(accents[out.nextIdx], out.wb);
      anim.orbLit = Math.max(out.idx >= 0 ? out.wa : 0, out.nextIdx >= 0 ? out.wb : 0);
    }
    if (focusIdx >= 0) anim.orbOn = 0;

    const k = 1 - Math.exp(-dt * (s.reduced ? 30 : 5));
    r.pos.lerp(tPos, k);
    r.look.lerp(tLook, k);
    camera.position.copy(r.pos);
    camera.lookAt(r.look);

    r.travel += (travel - r.travel) * (1 - Math.exp(-dt * 5));
    anim.travel = anim.orbOn * (0.5 + 0.5 * r.travel + 0.5 * anim.orbLit);
    anim.flight = r.travel;
    fwdTmp.copy(r.look).sub(r.pos).normalize();
    anim.pulse.copy(anim.orb);
    let calm = 0;
    for (let i = 0; i < nodes.length; i++) {
      const dw = TL.e[i] - TL.s[i];
      const on = THREE.MathUtils.smoothstep(r.p, TL.s[i] - 0.1 * TL.travelP, TL.s[i] + 0.1 * dw) * (1 - THREE.MathUtils.smoothstep(r.p, TL.e[i] - 0.1 * dw, TL.e[i] + 0.1 * TL.travelP));
      calm = Math.max(calm, on);
    }
    anim.calm += (calm - anim.calm) * (1 - Math.exp(-dt * 3));
    const cam = camera as THREE.PerspectiveCamera;
    const tFov = 45 + 9 * r.travel;
    r.fov += (tFov - r.fov) * (1 - Math.exp(-dt * 4));
    if (Math.abs(cam.fov - r.fov) > 0.02) {
      cam.fov = r.fov;
      cam.updateProjectionMatrix();
    }
  });

  return null;
}

function Backdrop() {
  return (
    <>
      <Nebula />
      <Sky />
      <Aura />
      <Rays />
      <Belts />
      <RuneRing />
    </>
  );
}

function Lights() {
  const key = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const l = key.current;
    if (!l) return;
    l.target.position.set(0, 14, 0);
    l.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <hemisphereLight args={["#7dffb8", "#02100a", 0.55]} />
      <directionalLight
        ref={key}
        position={[-26, 48, 32]}
        intensity={2.6}
        color="#ffe2a6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-44}
        shadow-camera-right={44}
        shadow-camera-top={44}
        shadow-camera-bottom={-44}
        shadow-camera-near={1}
        shadow-camera-far={160}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
      />
      <directionalLight position={[20, 12, -48]} intensity={1.8} color="#3dffa0" />
      <Environment resolution={128} frames={1} environmentIntensity={0.55}>
        <Lightformer form="ring" color="#3dffa0" intensity={2.2} position={[0, 6, -9]} scale={11} />
        <Lightformer color="#ffd98a" intensity={1.6} position={[-9, 7, 6]} scale={[7, 7, 1]} rotation-y={Math.PI / 3} />
        <Lightformer color="#8affc8" intensity={0.8} position={[9, 2, 8]} scale={[8, 4, 1]} rotation-y={-Math.PI / 3} />
      </Environment>
    </>
  );
}

function Scene() {
  const nodes = useMemo(() => getTree().nodes, []);
  const { size } = useThree();
  const wide = size.width / size.height > 1;
  const dofRef = useRef<any>(null);
  const forced = useMemo(() => {
    if (typeof window === "undefined") return null;
    const q = new URLSearchParams(window.location.search).get("q");
    return q === null ? null : Number(q);
  }, []);
  const [quality, setQuality] = useState(forced ?? 2);
  const { gl } = useThree();
  const perf = useRef({ acc: 0, n: 0, t: 0, cool: 0 });
  useEffect(() => {
    gl.setPixelRatio(Math.min(window.devicePixelRatio, quality >= 2 ? 2 : quality === 1 ? 1.5 : 1));
    gl.shadowMap.enabled = quality >= 1;
  }, [quality, gl]);
  useFrame((_, dt) => {
    if (forced !== null) return;
    const f = perf.current;
    f.t += dt;
    if (f.t < 6) return;
    f.acc += dt;
    f.n++;
    f.cool -= dt;
    if (f.n >= 90) {
      const avg = f.acc / f.n;
      f.acc = 0;
      f.n = 0;
      if (avg > 1 / 34 && f.cool <= 0 && quality > 0) {
        f.cool = 4;
        setQuality(quality - 1);
      }
    }
  });
  useFrame(() => {
    const d = dofRef.current;
    if (!d) return;
    d.focusRange = 9;
    const want = 3.2 * THREE.MathUtils.smoothstep(anim.flight, 0.25, 0.7) * (1 - anim.calm);
    d.bokehScale += (want - d.bokehScale) * 0.1;
  });
  return (
    <>
      <color attach="background" args={["#020a06"]} />
      <fogExp2 attach="fog" args={["#031a0e", 0.0035]} />
      <Lights />
      <Rig nodes={nodes} />
      <Backdrop />
      <Tree />
      <Panels nodes={nodes} />
      <Takeovers nodes={nodes} wide={wide} />
      <Wisp />
      <Hero />
      <EffectComposer key={quality} multisampling={quality >= 2 ? 4 : quality === 1 ? 2 : 0}>
        {quality >= 2 ? <N8AO aoRadius={2.2} distanceFalloff={1.2} intensity={2.6} quality="medium" halfRes /> : <></>}
        {quality >= 1 ? <DepthOfField ref={dofRef} target={anim.orb} focusRange={20} bokehScale={3} resolutionScale={0.5} /> : <></>}
        <Bloom intensity={1.0} luminanceThreshold={0.3} luminanceSmoothing={0.5} mipmapBlur />
        <Vignette eskil={false} offset={0.2} darkness={0.75} />
      </EffectComposer>
    </>
  );
}

export default function TreeScene() {
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      camera={{ position: [0, -5, 50], fov: 45, near: 0.5, far: 400 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <Scene />
    </Canvas>
  );
}
