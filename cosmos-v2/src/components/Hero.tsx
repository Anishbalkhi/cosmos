"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { stage } from "@/lib/stage";

gsap.registerPlugin(ScrollTrigger);

const WORD = "COSMOS";
// six shards that tile a letter's box exactly (percent coordinates)
const SHARDS = [
  "0% 0%, 55% 0%, 38% 30%, 0% 40%",
  "55% 0%, 100% 0%, 100% 60%, 70% 45%, 38% 30%",
  "0% 40%, 38% 30%, 30% 72%, 20% 100%, 0% 100%",
  "38% 30%, 70% 45%, 62% 80%, 30% 72%",
  "70% 45%, 100% 60%, 100% 100%, 62% 80%",
  "30% 72%, 62% 80%, 100% 100%, 20% 100%",
];
const CENTRES = [
  [23, 18],
  [72, 25],
  [16, 70],
  [50, 56],
  [84, 74],
  [52, 90],
];

/**
 * The first screen (reference: Noomo Labs): a whole glass plant that moves like the jellyfish (in the shared scene, drawn in front of this)
 * swims through a huge COSMOS. Scrolling shatters the word into shards while the plant's glow
 * draws into the orb that carries the rest of the page. "Click and hold" glides you on.
 */
export function Hero() {
  const section = useRef<HTMLElement>(null);
  const [hold, setHold] = useState(0);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: reduced ? true : 0.8 } });
      if (!reduced) {
        tl.set(".shard", { opacity: 1 }, 0.001).set(".whole", { opacity: 0 }, 0.001);
        gsap.utils.toArray<HTMLElement>(".shard").forEach((s) => {
          const li = Number(s.dataset.letter);
          const si = Number(s.dataset.shard);
          const [cx, cy] = CENTRES[si];
          const dirX = (cx - 50) / 50 + (li - 2.5) * 0.35;
          const dirY = (cy - 50) / 50 - 0.2;
          const r = Math.sin(li * 12.9 + si * 78.2) * 0.5 + 0.5;
          tl.to(s, { xPercent: dirX * (60 + r * 120), yPercent: dirY * (70 + r * 140) - 30 * r, rotation: (r - 0.5) * 70, opacity: 0, filter: "blur(2px)", ease: "power2.in", duration: 1 }, 0.05 + r * 0.25);
        });
      } else tl.to(".word", { opacity: 0, duration: 1 }, 0);
      tl.to(".hero-ui", { opacity: 0, y: 30, duration: 0.4 }, 0);
    }, el);
    return () => ctx.revert();
  }, []);

  // click and hold: fill the bar, then glide to the next section
  useEffect(() => {
    let raf = 0;
    let down = false;
    let v = 0;
    const tick = () => {
      v = Math.max(0, Math.min(1, v + (down ? 0.012 : -0.03)));
      setHold(v);
      if (v >= 1) {
        down = false;
        v = 0;
        document.getElementById("manifesto")?.scrollIntoView({ behavior: "smooth" });
      }
      if (down || v > 0) raf = requestAnimationFrame(tick);
    };
    const start = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a,button")) return;
      if (!stage.get().introDone) return;
      down = true;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      down = false;
    };
    const el = section.current;
    el?.addEventListener("pointerdown", start);
    window.addEventListener("pointerup", stop);
    return () => {
      el?.removeEventListener("pointerdown", start);
      window.removeEventListener("pointerup", stop);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={section} data-stage="0" className="relative h-[220vh]" aria-label="Cosmos">
      {/* below the shared canvas, so the plant swims in front of the word */}
      <div className="sticky top-0 h-svh select-none overflow-hidden">
        <h1 className="word mega absolute inset-x-0 top-1/2 flex -translate-y-[55%] justify-center text-[18.5vw] text-star sm:text-[19vw]" aria-label="Cosmos">
          {WORD.split("").map((ch, li) => (
            <span key={li} className="relative inline-block" aria-hidden>
              <span className="whole">{ch}</span>
              {SHARDS.map((poly, si) => (
                <span key={si} data-letter={li} data-shard={si} className="shard absolute inset-0 opacity-0 will-change-transform" style={{ clipPath: `polygon(${poly})` }}>
                  {ch}
                </span>
              ))}
            </span>
          ))}
        </h1>
        <div className="hero-ui absolute inset-x-0 bottom-20 px-5 sm:bottom-24 sm:px-8">
          <div className="mega flex items-end justify-between gap-4 text-[4.4vw] sm:text-[1.9vw]">
            <span>Are you ready to go beyond the everyday?</span>
            <span className="hidden shrink-0 sm:inline">Click and hold</span>
          </div>
          <div className="mt-3 h-3 rounded-full border-2 border-star/80 p-[2px]">
            <div className="h-full origin-left rounded-full bg-flare" style={{ transform: `scaleX(${hold})` }} />
          </div>
          <p className="label mt-3 text-dust sm:hidden">Scroll to explore</p>
        </div>
      </div>
    </section>
  );
}
