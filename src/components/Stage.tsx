"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { live } from "@/lib/store";
import { BEATS, progressAt, stationOf, windowed } from "@/lib/story";
import { goProject } from "@/lib/nav";
import { jumpTo, startSteps } from "@/lib/steps";

const Scene = dynamic(() => import("@/scene/Scene"), { ssr: false });

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const range = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

export default function Stage() {
  const pathname = usePathname();
  const router = useRouter();
  const veil = useRef<HTMLDivElement>(null);
  const enter = useCallback((slug: string) => goProject(router, slug), [router]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      live.reduced = mq.matches;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const slug = pathname.match(/^\/projects\/([^/]+)/)?.[1] ?? null;
    const left = live.focus;
    const cameBack = !slug && left !== null;
    live.focus = slug;
    const read = () => {
      const p = Math.min(1, Math.max(0, window.scrollY / range()));
      if (slug) live.scrollWorld = p;
      else live.scrollHome = progressAt(p);
    };
    if (cameBack) jumpTo(stationOf(left));
    if (slug) live.wp = live.scrollWorld = 0;
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);

    const beats = [...document.querySelectorAll<HTMLElement>("[data-beat]")];
    const stop = slug ? null : startSteps();
    const world = document.querySelector<HTMLElement>("[data-world]");
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (!live.ready) {
        live.p = live.beatP = live.scrollHome;
        live.homeUi = live.worldUi = 1;
      }
      for (const el of beats) {
        const o = windowed(live.beatP, BEATS[el.dataset.beat ?? "hero"]) * live.homeUi;
        el.style.opacity = o.toFixed(3);
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
        el.style.transform = `translateY(${((1 - o) * 18).toFixed(1)}px)`;
      }
      if (world) {
        world.style.opacity = live.worldUi.toFixed(3);
        world.style.pointerEvents = live.worldUi > 0.5 ? "" : "none";
      }
      if (veil.current) {
        veil.current.style.opacity = live.veil.toFixed(3);
        veil.current.style.setProperty("--tone", `#${live.veilColor.getHexString()}`);
      }
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      stop?.();
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, [pathname]);

  return (
    <>
      <div className="stage" aria-hidden="true">
        <Boundary>
          <Scene onEnter={enter} />
        </Boundary>
      </div>
      <div className="veil" ref={veil} aria-hidden="true" />
    </>
  );
}
