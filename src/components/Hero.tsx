"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { anim } from "@/lib/anim";
import { TL } from "@/lib/path";
import { endPose } from "@/lib/camera";
import { Btn, C, FONT, FText, type Op } from "./ui3d";

const open = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

let shadeTex: THREE.CanvasTexture | null = null;
function getShade() {
  if (shadeTex) return shadeTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(3,8,9,0.78)");
  g.addColorStop(0.55, "rgba(3,8,9,0.5)");
  g.addColorStop(1, "rgba(3,8,9,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  shadeTex = new THREE.CanvasTexture(c);
  return shadeTex;
}

function Shade({ op, size }: { op: Op; size: number }) {
  const m = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    if (m.current) m.current.opacity = op.current;
  });
  return (
    <mesh position={[0, 0, -0.4]} renderOrder={26} raycast={() => null}>
      <planeGeometry args={[size, size * 0.7]} />
      <meshBasicMaterial ref={m} map={getShade()} transparent depthTest={false} depthWrite={false} opacity={0} />
    </mesh>
  );
}

function useFacing(from: THREE.Vector3, to: THREE.Vector3, dist: number) {
  return useMemo(() => {
    const dir = to.clone().sub(from).normalize();
    const pos = from.clone().addScaledVector(dir, dist);
    const d = new THREE.Object3D();
    d.position.copy(pos);
    d.lookAt(from);
    return { pos, quat: d.quaternion.clone() };
  }, [from, to, dist]);
}

function HeroIntro({ wide }: { wide: boolean }) {
  const end = useMemo(() => endPose(wide), [wide]);
  const group = useRef<THREE.Group>(null);
  const op = useRef(0) as Op;
  const hint = useRef<THREE.Mesh>(null);
  const base = wide ? 1 : 0.62;
  const place = useMemo(() => {
    const pos = end.pos.clone().addScaledVector(end.fwd, 21);
    pos.y -= wide ? 4.9 : 6.5;
    const d = new THREE.Object3D();
    d.position.copy(pos);
    d.lookAt(pos.clone().sub(end.fwd));
    return { pos, quat: d.quaternion.clone() };
  }, [end, wide]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const hold = TL.ring * 0.35;
    op.current = THREE.MathUtils.smoothstep(anim.t, 2.6, 4.2) * (1 - THREE.MathUtils.smoothstep(anim.p, 0.02 * hold, 0.8 * hold));
    g.visible = op.current > 0.005;
    g.scale.setScalar(base);
    g.position.copy(place.pos);
    g.quaternion.copy(place.quat);
    if (hint.current) {
      const t = state.clock.elapsedTime;
      hint.current.position.y = -2.05 + Math.sin(t * 2.2) * 0.1;
      (hint.current.material as THREE.MeshBasicMaterial).opacity = (0.3 + 0.4 * Math.sin(t * 2.2)) * op.current;
    }
  });

  return (
    <group ref={group}>
      <Shade op={op} size={13} />
      <FText op={op} from={0} to={0.6} x={0} y={0.7} z={0.3} rise={0.5} font={FONT.serif} fontSize={1.15} textAlign="center" color={C.fg} anchorX="center" anchorY="middle" colorRanges={{ 0: C.fg, 12: C.amber }}>
        {"From zero, a grove."}
      </FText>
      <FText op={op} from={0.3} to={0.9} x={0} y={-0.45} z={0.1} font={FONT.body} fontSize={0.22} lineHeight={1.5} maxWidth={9} textAlign="center" color={C.muted} anchorX="center" anchorY="middle">
        {"We build bots, apps and tools we actually want to use. Follow the light through the tree."}
      </FText>
      <FText op={op} from={0.5} to={1} x={0} y={-1.45} z={0.05} font={FONT.medium} fontSize={0.14} letterSpacing={0.4} color={C.mint} anchorX="center" anchorY="middle" rise={0}>
        SCROLL
      </FText>
      <mesh ref={hint} position={[0, -2.05, 0.05]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.1, 0.18, 3]} />
        <meshBasicMaterial color={C.mint} transparent opacity={0} />
      </mesh>
    </group>
  );
}

function Finale({ wide }: { wide: boolean }) {
  const end = useMemo(() => endPose(wide), [wide]);
  const group = useRef<THREE.Group>(null);
  const op = useRef(0) as Op;
  const base = wide ? 1 : 0.62;
  const { pointer } = useThree();
  const tmp = useMemo(() => new THREE.Quaternion(), []);
  const eul = useMemo(() => new THREE.Euler(), []);
  const place = useMemo(() => {
    const pos = end.pos.clone().addScaledVector(end.fwd, 21);
    pos.y -= wide ? 4.9 : 6.5;
    const d = new THREE.Object3D();
    d.position.copy(pos);
    d.lookAt(pos.clone().sub(end.fwd));
    return { pos, quat: d.quaternion.clone() };
  }, [end, wide]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const k = THREE.MathUtils.smoothstep(anim.p, TL.fin - 0.03, TL.fin + 0.01);
    op.current = k;
    g.visible = k > 0.01;
    g.scale.setScalar(base * (0.85 + 0.15 * k));
    g.position.copy(place.pos);
    g.position.y += Math.sin(state.clock.elapsedTime * 0.8) * 0.08;
    eul.set(-pointer.y * 0.02, pointer.x * 0.03, 0);
    tmp.setFromEuler(eul);
    g.quaternion.copy(place.quat).multiply(tmp);
  });

  return (
    <group ref={group}>
      <Shade op={op} size={16} />
      <FText op={op} from={0} to={0.6} x={0} y={0.7} z={0.3} rise={0.5} font={FONT.serif} fontSize={1.15} textAlign="center" color={C.fg} anchorX="center" anchorY="middle" colorRanges={{ 0: C.fg, 12: C.amber }}>
        {"Small team, growing grove."}
      </FText>
      <FText op={op} from={0.3} to={0.9} x={0} y={-0.45} z={0.1} font={FONT.body} fontSize={0.22} lineHeight={1.5} maxWidth={9} textAlign="center" color={C.muted} anchorX="center" anchorY="middle">
        {"A small group of developers making things we wanted to exist. The team is growing, and so is the tree."}
      </FText>
      <Btn op={op} from={0.5} w={1.9} h={0.55} x={0} y={-1.6} size={0.21} label="GitHub" primary onClick={() => open("https://github.com/itszubariel")} />
    </group>
  );
}

export default function Hero() {
  const { size } = useThree();
  const wide = size.width / size.height > 1;
  return (
    <>
      <HeroIntro wide={wide} />
      <Finale wide={wide} />
    </>
  );
}
