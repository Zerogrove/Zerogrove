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

