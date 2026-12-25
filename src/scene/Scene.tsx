"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, SMAA } from "@react-three/postprocessing";
import { live } from "@/lib/store";
import Rig from "./Rig";
import Tree, { Dust, Sky, Tunnel } from "./Tree";
import World from "./World";
import Cosmos from "./Cosmos";

type Level = { dpr: number; lite: boolean };

const full = (dpr: number): Level => ({ dpr, lite: false });
const lite = (dpr: number): Level => ({ dpr, lite: true });

const TOUCH = [0.75, 1, 1.25, 1.5].map(full);
const DESK = [lite(0.75), lite(1), ...[1, 1.25, 1.5, 1.75, 2].map(full)];
const SHARP = 1;
const NATIVE = 2;

const budget = (levels: Level[], pixels: number, most: number) => {
  const area = window.innerWidth * window.innerHeight;
  let level = 0;
  while (level < levels.length - 1 && levels[level + 1].dpr <= most && area * levels[level + 1].dpr ** 2 <= pixels) level++;
  return level;
};

function Quality({ onLite }: { onLite: (on: boolean) => void }) {
  const setDpr = useThree((s) => s.setDpr);
  const f = useRef({ frames: 0, sum: 0, n: 0, good: 0, bad: 0, fails: 0, climbed: false, cap: 1, levels: DESK });
  const apply = (level: number) => {
    const { dpr, lite } = f.current.levels[level];
    live.level = level;
    live.lite = lite;
    setDpr(dpr);
    onLite(lite);
  };
  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const q = f.current;
    if (touch) {
      q.levels = TOUCH;
      q.cap = budget(TOUCH, 1.6e6, 1.5);
      apply(budget(TOUCH, 0.8e6, 1.25));
      return;
    }
    q.cap = Math.max(NATIVE, budget(DESK, 5e6, Math.max(1.5, Math.min(2, window.devicePixelRatio))));
    apply(Math.max(SHARP, budget(DESK, 2.2e6, 1.25)));
  }, []);
  useFrame((_, dt) => {
    const q = f.current;
    q.frames++;
    if (q.frames === 4) {
      live.ready = true;
      document.documentElement.dataset.ready = "1";
    }
    if (q.frames < 30 || dt > 0.12) return;
    q.sum += dt;
    q.n++;
    if (q.n < 24) return;
    const avg = q.sum / q.n;
    q.sum = 0;
    q.n = 0;
    const slow = q.levels === DESK && live.level === SHARP ? 1 / 24 : 1 / 48;
    q.bad = avg > slow ? q.bad + (avg > 1 / 36 ? 3 : 1) : 0;
    if (q.bad >= 3 && live.level > 0) {
      q.bad = 0;
      q.fails++;
      if (q.fails >= 2 || q.climbed) q.cap = live.level - 1;
      q.good = 0;
      apply(live.level - 1);
    } else if (avg < 1 / 57) {
      q.good++;
      if (q.good >= (q.fails ? 14 : 5) && live.level < q.cap) {
        q.good = 0;
        q.climbed = true;
        apply(live.level + 1);
      }
    } else q.good = 0;
  });
  return null;
}

function Finish() {
  const [lite, setLite] = useState(false);
  return (
    <>
      <EffectComposer multisampling={lite ? 0 : 4} enableNormalPass={false}>
        <Bloom intensity={0.85} luminanceThreshold={0.32} luminanceSmoothing={0.4} mipmapBlur levels={6} />
        {lite ? <SMAA /> : <></>}
      </EffectComposer>
      <Quality onLite={setLite} />
    </>
  );
}

export default function Scene({ onEnter }: { onEnter: (slug: string) => void }) {
  return (
    <Canvas dpr={1} flat camera={{ position: [0, 3, 47], fov: 45, near: 0.1, far: 260 }} gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}>
      <Rig />
      <Sky />
      <Tree onEnter={onEnter} />
      <Cosmos />
      <Tunnel />
      <World />
      <Dust />
      <Finish />
    </Canvas>
  );
}
