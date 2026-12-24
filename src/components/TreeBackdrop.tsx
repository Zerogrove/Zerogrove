"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { store } from "@/lib/store";
import { goProject } from "@/lib/nav";

const TreeScene = dynamic(
  () =>
    import("./TreeScene").then((m) => {
      return m.default;
    }),
  { ssr: false },
);

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function TreeBackdrop() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => store.set({ reduced: mq.matches });
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const m = pathname.match(/^\/projects\/([^/]+)/);
    store.set({ focus: m ? m[1] : null });
  }, [pathname]);

  useEffect(() => {
    import("./TreeScene").then((m) => m.setSelectHandler((slug) => goProject(router, slug)));
  }, [router]);

  return (
    <div className="backdrop" aria-hidden="true">
      <Boundary>
        <TreeScene />
      </Boundary>
    </div>
  );
}
