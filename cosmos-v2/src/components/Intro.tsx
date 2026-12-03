"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { stage } from "@/lib/stage";
import { SoundPill } from "./SoundPill";
import { LeafMark, Wordmark } from "./LeafMark";
import { GateGrass } from "./GateGrass";

// the age check's row of facts, counting up as the card arrives (motionsites' "AI Runtime" stats row, the user's
// pick, 2 Dec 2026), with facts already on the site
const FACTS: { icon: "leaf" | "drop" | "orbit" | "adult"; to: number; suffix: string; label: string }[] = [
  { icon: "orbit", to: 5, suffix: "", label: "Formulas" },
  { icon: "drop", to: 4, suffix: "", label: "Strengths, mildest to strongest" },
  { icon: "leaf", to: 100, suffix: "%", label: "Leaf, no flower or resin" },
  { icon: "adult", to: 18, suffix: "+", label: "Adults only" },
];
const ICON = {
  leaf: "M12 21V9m0 0c0-3 2-6 6-7-1 4-3 6-6 7Zm0 0C12 6 10 3 6 2c1 4 3 6 6 7Z",
  drop: "M12 3c3.5 4.2 6 7.4 6 10.4A6 6 0 0 1 6 13.4C6 10.4 8.5 7.2 12 3Z",
  orbit: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-9 6c0-3 4-6 9-6s9 3 9 6-4 2-9 2-9 1-9-2Z",
  adult: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z",
};

/** a number that counts up once, easing out (the AI Runtime stats) */
function CountUp({ to, suffix, delay, run }: { to: number; suffix: string; delay: number; run: boolean }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const o = { v: 0 };
    const tw = gsap.to(o, { v: to, duration: reduced ? 0 : 1.5, delay: reduced ? 0 : delay, ease: "power3.out", onUpdate: () => setV(Math.round(o.v)) });
    return () => {
      tw.kill();
    };
  }, [to, delay, run]);
  return (
    <>
      {v}
      {suffix}
    </>
  );
}

type Phase = "loading" | "gate" | "opening" | "gone";

// a yes to the age question is remembered on this browser for 30 days
const AGE_KEY = "cosmos-age-ok";
const AGE_DAYS = 30;
const remembered = () => {
  try {
    const t = Number(localStorage.getItem(AGE_KEY));
    return t > 0 && Date.now() - t < AGE_DAYS * 864e5;
  } catch {
    return false;
  }
};
const remember = () => {
  try {
    localStorage.setItem(AGE_KEY, String(Date.now()));
  } catch {
    // storage blocked: the question simply comes back next visit
  }
};

/**
 * The way in (redone at the user's ask, 3 Dec 2026: the big glass bar and the white circle "look too bad"): on the
 * black star sky, the logo's leaf sits inside a thin orbit; an orange arc runs round it as the page loads, led by a
 * small glowing planet, with COSMOS and the count below. Full, the orbit flares and lifts away. A first visit then
 * meets the "Are you 18 or older?" card (the client asked for age verification as the first page, 29 Nov 2026);
 * Yes, or a remembered yes (30 days), fades the way in out over the hero, which is already moving behind it.
 */
export function Intro() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [pct, setPct] = useState(0);
  const [answer, setAnswer] = useState<"ask" | "no">("ask");
  // whether the question was shown this visit (it then fades out as the window opens)
  const [asked, setAsked] = useState(false);
  // 100%: the orbit flares, then the way in moves on
  const [full, setFull] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  // lock scrolling while the intro is up
  useEffect(() => {
    document.documentElement.style.overflow = phase === "gone" ? "" : "hidden";
    if (phase !== "gone") window.scrollTo(0, 0);
  }, [phase]);

  // keyboard focus follows the question: Yes first, then Start again after a No
  useEffect(() => {
    if (phase !== "gate") return;
    (answer === "ask" ? yesRef : backRef).current?.focus({ preventScroll: true });
  }, [phase, answer]);

  // the way in fades away over the hero
  const open = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase("opening");
    stage.set({ introDone: true });
    const tl = gsap.timeline({ onComplete: () => setPhase("gone") });
    tl.to(".in-foot", { opacity: 0, duration: 0.3 }, 0);
    // the question only exists for a first visit
    if (el.querySelector(".in-gate")) tl.to(".in-gate", { opacity: 0, y: -16, duration: reduced ? 0.01 : 0.4, ease: "power2.in" }, 0);
    tl.to(el, { opacity: 0, duration: reduced ? 0.01 : 0.9, ease: "power2.inOut" }, 0.15);
  }, []);

  const yes = () => {
    remember();
    open();
  };

  // loading: the counter follows the same curve as the ball; the last 10% waits for the page and the hero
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
      const known = remembered();
      const o = { v: 90 };
      const leave = () =>
        gsap.to(".in-load > *", {
          y: -20,
          opacity: 0,
          duration: reduced ? 0.01 : 0.55,
          stagger: 0.05,
          ease: "expo.in",
          delay: known ? 0.25 : 0.1,
          onComplete: known
            ? open
            : () => {
                setAsked(true);
                setPhase("gate");
              },
        });
      gsap.to(o, {
        v: 100,
        duration: reduced ? 0.1 : 0.5,
        ease: "power2.inOut",
        onUpdate: () => setPct(Math.round(o.v)),
        // full, the orbit flares; then it lifts away with the words: someone who already said yes goes straight in,
        // everyone else meets the question in its place
        onComplete: () => {
          setFull(true);
          setTimeout(leave, reduced ? 0 : 650);
        },
      });
    });
    return () => {
      done = true;
      cancelAnimationFrame(raf);
    };
  }, [open]);

  if (phase === "gone") return null;
  const status = pct >= 100 ? "Ready" : pct < 34 ? "Gathering starlight" : pct < 67 ? "Growing the leaf" : "Opening the sky";

  return (
    <div ref={root} className="fixed inset-0 z-[100]">
      <div
        className="absolute inset-0 flex flex-col bg-black"
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to Cosmos"
      >
        <div className="ld-stars pointer-events-none absolute inset-0" aria-hidden />
        <div className="ld-stars ld-stars-2 pointer-events-none absolute inset-0" aria-hidden />
        {/* the age check's planet: a glowing horizon rising behind the card (motionsites' "AI Runtime"); the same
            planet comes back at the range */}
        {(phase === "gate" || (phase === "opening" && asked)) && (
          <div className="in-gate pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            <div className="planet-rise absolute left-1/2 top-[64%] aspect-square w-[max(150vw,150vh)] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_50%_0%,#2c2c2c_0%,#121212_22%,#050505_55%)] shadow-[0_0_0_1.5px_rgb(255_255_255/0.7),0_-10px_60px_rgb(255_255_255/0.22),0_-40px_160px_rgb(159_198_87/0.16)] wide:top-[71%]" />
            {/* grass moving in the wind along the planet's rim, and mist drifting over it (the client's misty glass) */}
            <GateGrass className="planet-rise absolute inset-0 h-full w-full" />
            <div className="mist absolute inset-x-[-20%] top-[52%] h-[30%] wide:top-[60%]" />
            <div className="mist mist-2 absolute inset-x-[-20%] top-[58%] h-[26%] wide:top-[66%]" />
          </div>
        )}
        <div className="label relative flex items-center justify-between px-5 pt-5 text-dust sm:px-8">
          <Wordmark className="text-base tracking-[0.08em] text-star" />
          <span>18+ only</span>
        </div>

        <div className="relative flex flex-1 flex-col items-center justify-center px-4">
          {phase === "loading" && (
            <div className="in-load flex flex-col items-center" aria-live="polite" aria-label={`Loading, ${pct} percent`}>
              {/* the leaf in its orbit: a faint track, the orange arc of the count, a small planet at its head */}
              <div className={`ld-orbit relative grid aspect-square w-[min(62vw,280px)] place-items-center${full ? " is-full" : ""}`} aria-hidden>
                <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90 overflow-visible">
                  <defs>
                    <linearGradient id="ld-arc" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#d7e8b5" />
                      <stop offset="1" stopColor="#9fc657" />
                    </linearGradient>
                  </defs>
                  <circle cx="100" cy="100" r="92" fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="1" />
                  <circle cx="100" cy="100" r="92" fill="none" stroke="url(#ld-arc)" strokeWidth="1.8" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} strokeOpacity={pct > 0 ? 1 : 0} className="ld-arc" />
                </svg>
                {/* an inner ring of fine dots, turning slowly */}
                <svg viewBox="0 0 200 200" className="ld-spin absolute inset-[11%] h-[78%] w-[78%]">
                  <circle cx="100" cy="100" r="96" fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="1.2" strokeLinecap="round" pathLength={180} strokeDasharray="0.01 3" />
                </svg>
                <span className="absolute inset-0 transition-transform duration-100" style={{ transform: `rotate(${pct * 3.6}deg)` }}>
                  <span className="ld-head absolute left-1/2 top-[4%] h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#eef6dc]" />
                </span>
                <span className="ld-leaf relative w-[34%]" style={{ opacity: 0.35 + 0.65 * (pct / 100) }}>
                  <LeafMark className="h-auto w-full" />
                </span>
              </div>
              <p className="mt-9 pl-[0.6em] font-[family-name:var(--font-montserrat)] text-[15px] font-light tracking-[0.6em] text-star sm:text-base">COSMOS</p>
              <p className="label mt-4 flex items-center gap-3 text-dust">
                <span className="text-star tabular-nums">{String(pct).padStart(3, "0")}</span>
                <span className="h-px w-6 bg-star/25" aria-hidden />
                <span className="text-ember">{status}</span>
              </p>
            </div>
          )}

          {(phase === "gate" || (phase === "opening" && asked)) && (
            <div className="in-gate reveal misty-glass flex w-[min(560px,100%)] flex-col items-center gap-4 rounded-[28px] px-7 py-9 text-center sm:px-11 sm:py-11" role="group" aria-labelledby="age-q">
              {answer === "ask" ? (
                <>
                  <h1 id="age-q" className="display reveal text-4xl [text-wrap:balance] [--d:0.12s] sm:text-5xl">
                    Are you 18 or older?
                  </h1>
                  <p className="reveal max-w-[40ch] text-sm text-dust [--d:0.28s] sm:text-[15px]">Cosmos is made for adults, 18 and over.</p>
                  <div className="reveal mt-2 flex flex-wrap justify-center gap-2.5 [--d:0.4s]">
                    <button
                      ref={yesRef}
                      type="button"
                      onClick={yes}
                      className="label h-12 rounded-full bg-ember px-7 text-[#0f1705] shadow-[0_0_0_1px_rgb(159_198_87/0.3),0_0_22px_rgb(159_198_87/0.4),0_0_44px_rgb(159_198_87/0.15)] transition-[background-color,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-ember-soft hover:shadow-[0_0_0_1px_rgb(159_198_87/0.4),0_0_30px_rgb(159_198_87/0.55),0_0_60px_rgb(159_198_87/0.25)]"
                    >
                      Yes, enter
                    </button>
                    <button type="button" onClick={() => setAnswer("no")} className="label h-12 rounded-full bg-star/5 px-7 text-star ring-1 ring-star/20 transition-colors ring-inset hover:bg-star/10">
                      No
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h1 id="age-q" className="display text-4xl [text-wrap:balance] sm:text-5xl">
                    Come back when you’re 18.
                  </h1>
                  <p className="text-sm text-dust sm:text-[15px]">Until then, keep looking up.</p>
                  <button ref={backRef} type="button" onClick={() => setAnswer("ask")} className="label mt-2 h-12 rounded-full bg-star/5 px-7 text-star ring-1 ring-star/20 transition-colors ring-inset hover:bg-star/10">
                    Start again
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* four facts under the card, counting up as it arrives */}
        {(phase === "gate" || (phase === "opening" && asked)) && (
          <ul className="in-gate relative mx-auto mb-[max(1.5rem,4vh)] grid w-[min(920px,92vw)] grid-cols-2 gap-x-4 gap-y-5 px-2 sm:grid-cols-4" aria-label="About Cosmos">
            {FACTS.map((f, i) => (
              <li key={f.label} className="reveal flex flex-col items-center gap-1.5 text-center" style={{ "--d": `${0.5 + i * 0.08}s` } as React.CSSProperties}>
                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-star sm:h-7 sm:w-7" strokeWidth={1.4} strokeLinejoin="round" aria-hidden>
                  <path d={ICON[f.icon]} />
                </svg>
                <span className="display text-[clamp(18px,2.2vw,26px)] leading-none text-star tabular-nums">
                  <CountUp to={f.to} suffix={f.suffix} delay={0.48 + i * 0.09} run={phase === "gate"} />
                </span>
                <span className="text-[12.5px] text-dust">{f.label}</span>
              </li>
            ))}
          </ul>
        )}

        <div className={`in-foot relative flex flex-col items-center gap-3 px-5 pb-8 text-center transition-opacity duration-500 ${phase === "loading" ? "" : "pointer-events-none opacity-0"}`}>
          <SoundPill />
          <p className="label max-w-xs leading-relaxed text-dust">To make this experience more immersive we use sound effects</p>
        </div>
      </div>
    </div>
  );
}
