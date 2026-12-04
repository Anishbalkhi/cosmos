/**
 * Resolves once the page has not been scrolled for a moment (or after `maxWait` ms at the latest). The range's heavy
 * set-up (the planets' and the shelf's 3D, whose first lighting pass holds the page for about half a second) waits for
 * such a moment, so that pause lands while nobody is scrolling rather than in the middle of a scroll (perf audit,
 * 3 Dec 2026). It is started two screens ahead of the range, so it is ready long before it shows.
 */
export function whenStill(maxWait = 2000, quiet = 250): Promise<void> {
  return new Promise((resolve) => {
    let t = 0;
    const evs = ["scroll", "wheel", "touchmove"] as const;
    const done = () => {
      clearTimeout(t);
      clearTimeout(cap);
      for (const e of evs) window.removeEventListener(e, poke);
      resolve();
    };
    const poke = () => {
      clearTimeout(t);
      t = window.setTimeout(done, quiet);
    };
    const cap = window.setTimeout(done, maxWait);
    for (const e of evs) window.addEventListener(e, poke, { passive: true });
    poke();
  });
}
