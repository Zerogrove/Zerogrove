import type { useRouter } from "next/navigation";
import { live } from "./store";

type Router = ReturnType<typeof useRouter>;

export function goProject(router: Router, slug: string) {
  if (live.focus === slug) return;
  const home = window.location.pathname === "/";
  live.focus = slug;
  window.setTimeout(() => router.push(`/projects/${slug}`), live.reduced || !live.ready ? 0 : home ? 850 : 400);
}

export function goHome(router: Router) {
  router.push("/", { scroll: false });
}
