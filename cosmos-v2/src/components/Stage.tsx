"use client";

import { useEffect, useRef } from "react";
import { stage } from "@/lib/stage";
import type { StageScene } from "./three/stage";

/**
 * The one canvas behind the whole page. It turns the scroll position into a single story value `s`:
 * each section marked data-stage adds 0..1 as it is scrolled through, so the scene runs continuously
 * from the first screen to the last.
 */
export function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bg = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    let scene: StageScene | null = null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let sections: HTMLElement[] = [];
    let tops: { top: number; span: number }[] = [];
    let current = 0;

    const measure = () => {
      sections = Array.from(document.querySelectorAll<HTMLElement>("[data-stage]")).sort((a, b) => Number(a.dataset.stage) - Number(b.dataset.stage));
      const vh = window.innerHeight;
      tops = sections.map((el) => {
        const top = el.getBoundingClientRect().top + window.scrollY;
        return { top, span: Math.max(vh * 0.6, el.offsetHeight - vh) };
      });
    };
    const target = () => {
      const y = window.scrollY;
      return tops.reduce((s, t) => s + Math.min(1, Math.max(0, (y - t.top) / t.span)), 0);
    };

    void import("./three/stage").then(({ StageScene }) => {
      if (!alive || !canvas.current) return;
      scene = new StageScene(canvas.current, { small: window.innerWidth / window.innerHeight < 0.85, reduced });
      scene.bgEl = bg.current;
      scene.onFirstFrame = () => stage.set({ heroReady: true });
      if (reduced) stage.set({ heroReady: true });
      measure();
      current = target();
      scene.s = current;
    });

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!scene) return;
      const goal = target();
      current += (goal - current) * (reduced ? 1 : 0.14);
      if (Math.abs(goal - current) < 0.0005) current = goal;
      scene.slot = stage.get().slot;
      if (scene.s !== current) {
        scene.s = current;
        scene.redraw();
      }
      (window as unknown as { __s: number }).__s = current;
    };
    raf = requestAnimationFrame(tick);

    const onResize = () => {
      measure();
      scene?.resize();
    };
    const onMove = (e: PointerEvent) => scene?.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    const ro = new ResizeObserver(() => measure());
    ro.observe(document.body);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      scene?.dispose();
    };
  }, []);

  // layers: the glow (CSS) at the back, the hero headline above it, then this canvas (so the plant swims
  // in front of the headline), then every other section's text above the canvas
  return (
    <>
      <div
        ref={bg}
        className="pointer-events-none fixed inset-0 -z-20"
        style={{
          background:
            // near-black night sky with nebula haze (violet and blue) and the gold light's glow following it
            "radial-gradient(circle at var(--gx,56%) var(--gy,38%), rgb(232 184 109 / calc(var(--gl,0.4) * 0.16)), transparent 22%), radial-gradient(circle at var(--gx,56%) var(--gy,38%), rgb(var(--tint,0 0 0) / calc(var(--ga,0) * 0.3)), transparent 34%), radial-gradient(ellipse 70% 55% at var(--gx,56%) var(--gy,38%), rgb(96 70 210 / calc(var(--gv,0.6) * 0.32)), transparent 70%), radial-gradient(ellipse 60% 45% at 12% 85%, rgb(60 110 220 / 0.14), transparent 70%), radial-gradient(ellipse 50% 40% at 92% 10%, rgb(120 80 220 / 0.12), transparent 70%), #050816",
        }}
        aria-hidden
      />
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-[5] h-svh w-full" aria-hidden />
    </>
  );
}
