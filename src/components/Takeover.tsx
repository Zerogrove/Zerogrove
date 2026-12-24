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

function Takeover({ node, index, wide }: { node: TreeNode; index: number; wide: boolean }) {
  const router = useRouter();
  const project = projects[index];
  const accent = project.accent;
  const L = useMemo(() => takeoverLayout(node, wide), [node, wide]);
  const gS = useRef<THREE.Group>(null);
  const gC = useRef<THREE.Group>(null);
  const plateA = useRef<THREE.MeshBasicMaterial | null>(null);
  const plateB = useRef<THREE.MeshBasicMaterial | null>(null);
  const plateC = useRef<THREE.MeshBasicMaterial | null>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const opT = useRef(0) as Op;
  const opB = useRef(0) as Op;
  const opC = useRef(0) as Op;
  const sm = THREE.MathUtils.smoothstep;

  const k = wide ? 1.1 : 0.62;
  const colX = wide ? 2.3 : 0;
  const dy = wide ? 0 : -3.0;
  const buttons = [
    { label: `Explore ${project.name}`, primary: true, run: () => goProject(router, node.slug) },
    { label: "Visit site", run: () => open(project.url) },
    ...(project.github ? [{ label: "GitHub", run: () => open(project.github!) }] : []),
  ];
  const widths = buttons.map((b) => btnW(b.label));
  const gap = 0.22;
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (buttons.length - 1);
  let cursor = -totalW / 2;
  const xs = widths.map((w) => {
    const x = cursor + w / 2;
    cursor += w + gap;
    return x;
  });

  useFrame((state) => {
    const p = anim.p;
    const focus = store.get().focus;
    const d = dwellProgress(index, p);
    const act = focus ? 0 : sm(p, TL.s[index] - 0.08 * TL.travelP, TL.s[index] + 0.02 * TL.travelP) * (1 - sm(d, 0.8, 0.93));
    opT.current = act * sm(d, 0.03, 0.22);
    opB.current = act * sm(d, 0.2, 0.4);
    opC.current = act * sm(d, 0.36, 0.6);
    const fadeB = sm(opB.current, 0, 0.5);
    if (plateA.current) plateA.current.opacity = fadeB * 0.3;
    if (plateB.current) plateB.current.opacity = fadeB * 0.9;
    if (plateC.current) plateC.current.opacity = fadeB * 0.95;
    if (gS.current) gS.current.visible = act > 0.005;
    if (gC.current) gC.current.visible = opC.current > 0.005;
    const t = state.clock.elapsedTime;
    const grow = sm(opC.current, 0, 1);
    if (ringA.current) {
      ringA.current.scale.setScalar(Math.max(0.001, 0.3 + grow * 0.7));
      ringA.current.rotation.x = t * 0.5;
      ringA.current.rotation.y = t * 0.31;
      ringA.current.visible = grow > 0.01;
    }
    if (ringB.current) {
      ringB.current.scale.setScalar(Math.max(0.001, 0.2 + grow * 0.8));
      ringB.current.rotation.z = -t * 0.4;
      ringB.current.rotation.x = 1.2 + Math.sin(t * 0.5) * 0.3;
      ringB.current.visible = grow > 0.01;
    }
  });

  const parts = project.parts ?? [];
  const nameSize = Math.min(0.95, 5.4 / (project.name.length * 0.43));
  const lines = Math.ceil(project.description.length / 36);
  const descH = lines * 0.25 * 1.55 + 0.6;
  const upV = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  return (
    <group>
      <group ref={gS} position={L.S.pos} quaternion={L.S.quat} scale={k} visible={false}>
        <FText op={opT} from={0} to={0.5} x={colX - 2.7} y={3.0 + dy} font={FONT.medium} fontSize={0.17} letterSpacing={0.22} color={accent} anchorX="left" anchorY="middle">
          {`0${index + 1}  /  ${project.kicker.toUpperCase()}`}
        </FText>
        <FText op={opT} from={0.1} to={0.7} x={colX - 2.7} y={2.3 + dy} rise={0.4} font={FONT.serif} fontSize={nameSize} color={C.fg} anchorX="left" anchorY="middle">
          {project.name}
        </FText>
        <FText op={opT} from={0.4} to={1} x={colX - 2.7} y={1.62 + dy} font={FONT.body} fontSize={0.26} color={C.amber} anchorX="left" anchorY="middle" maxWidth={5.6}>
          {project.tagline}
        </FText>

        <RR w={5.7} h={descH} r={0.24} color={accent} opacity={0} matRef={plateA} position={[colX, 1.1 + dy - descH / 2, -0.02]} ro={34} />
        <RR w={5.64} h={descH - 0.06} r={0.22} color="#020a06" opacity={0} matRef={plateB} position={[colX, 1.1 + dy - descH / 2, -0.01]} ro={36} />
        <RR w={0.06} h={descH - 0.5} r={0.03} color={accent} opacity={0} matRef={plateC} position={[colX - 2.55, 1.1 + dy - descH / 2, 0]} ro={38} />
        <FText op={opB} from={0.1} to={0.8} x={colX - 2.35} y={1.1 + dy - 0.3} font={FONT.body} fontSize={0.25} lineHeight={1.55} maxWidth={5.0} color="#dfeee6" anchorX="left" anchorY="top">
          {project.description}
        </FText>

        <group position={[colX, -2.55 + dy, 0]} scale={0.68}>
          {buttons.map((b, i) => (
            <Btn key={b.label} op={opC} from={0.2 + i * 0.15} w={widths[i]} x={xs[i]} y={0} label={b.label} primary={b.primary} onClick={b.run} />
          ))}
        </group>
      </group>

      <group ref={gC} visible={false}>
        <mesh ref={ringA} position={node.pos} raycast={() => null} renderOrder={18}>
          <torusGeometry args={[1.3, 0.016, 8, 90]} />
          <meshBasicMaterial color={accent} transparent opacity={0.8} depthTest={false} toneMapped={false} />
        </mesh>
        <mesh ref={ringB} position={node.pos} raycast={() => null} renderOrder={18}>
          <torusGeometry args={[1.8, 0.01, 8, 90]} />
          <meshBasicMaterial color={accent} transparent opacity={0.55} depthTest={false} toneMapped={false} />
        </mesh>
        {project.tech.map((t, i) => (
          <Orbiter key={t} op={opC} center={node.pos} right={L.C.right} up={upV} fwd={L.C.fwd} radius={2.1 * (wide ? 1 : 0.8)} speed={0.32} phase={(i / project.tech.length) * Math.PI * 2} label={t} accent={accent} />
        ))}
        {parts.map((pt, i) => (
          <Orbiter key={pt.name} part op={opC} center={node.pos} right={L.C.right} up={upV} fwd={L.C.fwd} radius={2.5 * (wide ? 1 : 0.75)} speed={-0.22} phase={(i / Math.max(1, parts.length)) * Math.PI * 2 + 0.8} label={pt.name} accent={accent} onClick={() => open(pt.url)} />
        ))}
      </group>
    </group>
  );
}

export default function Takeovers({ nodes, wide }: { nodes: TreeNode[]; wide: boolean }) {
  return (
    <>
      {nodes.map((n, i) => (
        <Takeover key={`${n.slug}-${wide}`} node={n} index={i} wide={wide} />
      ))}
    </>
  );
}
