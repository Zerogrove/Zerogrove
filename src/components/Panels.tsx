"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import { projects } from "@/lib/projects";
import { store, useStore } from "@/lib/store";
import { goHome, goProject } from "@/lib/nav";
import { panelPlacement } from "@/lib/camera";
import type { TreeNode } from "@/lib/tree";
import { Btn, C, FONT, FText, RR, type Op } from "./ui3d";

const W = 5.6;
const PAD = 0.45;
const CW = W - PAD * 2;

const open = (url: string) => window.open(url, "_blank", "noopener,noreferrer");
const bodyLines = (s: string) => Math.ceil(s.length / 42);
const btnW = (s: string) => s.length * 0.13 + 0.8;

function Panel({ node, index, wide }: { node: TreeNode; index: number; wide: boolean }) {
  const router = useRouter();
  const project = projects[index];
  const focused = useStore((s) => s.focus === node.slug);
  const place = useMemo(() => panelPlacement(node, wide, focused), [node, wide, focused]);
  const group = useRef<THREE.Group>(null);
  const op = useRef(0) as Op;
  const euler = useMemo(() => new THREE.Euler(), []);
  const tilt = useMemo(() => new THREE.Quaternion(), []);
  const mix = useMemo(() => new THREE.Quaternion(), []);
  const { pointer } = useThree();

  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];
  const parts = project.parts ?? [];

  const layout = useMemo(() => {
    let y = 0;
    const out: Record<string, number> = {};
    if (focused) {
      out.back = y - 0.45;
      y -= 0.95;
    } else y -= PAD * 0.6;
    out.kicker = y - 0.1;
    y -= 0.5;
    out.title = y;
    y -= 1.05;
    out.tagline = y;
    y -= 0.5;
    out.body = y;
    y -= bodyLines(project.description) * 0.285 + 0.35;
    out.chips = y - 0.17;
    y -= 0.75;
    out.buttons = y - 0.25;
    y -= 0.8;
    if (focused) {
      if (parts.length) {
        out.partsHead = y - 0.1;
        y -= 0.45;
        out.parts = y;
        y -= parts.length * 0.7;
      }
      out.nav = y - 0.25;
      y -= 0.7;
    }
    y -= PAD * 0.3;
    return { ...out, height: -y } as Record<string, number>;
  }, [focused, project.description, parts.length]);

  const H = layout.height;
  const top = H / 2;
  const L = -W / 2 + PAD;
  const rel = (v: number) => top + v;

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const s = store.get();
    const target = s.focus === node.slug ? 1 : 0;
    op.current += (target - op.current) * (1 - Math.exp(-dt * (target > op.current ? 4.5 : 7)));
    const e = op.current;
    g.visible = e > 0.01;
    if (!g.visible) return;
    const pop = Math.min(1.04, 1 + 2.70158 * Math.pow(e - 1, 3) + 1.70158 * Math.pow(e - 1, 2));
    const base = wide ? (focused ? 0.7 : 0.95) : focused ? 0.42 : 0.62;
    const scale = base * (0.55 + 0.45 * pop);
    g.scale.set(scale, Math.max(0.001, scale * (0.2 + 0.8 * Math.min(1, e * 1.4))), scale);
    euler.set(-pointer.y * 0.025, pointer.x * 0.04 + (1 - e) * 0.9 * node.side, 0);
    tilt.setFromEuler(euler);
    mix.copy(place.quat).multiply(tilt);
    g.quaternion.copy(mix);
    g.position.copy(place.pos);
  });

  return (
    <group ref={group} visible={false}>
      <RR w={W + 0.08} h={H + 0.08} r={0.34} color={C.mint} opacity={0.2} position={[0, 0, -0.012]} ro={28} />
      <RR w={W} h={H} r={0.3} color={C.bg} opacity={0.92} ro={29} />
      <RR w={W * 0.96} h={H * 0.5} r={0.3} color={C.mint} opacity={0.035} position={[0, H * 0.22, 0.004]} additive ro={30} />

      {focused && (
        <Btn op={op} from={0.1} w={2.1} h={0.42} x={L + 1.05} y={rel(layout.back)} size={0.15} label="← Back to the tree" onClick={() => goHome(router)} />
      )}

      <FText op={op} from={0.1} to={0.5} x={L} y={rel(layout.kicker)} z={0.05} font={FONT.medium} fontSize={0.15} letterSpacing={0.14} color={C.mint} anchorX="left" anchorY="middle">
        {`0${index + 1}   ${project.kicker.toUpperCase()}`}
      </FText>
      <FText op={op} from={0.2} to={0.7} x={L - 0.03} y={rel(layout.title)} z={0.22} font={FONT.serif} fontSize={0.95} color={C.fg} anchorX="left" anchorY="top">
        {project.name}
      </FText>
      <FText op={op} from={0.3} to={0.75} x={L} y={rel(layout.tagline)} z={0.1} font={FONT.body} fontSize={0.25} color={C.amber} anchorX="left" anchorY="top">
        {project.tagline}
      </FText>
      <FText op={op} from={0.4} to={0.85} x={L} y={rel(layout.body)} z={0.06} font={FONT.body} fontSize={0.19} lineHeight={1.5} maxWidth={CW} color="#b9cfc9" anchorX="left" anchorY="top">
        {project.description}
      </FText>

      <Chips op={op} items={project.tech} x={L} y={rel(layout.chips)} />

      {focused ? (
        <>
          <Btn op={op} from={0.5} w={btnW(`Visit ${project.name}`)} x={L + btnW(`Visit ${project.name}`) / 2} y={rel(layout.buttons)} label={`Visit ${project.name}`} primary onClick={() => open(project.url)} />
          {project.github && (
            <Btn op={op} from={0.58} w={btnW("Source on GitHub")} x={L + btnW(`Visit ${project.name}`) + 0.28 + btnW("Source on GitHub") / 2} y={rel(layout.buttons)} label="Source on GitHub" onClick={() => open(project.github!)} />
          )}
        </>
      ) : (
        <>
          <Btn op={op} from={0.5} w={btnW(`Explore ${project.name}`)} x={L + btnW(`Explore ${project.name}`) / 2} y={rel(layout.buttons)} label={`Explore ${project.name}`} primary onClick={() => goProject(router, node.slug)} />
          <Btn op={op} from={0.58} w={btnW("Visit site")} x={L + btnW(`Explore ${project.name}`) + 0.28 + btnW("Visit site") / 2} y={rel(layout.buttons)} label="Visit site" onClick={() => open(project.url)} />
        </>
      )}

      {focused && parts.length > 0 && (
        <>
          <FText op={op} from={0.6} to={0.9} x={L} y={rel(layout.partsHead)} z={0.05} font={FONT.medium} fontSize={0.14} letterSpacing={0.16} color={C.muted} anchorX="left" anchorY="middle">
            PART OF THIS PROJECT
          </FText>
          {parts.map((part, i) => (
            <Part key={part.name} op={op} from={0.65 + i * 0.05} y={rel(layout.parts - i * 0.7 - 0.28)} name={part.name} note={part.note} onClick={() => open(part.url)} />
          ))}
        </>
      )}

      {focused && (
        <>
          <Btn op={op} from={0.7} w={(prev.name.length + 2) * 0.1 + 0.5} h={0.44} x={L + ((prev.name.length + 2) * 0.1 + 0.5) / 2} y={rel(layout.nav)} size={0.15} label={`← ${prev.name}`} onClick={() => goProject(router, prev.slug)} />
          <Btn op={op} from={0.74} w={(next.name.length + 2) * 0.1 + 0.5} h={0.44} x={W / 2 - PAD - ((next.name.length + 2) * 0.1 + 0.5) / 2} y={rel(layout.nav)} size={0.15} label={`${next.name} →`} onClick={() => goProject(router, next.slug)} />
        </>
      )}
    </group>
  );
}

function Chips({ op, items, x, y }: { op: Op; items: string[]; x: number; y: number }) {
  let cx = x;
  return (
    <>
      {items.map((t, i) => {
        const w = t.length * 0.1 + 0.4;
        const pos = cx + w / 2;
        cx += w + 0.12;
        return <Chip key={t} op={op} from={0.45 + i * 0.04} x={pos} y={y} w={w} label={t} />;
      })}
    </>
  );
}

function Chip({ op, from, x, y, w, label }: { op: Op; from: number; x: number; y: number; w: number; label: string }) {
  const g = useRef<THREE.Group>(null);
  const line = useRef<THREE.MeshBasicMaterial | null>(null);
  useFrame(() => {
    const k = THREE.MathUtils.smoothstep(op.current, from, from + 0.3);
    if (g.current) {
      g.current.visible = k > 0.01;
      g.current.scale.setScalar(Math.max(0.001, 0.7 + 0.3 * k));
    }
    if (line.current) line.current.opacity = k * 0.35;
  });
  return (
    <group ref={g} position={[x, y, 0.08]}>
      <RR w={w} h={0.34} r={0.17} color={C.mint} opacity={0.3} matRef={line} ro={33} />
      <RR w={w - 0.04} h={0.3} r={0.15} color={C.bg} opacity={1} position={[0, 0, 0.002]} ro={34} />
      <FText op={op} from={from} to={from + 0.3} z={0.01} font={FONT.body} fontSize={0.135} color={C.mint} anchorX="center" anchorY="middle" rise={0}>
        {label}
      </FText>
    </group>
  );
}

function Part({ op, from, y, name, note, onClick }: { op: Op; from: number; y: number; name: string; note: string; onClick: () => void }) {
  const g = useRef<THREE.Group>(null);
  const hover = useRef(false);
  const fill = useRef<THREE.MeshBasicMaterial | null>(null);
  const base = useMemo(() => new THREE.Color("#0b1a18"), []);
  const hot = useMemo(() => new THREE.Color("#173530"), []);
  useFrame((_, dt) => {
    const k = THREE.MathUtils.smoothstep(op.current, from, from + 0.3);
    const gg = g.current;
    if (!gg) return;
    gg.visible = k > 0.01;
    const tx = (hover.current ? 0.12 : 0) - (1 - k) * 0.5;
    gg.position.x += (tx - gg.position.x) * Math.min(1, dt * 12);
    if (fill.current) {
      fill.current.color.lerp(hover.current ? hot : base, Math.min(1, dt * 12));
      fill.current.opacity = k;
    }
  });
  return (
    <group ref={g} position={[0, y, 0.08]}>
      <mesh
        position={[0, 0, -0.001]}
        onClick={(e) => {
          if (op.current < 0.7) return;
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={(e) => {
          if (op.current < 0.7) return;
          e.stopPropagation();
          hover.current = true;
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          hover.current = false;
          document.body.style.cursor = "";
        }}
      >
        <planeGeometry args={[CW, 0.58]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <RR w={CW} h={0.58} r={0.16} color="#0b1a18" matRef={fill} ro={33} />
      <RR w={CW + 0.03} h={0.61} r={0.17} color={C.mint} opacity={0.18} position={[0, 0, -0.004]} ro={32} />
      <FText op={op} from={from} to={from + 0.3} x={-CW / 2 + 0.2} y={0.1} z={0.02} font={FONT.medium} fontSize={0.19} color={C.fg} anchorX="left" anchorY="middle" rise={0}>
        {name}
      </FText>
      <FText op={op} from={from} to={from + 0.3} x={-CW / 2 + 0.2} y={-0.13} z={0.02} font={FONT.body} fontSize={0.135} color={C.muted} anchorX="left" anchorY="middle" rise={0}>
        {note}
      </FText>
    </group>
  );
}

export default function Panels({ nodes }: { nodes: TreeNode[] }) {
  const { size } = useThree();
  const wide = size.width / size.height > 1;
  return (
    <>
      {nodes.map((n, i) => (
        <Panel key={`${n.slug}-${wide}`} node={n} index={i} wide={wide} />
      ))}
    </>
  );
}
