"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { store } from "@/lib/store";

export default function ScrollSync() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/") return;

    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      store.set({ p: max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0 });
    };

    const saved = sessionStorage.getItem("zg-y");
    if (saved) {
      sessionStorage.removeItem("zg-y");
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          window.scrollTo(0, Number(saved));
          onScroll();
        }),
      );
    }

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  return null;
}
