import { live } from "./store";
import { LAST } from "./story";

const PIXELS = 1000;
const BURST = 0.18;
const REFILL = 0.48;
const CRUISE = 1.5;
const SETTLE = 0.06;
const IDLE = 400;
const NEAR = 0.04;
const PAUSE = 110;

const range = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
const clamp = (x: number, a = 0, b = LAST) => Math.min(b, Math.max(a, x));

export const jumpTo = (station: number) => window.scrollTo({ top: (clamp(station) / LAST) * range(), behavior: "instant" });

export function startSteps() {
  const where = () => (window.scrollY / range()) * LAST;
  let cur = where();
  let goal = cur;
  let speed = 0;
  let written = window.scrollY;
  let frame = 0;
  let before = 0;
  let input = 0;
  let from = Math.round(cur);
  let way = 0;
  let caught = 0;
  let far = 0;
  let pace = CRUISE;
  let touch: null | { id: number; y: number; base: number; lo: number; hi: number; t: number; v: number } = null;

  const bounds = () => {
    const near = Math.round(cur);
    return Math.abs(cur - near) < NEAR ? [clamp(near - 1), clamp(near + 1)] : [Math.floor(cur), Math.ceil(cur)];
  };

  const land = () => {
    const near = Math.round(goal);
    if (Math.abs(goal - near) < SETTLE) goal = near;
  };

  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - before) / 1000));
    before = now;
    const idle = !touch && now - input > IDLE;
    if (idle) land();
    if (live.reduced) {
      cur = goal;
      speed = 0;
    } else {
      const time = touch ? 0.09 : far ? 0.25 : 0.16;
      const top = touch ? 4 : Math.max(pace, far * 0.62);
      const w = 2 / time;
      const x = w * dt;
      const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const gap = clamp(cur - goal, -top * time, top * time);
      const aim = cur - gap;
      const temp = (speed + w * gap) * dt;
      speed = (speed - w * temp) * e;
      cur = clamp(aim + (gap + temp) * e);
    }
    const whole = goal === Math.round(goal);
    if (whole && Math.abs(cur - goal) < NEAR && from !== goal) {
      way = Math.sign(goal - from);
      from = goal;
      caught = now;
      far = 0;
    }
    const done = (whole || idle) && !touch && Math.abs(cur - goal) < 0.0008;
    if (done) {
      cur = goal;
      speed = 0;
    }
    jumpTo(cur);
    written = window.scrollY;
    frame = done ? 0 : requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame) return;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const travel = (to: number) => {
    from = Math.round(cur);
    goal = clamp(to);
    far = Math.abs(goal - cur);
    pace = far > 0.5 ? 0.8 : CRUISE;
    input = performance.now();
    wake();
  };

  let last = 0;
  let recent = 0;
  let budget = BURST;
  let filled = 0;
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey) return;
    const unit = e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? window.innerHeight : 1;
    e.preventDefault();
    if (live.focus || !e.deltaY || far > 1.5) return;
    const delta = e.deltaY * unit;
    const size = Math.abs(delta);
    const dir = Math.sign(delta);
    const now = performance.now();
    const paused = now - last > PAUSE;
    const fading = size < recent * 0.97;
    const pushing = size > recent * 1.15;
    recent = paused ? size : recent * 0.8 + size * 0.2;
    last = now;
    budget = Math.min(BURST, budget + ((now - filled) / 1000) * REFILL);
    filled = now;
    const resting = Math.abs(cur - from) < NEAR && goal === from;
    if (resting && !paused && dir === way && now - caught < (pushing ? 120 : fading ? 1200 : 280)) return;
    const [lo, hi] = bounds();
    if (Math.sign(goal - cur) !== dir) goal = cur;
    if (Math.abs(cur - Math.round(cur)) < NEAR) from = Math.round(cur);
    else from = dir > 0 ? lo : hi;
    const move = Math.min(size / PIXELS, budget);
    budget -= move;
    goal = clamp(goal + dir * move, lo, hi);
    pace = CRUISE;
    far = 0;
    way = 0;
    input = now;
    wake();
  };

  const touchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1 || live.focus) {
      touch = null;
      return;
    }
    const [lo, hi] = bounds();
    const t = e.touches[0];
    touch = { id: t.identifier, y: t.clientY, base: cur, lo, hi, t: performance.now(), v: 0 };
  };

  const touchMove = (e: TouchEvent) => {
    if (e.touches.length > 1) return;
    if (e.cancelable) e.preventDefault();
    if (!touch) return;
    const now = performance.now();
    const next = clamp(touch.base + (touch.y - e.touches[0].clientY) / (window.innerHeight * 1.6), touch.lo, touch.hi);
    touch.v = touch.v * 0.5 + ((next - goal) / Math.max(0.008, (now - touch.t) / 1000)) * 0.5;
    touch.t = now;
    goal = next;
    far = 0;
    input = now;
    wake();
  };

  const touchEnd = () => {
    if (!touch) return;
    const { base, lo, hi, v } = touch;
    const moved = goal - base;
    touch = null;
    pace = 1.5;
    if (Math.abs(moved) > 0.004) {
      goal = clamp(goal + clamp(v * 0.05, -0.06, 0.06), lo, hi);
      const near = Math.round(base);
      from = Math.abs(base - near) < NEAR ? near : moved > 0 ? lo : hi;
    }
    input = performance.now();
    wake();
  };

  const key = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || live.focus) return;
    const onControl = e.target instanceof HTMLElement && e.target.closest("a, button");
    const down = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey && !onControl);
    const up = ["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey && !onControl);
    const edge = e.key === "Home" ? 0 : e.key === "End" ? LAST : null;
    if (!down && !up && edge === null) return;
    e.preventDefault();
    if (e.repeat && (Math.abs(cur - goal) > NEAR || performance.now() - caught < 280)) return;
    if (e.key.startsWith("Arrow")) {
      const [lo, hi] = bounds();
      const start = Math.sign(goal - cur) === (down ? 1 : -1) ? goal : cur;
      travel(clamp(start + (down ? 0.15 : -0.15), lo, hi));
      return;
    }
    const near = Math.abs(cur - Math.round(cur)) < 0.3 ? Math.round(cur) : null;
    travel(edge ?? (down ? (near ?? Math.floor(cur)) + 1 : (near ?? Math.ceil(cur)) - 1));
  };

  const scroll = () => {
    if (Math.abs(window.scrollY - written) < 2) return;
    cur = goal = where();
    speed = 0;
    from = Math.round(cur);
    far = 0;
    written = window.scrollY;
    input = performance.now() + 120;
    goal = cur;
    if (frame) return;
    wake();
  };

  const resize = () => {
    jumpTo(cur);
    written = window.scrollY;
  };

  const quiet = { passive: true } as const;
  const active = { passive: false } as const;
  window.addEventListener("wheel", wheel, active);
  window.addEventListener("touchstart", touchStart, quiet);
  window.addEventListener("touchmove", touchMove, active);
  window.addEventListener("touchend", touchEnd);
  window.addEventListener("touchcancel", touchEnd);
  window.addEventListener("keydown", key);
  window.addEventListener("scroll", scroll, quiet);
  window.addEventListener("resize", resize);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("wheel", wheel);
    window.removeEventListener("touchstart", touchStart);
    window.removeEventListener("touchmove", touchMove);
    window.removeEventListener("touchend", touchEnd);
    window.removeEventListener("touchcancel", touchEnd);
    window.removeEventListener("keydown", key);
    window.removeEventListener("scroll", scroll);
    window.removeEventListener("resize", resize);
  };
}
