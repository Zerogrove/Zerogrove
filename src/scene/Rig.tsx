import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { live } from "@/lib/store";
import { branches } from "./tree";
import { cameraKeys, flight, sampleKeys } from "./journey";

export const stage = { tree: true, tunnel: false, world: false, slug: branches[0].slug, worldIn: 1 };

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};
const outCubic = (x: number) => 1 - (1 - clamp(x)) ** 3;

const TIMES = { in: [0.75, 0.95, 1.1], out: [0.4, 0.7, 1.3], hop: [0.35, 0.75, 1.1] } as const;
type Kind = keyof typeof TIMES;

export default function Rig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const wide = size.width > size.height;
  const keys = useMemo(() => cameraKeys(wide), [wide]);
  const st = useRef({
    place: null as null | "tree" | "world",
    dive: null as null | { kind: Kind; t: number; from: THREE.Vector3; orb: THREE.Vector3; to: string | null },
    v: [0, 0, 0, 0, 0, 0],
    look: new THREE.Vector3(),
    pos: new THREE.Vector3(),
    fromPos: new THREE.Vector3(),
    fromLook: new THREE.Vector3(),
    arc: 0,
    fov: 0,
    px: 0,
    py: 0,
  });
  const mouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useFrame((_, dt) => {
    const s = st.current;
    const ease = 1 - Math.exp(-dt * (live.reduced ? 60 : 6));
    live.time += Math.min(dt, 0.1);

    if (s.place === null) {
      s.place = live.focus ? "world" : "tree";
      live.p = live.scrollHome;
      live.wp = live.scrollWorld;
      if (live.focus) stage.slug = live.focus;
    }

    if (!s.dive) {
      const kind: Kind | null = s.place === "tree" ? (live.focus ? "in" : null) : !live.focus ? "out" : live.focus !== stage.slug ? "hop" : null;
      if (kind) {
        const slug = kind === "out" ? stage.slug : live.focus!;
        const b = branches.find((x) => x.slug === slug) ?? branches[0];
        s.dive = { kind, t: 0, from: camera.position.clone(), orb: b.orb, to: live.focus };
        live.veilColor.copy(b.accent);
        flight.on = false;
      }
    }

    let place = s.place;
    let tunnel = -1;
    let approach = 0;
    let leave = 1;
    live.veil = 0;
    let ui = 1;
    let fov = 45;
    if (s.dive) {
      const d = s.dive;
      d.t += Math.min(dt, 0.05) * (live.reduced ? 12 : 1);
      const [a, b, c] = TIMES[d.kind];
      if (d.t < a) {
        const u = d.t / a;
        ui = 1 - smooth(u * 2.4);
        live.veil = smooth((u - 0.62) / 0.38);
        if (d.kind === "in") {
          approach = u * u * u;
          fov = 45 + 50 * u * u * u;
        } else {
          stage.worldIn = 1 + smooth(u) * 0.6;
          fov = 45 + 25 * u * u;
        }
      } else if (d.t < a + b) {
        const u = (d.t - a) / b;
        ui = 0;
        tunnel = d.kind === "out" ? 1 - u : u;
        fov = 95;
        live.veil = Math.max(1 - smooth(u / 0.25), smooth((u - 0.88) / 0.12) * 0.85);
      } else {
        const u = clamp((d.t - a - b) / c);
        place = d.to ? "world" : "tree";
        if (d.to) stage.slug = d.to;
        s.place = place;
        live.veil = 0.85 * (1 - smooth(u / 0.2));
        ui = smooth((u - 0.35) / 0.5);
        fov = 45 + 40 * (1 - outCubic(u));
        if (place === "world") stage.worldIn = outCubic(u);
        else leave = outCubic(u);
        if (u >= 1) s.dive = null;
      }
    }

    if (flight.on && !s.dive) {
      if (flight.fresh) {
        flight.fresh = false;
        s.fromPos.copy(camera.position);
        s.fromLook.copy(s.look);
        s.arc = live.vista > 0.5 ? 0 : 9;
      }
      flight.u += (Math.min(dt, 0.05) * (live.reduced ? 12 : 1)) / 2.1;
      const u = clamp(flight.u);
      flight.k = 1 - (1 - smooth(u)) ** 1.8;
      ui = u < 0.4 ? 1 - smooth(u / 0.25) : smooth((u - 0.7) / 0.3);
      if (u >= 1) flight.on = false;
    }

    live.homeUi = place === "tree" ? ui : 0;
    live.worldUi = place === "world" ? ui : 0;
    stage.tree = tunnel < 0 && place === "tree";
    stage.world = tunnel < 0 && place === "world";
    stage.tunnel = tunnel >= 0;

    if (place === "tree") {
      if (s.dive || flight.on) live.p = live.scrollHome;
      else live.p += (live.scrollHome - live.p) * ease;
      live.beatP = flight.on && flight.u < 0.4 ? flight.from : live.p;
    }
    if (place === "world") live.wp += (live.scrollWorld - live.wp) * ease;

    const m = 1 - Math.exp(-dt * 3);
    s.px += (mouse.current.x - s.px) * m;
    s.py += (mouse.current.y - s.py) * m;

    if (stage.tunnel) {
      s.pos.set(Math.sin(tunnel * 5) * 0.5, Math.cos(tunnel * 4) * 0.4, 14 - tunnel * 120);
      s.look.set(0, 0, s.pos.z - 20);
      camera.up.set(Math.sin(tunnel * 1.4), Math.cos(tunnel * 1.4), 0);
    } else if (stage.world) {
      camera.up.set(0, 1, 0);
      const z = 17 + (1 - stage.worldIn) * 26;
      s.pos.set(s.px * 0.9 + Math.sin(live.time * 0.2) * 0.25, -s.py * 0.6, z);
      s.look.set(0, 0, 0);
    } else {
      camera.up.set(0, 1, 0);
      const v = sampleKeys(keys, live.p, s.v);
      s.pos.set(v[0], v[1], v[2]);
      s.look.set(v[3], v[4], v[5]);
      const sway = (Math.sin(live.time * 0.11) * 0.2 + s.px * 0.1) * live.vista * (live.reduced ? 0 : 1);
      live.sway = sway;
      const x = s.pos.x * Math.cos(sway) + s.pos.z * Math.sin(sway);
      s.pos.z = s.pos.z * Math.cos(sway) - s.pos.x * Math.sin(sway);
      s.pos.x = x;
      const reach = s.pos.distanceTo(s.look) * 0.022;
      s.pos.x += (s.px + Math.sin(live.time * 0.23) * 0.5) * reach;
      s.pos.y += (-s.py * 0.6 + Math.cos(live.time * 0.19) * 0.35) * reach;
      if (flight.on) {
        s.pos.lerpVectors(s.fromPos, s.pos, flight.k);
        s.pos.z += Math.sin(flight.k * Math.PI) * s.arc;
        s.look.lerpVectors(s.fromLook, s.look, smooth(flight.u * 1.35));
      }
      if (s.dive) {
        const k = approach > 0 ? approach : 1 - leave;
        if (approach > 0) s.pos.copy(s.dive.from);
        s.pos.lerp(s.dive.orb, k);
        if (approach > 0) s.look.lerp(s.dive.orb, smooth(Math.cbrt(approach) * 2));
      }
    }
    camera.position.copy(s.pos);
    if (s.pos.distanceToSquared(s.look) > 0.01) camera.lookAt(s.look);
    if (Math.abs(s.fov - fov) > 0.01) {
      s.fov = fov;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }, -10);

  return null;
}
