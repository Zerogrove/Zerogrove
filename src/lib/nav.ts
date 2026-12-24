import type { useRouter } from "next/navigation";
import { store } from "./store";

type Router = ReturnType<typeof useRouter>;

export function goProject(router: Router, slug: string) {
  if (store.get().focus === slug) return;
  const onHome = window.location.pathname === "/";
  if (onHome) sessionStorage.setItem("zg-y", String(window.scrollY));
  store.set({ focus: slug });
  const delay = store.get().reduced ? 0 : onHome ? 750 : 450;
  window.setTimeout(() => router.push(`/projects/${slug}`), delay);
}

export function goHome(router: Router) {
  store.set({ focus: null });
  router.push("/", { scroll: false });
}
