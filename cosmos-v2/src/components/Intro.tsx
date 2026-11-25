"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { stage } from "@/lib/stage";
import { ambient } from "@/lib/ambient";
import { SoundPill } from "./SoundPill";
import { Wordmark } from "./LeafMark";

type Phase = "loading" | "start" | "opening" | "denied" | "gone";

/**
 * The way in (reference: Noomo Labs): LOADING, a pill track with a starlight ball, a counter to 100,
 * then "ENTER ( START ) THE COSMOS". Pressing the orb (which also confirms 18+) opens a circular window
 * from the orb into the hero, which is already moving behind it.
 * The ball's glide is a CSS compositor animation from the first paint, so it never stalls while the
 * jellyfish scene sets up.
 */
export function Intro() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [pct, setPct] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const loadRef = useRef<HTMLDivElement>(null);

  // lock scrolling while the intro is up
  useEffect(() => {
    document.documentElement.style.overflow = phase === "gone" ? "" : "hidden";
    if (phase !== "gone") window.scrollTo(0, 0);
  }, [phase]);

  // 1. loading: the counter follows the same curve as the ball; the last 10% waits for the page and the hero
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now() + 150;
    const dur = reduced ? 300 : 1800;
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);
    let raf = 0;
    let done = false;
    const tick = (now: number) => {
      if (done) return;
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      setPct(Math.round(90 * ease(k)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const heroReady = new Promise<void>((r) => {
      if (stage.get().heroReady) return r();
      const t = setTimeout(r, 6000);
      const off = stage.subscribe(() => {
        if (stage.get().heroReady) {
          clearTimeout(t);
          off();
          r();
        }
      });
    });
    const loaded = document.readyState === "complete" ? Promise.resolve() : new Promise((r) => window.addEventListener("load", r, { once: true }));
    const minTime = new Promise((r) => setTimeout(r, dur + 200));
    void Promise.all([document.fonts?.ready, loaded, heroReady, minTime]).then(() => {
      done = true;
      cancelAnimationFrame(raf);
      loadRef.current?.setAttribute("data-done", "");
      const o = { v: 90 };
      gsap.to(o, {
        v: 100,
        duration: reduced ? 0.1 : 0.5,
        ease: "power2.inOut",
        onUpdate: () => setPct(Math.round(o.v)),
        onComplete: () => {
          gsap.to(".in-load > *", {
            y: -20,
            opacity: 0,
            duration: reduced ? 0.01 : 0.55,
            stagger: 0.05,
            ease: "expo.in",
            delay: 0.25,
            onComplete: () => setPhase("start"),
          });
        },
      });
    });
    return () => {
      done = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  // 2. the start screen comes in
  useEffect(() => {
    if (phase !== "start") return;
    const ctx = gsap.context(() => {
      gsap.from(".in-word-l", { xPercent: -25, opacity: 0, duration: 1.1, ease: "expo.out" });
      gsap.from(".in-word-r", { xPercent: 25, opacity: 0, duration: 1.1, ease: "expo.out" });
      // explicit end size: a plain from() can read the button mid-transition (React re-runs effects in dev) and grow it to zero
      gsap.fromTo(".in-orb", { scale: 0 }, { scale: 1, duration: 1, ease: "back.out(1.7)", delay: 0.1, clearProps: "transform" });
      gsap.from(".in-legal", { y: 12, opacity: 0, duration: 0.8, delay: 0.4 });
    }, root);
    root.current?.querySelector<HTMLButtonElement>(".in-orb")?.focus({ preventScroll: true });
    return () => ctx.revert();
  }, [phase]);

  // 3. the orb opens into the hero
  function enter() {
    if (phase !== "start") return;
    setPhase("opening");
    const el = root.current!;
    const b = el.querySelector<HTMLElement>(".in-orb")!.getBoundingClientRect();
    const cx = b.left + b.width / 2;
    const cy = b.top + b.height / 2;
    const full = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 40;
    el.style.setProperty("--cx", `${cx}px`);
    el.style.setProperty("--cy", `${cy}px`);
    const r = { v: b.width / 2 };
    stage.set({ introDone: true });
    ambient.chime();
    const tl = gsap.timeline({ onComplete: () => setPhase("gone") });
    tl.to(".in-word-l", { xPercent: -50, opacity: 0, filter: "blur(10px)", duration: 0.6, ease: "power3.in" }, 0)
      .to(".in-word-r", { xPercent: 50, opacity: 0, filter: "blur(10px)", duration: 0.6, ease: "power3.in" }, 0)
      .to(".in-legal, .in-foot", { opacity: 0, duration: 0.3 }, 0)
      .to(".in-orb", { opacity: 0, duration: 0.35 }, 0.15)
      .to(r, { v: full, duration: 1.4, ease: "expo.inOut", onUpdate: () => el.style.setProperty("--r", `${r.v}px`) }, 0.2);
  }

  if (phase === "gone") return null;
  const mask = "radial-gradient(circle at var(--cx) var(--cy), transparent var(--r), #000 calc(var(--r) + 1px))";

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[100]"
      style={{ "--r": "0px", "--cx": "50%", "--cy": "50%" } as React.CSSProperties}
    >
      <div
        className="absolute inset-0 flex flex-col bg-[radial-gradient(ellipse_at_50%_110%,#16183a_0%,#070814_55%,#050816_100%)]"
        style={{ WebkitMaskImage: phase === "opening" ? mask : undefined, maskImage: phase === "opening" ? mask : undefined }}
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to Cosmos"
      >
        <div className="label flex items-center justify-between px-5 pt-5 text-dust sm:px-8">
          <Wordmark className="text-base tracking-[0.08em] text-star" />
          <span>18+ only</span>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center px-4">
          {phase === "loading" && (
            <div ref={loadRef} className="in-load flex w-full max-w-[1400px] flex-col items-center gap-6 px-[2vw] sm:flex-row sm:gap-[2.5vw]" aria-live="polite">
              <span className="mega text-[13vw] sm:text-[6vw]">Loading</span>
              <div className="relative h-11 w-full shrink-0 rounded-full border-2 border-star/70 sm:h-[3.6vw] sm:w-auto sm:flex-1">
                <div className="ld-mover absolute inset-y-0 right-[1.5%] left-[1.5%]">
                  <span className="ld-ball absolute top-1/2 left-0 aspect-square h-[72%] rounded-full bg-star shadow-[0_0_24px_6px_rgb(232_184_109/0.55),0_0_60px_10px_rgb(143_183_255/0.3)]" />
                </div>
              </div>
              <span className="mega w-[2.6em] text-center text-[13vw] tabular-nums sm:text-right sm:text-[6vw]">
                {pct}
                <sup className="text-[0.35em] font-semibold">%</sup>
              </span>
            </div>
          )}

          {(phase === "start" || phase === "opening") && (
            <>
              <div className="flex w-full flex-col items-center gap-6 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-[2.5vw]">
                <span className="in-word-l mega text-[16vw] sm:justify-self-end sm:text-[7.5vw]">Step</span>
                <button
                  type="button"
                  onClick={enter}
                  disabled={phase !== "start"}
                  className="in-orb orb-breathe label grid aspect-square w-28 place-items-center rounded-full bg-[radial-gradient(circle_at_40%_35%,#ffffff,#f3eee6_45%,#cfd8ff_100%)] text-space transition-transform duration-500 ease-cosmic hover:scale-105 sm:w-[8vw] sm:min-w-28"
                  aria-label="Start. By entering you confirm you are 18 or older."
                >
                  Start
                </button>
                <span className="in-word-r mega text-center text-[16vw] sm:justify-self-start sm:text-left sm:text-[7.5vw]">
                  Inside <span className="text-flare">&rarr;</span>
                </span>
              </div>
              <p className="in-legal mt-12 text-center text-sm text-dust">
                By entering you confirm you are 18 or older.{" "}
                <button className="underline underline-offset-4 hover:text-star" onClick={() => setPhase("denied")} disabled={phase !== "start"}>
                  I&rsquo;m under 18
                </button>
              </p>
            </>
          )}

          {phase === "denied" && (
            <div className="text-center">
              <p className="mega text-[14vw] sm:text-[6vw]">Not yet.</p>
              <p className="mt-6 text-dust">Cosmos is only for adults aged 18 and over.</p>
            </div>
          )}
        </div>

        <div className="in-foot flex flex-col items-center gap-3 px-5 pb-8 text-center">
          <SoundPill />
          <p className="label max-w-xs leading-relaxed text-dust">To make this experience more immersive we use sound effects</p>
        </div>
      </div>
    </div>
  );
}
