import { useSyncExternalStore } from "react";

export interface TreeState {
  p: number;
  focus: string | null;
  reduced: boolean;
}

let state: TreeState = { p: 0, focus: null, reduced: false };
const subs = new Set<() => void>();

export const store = {
  get: () => state,
  set(patch: Partial<TreeState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

export function useStore<T>(sel: (s: TreeState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => sel(state),
    () => sel(state),
  );
}
