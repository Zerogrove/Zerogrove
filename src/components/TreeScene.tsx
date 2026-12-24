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

