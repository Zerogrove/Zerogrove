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

