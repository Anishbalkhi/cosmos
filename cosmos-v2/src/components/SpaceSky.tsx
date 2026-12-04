"use client";

import { useEffect, useRef } from "react";
import { gpuReady } from "@/lib/gpuWarm";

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
    // (disposes the sky made but not yet drawing, if the page goes first)
    let disposeEarly: (() => void) | null = null;
    let mx = 0, my = 0, yaw = 0, pitch = 0;
    let last = "";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onMove = (e: PointerEvent) => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    };
    // the page's height and where the range's story sits, measured when the page changes size rather than every frame
    // (each measure in the loop made the browser lay the page out again mid-scroll; perf check, 4 Dec 2026)
    let max = 1;
    let storyTop = Infinity;
    let storyBottom = -Infinity;
    const measure = () => {
      max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const story = document.getElementById("story");
      if (story) {
        const r = story.getBoundingClientRect();
        storyTop = r.top + scrollY;
        storyBottom = r.bottom + scrollY;
      } else {
        storyTop = Infinity;
        storyBottom = -Infinity;
      }
    };
    const sized = new ResizeObserver(() => {
      measure();
      last = "";
    });
    sized.observe(document.body);
    const onResize = () => {
      sky?.resize();
      measure();
      last = "";
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!sky) return;
      const f = scrollY / max;
      const ty = -0.5 + f * 1.3 + (reduced ? 0 : mx * 0.035);
      const tp = 0.1 - f * 0.22 + (reduced ? 0 : my * 0.025);
      yaw += (ty - yaw) * (reduced ? 1 : 0.08);
      pitch += (tp - pitch) * (reduced ? 1 : 0.08);
      // the range's pinned story has its own sky: nothing to draw while it fills the screen
      if (storyTop - scrollY <= 0 && storyBottom - scrollY >= innerHeight) return;
      const key = `${yaw.toFixed(4)} ${pitch.toFixed(4)} ${canvas.width} ${canvas.height}`;
      if (key === last) return;
      last = key;
      sky.render(yaw, pitch);
    };
    // (made once the graphics are warmed up off the page's thread, and drawn once its shaders are ready: its first draw
    // used to hold the page for 0.4 s while the loader counted; perf audit, 4 Dec 2026)
    void Promise.all([import("./space/skyScene"), gpuReady()]).then(([{ createSkyScene }]) => {
      if (!alive) return;
      try {
        const made = createSkyScene(canvas);
        made.resize();
        yaw = -0.5;
        pitch = 0.1;
        void made.ready.then(() => {
          if (!alive) return;
          sky = made;
          made.resize();
          raf = requestAnimationFrame(loop);
        });
        sky = null;
        disposeEarly = () => made.dispose();
      } catch {
        // no WebGL: the page's near-black stays behind everything
      }
    });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      sized.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      if (sky) sky.dispose();
      else disposeEarly?.();
    };
  }, []);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 -z-30 h-svh w-full" aria-hidden />;
}
