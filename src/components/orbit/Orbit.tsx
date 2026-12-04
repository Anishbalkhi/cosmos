"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import "./orbit.css";
import { products } from "@/lib/data";
import { FACES, PackFace } from "@/components/PackFace";
import type { PlanetScene } from "./planets";
import type { PouchFace } from "../pouch/pouch";
import { Shelf } from "./Shelf";
import { whenStill } from "@/lib/whenStill";
import { stage } from "@/lib/stage";

/**
 * 3. The range, as a fly-in (the user's Mossline prompt, 2 Dec 2026, in place of the contact page): a pinned
 * scroll story, then a white panel with the range.
 *
 * Kept from the prompt: its hero, the vision words resolving out of blur, the pinned scroll maths, then the panel
 * with tilting cards and count-up stats. Changed for Cosmos: in place of the prompt's video over a moss island, the
 * story is a tour of five planets, one per product in its pack's colours (planets.ts): the camera starts wide on the
 * system, zooms in on the first planet and holds there while that product's panel shows, then pulls back and zooms in
 * on the next, and so on through all five (the user's requests, 2 Dec 2026). The 3D objects that stood in for the
 * prompt's floating rocks were removed at the user's ask (3 Dec 2026; objects.ts is kept, unused); lime and forest
 * ink are the site's orange and black; the site's own header and fonts; and the glass leaf from the manifesto lands on the moon as the story opens
 * ([data-hold], followed by the scene in Stage.tsx).
 */

// the five products in the tour's order (planets.ts's PLANET_SLUGS). The other fields placed the 3D objects in the
// hero, which are gone (3 Dec 2026); they are left in case the objects come back.
const FLOAT = [
  { slug: "space-elevator", l: "5%", t: "24%", w: "8.5vw", lm: "2%", tm: "40%", wm: "17vw", x: -0.3, y: -0.6, d: 1.3, dur: "6s", delay: "0s" },
  { slug: "lunar-landing", l: "80%", t: "24%", w: "11vw", lm: "74%", tm: "36%", wm: "22vw", x: 1, y: -0.6, d: 1.5, dur: "7.5s", delay: "-2s" },
  { slug: "asteroid-belt", l: "78%", t: "56%", w: "14vw", lm: "64%", tm: "50%", wm: "30vw", x: 1, y: 0.55, d: 1.8, dur: "8.5s", delay: "-3s" },
  { slug: "event-horizon", l: "3%", t: "50%", w: "14vw", lm: "2%", tm: "52%", wm: "28vw", x: -1, y: 0.5, d: 1.6, dur: "7s", delay: "-1s" },
  { slug: "nirvana-bites", l: "33%", t: "72%", w: "8.5vw", lm: "38%", tm: "44%", wm: "17vw", x: -0.4, y: 1, d: 1.4, dur: "6.5s", delay: "-4s" },
] as const;

const byslug = (s: string) => products.find((p) => p.slug === s)!;
const TOUR = FLOAT.map((f) => byslug(f.slug));
// the tour, in story progress: the camera arrives at planet k at STOP[k] and holds there for HOLD (the last one holds
// to the end); the flights fill the gaps, and the first one starts at FLY0, after the hero
const FLY0 = 0.05;
const STOP = [0.2, 0.37, 0.54, 0.71, 0.88];
const HOLD = 0.09;

const VISION = ["From first lift to", "event horizon,", "one step at a time."];
// each line's words, with a running index across the lines (the words resolve one after another)
const VISION_WORDS = VISION.map((l, li) => {
  const before = VISION.slice(0, li).reduce((n, x) => n + x.split(" ").length, 0);
  return l.split(" ").map((w, i, a) => ({ w: w + (i < a.length - 1 ? " " : ""), i: before + i }));
});

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** where the camera is on its tour for a story progress: -1 wide, k at planet k, fractions in flight */
function tourAt(sp: number) {
  if (sp < FLY0) return { pos: -1, creep: 0 };
  for (let k = 0; k < STOP.length; k++) {
    const a = k === 0 ? FLY0 : STOP[k - 1] + HOLD;
    if (sp < STOP[k]) return { pos: k - 1 + (sp - a) / (STOP[k] - a), creep: 0 };
    const end = k === STOP.length - 1 ? 1 : STOP[k] + HOLD;
    if (sp < end) return { pos: k, creep: (sp - STOP[k]) / (end - STOP[k]) };
  }
  return { pos: STOP.length - 1, creep: 1 };
}

export function Orbit() {
  const root = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [go, setGo] = useState(false);
  const [lit, setLit] = useState(false);
  // the five pack faces drawn on canvases: the pouches by the planets and in the range's row wear them
  const [faces, setFaces] = useState<PouchFace[] | null>(null);

  // everything heavy (the planets' shaders, the 3D objects) waits until the story is close
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "200% 0px" });
    const io2 = new IntersectionObserver(([e]) => e.isIntersecting && setGo(true), { threshold: 0.02 });
    io.observe(el);
    io2.observe(el);
    // or as soon as the launch film plays: the page's thread is free then, and the range is ready long before anyone
    // scrolls to it (perf check, 4 Dec 2026)
    const onStage = () => {
      if (stage.get().launching) setNear(true);
    };
    onStage();
    const off = stage.subscribe(onStage);
    return () => {
      io.disconnect();
      io2.disconnect();
      off();
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!near || !el) return;
    const $ = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as T;
    const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(el.querySelectorAll(s)) as T[];
    const story = $("#story");
    const stageEl = $(".stage");
    const cv = $<HTMLCanvasElement>("#cv");
    const L0 = $(".L0");
    const L1 = $(".L1");
    const L2 = $(".L2");
    const heroCopy = $(".hero-copy");
    const h1 = $(".hero-copy h2");
    const line = $(".hero-copy .ln > span");
    const hold = $("[data-hold]");
    const hud = $(".hud");
    const caption = $(".caption");
    const hint = $(".hint");
    const vWords = $$(".vision h2 [data-i]");
    const vChip = $(".vision .chip");
    const vP = $(".vision p");
    const slots = $$(".slot");
    const stops = $$(".stop");
    const stopLines = stops.map((s) => Array.from(s.children) as HTMLElement[]);
    const rail = $(".rail");
    const railBtns = $$(".rail button");
    const prog = $(".prog i");
    const sol = $("#sol");
    let alive = true;

    // ---- the pack faces, on canvases, for every 3D pouch ----
    const svgs = $$<SVGSVGElement>("#sol .faces svg");
    const drawn: Promise<PouchFace[] | null> = import("./packCanvas")
      .then(({ packCanvas }) => Promise.all(svgs.map((s) => packCanvas(s))))
      .then((cs) => cs.map((canvas, k) => ({ canvas, bg: FACES[TOUR[k].slug].bg, ink: FACES[TOUR[k].slug].ink })))
      .catch(() => null);
    void drawn.then((fs) => {
      if (alive && fs) setFaces(fs);
    });

    // ---- the planets, in place of the prompt's video ----
    let planets: PlanetScene | null = null;
    let planetsOn = false;
    // (built in a still moment, unless the range is already on screen: see whenStill)
    const rr = el.getBoundingClientRect();
    const waitStill = rr.bottom > 0 && rr.top < innerHeight ? Promise.resolve() : whenStill();
    void Promise.all([import("./planets"), waitStill]).then(([{ createPlanetScene }]) => {
      if (!alive) return;
      try {
        const p = createPlanetScene(cv);
        planets = p;
        void p.ready.then(() => {
          if (!alive) return;
          planetsOn = true;
          setLit(true);
        });
        // one frame drawn ahead, off screen, with the pouches on: the first draw sends every shape to the graphics card
        // (0.15 s on a phone), which used to land as the range scrolled into view
        void Promise.all([p.ready, drawn]).then(() => {
          if (!alive) return;
          const t = tourAt(0);
          p.frame(performance.now() / 1000, t.pos, t.creep, 0, 0);
        });
        // each product's pouch floats by its planet, wearing its pack face (drawn from the SVG faces on the page)
        void drawn.then((fs) => {
          if (alive && fs) p.setPacks(fs);
        });
      } catch {
        // no WebGL: the stage stays a starless black and the story runs over it
      }
    });

    // ---- the hero: the headline fits the screen; the leaf lands on the moon ----
    const layoutHero = () => {
      const W = innerWidth;
      const H = innerHeight;
      hold.style.height = `${Math.min(0.12 * H, 0.22 * W)}px`;
      if (!hold.style.left) {
        hold.style.left = `${W / 2}px`;
        hold.style.top = `${H * 0.6}px`;
      }
      h1.style.fontSize = "";
      if (W <= 820) return;
      const lw = line.getBoundingClientRect().width;
      if (lw > W * 0.86) h1.style.fontSize = `${parseFloat(getComputedStyle(h1).fontSize) * ((W * 0.86) / lw)}px`;
    };
    const onResize = () => {
      planets?.resize();
      layoutHero();
    };
    onResize();
    void document.fonts?.ready.then(layoutHero);
    window.addEventListener("resize", onResize);

    // glides go through the page's smooth scroll (SmoothScroll.tsx), or jump when motion is reduced
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const yAt = (f: number) => story.getBoundingClientRect().top + scrollY + (story.offsetHeight - innerHeight) * f;
    const glideTo = (y: number) => {
      if (reducedMotion) scrollTo({ top: y });
      else window.dispatchEvent(new CustomEvent("cosmos:scrollto", { detail: y }));
    };
    // the rail jumps to a planet, a little way into its hold
    const jumps = railBtns.map((b, k) => {
      const go = () => glideTo(yAt(STOP[k] + HOLD * 0.3));
      b.addEventListener("click", go);
      return () => b.removeEventListener("click", go);
    });
    // when the scroll comes to rest mid-flight, the camera finishes the trip: on to the next planet if the scroll was
    // heading forward, back to the last one if it was heading back. Holds and the opening screens are left alone.
    let lastY = scrollY;
    let dir = 1;
    let idle = 0;
    const snap = () => {
      const p = -story.getBoundingClientRect().top / (story.offsetHeight - innerHeight);
      if (p < STOP[0] - 0.04 || p >= 1) return;
      for (let k = 0; k < STOP.length; k++) if (p >= STOP[k] && p <= (k === STOP.length - 1 ? 1 : STOP[k] + HOLD)) return;
      const next = STOP.findIndex((s) => p < s);
      const to = dir > 0 ? next : next - 1;
      if (to < 0) return;
      glideTo(yAt(STOP[to] + HOLD * 0.3));
    };
    const onScroll = () => {
      const y = scrollY;
      if (y !== lastY) dir = y > lastY ? 1 : -1;
      lastY = y;
      clearTimeout(idle);
      idle = window.setTimeout(snap, 260);
    };
    if (!reducedMotion) window.addEventListener("scroll", onScroll, { passive: true });

    // ---- one loop drives it all ----
    let sp = 0;
    let last = performance.now();
    let mx = 0, my = 0, sx = 0, sy = 0;
    const onMove = (e: PointerEvent) => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    const show = (n: HTMLElement, on: boolean) => {
      const v = on ? "visible" : "hidden";
      if (n.style.visibility !== v) n.style.visibility = v;
    };
    let active = -2;
    let raf = 0;
    // whether the story is within reach of the screen, so the loop doesn't measure it every frame while it is far off
    // (it now runs from the launch, through the hero and the manifesto: each measure there held up the scroll)
    let within = false;
    const reach = new IntersectionObserver(([e]) => (within = e.isIntersecting), { rootMargin: "110% 0px 60% 0px" });
    reach.observe(story);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!within) return;
      const H = innerHeight;
      const sr = story.getBoundingClientRect();
      if (sr.top > H * 1.5 || sr.bottom < -H) return;
      const dt = Math.min(64, now - last);
      last = now;
      const p = clamp(-sr.top / (story.offsetHeight - H));
      sp += (p - sp) * (1 - Math.pow(0.86, dt / 16.7));
      if (Math.abs(p - sp) < 0.0002) sp = p;
      sx += (mx - sx) * 0.06;
      sy += (my - sy) * 0.06;

      // the tour: wide, then in on each planet in turn
      if (planets && planetsOn && sr.top < H && sr.bottom > 0) {
        const t = tourAt(sp);
        planets.frame(now / 1000, t.pos, t.creep, sx, sy);
        // the leaf's landing mark follows the moon
        const m = planets.project(1);
        hold.style.left = `${m.x}px`;
        hold.style.top = `${m.y}px`;
      }

      // hero copy, its HUD, caption and hint
      const h = seg(sp, 0.015, 0.06);
      heroCopy.style.transform = `translate3d(${-sx * 10}px, ${-h * 80 - sy * 6}px, 0) scale(${1 + h * 0.12})`;
      heroCopy.style.filter = `blur(${h * 14}px)`;
      heroCopy.style.opacity = String(1 - h);
      hud.style.transform = `translate3d(${sx * 26}px, ${sy * 18 - h * 40}px, 0)`;
      hud.style.opacity = String(1 - seg(sp, 0.015, 0.05));
      const ch = 1 - seg(sp, 0.008, 0.03);
      caption.style.opacity = hint.style.opacity = String(ch);
      show(L0, h < 1);
      show(L1, h < 1);


      // vision, during the first flight
      const vIn = seg(sp, 0.07, 0.11);
      const vOut = seg(sp, 0.15, 0.18);
      vWords.forEach((w, i) => {
        const k = clamp(vIn * 1.6 - i * 0.08);
        w.style.transform = `translate3d(0, ${(1 - k) * 30 - vOut * 60}px, 0)`;
        w.style.filter = `blur(${(1 - k) * 12 + vOut * 14}px)`;
        w.style.opacity = String(k * (1 - vOut));
      });
      const vo = clamp(vIn * 2 - 0.6) * (1 - vOut);
      for (const n of [vChip, vP]) {
        n.style.opacity = String(vo);
        n.style.transform = `translateY(${-vOut * 50}px)`;
      }
      show(L2, vIn > 0 && vOut < 1);

      // the range panel below is see-through now: the last product and the rail leave as it comes up
      const solOut = clamp((H * 0.72 - sol.getBoundingClientRect().top) / (H * 0.3));
      // and the planets' lower edge melts into the night sky instead of ending on a hard line (no mask the rest of the time)
      const mask = solOut > 0 ? `linear-gradient(180deg, #000 ${(100 - solOut * 55).toFixed(1)}%, transparent)` : "";
      if (stageEl.style.maskImage !== mask) {
        stageEl.style.maskImage = mask;
        stageEl.style.setProperty("-webkit-mask-image", mask);
      }
      // each planet's product, while the camera holds on it: its lines come in one after another, then leave together
      stops.forEach((s, k) => {
        const z = k === STOP.length - 1 ? solOut : seg(sp, STOP[k] + HOLD - 0.025, STOP[k] + HOLD + 0.005);
        s.style.transform = `translate3d(${sx * -10}px, ${-z * 40 + sy * -8}px, 0)`;
        s.style.opacity = String(1 - z);
        s.style.filter = z > 0.001 ? `blur(${z * 10}px)` : "";
        let any = false;
        stopLines[k].forEach((n, j) => {
          const a = ease(seg(sp, STOP[k] - 0.04 + j * 0.007, STOP[k] + 0.0 + j * 0.007));
          n.style.opacity = String(a);
          n.style.transform = `translate3d(0, ${(1 - a) * 34}px, 0)`;
          n.style.filter = a < 0.999 ? `blur(${(1 - a) * 8}px)` : "";
          any ||= a > 0.001;
        });
        show(slots[k], any && z < 1);
      });
      // the rail: which planet is in view
      let now2 = -1;
      for (let k = 0; k < STOP.length; k++) if (sp >= STOP[k] - 0.05) now2 = k;
      if (now2 !== active) {
        active = now2;
        railBtns.forEach((b, k) => b.setAttribute("aria-current", k === active ? "step" : "false"));
      }
      rail.style.opacity = String(seg(sp, 0.14, 0.18) * (1 - solOut));
      show(rail, sp > 0.14 && solOut < 1);

      prog.style.transform = `scaleX(${sp})`;
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      reach.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      for (const off of jumps) off();
      window.removeEventListener("scroll", onScroll);
      clearTimeout(idle);
      planets?.dispose();
    };
  }, [near]);


  return (
    <section ref={root} id="formulas" className={`ml${go ? " go" : ""}${lit ? " lit" : ""}`} aria-label="The range">
      <div id="story">
        <div className="stage">
          <div className="cam" aria-hidden>
            <canvas id="cv" />
          </div>

          <div className="layer L0">
            <div className="hero-copy">
              <span className="chip">The range</span>
              <h2 aria-label="Five formulas. One leaf.">
                <span className="ln" aria-hidden>
                  <span>Five formulas. One leaf.</span>
                </span>
              </h2>
            </div>
          </div>
          {/* where the glass leaf from the manifesto lands: on the moon, followed each frame */}
          <i data-hold data-hold-fade="1" className="pointer-events-none absolute w-0" aria-hidden />

          <div className="layer L1">
            <div className="hud" aria-hidden>
              <i className="cross" />
              <span className="chip">Sativa leaf</span>
              <pre>{"LEAF       100 %\nFORMULAS   5\nADULTS     18+"}</pre>
            </div>
            <p className="caption">
              Made from the leaf alone.
              <br />
              Four gummies, mildest to strongest,
              <br />
              and Nirvana Bites.
            </p>
            <p className="hint">
              <b aria-hidden />
              Scroll to explore
            </p>
          </div>

          <div className="layer L2" style={{ visibility: "hidden" }}>
            <div className="vision">
              <span className="chip">Our range</span>
              <h2 aria-label={VISION.join(" ")}>
                {VISION_WORDS.map((ws, li) => (
                  <span key={li} style={{ display: "contents" }}>
                    {ws.map((x) => (
                      <Fragment key={x.i}>
                        <span data-i={x.i} aria-hidden>
                          {x.w.trim()}
                        </span>{" "}
                      </Fragment>
                    ))}
                    {li < VISION.length - 1 && <br />}
                  </span>
                ))}
              </h2>
              <p>
                Five planets, one for each formula: the four gummies
                <br />
                from the mildest to the strongest, then Nirvana Bites.
              </p>
            </div>
          </div>

          {/* one panel per planet: the camera holds on the planet on one side, its product shows on the other */}
          {TOUR.map((p, k) => {
            return (
              <div key={p.slug} className={`layer slot ${k % 2 === 0 ? "r" : "l"}`} style={{ visibility: "hidden" }}>
                <article className="stop">
                  <p className="mono idx">
                    <span>{String(k + 1).padStart(2, "0")}</span> / 05 &middot; {p.strength ? `Strength ${p.strength} of 4` : "Off the scale"}
                  </p>
                  <h3>{p.name}</h3>
                  {p.strength ? (
                    <p className="scale" aria-label={`Strength ${p.strength} of 4`}>
                      {[1, 2, 3, 4].map((n) => (
                        <i key={n} className={n <= (p.strength ?? 0) ? "on" : ""} />
                      ))}
                    </p>
                  ) : null}
                  <p className="tg">{p.tagline}</p>
                  <p className="ds">{p.description}</p>
                  <p className="mono pu">For {p.purpose.replace(/\.$/, "").toLowerCase()}</p>
                </article>
              </div>
            );
          })}

          <nav className="rail" aria-label="The five formulas" style={{ visibility: "hidden" }}>
            {TOUR.map((p, k) => (
              <button key={p.slug} type="button" className="mono" aria-current="false">
                <span>{String(k + 1).padStart(2, "0")}</span>
                <em>{p.name}</em>
              </button>
            ))}
          </nav>

          <div className="prog" aria-hidden>
            <i />
          </div>
        </div>
      </div>

      <div id="sol">
        {/* the range as a row of the real pouches (the user's pick, 3 Dec 2026): see Shelf.tsx */}
        <Shelf items={TOUR} faces={faces} />
        {/* the client's pack faces, drawn onto the 3D pouches (not shown themselves) */}
        <div className="faces" aria-hidden>
          {TOUR.map((p) => (
            <PackFace key={p.slug} slug={p.slug} name={p.name} tagline={p.tagline} />
          ))}
        </div>
      </div>
    </section>
  );
}
