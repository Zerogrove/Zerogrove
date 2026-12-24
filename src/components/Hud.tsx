"use client";

import { usePathname } from "next/navigation";
import { projects } from "@/lib/projects";
import { useStore } from "@/lib/store";
import { TL } from "@/lib/path";

export default function Hud() {
  const pathname = usePathname();
  const p = useStore((s) => s.p);
  const onHome = pathname === "/";

  return (
    <>
      {onHome && (
        <nav className="dots" aria-label="Projects">
          {projects.map((proj, i) => {
            const active = p > TL.s[i] - TL.travelP * 0.5 && p < TL.e[i] + TL.travelP * 0.5;
            return (
              <button
                key={proj.slug}
                className={`dot${active ? " is-active" : ""}`}
                aria-label={proj.name}
                onClick={() => {
                  const max = document.documentElement.scrollHeight - window.innerHeight;
                  window.scrollTo({ top: (TL.s[i] + (TL.e[i] - TL.s[i]) * 0.9) * max, behavior: "smooth" });
                }}
              >
                <span className="dot-name">{proj.name}</span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
}
