import { projects } from "./projects";

const HERO = 0.75;
const HEART = [1.35, 2.05] as const;
const TRAVEL = 1.75;
const DWELL = 0.95;
const HOME = 1.5;
const REST = 0.5;

const starts = projects.map((_, i) => HEART[1] + TRAVEL + i * (DWELL + TRAVEL));
const TOTAL = starts[starts.length - 1] + DWELL + HOME + REST;

export const at = (screens: number) => screens / TOTAL;

export const STOPS = projects.map((p, i) => ({ slug: p.slug, from: at(starts[i]), to: at(starts[i] + DWELL), mid: at(starts[i] + DWELL * 0.5) }));

export const HEART_P = [at(HEART[0]), at(HEART[1])] as const;
export const FINALE = [at(TOTAL - REST - HOME * 0.6), at(TOTAL - REST)] as const;

export const BEATS: Record<string, readonly [number, number]> = {
  hero: [-1, at(HERO)],
  heart: [at(HEART[0] - 0.2), at(HEART[1] + 0.15)],
  end: [at(TOTAL - REST - 0.25), 2],
};
STOPS.forEach((s) => {
  BEATS[s.slug] = [s.from - at(0.3), s.to + at(0.25)];
});

const FADE = at(0.28);

export const windowed = (p: number, [a, b]: readonly [number, number]) => {
  const k = Math.min(1, Math.max(0, (p - a) / FADE), Math.max(0, (b - p) / FADE));
  return k * k * (3 - 2 * k);
};

export const STATIONS = [0, (HEART_P[0] + HEART_P[1]) / 2, ...STOPS.map((s) => s.mid), 1];

export const LAST = STATIONS.length - 1;

export const progressAt = (scroll: number) => {
  const s = Math.min(1, Math.max(0, scroll)) * LAST;
  const i = Math.min(LAST - 1, Math.floor(s));
  return STATIONS[i] + (STATIONS[i + 1] - STATIONS[i]) * (s - i);
};

export const stationOf = (slug: string | null) => Math.max(0, STOPS.findIndex((s) => s.slug === slug)) + 2;
