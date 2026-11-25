"use client";

import { useSyncExternalStore } from "react";

/** Tiny shared state: whether the intro has opened, and whether sound is on. */
type State = { introDone: boolean; sound: boolean; heroReady: boolean };
let state: State = { introDone: false, sound: false, heroReady: false };
const subs = new Set<() => void>();

export const stage = {
  get: () => state,
  set(patch: Partial<State>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => subs.delete(f);
  },
};

const server: State = { introDone: false, sound: false, heroReady: false };
export function useStage<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    stage.subscribe,
    () => pick(state),
    () => pick(server),
  );
}
