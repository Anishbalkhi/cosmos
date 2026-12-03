"use client";

import { useEffect, useRef } from "react";

/**
 * The same night sky as the range's planets, behind the whole site (the user's request, 2 Dec 2026): a fixed canvas
 * at the very back that turns a little as the page scrolls and with the pointer. It only draws when the view has
 * moved, and not while the range's own sky covers the screen.
 */
export function SpaceSky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let alive = true;
    let raf = 0;
    let sky: { resize(): void; render(yaw: number, pitch: number): void; dispose(): void } | null = null;
    let mx = 0, my = 0, yaw = 0, pitch = 0;
    let last = "";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onMove = (e: PointerEvent) => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    };
    const onResize = () => {
      sky?.resize();
      last = "";
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!sky) return;
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const f = scrollY / max;
      const ty = -0.5 + f * 1.3 + (reduced ? 0 : mx * 0.035);
      const tp = 0.1 - f * 0.22 + (reduced ? 0 : my * 0.025);
      yaw += (ty - yaw) * (reduced ? 1 : 0.08);
      pitch += (tp - pitch) * (reduced ? 1 : 0.08);
      // the range's pinned story has its own sky: nothing to draw while it fills the screen
      const story = document.getElementById("story");
      if (story) {
        const r = story.getBoundingClientRect();
        if (r.top <= 0 && r.bottom >= innerHeight) return;
      }
      const key = `${yaw.toFixed(4)} ${pitch.toFixed(4)} ${canvas.width} ${canvas.height}`;
      if (key === last) return;
      last = key;
      sky.render(yaw, pitch);
    };
    void import("./space/skyScene").then(({ createSkyScene }) => {
      if (!alive) return;
      try {
        sky = createSkyScene(canvas);
        sky.resize();
        yaw = -0.5;
        pitch = 0.1;
        raf = requestAnimationFrame(loop);
      } catch {
        // no WebGL: the page's near-black stays behind everything
      }
    });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      sky?.dispose();
    };
  }, []);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 -z-30 h-svh w-full" aria-hidden />;
}
