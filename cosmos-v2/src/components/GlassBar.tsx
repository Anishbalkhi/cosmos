import type { ReactNode } from "react";

/**
 * The one bar the site uses: a frosted-glass pill filling with flowing white-and-green light (the logo leaf's
 * green), a shimmer sweeping across it and a soft glowing head at the front of the fill. The loading screen
 * uses it full width with the count inside; the hero's "Click and hold" uses the same bar, slimmer, so the two
 * read as one (the client found them out of sync, 29 Nov 2026).
 *
 * `fill` is the share filled, 0..1. `minFill` keeps a little of the light showing at 0 (the loader's start);
 * without it an empty bar shows no fill at all.
 */
export function GlassBar({ fill, minFill, className = "", children }: { fill: number; minFill?: string; className?: string; children?: ReactNode }) {
  const pct = Math.max(0, Math.min(1, fill)) * 100;
  const width = minFill ? `max(${pct}%, ${minFill})` : `${pct}%`;
  const shown = minFill ? (pct > 0 ? 1 : 0.35) : pct > 0.3 ? 1 : 0;
  return (
    <div className={`liquid-glass-strong relative overflow-hidden rounded-full ${className}`}>
      <div className="ld-fill relative h-full rounded-full shadow-[0_0_24px_rgb(159_198_87/0.5)]" style={{ width, opacity: shown }} aria-hidden>
        <span className="ld-shine absolute inset-0" />
      </div>
      {children}
    </div>
  );
}
