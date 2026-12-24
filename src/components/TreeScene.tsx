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

