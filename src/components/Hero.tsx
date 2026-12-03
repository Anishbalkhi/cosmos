"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { stage } from "@/lib/stage";
import { LeafMark } from "./LeafMark";
import { drawInk } from "@/lib/ink";

gsap.registerPlugin(ScrollTrigger);

const WORD = "COSMOS";
// the logo's leaf takes the first O's place: its centre sits this far down the letter's box, sized like the Wordmark
const SLOT = 1;
// and it first grows out of the second O
const FROM = 4;
const LEAF_TOP = 0.5;
const LEAF_EM = 0.9;

/**
 * The first screen (reference: Noomo Labs): one big glass fan leaf (the logo's mark) that moves like the jellyfish (in the shared
 * scene, drawn in front of this) grows out of the second O of a huge COSMOS as the page opens, and swims there.
 * As you scroll it glides into the first O and
 * becomes the logo's leaf, so the headline reads as the logo (C, leaf, SMOS) for a moment. Then ink blooms out
 * of the logo's leaf and swallows the word, and clears again from the middle as the plant grows back out, much
 * bigger, turning, and swims on into the manifesto (the wipe in the client's reel, 29 Nov 2026; it replaced
 * the letters breaking into shards). "Click and hold" glides you on.
 */
export function Hero() {
  const section = useRef<HTMLElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const [hold, setHold] = useState(0);

  useEffect(() => {
    const el = section.current;
    const cv = inkRef.current;
    if (!el || !cv) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // the ink: blooms out of the logo's leaf (0..1), then clears from the middle (0..1)
    const ink = { bloom: 0, clear: 0 };
    let raf = 0;
    const draw = () => {
      const p = cv.getBoundingClientRect();
      const t = performance.now() / 1000;
      // the hole opens from a fair size, not a dot (a tiny opening read as a glitch)
      if (ink.clear > 0) drawInk(cv, 2, p.width / 2, p.height / 2, (0.12 + ink.clear * 0.56) * Math.hypot(p.width, p.height), t, 2.1);
      else if (ink.bloom > 0) {
        const o = el.querySelector<HTMLElement>("[data-slot]")?.getBoundingClientRect();
        const x = o ? o.left - p.left + o.width / 2 : p.width * 0.3;
        const y = o ? o.top - p.top + o.height * LEAF_TOP : p.height / 2;
        drawInk(cv, 1, x, y, ink.bloom * Math.hypot(p.width, p.height) * 1.08, t, 1.3);
      } else drawInk(cv, 0);
    };
    // while the ink is on screen its edge keeps moving slowly
    const loop = () => {
      draw();
      raf = ink.bloom > 0 && ink.clear < 1 ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const ctx = gsap.context(() => {
      // timeline positions are shares of the hero's scroll (the scene's plant follows the same 0..1)
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: reduced ? true : 0.5 } });
      tl.to({}, { duration: 1 }, 0);
      tl.to(".hero-ui", { opacity: 0, y: 30, duration: 0.12 }, 0.05);
      if (!reduced) {
        // the leaf starts in the second O's place, so that O is hidden; it comes back as soon as the leaf has
        // glided clear, and quickly (a slow return showed a grey, half-there O while the leaf crossed the word)
        tl.fromTo(
          `.whole[data-letter="${FROM}"]`,
          { opacity: 0, scale: 0.85 },
          { opacity: 1, scale: 1, duration: 0.035, ease: "power2.out" },
          0.2,
        );
        // the first O makes room as the plant arrives, and the logo's leaf blooms in its place
        tl.to(`.whole[data-letter="${SLOT}"]`, { opacity: 0, scale: 0.7, filter: "blur(4px)", duration: 0.1, ease: "power2.in" }, 0.3);
        tl.fromTo(".logo-leaf", { opacity: 0, scale: 0.5, rotation: -20 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.1, ease: "back.out(1.6)" }, 0.36);
        // the logo holds; then the word fades away as the plant grows back out of it (the ink wipe that used to
        // swallow the word is switched off at the user's request, 2 Dec 2026)
        tl.to(".word", { opacity: 0, scale: 0.97, duration: 0.1, ease: "power1.in" }, 0.62);
        void ink;
        void wake;
        // a quiet cue once the big leaf stands alone
        tl.fromTo(".hero-cue", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.08 }, 0.86);
      } else {
        // reduced motion: the headline reads as the logo from the start, then fades
        tl.set(`.whole[data-letter="${SLOT}"]`, { opacity: 0 }, 0).set(".logo-leaf", { opacity: 1 }, 0);
        tl.to(".word", { opacity: 0, duration: 0.4 }, 0.5);
      }
    }, el);
    const onResize = () => draw();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      ctx.revert();
    };
  }, []);

  // tell the scene where the two Os sit on screen (while the hero is pinned): the plant grows out of the second
  // and lands exactly on the first
  useEffect(() => {
    const el = section.current;
    const slot = el?.querySelector<HTMLElement>(`[data-slot]`);
    const from = el?.querySelector<HTMLElement>(`[data-from]`);
    const pin = el?.querySelector<HTMLElement>(".hero-pin");
    if (!slot || !from || !pin) return;
    const where = (o: HTMLElement) => {
      const r = o.getBoundingClientRect();
      const p = pin.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(o).fontSize) * LEAF_EM;
      const cx = r.left + r.width / 2;
      const cy = r.top - p.top + r.height * LEAF_TOP;
      return { x: (cx / window.innerWidth) * 2 - 1, y: -((cy / window.innerHeight) * 2 - 1), h: size / window.innerHeight };
    };
    const measure = () => stage.set({ slot: where(slot), from: where(from) });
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
            <span key={li} className="relative inline-block" aria-hidden data-slot={li === SLOT ? "" : undefined} data-from={li === FROM ? "" : undefined}>
              <span className="whole inline-block" data-letter={li}>
                {ch}
              </span>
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
        {/* the ink that swallows the word (still below the shared canvas: the plant grows out over it) */}
        <canvas ref={inkRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
        <p className="hero-cue label pointer-events-none absolute inset-x-0 bottom-[4.25rem] flex flex-col items-center gap-1.5 text-dust opacity-0 [text-shadow:0_1px_10px_rgb(5_8_22/0.95)] sm:bottom-6" aria-hidden>
          Scroll
          <span className="h-6 w-px bg-gradient-to-b from-star/60 to-transparent" />
        </p>
        {/* the hold: a small pill whose ring fills like the loader's orbit (the full-width bar overshadowed the word) */}
        <div className="hero-ui absolute inset-x-0 bottom-20 flex justify-center px-5 sm:bottom-10">
          <div className="flex max-w-full items-center gap-3 rounded-full bg-black/45 py-1.5 pr-5 pl-1.5 ring-1 ring-star/15 backdrop-blur-md">
            <span className="relative grid h-10 w-10 shrink-0 place-items-center" aria-hidden>
              <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90">
                <circle cx="22" cy="22" r="20" fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="1.5" />
                <circle cx="22" cy="22" r="20" fill="none" stroke="#9fc657" strokeWidth="2.2" strokeLinecap="round" pathLength={100} strokeDasharray={`${hold * 100} 100`} strokeOpacity={hold > 0.005 ? 1 : 0} />
              </svg>
              <LeafMark className="h-auto w-[18px]" />
            </span>
            <span className="flex min-w-0 flex-col text-left">
              <span className="label text-[0.6rem] tracking-[0.1em] text-star sm:text-[0.68rem] sm:tracking-[0.18em]">Are you ready to go beyond the everyday?</span>
              <span className="label mt-1 text-[0.56rem] tracking-[0.1em] text-dust sm:text-[0.6rem] sm:tracking-[0.18em]">
                <span className="hidden wide:inline">Click and hold</span>
                <span className="wide:hidden">Press and hold, or scroll</span>
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
