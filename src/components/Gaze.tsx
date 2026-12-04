"use client";

import { useEffect, useRef } from "react";
import { createGaze } from "./gaze/gazeScene";

/**
 * "The gaze", between the hero and the manifesto (the user's reference video, 3 Dec 2026: "the girl part only, and
 * when it zooms to the eyes it goes into space"). A tall section with one sticky screen: as you scroll, a backlit
 * profile of a woman, the camera pushing in to her eye, the light in it opening into stars, a flash, light-speed
 * streaks, and the stars of the site's space, which then fade to let the manifesto through. Drawn in gaze/gazeScene.ts;
 * it only draws while on screen.
 */
export function Gaze() {
  const section = useRef<HTMLElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = section.current;
    const box = screen.current;
    const cv = canvas.current;
    if (!el || !box || !cv) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = createGaze(cv, { reduced });
    const t0 = performance.now();
    let raf = 0;
    let on = false;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const r = el.getBoundingClientRect();
      const vh = innerHeight;
      // 0 when the section's top meets the top of the screen, 1 when its sticky screen lets go
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
      // the black screen fades up as it rises in, and the stars fade away at the end to the site's own sky
      const fadeIn = Math.min(1, Math.max(0, 1 - r.top / (vh * 0.7)));
      const fadeOut = Math.min(1, Math.max(0, (1 - p) / 0.07));
      box.style.opacity = String(fadeIn * fadeOut);
      scene.draw(p, (now - t0) / 1000);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !on) {
          on = true;
          raf = requestAnimationFrame(frame);
        } else if (!e.isIntersecting && on) {
          on = false;
          cancelAnimationFrame(raf);
        }
      },
      { rootMargin: "10% 0px" },
    );
    io.observe(el);
    const ro = new ResizeObserver(() => scene.resize());
    ro.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      scene.dispose();
    };
  }, []);

  return (
    <section ref={section} id="gaze" className="relative z-10 h-[420vh]" aria-label="Into the eye, and out into space">
      <div ref={screen} className="sticky top-0 h-svh w-full overflow-hidden" style={{ opacity: 0 }}>
        <canvas ref={canvas} className="block h-full w-full" aria-hidden />
      </div>
    </section>
  );
}
