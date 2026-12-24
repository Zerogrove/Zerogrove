"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { useRouter } from "next/navigation";
import { projects } from "@/lib/projects";
import { store } from "@/lib/store";
import { anim } from "@/lib/anim";
import { TL, dwellProgress } from "@/lib/path";
import { goProject } from "@/lib/nav";
import { takeoverLayout } from "@/lib/camera";
import type { TreeNode } from "@/lib/tree";
import { Btn, C, FONT, FText, RR, TEXT_MAT, type Op } from "./ui3d";

const open = (url: string) => window.open(url, "_blank", "noopener,noreferrer");
const btnW = (s: string) => s.length * 0.13 + 0.8;

function Orbiter({
  op,
  center,
  right,
  up,
  fwd,
  radius,
  speed,
  phase,
  label,
  accent,
  part,
  onClick,
}: {
  op: Op;
  center: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  fwd: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
  label: string;
  accent: string;
  part?: boolean;
  onClick?: () => void;
}) {
  const g = useRef<THREE.Group>(null);
  const hover = useRef(false);
  const w = label.length * 0.11 + 0.5;
  useFrame((state) => {
    const k = THREE.MathUtils.smoothstep(op.current, 0.15, 0.85);
    const grp = g.current;
    if (!grp) return;
    grp.visible = k > 0.01;
    const a = state.clock.elapsedTime * speed + phase;
    const r = radius * (0.4 + 0.6 * k);
    grp.position
      .copy(center)
      .addScaledVector(right, Math.cos(a) * r)
      .addScaledVector(up, Math.sin(a) * r * 0.32)
      .addScaledVector(fwd, Math.sin(a) * r * 0.85);
    const near = 0.75 + 0.25 * Math.sin(a);
    grp.scale.setScalar(Math.max(0.001, k * near * (hover.current ? 1.2 : 1)));
  });
  return (
    <group ref={g}>
      <Billboard>
        {part ? (
          <>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onClick?.();
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                hover.current = true;
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                hover.current = false;
                document.body.style.cursor = "";
              }}
              renderOrder={20}
            >
              <sphereGeometry args={[0.34, 20, 20]} />
              <meshBasicMaterial color={accent} depthTest={false} transparent toneMapped={false} />
            </mesh>
            <mesh raycast={() => null} renderOrder={19}>
              <ringGeometry args={[0.5, 0.54, 40]} />
              <meshBasicMaterial color={accent} depthTest={false} transparent opacity={0.6} toneMapped={false} />
            </mesh>
            <Text position={[0, -0.78, 0]} font={FONT.medium} fontSize={0.26} color={C.fg} anchorX="center" anchorY="middle" material={TEXT_MAT} renderOrder={40}>
              {label}
            </Text>
          </>
        ) : (
          <>
            <RR w={w} h={0.38} r={0.19} color={accent} opacity={0.28} ro={30} />
            <RR w={w - 0.04} h={0.34} r={0.17} color="#020a06" opacity={0.92} position={[0, 0, 0.002]} ro={31} />
            <Text position={[0, 0, 0.01]} font={FONT.body} fontSize={0.17} color={accent} anchorX="center" anchorY="middle" material={TEXT_MAT} renderOrder={40}>
              {label}
            </Text>
          </>
        )}
      </Billboard>
    </group>
  );
}

