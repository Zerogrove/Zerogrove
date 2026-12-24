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

