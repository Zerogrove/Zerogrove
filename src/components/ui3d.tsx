"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";

export const FONT = {
  serif: "/fonts/serif.woff",
  serifItalic: "/fonts/serif-italic.woff",
  body: "/fonts/body.woff",
  medium: "/fonts/body-medium.woff",
};

export const C = {
  bg: "#031008",
  fg: "#f0fff6",
  muted: "#8fb8a0",
  mint: "#5dffa6",
  amber: "#ffcf66",
  ink: "#021408",
};

export type Op = MutableRefObject<number>;

export const TEXT_MAT_DEPTH = new THREE.MeshBasicMaterial({ depthTest: true, depthWrite: false, transparent: true, toneMapped: false });

export const TEXT_MAT = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, toneMapped: false });

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return new THREE.ShapeGeometry(s, 10);
}

export function RR({
  w,
  h,
  r = 0.2,
  color,
  opacity = 1,
  position = [0, 0, 0],
  matRef,
  additive,
  ro = 30,
}: {
  w: number;
  h: number;
  r?: number;
  color: string;
  opacity?: number;
  position?: [number, number, number];
  matRef?: MutableRefObject<THREE.MeshBasicMaterial | null>;
  additive?: boolean;
  ro?: number;
}) {
  const geo = useMemo(() => roundedRect(w, h, Math.min(r, h / 2, w / 2)), [w, h, r]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} position={position} raycast={() => null} renderOrder={ro}>
      <meshBasicMaterial
        ref={matRef}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
        depthTest={false}
        toneMapped={false}
      />
    </mesh>
  );
}

type TextProps = Omit<React.ComponentProps<typeof Text>, "position" | "ref"> & { colorRanges?: Record<number, string> };

export function FText({
  op,
  from = 0,
  to = 1,
  x = 0,
  y = 0,
  z = 0,
  alpha = 1,
  rise = 0.22,
  depth = false,
  ...props
}: TextProps & {
  depth?: boolean; op: Op; from?: number; to?: number; x?: number; y?: number; z?: number; alpha?: number; rise?: number }) {
  const ref = useRef<any>(null);
  useFrame(() => {
    const t = ref.current;
    if (!t) return;
    const k = THREE.MathUtils.smoothstep(op.current, from, to);
    t.fillOpacity = k * alpha;
    t.position.set(x, y - (1 - k) * rise, z);
  });
  return <Text ref={ref} fillOpacity={0} material={depth ? TEXT_MAT_DEPTH : TEXT_MAT} renderOrder={depth ? 4 : 40} {...(props as any)} />;
}

export function Btn({
  op,
  from,
  w,
  h = 0.5,
  x,
  y,
  z = 0.12,
  label,
  primary,
  size = 0.19,
  onClick,
  align = "center",
}: {
  op: Op;
  from: number;
  w: number;
  h?: number;
  x: number;
  y: number;
  z?: number;
  label: string;
  primary?: boolean;
  size?: number;
  onClick: () => void;
  align?: "center" | "left";
}) {
  const group = useRef<THREE.Group>(null);
  const fill = useRef<THREE.MeshBasicMaterial | null>(null);
  const hover = useRef(false);
  const [, force] = useState(0);
  const base = useMemo(() => new THREE.Color(primary ? C.mint : "#12211f"), [primary]);
  const hot = useMemo(() => new THREE.Color(primary ? "#b6ffe8" : "#1d3a35"), [primary]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const k = THREE.MathUtils.smoothstep(op.current, from, from + 0.35);
    const target = hover.current ? 1.07 : 1;
    const s = g.scale.x + (target * (0.8 + 0.2 * k) - g.scale.x) * Math.min(1, dt * 14);
    g.scale.setScalar(Math.max(0.001, s * k + 0.001));
    g.position.z += ((hover.current ? z + 0.18 : z) - g.position.z) * Math.min(1, dt * 12);
    if (fill.current) {
      fill.current.color.lerp(hover.current ? hot : base, Math.min(1, dt * 12));
      fill.current.opacity = k;
    }
    g.visible = k > 0.01;
  });

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
    };
  }, []);

  return (
    <group ref={group} position={[x, y, z]}>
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
          force((n) => n + 1);
        }}
        onPointerOut={() => {
          hover.current = false;
          document.body.style.cursor = "";
          force((n) => n + 1);
        }}
      >
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <RR w={w} h={h} r={h / 2} color={primary ? C.mint : "#12211f"} matRef={fill} ro={36} />
      {!primary && <RR w={w + 0.03} h={h + 0.03} r={h / 2} color={C.mint} opacity={0.22} position={[0, 0, -0.004]} ro={35} />}
      <Text
        font={FONT.medium}
        fontSize={size}
        color={primary ? C.ink : C.fg}
        anchorX={align === "center" ? "center" : "left"}
        anchorY="middle"
        position={[align === "center" ? 0 : -w / 2 + 0.2, 0, 0.01]}
        raycast={() => null}
        material={TEXT_MAT}
        renderOrder={40}
      >
        {label}
      </Text>
    </group>
  );
}
