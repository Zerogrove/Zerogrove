import { projects } from "./projects";

export const HERO_END = 0.6;
export const RING_AT = 0.9;
export const TRAVEL = 1.5;
export const DWELL = 2.6;
export const FIN_TRAVEL = 1.4;
export const FIN_DWELL = 1.2;

const N = projects.length;
const sScreens = Array.from({ length: N }, (_, i) => HERO_END + TRAVEL + i * (DWELL + TRAVEL));
const eScreens = sScreens.map((s) => s + DWELL);
const total = eScreens[N - 1] + FIN_TRAVEL + FIN_DWELL;

export const TL = {
  screens: total,
  unit: 1 / total,
  travelP: TRAVEL / total,
  ring: RING_AT / total,
  s: sScreens.map((x) => x / total),
  e: eScreens.map((x) => x / total),
  c: sScreens.map((s) => (s + DWELL / 2) / total),
  fin: (eScreens[N - 1] + FIN_TRAVEL) / total,
};

export const chapterP = (i: number, _n?: number) => TL.c[i];

export const dwellProgress = (i: number, p: number) =>
  Math.min(1, Math.max(0, (p - TL.s[i]) / (TL.e[i] - TL.s[i])));

export const PROJECT_Y = [2, 7, 12, 16.5, 21];
