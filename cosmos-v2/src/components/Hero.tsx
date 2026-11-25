"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { stage } from "@/lib/stage";
import { LeafMark } from "./LeafMark";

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
// the logo's leaf takes the first O's place: its centre sits this far down the letter's box, sized like the Wordmark
const SLOT = 1;
const LEAF_TOP = 0.5;
const LEAF_EM = 0.9;

/**
 * The first screen (reference: Noomo Labs): one big glass fan leaf (the logo's mark) that moves like the jellyfish (in the shared
 * scene, drawn in front of this) swims through a huge COSMOS. As you scroll it glides into the first O and
 * becomes the logo's leaf, so the headline reads as the logo (C, leaf, SMOS) for a moment. Then the leaf lets
 * go, the letters drift apart in shards and the plant grows back out of the word and swims on into the
 * manifesto. "Click and hold" glides you on.
 */
export function Hero() {
  const section = useRef<HTMLElement>(null);
  const [hold, setHold] = useState(0);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      // timeline positions are shares of the hero's scroll (the scene's plant follows the same 0..1)
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: reduced ? true : 0.5 } });
      tl.to({}, { duration: 1 }, 0);
      tl.to(".hero-ui", { opacity: 0, y: 30, duration: 0.2 }, 0);
      if (!reduced) {
        // the O makes room as the plant arrives, and the logo's leaf blooms in its place
        tl.to(`.whole[data-letter="${SLOT}"]`, { opacity: 0, scale: 0.7, filter: "blur(4px)", duration: 0.1, ease: "power2.in" }, 0.3);
        tl.fromTo(".logo-leaf", { opacity: 0, scale: 0.5, rotation: -20 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.1, ease: "back.out(1.6)" }, 0.36);
        // the logo holds; then the leaf lets go and the letters drift apart as the plant grows back out
        tl.to(".logo-leaf", { opacity: 0, scale: 1.8, filter: "blur(6px)", duration: 0.08, ease: "power2.in" }, 0.64);
        // the letters only break into shards now, so the logo holds with clean, whole letters
        tl.set(`.shard:not([data-letter="${SLOT}"])`, { opacity: 1 }, 0.655).set(`.whole:not([data-letter="${SLOT}"])`, { opacity: 0 }, 0.655);
        gsap.utils.toArray<HTMLElement>(".shard").forEach((s) => {
          const li = Number(s.dataset.letter);
          if (li === SLOT) return;
          const si = Number(s.dataset.shard);
          const [cx, cy] = CENTRES[si];
          const dirX = (cx - 50) / 50 + (li - 2.5) * 0.35;
          const dirY = (cy - 50) / 50 - 0.2;
          const r = Math.sin(li * 12.9 + si * 78.2) * 0.5 + 0.5;
          tl.to(s, { xPercent: dirX * (60 + r * 120), yPercent: dirY * (70 + r * 140) - 30 * r, rotation: (r - 0.5) * 70, opacity: 0, filter: "blur(2px)", ease: "power2.in", duration: 0.22 }, 0.66 + r * 0.1);
        });
      } else {
        // reduced motion: the headline reads as the logo from the start, then fades
        tl.set(`.whole[data-letter="${SLOT}"]`, { opacity: 0 }, 0).set(".logo-leaf", { opacity: 1 }, 0);
        tl.to(".word", { opacity: 0, duration: 0.4 }, 0.5);
      }
    }, el);
    return () => ctx.revert();
  }, []);

  // tell the scene where the O sits on screen (while the hero is pinned), so the plant lands exactly on it
  useEffect(() => {
    const el = section.current;
    const slot = el?.querySelector<HTMLElement>(`[data-slot]`);
    const pin = el?.querySelector<HTMLElement>(".hero-pin");
    if (!slot || !pin) return;
    const measure = () => {
      const r = slot.getBoundingClientRect();
      const p = pin.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(slot).fontSize) * LEAF_EM;
      const cx = r.left + r.width / 2;
      const cy = r.top - p.top + r.height * LEAF_TOP;
      stage.set({ slot: { x: (cx / window.innerWidth) * 2 - 1, y: -((cy / window.innerHeight) * 2 - 1), h: size / window.innerHeight } });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(pin);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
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
      {/* below the shared canvas, so the leaf swims in front of the word */}
      <div className="hero-pin sticky top-0 h-svh select-none overflow-hidden">
        <h1 className="word mega absolute inset-x-0 top-1/2 flex -translate-y-[55%] justify-center text-[18.5vw] text-star sm:text-[19vw]" aria-label="Cosmos">
          {WORD.split("").map((ch, li) => (
            <span key={li} className="relative inline-block" aria-hidden data-slot={li === SLOT ? "" : undefined}>
              <span className="whole inline-block" data-letter={li}>
                {ch}
              </span>
              {SHARDS.map((poly, si) => (
                <span key={si} data-letter={li} data-shard={si} className="shard absolute inset-0 opacity-0 will-change-transform" style={{ clipPath: `polygon(${poly})` }}>
                  {ch}
                </span>
              ))}
              {li === SLOT && (
                <span
                  className="logo-leaf pointer-events-none absolute left-1/2 opacity-0 [filter:drop-shadow(0_0_0.06em_rgb(159_198_87/0.55))]"
                  style={{ top: `${LEAF_TOP * 100}%`, width: `${LEAF_EM}em`, height: `${LEAF_EM}em`, marginLeft: `${-LEAF_EM / 2}em`, marginTop: `${-LEAF_EM / 2}em` }}
                >
                  <LeafMark className="h-full w-full" />
                </span>
              )}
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
