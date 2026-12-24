"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Stars, Text } from "@react-three/drei";
import { anim } from "@/lib/anim";
import { mulberry32 } from "@/lib/rng";
import type { StrandData } from "@/lib/tree";
import { FONT, TEXT_MAT } from "./ui3d";
import { nebulaFragment, nebulaVertex, rayFragment, rayVertex, strandFragment, strandVertex } from "./shaders";

export function Nebula() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: nebulaVertex,
        fragmentShader: nebulaFragment,
        uniforms: { uTime: { value: 0 } },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <mesh material={mat} renderOrder={-20} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[320, 48, 32]} />
    </mesh>
  );
}

export function Strands({ data }: { data: StrandData }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
    g.setAttribute("aU", new THREE.BufferAttribute(data.us, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(data.seeds, 1));
    g.setAttribute("aStart", new THREE.BufferAttribute(data.starts, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 140);
    return g;
  }, [data]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: strandVertex,
        fragmentShader: strandFragment,
        uniforms: { uG: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 }, uCalm: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const { size, gl } = useThree();
  useFrame((s) => {
    mat.uniforms.uG.value = anim.G;
    mat.uniforms.uCalm.value = anim.calm;
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uScale.value = (size.height * gl.getPixelRatio()) / 900;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

export function Rays() {
  const mats = useMemo(
    () =>
      [0, 1, 2].map(
        () =>
          new THREE.ShaderMaterial({
            vertexShader: rayVertex,
            fragmentShader: rayFragment,
            uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.1 } },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          }),
      ),
    [],
  );
  const group = useRef<THREE.Group>(null);
  useFrame((s) => {
    mats.forEach((m, i) => {
      m.uniforms.uTime.value = s.clock.elapsedTime + i * 7;
      m.uniforms.uOpacity.value = 0.14 * THREE.MathUtils.smoothstep(anim.G, 0.55, 0.9);
    });
    if (group.current) group.current.rotation.y = s.clock.elapsedTime * 0.02;
  });
  return (
    <group ref={group} position={[0, 17, 0]}>
      {mats.map((m, i) => (
        <mesh key={i} material={m} rotation={[0, i * 1.1, 0]} frustumCulled={false} raycast={() => null}>
          <cylinderGeometry args={[16 + i * 4, 4 + i * 2, 44, 48, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}

let dotTex: THREE.CanvasTexture | null = null;
function getDot() {
  if (dotTex) return dotTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

function Belt({ radius, count, tilt, speed, y, size }: { radius: number; count: number; tilt: number; speed: number; y: number; size: number }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const rand = mulberry32(Math.floor(radius * 31));
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c1 = new THREE.Color("#4dff9a");
    const c2 = new THREE.Color("#ffd166");
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = radius + (rand() - 0.5) * radius * 0.16;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rand() - 0.5) * radius * 0.05;
      pos[i * 3 + 2] = Math.sin(a) * r;
      const c = c1.clone().lerp(c2, rand() < 0.35 ? 1 : rand() * 0.3);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [radius, count]);
  useFrame((s, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * speed;
      const g = THREE.MathUtils.smoothstep(anim.G, 0.2, 0.6);
      (ref.current.material as THREE.PointsMaterial).opacity = 0.75 * g * (1 - anim.calm * 0.75);
    }
  });
  return (
    <group position={[0, y, 0]} rotation={[tilt, 0, tilt * 0.4]}>
      <points ref={ref} geometry={geo} frustumCulled={false}>
        <pointsMaterial map={getDot()} size={size * 2.2} vertexColors transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
    </group>
  );
}

export function Belts() {
  return (
    <>
      <Belt radius={19} count={900} tilt={0.12} speed={0.06} y={6} size={0.28} />
      <Belt radius={27} count={1200} tilt={-0.2} speed={-0.04} y={16} size={0.34} />
      <Belt radius={36} count={1400} tilt={0.3} speed={0.03} y={26} size={0.4} />
    </>
  );
}

