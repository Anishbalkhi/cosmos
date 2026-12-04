"use client";

import { useSyncExternalStore } from "react";

/**
 * The visitor's saved formulas ("My picks"), shared by the header's pill and the range's shelf (the user, 3 Dec 2026:
 * the pill belongs in the header). Kept in this browser only. The shelf fills in each pack's picture and name, and
 * says how to open a pick, since only it has the scene.
 */
const KEY = "cosmos-picks";
type State = {
  picks: string[];
  bump: number;
  info: Record<string, { name: string; thumb?: string }>;
};
let state: State = { picks: [], bump: 0, info: {} };
let loaded = false;
const subs = new Set<() => void>();
let opener: ((slug: string) => void) | null = null;

const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
};

export const picks = {
  get: () => state,
  load() {
    if (loaded) return;
    loaded = true;
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(v)) set({ picks: v.filter((s) => typeof s === "string") });
    } catch {
      // nothing saved
    }
  },
  save(next: string[]) {
    set({ picks: next });
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // private window: they last until the page closes
    }
  },
  /** The count's little jump, when a pack lands in the pill. */
  bump: () => set({ bump: state.bump + 1 }),
  setInfo: (info: State["info"]) => set({ info }),
  setOpener(f: ((slug: string) => void) | null) {
    opener = f;
  },
  open: (slug: string) => opener?.(slug),
  subscribe(f: () => void) {
    subs.add(f);
    return () => subs.delete(f);
  },
};

const server: State = { picks: [], bump: 0, info: {} };
export function usePicks<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    picks.subscribe,
    () => pick(state),
    () => pick(server),
  );
}
