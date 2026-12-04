"use client";

import { useEffect, useRef, useState } from "react";
import { LeafMark } from "./LeafMark";
import { stage } from "@/lib/stage";
import { gpuReady } from "@/lib/gpuWarm";
import { products } from "@/lib/data";
import type { StageScene } from "./three/stage";

/**
 * The one canvas behind the whole page. It turns the scroll position into a single story value `s`:
 * each section marked data-stage adds 0..1 as it is scrolled through, so the scene runs continuously
 * from the first screen to the last.
 */
export function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  // when the browser can't draw 3D at all, a glowing logo leaf floats in its place
  const [noGL, setNoGL] = useState(false);

  useEffect(() => {
    let alive = true;
    let scene: StageScene | null = null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let sections: HTMLElement[] = [];
    let tops: { top: number; span: number; n: number }[] = [];
    // chapters left out of the page leave gaps in the numbering; the scene jumps straight across each gap
    let gaps: [number, number][] = [];
    let current = 0;

    const measure = () => {
      sections = Array.from(document.querySelectorAll<HTMLElement>("[data-stage]")).sort((a, b) => Number(a.dataset.stage) - Number(b.dataset.stage));
      const vh = window.innerHeight;
      tops = sections.map((el) => {
        const top = el.getBoundingClientRect().top + window.scrollY;
        return { top, span: Math.max(vh * 0.6, el.offsetHeight - vh), n: Number(el.dataset.stage) };
      });
      gaps = [];
      for (let i = 1; i < tops.length; i++) if (tops[i].n > tops[i - 1].n + 1) gaps.push([tops[i - 1].n + 1, tops[i].n]);
    };
    // each chapter adds 0..1 from its own number on, so the scene stays in step with the chapters shown
    const target = () => {
      const y = window.scrollY;
      let s = 0;
      for (const t of tops) {
        const k = Math.min(1, Math.max(0, (y - t.top) / t.span));
        if (y >= t.top || k > 0) s = t.n + k;
      }
      return s;
    };

    // (once the graphics are warmed up off the page's thread: see gpuWarm)
    void Promise.all([import("./three/stage"), gpuReady()]).then(([{ StageScene }]) => {
      if (!alive || !canvas.current) return;
      try {
        scene = new StageScene(canvas.current, { small: window.innerWidth / window.innerHeight < 0.85, reduced });
      } catch {
        // WebGL is switched off or unavailable: let the page open, and show the still fallback instead
        setNoGL(true);
        stage.set({ heroReady: true });
        return;
      }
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
      for (const [lo, hi] of gaps) if (current > lo && current < hi) current = goal >= hi ? hi : lo;
      // the product the pouch shows (as the scene picks it), so the range's copy switches with the pouch
      // (one hold per product in front, then all of them lined up)
      const shown = Math.round(Math.min(products.length, Math.max(0, (current - 2) * (products.length + 1) - 0.5)));
      if (stage.get().range !== shown) stage.set({ range: shown });
      // the contact page's figure holds the leaf: where its [data-hold] mark is on the canvas, and how far the
      // contact page has come up the screen (0 at the bottom edge, 1 once it fills the screen)
      const holdEl = document.querySelector<HTMLElement>("[data-hold]");
      const contact = holdEl?.closest("section");
      const cv = canvas.current;
      if (holdEl && contact && cv) {
        const r = holdEl.getBoundingClientRect();
        const c = cv.getBoundingClientRect();
        const top = contact.getBoundingClientRect().top;
        const was = scene.hold;
        scene.hold = {
          x: ((r.left - c.left) / c.width) * 2 - 1,
          y: -(((r.top - c.top) / c.height) * 2 - 1),
          h: r.height / c.height,
          k: Math.min(1, Math.max(0, 1 - top / window.innerHeight)),
          // (data-hold-fade: the leaf sinks into the mark and is gone, rather than staying held)
          fade: holdEl.dataset.holdFade === "1",
        };
        // (with reduced motion the scene only draws on change: the page moving under a held leaf is one)
        if (Math.abs(was.y - scene.hold.y) + Math.abs(was.k - scene.hold.k) > 0.0005) scene.redraw();
      } else scene.hold.k = 0;
      scene.slot = stage.get().slot;
      scene.from = stage.get().from;
      scene.intro = stage.get().introDone;
      scene.footer = !!document.getElementById("site-footer");
      scene.lastStage = tops.length ? tops[tops.length - 1].n : 6;
      scene.disperse = stage.get().disperse;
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
        data-bg-glow
        className="pointer-events-none fixed inset-0 -z-20"
        style={{
          background:
            // over the site's clean night sky (SpaceSky, behind it) only the light right round the leaf: no haze (the user's ask, 3 Dec 2026)
            "radial-gradient(circle at var(--gx,56%) var(--gy,38%), rgb(255 255 255 / calc(var(--gl,0.4) * 0.08)), transparent 22%), radial-gradient(circle at var(--gx,56%) var(--gy,38%), rgb(var(--tint,0 0 0) / calc(var(--ga,0) * 0.3)), transparent 34%), transparent",
        }}
        aria-hidden
      />
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-[5] h-svh w-full" aria-hidden />
      {noGL && <NoGLLeaf />}
    </>
  );
}

/** Without WebGL: the logo's leaf, glowing and floating where the 3D leaf would be, fading as you leave the hero. */
function NoGLLeaf() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (el.current) el.current.style.opacity = String(Math.max(0, 1 - window.scrollY / (window.innerHeight * 1.2)));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return (
    <div ref={el} className="pointer-events-none fixed inset-0 z-[5] grid place-items-center" aria-hidden>
      <div className="leaf-float h-[38vmin] w-[38vmin] [filter:drop-shadow(0_0_28px_rgb(159_198_87/0.45))]">
        <LeafMark className="h-full w-full" />
      </div>
    </div>
  );
}
