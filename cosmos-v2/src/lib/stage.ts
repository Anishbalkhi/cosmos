"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny shared state: whether the intro has opened, whether sound is on, and where the hero headline's two Os sit
 * on screen (x, y in -1..1, h as a share of the screen height): the plant grows out of the second (`from`) and
 * settles into the first (`slot`) as the logo.
 */
type Slot = { x: number; y: number; h: number };
// disperse: the footer meadow's flower heads lift off and scatter (while the launch-list button is hovered)
// range: which product the scene's pouch shows (null until the scene runs), so the copy switches with it
type State = { introDone: boolean; sound: boolean; heroReady: boolean; slot: Slot; from: Slot; disperse: boolean; range: number | null };
let state: State = { introDone: false, sound: false, heroReady: false, slot: { x: 0, y: 0, h: 0 }, from: { x: 0, y: 0, h: 0 }, disperse: false, range: null };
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

const server: State = { introDone: false, sound: false, heroReady: false, slot: { x: 0, y: 0, h: 0 }, from: { x: 0, y: 0, h: 0 }, disperse: false, range: null };
export function useStage<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    stage.subscribe,
    () => pick(state),
    () => pick(server),
  );
}
