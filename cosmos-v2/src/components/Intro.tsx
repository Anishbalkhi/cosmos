"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { stage } from "@/lib/stage";
import { SoundPill } from "./SoundPill";
import { Wordmark } from "./LeafMark";
import { GateGrass } from "./GateGrass";
import { LaunchScene } from "./LaunchScene";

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
 * The way in, as a launch (the user's launch film, 4 Dec 2026; the scene is LaunchScene.tsx): the rocket stands on its
 * pad while the page loads and the count runs; at 100% the film plays, the rocket lifts off and leaves the frame, and
 * COSMOS focuses in over the empty sky. A first visit then
 * meets the "Are you 18 or older?" card (the client asked for age verification as the first page, 29 Nov 2026);
 * Yes, or a remembered yes (30 days), fades the way in out over the hero, which is already moving behind it.
 */
export function Intro() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [pct, setPct] = useState(0);
  // the page's script is counting (before that the browser counts in CSS: see .lc-count-css)
  const [counting, setCounting] = useState(false);
  const [answer, setAnswer] = useState<"ask" | "no">("ask");
  // whether the question was shown this visit (it then fades out as the window opens)
  const [asked, setAsked] = useState(false);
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

  // loading: the counter follows the same curve as the ball; the last 10% waits for the page and the hero.
  // (4 Dec 2026, from the live site frame by frame: it sat at 000 until the page's script ran, then jumped to 87 after
  // a busy moment. Now the browser counts in CSS from the first paint, the script carries on from the number it got
  // to, and a busy moment only pauses the count instead of skipping it.)
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur = reduced ? 300 : 1800;
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);
    const countEl = document.querySelector<HTMLElement>(".lc-count");
    const v0 = countEl ? Math.min(90, Math.max(0, parseInt(getComputedStyle(countEl).getPropertyValue("--lc-n"), 10) || 0)) : 0;
    // where on the curve that number sits
    let k = 1 - Math.cbrt(1 - v0 / 90);
    setPct(v0);
    setCounting(true);
    let raf = 0;
    let done = false;
    let last = performance.now();
    let counted = () => {};
    const countedUp = new Promise<void>((r) => (counted = r));
    const tick = (now: number) => {
      if (done) return;
      k = Math.min(1, k + Math.min(50, now - last) / dur);
      last = now;
      setPct(Math.round(90 * ease(k)));
      if (k >= 1) counted();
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
    const minTime = countedUp.then(() => new Promise((r) => setTimeout(r, 200)));
    // the launch film buffered through, so it doesn't stall mid-climb; capped, since a phone may not fetch it ahead
    // of play (it then loads as it plays: the timeline below waits with it)
    const film = document.querySelector<HTMLVideoElement>(".lc-video");
    const filmReady = new Promise<void>((r) => {
      if (!film || reduced || film.readyState >= 4) return r();
      film.addEventListener("canplaythrough", () => r(), { once: true });
    });
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    void Promise.all([document.fonts?.ready, loaded, heroReady, minTime])
      .then(() => Promise.race([filmReady, wait(2500)]))
      .then(() => {
      done = true;
      cancelAnimationFrame(raf);
      const known = remembered();
      const o = { v: 90 };
      // someone who already said yes goes straight in; everyone else meets the question in the launch's place
      const next = known
        ? open
        : () => {
            setAsked(true);
            setPhase("gate");
          };
      const launch = () => {
        if (reduced) {
          gsap.to(".lc-wrap", { opacity: 0, duration: 0.01, onComplete: next });
          return;
        }
        // the film's beats: the engines light at ~1 s, smoke rolls over the pad, the rocket climbs and has left the
        // frame by ~6.8 s; COSMOS focuses in over the empty sky, then the film holds on its last frame as it fades
        const tl = gsap.timeline({ onComplete: next });
        tl.to(".lc-count", { opacity: 0, y: -14, duration: 0.4, ease: "power2.in" }, 0);
        // someone coming back (a remembered yes) had ~14 s before the page (perf check, 4 Dec 2026): for them the film
        // skips its still first second, runs a touch faster, and the page fades in as the rocket clears the frame,
        // the hero's own COSMOS standing in for the title
        const BACK_FROM = 0.9;
        const BACK_RATE = 1.25;
        if (known) tl.to({}, { duration: (6.0 - BACK_FROM) / BACK_RATE }, 0);
        else {
          tl.fromTo(".lc-title", { opacity: 0, scale: 1.06, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.9, ease: "power3.out" }, 6.9)
            .to(".lc-title", { opacity: 0, y: -10, filter: "blur(6px)", duration: 0.5, ease: "power2.in" }, 8.3)
            // the age question takes the launch's place
            .to(".lc-wrap", { opacity: 0, duration: 0.5, ease: "power2.in" }, 8.45);
        }
        // the range down the page builds its 3D now, while the film plays and nothing else is working (it used to
        // build during the manifesto's scroll, holding it for up to half a second on a phone; perf check, 4 Dec 2026)
        stage.set({ launching: true });
        if (film) {
          if (known) {
            film.currentTime = BACK_FROM;
            film.playbackRate = BACK_RATE;
          }
          // the words wait for the film whenever it stops to load, so COSMOS never lands on the rocket
          film.addEventListener("waiting", () => tl.pause());
          film.addEventListener("playing", () => tl.resume());
          film.muted = true;
          // (a browser that won't play it, such as a phone in low-power mode: the first frame stays, and the words run)
          void film.play()?.catch(() => tl.resume());
        }
      };
      gsap.to(o, {
        v: 100,
        duration: reduced ? 0.1 : 0.5,
        ease: "power2.inOut",
        onUpdate: () => setPct(Math.round(o.v)),
        onComplete: () => setTimeout(launch, reduced ? 0 : 250),
      });
    });
    return () => {
      done = true;
      cancelAnimationFrame(raf);
    };
  }, [open]);

  if (phase === "gone") return null;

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
        {(phase === "loading" || (phase === "opening" && !asked)) && <LaunchScene pct={pct} counting={counting} />}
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
            <p className="sr-only" aria-live="polite">
              Loading, {pct} percent
            </p>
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
