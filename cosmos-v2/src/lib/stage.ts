"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny shared state: whether the intro has opened, whether sound is on, and where the hero headline's O sits
 * on screen (x, y in -1..1, h as a share of the screen height), so the plant can settle into it as the logo.
 */
type Slot = { x: number; y: number; h: number };
type State = { introDone: boolean; sound: boolean; heroReady: boolean; slot: Slot };
let state: State = { introDone: false, sound: false, heroReady: false, slot: { x: 0, y: 0, h: 0 } };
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

const server: State = { introDone: false, sound: false, heroReady: false, slot: { x: 0, y: 0, h: 0 } };
export function useStage<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    stage.subscribe,
    () => pick(state),
    () => pick(server),
  );
}
