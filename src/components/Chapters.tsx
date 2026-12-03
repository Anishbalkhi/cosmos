"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { products } from "@/lib/data";
import { fanLeafSprite } from "@/lib/plantSprite";
import { Fern } from "./Fern";
import { EduVisual, EvDefs } from "./EduVisual";
import { MANIFESTO_IS_LAST, RANGE_IS_LAST, SHOW_LAUNCH_LIST } from "@/lib/sections";
import { useStage } from "@/lib/stage";

gsap.registerPlugin(ScrollTrigger);

/**
 * The home page chapters after the hero (project brief, "Home page sections"), as text over the shared
 * scene. Each is a tall section with a sticky screen; its copy rises in as the chapter starts and fades as
 * it ends, while the scene keeps moving underneath. No effect or medical claims: wellness language only.
 */
function useChapter(ref: React.RefObject<HTMLElement | null>, onProgress?: (p: number) => void, overlap = false) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      if (!reduced) {
        // an overlapping chapter is pinned in place the moment the previous one lets go, so its copy waits
        // until then (it never slides up from the bottom of the screen)
        gsap.fromTo(
          gsap.utils.toArray<HTMLElement>(".ch-in", el),
          { y: overlap ? 24 : 40, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: overlap ? 0.9 : 1.1,
            ease: "expo.out",
            stagger: 0.07,
            scrollTrigger: { trigger: el, start: overlap ? "top 1%" : "top 60%", toggleActions: "play none none reverse" },
          },
        );
        // and the copy leaves by the time the next chapter takes over
        el.querySelectorAll(".ch-out").forEach((o) =>
          gsap.to(o, { opacity: 0, y: -30, ease: "none", scrollTrigger: { trigger: el, start: "bottom 135%", end: "bottom 100%", scrub: true } }),
        );
      }
      if (onProgress) ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: (st) => onProgress(st.progress) });
    }, el);
    return () => ctx.revert();
  }, [ref, onProgress, overlap]);
}

/**
 * 2. Manifesto, "grown under the stars": statement screens in the Noomo Labs manner, over the night valley of
 * sativa plants (the shared scene; the glass fan leaf from the hero swims beside the words).
 *
 * From the Pinterest references the user picked (30 Nov 2026):
 * - V1, words as windows: each statement comes in on a dark screen with the valley showing only through its
 *   letters, then you fly into its first letter until the valley fills the screen. A dark layer at the page's top
 *   level is blended (darken) with the scene, so it is dark everywhere except inside its white letters; the
 *   statement's own heading sits above it as an outline, so the words stay readable.
 * - V2, the words sit behind the plant: a few big fan leaves sway in front of them, close to you.
 * (V3, the gusts of wind through the plants, is in the scene's valley shader.)
 */
const STATEMENTS: { line: string; side: "left" | "right"; zoom: [number, number] }[] = [
  // zoom: where in the first letter you fly in (a share of its box): a point on the letter's stroke, so the
  // window opens onto the valley rather than into a counter
  { line: "Grown under the stars.", side: "left", zoom: [0.12, 0.5] },
  { line: "Spoken about in the open.", side: "right", zoom: [0.5, 0.5] },
  { line: "Made with a pharmacy’s care.", side: "left", zoom: [0.1, 0.5] },
];
// after the manifesto's last line, the client's education, The Art of Microdosing (her references: Kiva's
// edibles guide and dosage guide, 2 Dec 2026), as four more screens with the leaf opposite the words. The facts
// are the site's own approved dosing steps and her product lines; no dose figures beyond those until Cosmos
// confirms them. Each screen has a picture (EduVisual.tsx) so it reads at a glance. EDU_SIDES lines up with the
// leaf's path in three/stage.ts.
export const EDU_SIDES: ("left" | "right")[] = ["right", "left", "right", "left"];
const COUNT = STATEMENTS.length + 1 + EDU_SIDES.length;
// when each part of a statement happens, as a share of its slot: the dark and the words come in, the outline and
// its label leave, you fly into the first letter, and the dark lifts onto the valley
type Beat = { come: [number, number]; line: [number, number]; label: [number, number]; fly: [number, number]; lift: [number, number] };
const NEXT: Beat = { come: [0, 0.12], label: [0.4, 0.5], line: [0.45, 0.58], fly: [0.45, 0.8], lift: [0.68, 0.82] };
const FIRST: Beat = { come: [0.18, 0.36], label: [0.52, 0.6], line: [0.58, 0.68], fly: [0.58, 0.88], lift: [0.78, 0.92] };
const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const MEGA =
  "mega mx-auto mt-5 max-w-[11ch] text-[13vw] leading-[0.95] font-semibold wide:mx-0 sm:text-[6.4vw] [@media(min-width:640px)_and_(max-aspect-ratio:85/100)]:text-[10vw]";
const sideClass = (side: "left" | "right") => (side === "left" ? "wide:items-start wide:text-left" : "wide:items-end wide:text-right");

// the leaves in front of the words: where each stands (its stalk's foot), how big, its lean, and how far out of
// focus (the nearest are the most blurred)
type Near = { variant: number; n: number; x: string; bottom: string; w: string; rot: number; blur: number };
const NEAR_WIDE: Near[] = [
  { variant: 1, n: 7, x: "-6%", bottom: "-22%", w: "58vh", rot: 18, blur: 0 },
  { variant: 2, n: 9, x: "82%", bottom: "-30%", w: "78vh", rot: -24, blur: 5 },
  { variant: 3, n: 7, x: "58%", bottom: "-27%", w: "40vh", rot: 8, blur: 1.5 },
];
const noop = () => () => {};
const onResizeSub = (cb: () => void) => {
  addEventListener("resize", cb);
  return () => removeEventListener("resize", cb);
};
const isTall = () => innerWidth / innerHeight < 0.85 || innerWidth < 700;
const NEAR_TALL: Near[] = [
  { variant: 1, n: 7, x: "-22%", bottom: "-12%", w: "44vh", rot: 20, blur: 0 },
  { variant: 2, n: 9, x: "70%", bottom: "-18%", w: "54vh", rot: -22, blur: 4 },
];

export function Manifesto() {
  const ref = useRef<HTMLElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const nearRef = useRef<HTMLDivElement>(null);
  const prog = useRef(0);
  const origins = useRef<[number, number][]>([]);
  // the window layer goes to the page's top level, once there is a page (not while rendering on the server)
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const portal = mounted ? document.body : null;
  const tall = useSyncExternalStore(onResizeSub, isTall, () => false);

  // where to fly in, for each statement: a point on its first letter, measured with nothing scaled
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const boxes = Array.from(el.querySelectorAll<HTMLElement>("[data-st]"));
    origins.current = boxes.map((box, i) => {
      const prev = box.style.transform;
      box.style.transform = "none";
      const text = box.querySelector("h2")?.firstChild;
      let o: [number, number] = [box.clientWidth / 2, box.clientHeight / 2];
      if (text && text.nodeType === 3) {
        const r = document.createRange();
        r.setStart(text, 0);
        r.setEnd(text, 1);
        const c = r.getBoundingClientRect();
        const b = box.getBoundingClientRect();
        const [fx, fy] = STATEMENTS[i].zoom;
        o = [c.left - b.left + c.width * fx, c.top - b.top + c.height * fy];
      }
      box.style.transform = prev;
      return o;
    });
  }, []);

  const apply = useCallback((p: number) => {
    prog.current = p;
    const el = ref.current;
    if (!el) return;
    const w = win.current;
    const u = Math.min(COUNT - 0.0001, Math.max(0, p * COUNT * 1.02));
    const at = Math.floor(u);
    const q = u - at;
    const boxes = el.querySelectorAll<HTMLElement>("[data-st]");
    // the window words, in both window layers (the dark one, and the one that brightens the scene inside them)
    const ghosts = w ? Array.from(w.querySelectorAll<HTMLElement>("[data-st-win]")) : [];
    const layers = w ? Array.from(w.querySelectorAll<HTMLElement>("[data-win-layer]")) : [];
    let dark = 0;
    STATEMENTS.forEach((_, i) => {
      const box = boxes[i];
      const mine = ghosts.filter((_, k) => k % STATEMENTS.length === i);
      if (!box) return;
      if (i !== at) {
        box.style.opacity = "0";
        box.style.visibility = "hidden";
        box.style.transform = "none";
        box.setAttribute("aria-hidden", "true");
        for (const g of mine) {
          g.style.opacity = "0";
          g.style.transform = "none";
        }
        return;
      }
      // the screen goes dark with the words as windows; it holds while you read; then you fly into the first
      // letter until it is the whole screen, and the dark lifts onto the open valley
      // the first statement waits until the hero's big leaf has shrunk away, so it never crosses the words
      const T = i === 0 ? FIRST : NEXT;
      const come = smooth(T.come[0], T.come[1], q);
      // (the dark "words as windows" screen and the fly into the first letter are switched off at the user's
      // request, 2 Dec 2026: they hid the leaf's motion. Each line now rises in solid and drifts up as it leaves.)
      const go = smooth(0.78, 0.96, q);
      dark = 0;
      const [ox, oy] = origins.current[i] ?? [0, 0];
      const tf = `translateY(${(1 - come) * 30 - go * 30}px)`;
      box.style.transformOrigin = `${ox}px ${oy}px`;
      box.style.transform = tf;
      box.style.opacity = String(come * (1 - go));
      box.style.visibility = "visible";
      box.setAttribute("aria-hidden", "false");
      const label = box.querySelector<HTMLElement>("[data-st-label]");
      if (label) label.style.opacity = "1";
      for (const g of mine) g.style.opacity = "0";
    });
    // (set on each layer, never on their wrapper: an ancestor with opacity would cut their blend off the scene)
    for (const l of layers) l.style.opacity = String(dark);
    // the last screen: the manifesto in a sentence, over the open valley
    const last = el.querySelector<HTMLElement>("[data-st-last]");
    if (last) {
      const v = at === STATEMENTS.length ? smooth(0, 0.14, q) * (1 - smooth(0.8, 0.95, q)) : 0;
      last.style.opacity = String(v);
      last.style.transform = `translateY(${(1 - v) * 30}px)`;
      last.setAttribute("aria-hidden", v > 0.5 ? "false" : "true");
    }
    // the education screens, one per hold after the last line; the final one stays when it ends the page
    el.querySelectorAll<HTMLElement>("[data-edu]").forEach((n, k) => {
      const mine = at === STATEMENTS.length + 1 + k;
      const final = k === EDU_SIDES.length - 1 && MANIFESTO_IS_LAST;
      const v = mine ? smooth(0, 0.14, q) * (final ? 1 : 1 - smooth(0.8, 0.95, q)) : 0;
      n.style.opacity = String(v);
      n.style.visibility = v > 0.001 ? "visible" : "hidden";
      n.style.transform = `translateY(${(1 - v) * 30}px)`;
      n.setAttribute("aria-hidden", v > 0.5 ? "false" : "true");
      // its picture builds once the screen is nearly in, and resets when it leaves
      n.classList.toggle("is-in", v > 0.6);
    });
  }, []);

  useChapter(ref, apply);

  useEffect(() => {
    const onResize = () => {
      measure();
      apply(prog.current);
    };
    onResize();
    void document.fonts?.ready.then(onResize);
    addEventListener("resize", onResize);
    return () => removeEventListener("resize", onResize);
  }, [measure, apply]);
  // the window words are only on the page once the portal is: lay them out again then
  useEffect(() => {
    measure();
    apply(prog.current);
  }, [portal, tall, measure, apply]);

  // the near leaves sway (a gust now and then bends them further) and rise into place as the chapter starts
  useEffect(() => {
    const el = ref.current;
    const box = nearRef.current;
    if (!el || !box) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const list = tall ? NEAR_TALL : NEAR_WIDE;
    const items = Array.from(box.querySelectorAll<HTMLElement>("[data-near]"));
    items.forEach((it, i) => {
      const c = it.querySelector("canvas");
      if (!c || c.dataset.drawn) return;
      const src = fanLeafSprite(list[i].variant, 420, list[i].n);
      c.width = src.width;
      c.height = src.height;
      c.getContext("2d")?.drawImage(src, 0, 0);
      c.dataset.drawn = "1";
    });
    let raf = 0;
    let on = false;
    const frame = (now: number) => {
      raf = 0;
      if (!on) return;
      const t = reduced ? 4 : now / 1000;
      const p = prog.current;
      const rise = (1 - smooth(0, 0.06, p)) * 45 + p * 10;
      items.forEach((it, i) => {
        const n = list[i];
        const ph = i * 1.7;
        const gust = Math.pow(0.5 + 0.5 * Math.sin(t * 0.9 + ph * 2), 6);
        const rot = n.rot + Math.sin(t * 0.8 + ph) * 1.6 + gust * 6;
        it.style.transform = `translateY(${rise * (1 + i * 0.25)}vh) rotate(${rot}deg)`;
      });
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [tall]);

  const near = tall ? NEAR_TALL : NEAR_WIDE;
  return (
    <section ref={ref} id="manifesto" data-stage="1" className="relative z-10 h-[800vh]">
      {/* (when it ends the page it holds its last line instead of fading out) */}
      <div className={`${MANIFESTO_IS_LAST ? "" : "ch-out "}sticky top-0 h-svh overflow-hidden`}>
        <div className="ch-in relative mx-auto h-full max-w-7xl px-5 sm:px-10">
          {STATEMENTS.map((st, i) => (
            <div
              key={st.line}
              data-st
              className={`invisible absolute inset-0 flex flex-col justify-center px-5 text-center opacity-0 will-change-transform sm:px-10 ${sideClass(st.side)}`}
              aria-hidden={i !== 0}
            >
              <p data-st-label className="label text-ember">
                Our manifesto · {String(i + 1).padStart(2, "0")}
              </p>
              {/* an outline over the window letters below, so the words read on any part of the valley */}
              <h2 className={`${MEGA} text-star [text-shadow:0_4px_40px_rgb(0_0_0/0.85)]`}>{st.line}</h2>
            </div>
          ))}
          <div
            data-st-last
            className="absolute inset-0 flex flex-col items-center justify-center px-5 pt-[22vh] text-center opacity-0 sm:pt-[18vh]"
            aria-hidden
          >
            <p className="label text-ember">Our manifesto · 04</p>
            <p className="display mt-6 max-w-3xl text-3xl leading-tight text-star [text-shadow:0_2px_24px_rgb(5_8_22/0.9)] sm:text-5xl">
              Cosmos is for a life beyond the everyday: clear the junk from mind and body, and build, enlighten and grow.
            </p>
          </div>
          <EvDefs />
          {/* The Art of Microdosing: four screens, the leaf on the other side (on phones it swims above) */}
          {[0, 1, 2, 3].map((k) => (
            <div
              key={k}
              data-edu
              className={`invisible absolute inset-0 flex flex-col justify-center px-5 pt-[16vh] opacity-0 sm:px-10 wide:pt-0 ${EDU_SIDES[k] === "left" ? "wide:items-start" : "wide:items-end"}`}
              aria-hidden
            >
              <div className="edu relative isolate w-full max-w-[36rem] wide:max-w-[min(40rem,50vw)] [text-shadow:0_2px_24px_rgb(0_0_0/0.9)]">
                {/* a soft dark pool behind the words, so they read over the brightest part of the star band */}
                <span className="pointer-events-none absolute -inset-x-[14%] -inset-y-[18%] -z-10 bg-[radial-gradient(closest-side,rgb(0_0_0/0.82),rgb(0_0_0/0.55)_60%,transparent)]" aria-hidden />
                <p className="label text-ember">{["The art of microdosing", "What to expect", "Find your step", "Why a gummy"][k]}</p>
                <h2 className="mt-3 font-[family-name:var(--font-montserrat)] text-[2.4rem] leading-[1.02] font-light tracking-[-0.035em] text-star sm:text-6xl wide:text-[3.5vw]">
                  {["Start low. Go slow.", "Give it time.", "Climb the scale slowly.", "Simple, measured, yours."][k]}
                </h2>
                <span className="ev-grow mt-4 block h-px w-14 origin-left bg-ember sm:mt-5" aria-hidden />
                <EduVisual k={k} />
                {k === 3 && <p className="label mt-5 text-star/60">For adults, 18+ · Never drive after use</p>}
              </div>
            </div>
          ))}
        </div>
        {/* V2: big fan leaves close to you, in front of the words */}
        <div ref={nearRef} className="pointer-events-none absolute inset-0 z-[2]" aria-hidden>
          {near.map((n, i) => (
            <div
              key={`${tall ? "t" : "w"}${i}`}
              data-near
              className="absolute origin-bottom will-change-transform"
              style={{ left: n.x, bottom: n.bottom, width: n.w, filter: `${n.blur ? `blur(${n.blur}px) ` : ""}drop-shadow(0 -1px 0 rgb(170 200 255 / 0.28))` }}
            >
              <canvas className="block h-auto w-full" style={{ aspectRatio: "1 / 1.25" }} />
            </div>
          ))}
        </div>
      </div>
      {/* V1: the dark layer with the words cut as windows onto the scene. It lives at the page's top level (above
          the scene's canvas, below every chapter), so its blend reaches the scene. */}
      {portal &&
        createPortal(
          <div ref={win} aria-hidden>
            {[
              // dark everywhere but inside the white letters (darken keeps the scene only where it is darker)
              "z-[6] bg-space mix-blend-darken text-white",
              // and inside the letters, the scene a little brighter, so they read as windows onto it
              "z-[7] mix-blend-color-dodge text-[rgb(172_172_172)]",
            ].map((look) => (
              <div key={look} data-win-layer className={`pointer-events-none fixed inset-0 opacity-0 ${look}`}>
                <div className="relative mx-auto h-svh max-w-7xl px-5 sm:px-10">
                  {STATEMENTS.map((st) => (
                    <div key={st.line} data-st-win className={`absolute inset-0 flex flex-col justify-center px-5 text-center opacity-0 sm:px-10 ${sideClass(st.side)}`}>
                      <p className="label invisible">Our manifesto · 00</p>
                      <h2 className={MEGA}>{st.line}</h2>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>,
          portal,
        )}
    </section>
  );
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

/** small line icons for the glass cards */
function LineIcon({ name }: { name: "drop" | "bloom" | "root" }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-none stroke-current" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {name === "drop" && <path d="M12 3c3.5 4.2 6 7.4 6 10.4A6 6 0 0 1 6 13.4C6 10.4 8.5 7.2 12 3Z" />}
      {name === "bloom" && <path d="M12 12c-2.5-3.5-.8-7 0-8 .8 1 2.5 4.5 0 8Zm0 0c3.5-2.5 7-.8 8 0-1 .8-4.5 2.5-8 0Zm0 0c2.5 3.5.8 7 0 8-.8-1-2.5-4.5 0-8Zm0 0c-3.5 2.5-7 .8-8 0 1-.8 4.5-2.5 8 0Z" />}
      {name === "root" && <path d="M12 3v8m0 0c-3 0-5 2-5 5m5-5c3 0 5 2 5 5m-5-5v9" />}
    </svg>
  );
}

/** four rounded corner brackets around a box (DotDNA's scan frame), with a soft glow */
function Brackets({ colour = "var(--color-flare-soft)", size = 34 }: { colour?: string; size?: number }) {
  const corner = "absolute border-current [filter:drop-shadow(0_0_8px_currentColor)]";
  const s = { width: size, height: size, borderWidth: 0 };
  return (
    <span className="pointer-events-none absolute inset-0 transition-colors duration-700" style={{ color: colour }} aria-hidden>
      <span className={`${corner} top-0 left-0 rounded-tl-[14px]`} style={{ ...s, borderTopWidth: 2.5, borderLeftWidth: 2.5 }} />
      <span className={`${corner} top-0 right-0 rounded-tr-[14px]`} style={{ ...s, borderTopWidth: 2.5, borderRightWidth: 2.5 }} />
      <span className={`${corner} bottom-0 left-0 rounded-bl-[14px]`} style={{ ...s, borderBottomWidth: 2.5, borderLeftWidth: 2.5 }} />
      <span className={`${corner} right-0 bottom-0 rounded-br-[14px]`} style={{ ...s, borderBottomWidth: 2.5, borderRightWidth: 2.5 }} />
    </span>
  );
}

/**
 * 3. The range: the copy on the left, the pouch in the middle (drawn by the shared scene: it rides the rim of a
 * planet, on a lit plinth, as in Agrumea Farm and Ciao Energy, the user's picks of 30 Nov 2026), and three
 * liquid-glass cards on the right that rise in one after another for each product: its strength on the client's
 * mildest-to-strongest scale, its form, and the leaf. A glass pill under it switches between them. On portrait
 * screens the pouch sits on top, then the copy, then the cards in a row. One hold per product, then all of them
 * lined up with a closing line (Ciao's line-up of every flavour). The products and their words are the client's
 * (2 Dec 2026); prices and doses are not in yet, so none are shown.
 * The chapter overlaps the one before it by a screen, so it is pinned the moment that one leaves.
 */
const HOLDS = products.length + 1;
export function Range() {
  const ref = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  useChapter(ref, setP, true);
  // the scene's pouch eases to its place, so the copy follows the scene rather than the scroll (they used to
  // disagree for a moment after a jump); without the scene (no WebGL) it follows the scroll
  const fromScene = useStage((s) => s.range);
  const active = fromScene ?? Math.min(HOLDS - 1, Math.max(0, Math.round(p * HOLDS - 0.5)));
  // the last hold: all of them together
  const all = active === products.length;
  const pr = products[Math.min(active, products.length - 1)];
  const scaleWord = (n: number | null) => (n === 1 ? "Mildest" : n === 4 ? "Strongest" : n ? "On the scale" : "Its own way");
  const cards = [
    { icon: "drop" as const, label: "Strength", value: pr.strength ? String(pr.strength) : "Calm", unit: pr.strength ? "of 4" : "", sub: scaleWord(pr.strength), meter: pr.strength },
    { icon: "bloom" as const, label: "Form", value: pr.kind, unit: "", sub: pr.kind === "Gummies" ? "Chewable" : "Dried fruit", meter: null },
    { icon: "root" as const, label: "Leaf", value: "Leaf", unit: "only", sub: "Lab-tested", meter: null },
  ];
  // the switcher glides to the middle of that product's hold
  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.dispatchEvent(new CustomEvent("cosmos:scrollto", { detail: top + (el.offsetHeight - window.innerHeight) * ((i + 0.5) / HOLDS) }));
  };
  return (
    <section ref={ref} id="range" data-stage="2" className="relative z-10 -mt-[100svh] h-[480vh]">
      <div className={`${RANGE_IS_LAST ? "" : "ch-out "}sticky top-0 h-svh overflow-hidden`}>
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-20 sm:px-8 wide:grid wide:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_auto] wide:items-center wide:gap-10 wide:pb-0">
          {/* the copy (it steps aside for the line-up) */}
          <div className="ch-in transition-opacity duration-500" style={{ opacity: all ? 0 : 1 }} aria-hidden={all}>
            <p className="label flex items-center gap-2 text-ember">
              <span className="h-1.5 w-1.5 rounded-full bg-ember shadow-[0_0_10px_rgb(159_198_87/0.9)]" />
              The range · {active + 1} of {products.length}
            </p>
            {/* all three share one grid cell, so the box is always as tall as the longest and nothing overlaps */}
            <div className="mt-4 grid">
              {products.map((q, i) => (
                <article
                  key={q.slug}
                  className="transition-[opacity,transform] ease-cosmic [grid-area:1/1]"
                  // the outgoing name leaves quickly before the next arrives, so the two never show at once
                  style={{
                    opacity: i === active ? 1 : 0,
                    transform: `translateY(${i === active ? 0 : i < active ? -16 : 16}px)`,
                    transitionDuration: i === active ? "420ms" : "180ms",
                    transitionDelay: i === active ? "150ms" : "0ms",
                  }}
                  aria-hidden={i !== active}
                >
                  <p className="label flex items-center gap-2 text-star/70">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: q.glow }} />
                    {q.kind}
                  </p>
                  <h2 className="display mt-2 text-[2.6rem] leading-[1.02] [text-wrap:balance] sm:mt-3 sm:text-5xl">{q.name}</h2>
                  <p className="display mt-2 text-xl text-ember sm:text-2xl">{q.tagline}</p>
                  <p className="mt-2 max-w-sm text-sm text-star/85 sm:mt-3 sm:text-base">{q.description}</p>
                  <p className="mt-2 max-w-sm text-sm text-dust sm:text-base">For {q.purpose.charAt(0).toLowerCase() + q.purpose.slice(1)}</p>
                  <div className="mt-4 flex items-center gap-4 whitespace-nowrap empty:hidden sm:mt-5">
                    {SHOW_LAUNCH_LIST && (
                      <a href="#launch" className="liquid-glass-strong label inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-star transition-colors hover:text-ember">
                        Notify me
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M7 17 17 7M7 7h10v10" />
                        </svg>
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* the pouch stands here, in the shared scene */}
          <div className="hidden wide:block" aria-hidden />

          {/* three glass metric cards: a column beside the pouch, a row on portrait screens */}
          <div className="ch-in mt-5 grid grid-cols-3 gap-2 transition-opacity duration-500 wide:mt-0 wide:w-56 wide:grid-cols-1 wide:gap-4 xl:w-60" style={{ opacity: all ? 0 : 1 }} aria-hidden={all}>
            {cards.map((c, k) => (
              <div
                key={`${active}-${k}`}
                className="liquid-glass card-rise min-w-0 rounded-2xl px-2 py-3 sm:px-3 wide:rounded-[20px] wide:px-5 wide:py-4"
                style={{ animationDelay: `${120 + k * 110}ms` }}
              >
                <p className="label flex items-center gap-1.5 truncate text-[0.625rem] tracking-[0.01em] text-star/85 sm:text-[0.64rem] sm:tracking-[0.1em] wide:gap-2 wide:text-[0.72rem]">
                  <span className="hidden text-ember sm:inline">
                    <LineIcon name={c.icon} />
                  </span>
                  {c.label}
                </p>
                <p className={`display mt-2 leading-none tabular-nums wide:mt-4 ${c.value.length > 2 ? "text-xl wide:text-3xl" : "text-3xl wide:text-5xl"}`}>
                  {c.value}
                  {c.unit && <span className="ml-1 text-sm text-star/70 wide:text-lg">{c.unit}</span>}
                </p>
                {c.meter && (
                  <span className="mt-2 flex gap-1" aria-label={`Strength ${c.meter} of 4`}>
                    {[1, 2, 3, 4].map((n) => (
                      <i key={n} className={`h-1 flex-1 rounded-full ${n <= (c.meter ?? 0) ? "bg-ember" : "bg-star/15"}`} />
                    ))}
                  </span>
                )}
                <p className="label mt-1.5 text-[0.64rem] tracking-[0.06em] text-ember sm:tracking-[0.1em] wide:mt-2 wide:text-[0.68rem]">{c.sub}</p>
              </div>
            ))}
          </div>

          {/* the line-up: a closing line, and each pouch's name under it (placed to match the scene's line-up:
              on wide screens the pouches stand 25.3vh apart, on tall ones 19vw) */}
          <div className="pointer-events-none absolute inset-0 transition-opacity duration-700" style={{ opacity: all ? 1 : 0 }} aria-hidden={!all}>
            <div className="absolute inset-x-0 top-[57%] px-5 text-center wide:top-[13%]">
              <p className="label text-ember">The range · all {products.length}</p>
              <h2 className="display mt-3 text-4xl [text-wrap:balance] sm:text-6xl">Five formulas. One leaf.</h2>
              <p className="mx-auto mt-3 max-w-md text-sm text-star/80 sm:text-base">Four gummies from mildest to strongest, and Nirvana Bites for slow evenings.</p>
            </div>
            {products.map((q, i) => (
              <div
                key={q.slug}
                className="absolute w-[19vw] -translate-x-1/2 text-center wide:w-[24vh] [--dx:19vw] [--rise:0.8%] [--top:calc(36%+7.5vw)] wide:[--dx:25.3vh] wide:[--rise:1.9%] wide:[--top:67.5%]"
                style={{ left: `calc(51% + ${i - (products.length - 1) / 2} * var(--dx))`, top: `calc(var(--top) - ${i - (products.length - 1) / 2} * var(--rise))` }}
              >
                <p className="display text-[11px] leading-tight sm:text-base wide:text-lg">{q.name}</p>
                <p className="label mt-1 hidden text-[0.64rem] text-ember sm:block">{q.tagline}</p>
              </div>
            ))}
          </div>

          {/* the small print, once the range is the end of the page */}
          {RANGE_IS_LAST && (
            <p className="label pointer-events-none absolute right-5 bottom-8 rounded-full bg-space/85 px-3 py-1.5 text-[0.64rem] text-dust sm:right-8 sm:bottom-6 wide:bottom-8">
              © 2026 Cosmos · <span className="hidden sm:inline">For adults </span>18+
            </p>
          )}
          {/* switch between the three (Digital Experiences' glass pill nav) */}
          <div className="ch-in liquid-glass mt-4 flex w-max max-w-full gap-1 self-start overflow-x-auto rounded-full p-1 [scrollbar-width:none] wide:absolute wide:bottom-8 wide:left-1/2 wide:mt-0 wide:-translate-x-1/2">
            {products.map((q, i) => (
              <button
                key={q.slug}
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === active}
                className={`label min-h-11 whitespace-nowrap rounded-full px-[7px] text-[0.64rem] tracking-[0.02em] transition-colors sm:px-5 sm:text-[0.74rem] sm:tracking-[0.1em] ${i === active ? "bg-star text-space" : "text-star/80 hover:bg-star/10 hover:text-star"}`}
              >
                {q.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => goTo(products.length)}
              aria-current={all}
              className={`label min-h-11 whitespace-nowrap rounded-full px-[7px] text-[0.64rem] tracking-[0.02em] transition-colors sm:px-5 sm:text-[0.74rem] sm:tracking-[0.1em] ${all ? "bg-star text-space" : "text-star/80 hover:bg-star/10 hover:text-star"}`}
            >
              All
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

const STANDARDS = [
  { k: "01", name: "Sourcing", note: "Sativa leaf only, from licensed growers. No flower or resin." },
  { k: "02", name: "Extraction", note: "A clean extraction, measured into every gummy." },
  { k: "03", name: "Third-party testing", note: "Every batch checked by an independent lab before release." },
  { k: "04", name: "Dosing", note: "The same measured amount in every gummy, clearly labelled." },
  { k: "05", name: "Licensing", note: "Made under an AYUSH licence. Number published at launch." },
];
// what every batch is checked for (no results: those come with the first batch's certificate). Each is a
// label docked on the scan frame around the specimen leaf, with a thin leader line to a point on the leaf
// (positions in % of the frame: the label's corner, then the point it marks).
const HOTSPOTS = [
  { corner: "tl", px: 34, py: 30, name: "Sourcing", value: "Sativa leaf only" },
  { corner: "tr", px: 60, py: 20, name: "Potency", value: "Tested each batch" },
  { corner: "bl", px: 31, py: 63, name: "Heavy metals", value: "Screened" },
  { corner: "br", px: 67, py: 68, name: "Microbial safety", value: "Screened" },
] as const;
const READOUT = ["Batch check · specimen 01", "Cannabis sativa · leaf"];
const STEPS_LINE = ["Harvest", "Extract", "Test", "Release"];
const HEADLINE = "Lab-tested, batch by batch.".split(" ");

/**
 * 4. Science and standards, laid out like Mossline's field station: the glass leaf from the hero is the
 * specimen in the middle (drawn by the shared scene) with gold hotspots popping up on it; the heading writes in
 * word by word; a glass card counts the checks every batch passes and draws the leaf-to-pouch line; the five
 * standards sit in a glass list on the right whose rows open on hover or tap. Portrait screens keep the leaf on
 * top and stack the heading and the list below it.
 */
export function Science() {
  const ref = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  useChapter(ref, setP, true);
  const [spot, setSpot] = useState<number | null>(null);
  const [row, setRow] = useState<number | null>(null);
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const checks = Math.round(3 * seg(p, 0.12, 0.4));
  const line = ease(seg(p, 0.12, 0.45));
  return (
    <section ref={ref} id="science" data-stage="3" className="relative z-10 -mt-[100svh] h-[240vh]">
      <div className="ch-out sticky top-0 h-svh overflow-hidden">
        {/* the scan frame around the specimen leaf (DotDNA's recognition frame): rounded brackets, a bar of light
            sweeping up and down it, the four checks docked above and below with leader lines to the leaf, and a
            readout typing itself underneath. Landscape screens; the leaf sits in the middle of the screen there. */}
        <div
          className="pointer-events-none absolute top-[52%] left-1/2 hidden h-[46vh] w-[40vh] -translate-x-1/2 -translate-y-1/2 wide:block"
          style={{ opacity: ease(seg(p, 0.02, 0.12)) }}
        >
          <Brackets />
          <span className="scan-bar absolute inset-x-[6%] h-px bg-flare-soft shadow-[0_0_14px_3px_rgb(243_217_168/0.55)]" aria-hidden />
          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {HOTSPOTS.map((h, i) => {
              const k = ease(seg(p, 0.08 + i * 0.05, 0.18 + i * 0.05));
              const x0 = h.corner.endsWith("l") ? 0 : 100;
              const y0 = h.corner.startsWith("t") ? 0 : 100;
              return (
                <line
                  key={h.name}
                  x1={x0}
                  y1={y0}
                  x2={x0 + (h.px - x0) * k}
                  y2={y0 + (h.py - y0) * k}
                  stroke={spot === i ? "var(--color-flare)" : "rgb(243 217 168 / 0.55)"}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>
          {HOTSPOTS.map((h, i) => {
            const k = ease(seg(p, 0.08 + i * 0.05, 0.18 + i * 0.05));
            const on = spot === i;
            const top = h.corner.startsWith("t");
            const left = h.corner.endsWith("l");
            return (
              <div key={h.name}>
                {/* the point on the leaf */}
                <span
                  className="hot-ping absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-flare"
                  style={{ left: `${h.px}%`, top: `${h.py}%`, opacity: k > 0.98 ? 1 : 0, transition: "opacity .3s" }}
                />
                {/* and its label, docked on the frame's corner */}
                <button
                  type="button"
                  onClick={() => setSpot(on ? null : i)}
                  onMouseEnter={() => setSpot(i)}
                  onMouseLeave={() => setSpot(null)}
                  aria-expanded={on}
                  className={`liquid-glass-strong label pointer-events-auto absolute rounded-md px-2.5 py-1.5 text-[0.58rem] whitespace-nowrap text-star transition-colors ${on ? "text-ember" : ""}`}
                  style={{
                    [top ? "bottom" : "top"]: "calc(100% + 10px)",
                    [left ? "left" : "right"]: "-6px",
                    textAlign: left ? "left" : "right",
                    opacity: clamp01(k * 1.4),
                    transform: `translateY(${(1 - k) * (top ? 10 : -10)}px)`,
                  }}
                >
                  <span className="mr-1.5 text-star/45">[ {i + 1}.0 ]</span>
                  {h.name}
                  <em className={`block overflow-hidden not-italic text-ember transition-[max-height,margin] duration-500 ${on ? "mt-1 max-h-5" : "max-h-0"}`}>{h.value}</em>
                </button>
              </div>
            );
          })}
          {/* the readout types itself in as the scan runs (no dates or results: the first batch's certificate has those) */}
          <div className="label absolute top-[calc(100%+64px)] left-1/2 w-max -translate-x-1/2 text-center text-[0.55rem] leading-relaxed text-star/60">
            {READOUT.map((l, i) => {
              const n = Math.round(l.length * seg(p, 0.1 + i * 0.1, 0.22 + i * 0.1));
              return (
                <p key={l} className={i === 1 ? "text-ember-soft" : ""}>
                  {l.slice(0, n)}
                  <span className={n > 0 && n < l.length ? "opacity-100" : "opacity-0"}>▍</span>
                </p>
              );
            })}
          </div>
        </div>

        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-20 sm:px-8 wide:grid wide:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,1fr)] wide:items-center wide:gap-10 wide:pb-0">
          {/* left: the heading, and the checks card */}
          <div>
            <p className="ch-in label inline-flex rounded bg-flare px-2 py-1 text-[0.58rem] text-space">✕ Lab standards</p>
            <h2 className="ch-in display mt-4 text-4xl leading-[1.05] sm:text-5xl xl:text-6xl">
              {HEADLINE.map((w, i) => {
                const k = clamp01(seg(p, 0.0, 0.16) * 2.2 - (i / HEADLINE.length) * 1.2);
                return (
                  <span key={i} className="inline-block" style={{ opacity: 0.12 + 0.88 * k, filter: `blur(${(1 - k) * 6}px)` }}>
                    {w}&nbsp;
                  </span>
                );
              })}
            </h2>
            <div
              className="liquid-glass-strong mt-8 hidden w-72 rounded-2xl p-5 wide:block"
              style={{ opacity: ease(seg(p, 0.08, 0.2)), transform: `translateY(${(1 - ease(seg(p, 0.08, 0.2))) * 40}px)` }}
            >
              <p className="text-[0.95rem] font-medium">Every batch, before release</p>
              <p className="label mt-1 text-[0.55rem] text-star/60">Leaf to pouch</p>
              <p className="display mt-3 flex items-baseline gap-2 text-5xl leading-none tabular-nums">
                {checks}
                <span className="label text-[0.58rem] text-ember">independent checks</span>
              </p>
              <svg viewBox="0 0 220 44" className="mt-4 w-full" aria-hidden>
                <line x1="10" y1="22" x2="210" y2="22" stroke="rgb(245 245 240 / 0.18)" strokeWidth="1.4" />
                <line x1="10" y1="22" x2="210" y2="22" stroke="var(--color-flare)" strokeWidth="1.8" strokeDasharray="200" strokeDashoffset={200 * (1 - line)} />
                {STEPS_LINE.map((_, i) => {
                  const x = 10 + (200 / 3) * i;
                  const lit = line >= i / 3 - 0.001;
                  return <circle key={i} cx={x} cy="22" r={lit ? 4.2 : 3} fill={lit ? "var(--color-flare)" : "rgb(245 245 240 / 0.35)"} />;
                })}
              </svg>
              <p className="label mt-1 flex justify-between text-[0.5rem] text-star/60">
                {STEPS_LINE.map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </p>
            </div>
          </div>

          {/* the specimen leaf floats here, in the shared scene */}
          <div className="hidden wide:block" aria-hidden />

          {/* right: the five standards in a glass list; a row opens on hover or tap */}
          <div>
            <ol className="ch-in liquid-glass mt-5 rounded-2xl px-4 py-1 wide:mt-0">
              {STANDARDS.map((t, i) => {
                const k = ease(seg(p, 0.1 + i * 0.03, 0.2 + i * 0.03));
                const open = row === i;
                return (
                  <li key={t.k} className="border-b border-white/10 last:border-b-0" style={{ opacity: 0.25 + 0.75 * k, transform: `translateX(${(1 - k) * 30}px)` }}>
                    <button
                      type="button"
                      onClick={() => setRow(open ? null : i)}
                      onMouseEnter={() => setRow(i)}
                      onMouseLeave={() => setRow(null)}
                      aria-expanded={open}
                      className={`group grid w-full grid-cols-[28px_1fr_16px] items-baseline gap-2 py-2.5 text-left transition-[padding,color] duration-300 sm:py-3 ${open ? "pl-1.5 text-ember" : "text-star"}`}
                    >
                      <span className="label text-[0.6rem] text-star/55">{t.k}</span>
                      <span>
                        <span className="label block text-[0.62rem] sm:text-[0.66rem]">{t.name}</span>
                        <span className={`block overflow-hidden text-[0.8rem] leading-snug text-star/70 transition-[max-height,margin] duration-500 ${open ? "mt-1.5 max-h-16" : "max-h-0"}`}>{t.note}</span>
                      </span>
                      <span className={`transition-transform duration-300 ${open ? "translate-x-1" : ""}`} aria-hidden>
                        →
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="ch-in mt-4 text-sm text-star/70">
              Lab reports for every batch are published with the first shipment.{" "}
              <a href="#launch" className="text-star underline decoration-ember underline-offset-4">
                Get notified
              </a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** a figure counting up from 0 once `on` turns true (the bento grid reaching the middle of the screen) */
function Count({ to, unit, on }: { to: number; unit: string; on: boolean }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!on) return;
    const o = { v: 0 };
    const tw = gsap.to(o, { v: to, duration: 1.8, ease: "power3.out", onUpdate: () => setV(Math.round(o.v)) });
    return () => {
      tw.kill();
    };
  }, [to, on]);
  return (
    <span className="tabular-nums">
      {v}
      {unit && <span className="ml-1 text-[0.45em] text-star/70">{unit}</span>}
    </span>
  );
}

/** a bento card's small index tag and the cone of light falling into it from the top edge (DotDNA) */
function CardChrome({ k, glow = "rgb(243 217 168 / 0.35)" }: { k: number; glow?: string }) {
  return (
    <>
      <span
        className="pointer-events-none absolute -top-10 left-1/2 h-32 w-56 -translate-x-1/2"
        style={{ background: `radial-gradient(ellipse 50% 55% at 50% 0%, ${glow}, transparent 72%)` }}
        aria-hidden
      />
      <span className="label absolute top-4 right-4 text-[0.5rem] text-star/45">[ {k}.0 ]</span>
    </>
  );
}

/** 5 mg: a fine measuring rule, 0 to 10 mg, with a marker gliding to 5 under a cone of light */
function DoseRule({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 240 70" className="w-full max-w-[19rem] overflow-visible" aria-hidden>
      {Array.from({ length: 41 }, (_, i) => {
        const x = 10 + i * 5.5;
        const major = i % 10 === 0;
        const mid = i % 5 === 0;
        return <line key={i} x1={x} x2={x} y1={46} y2={major ? 30 : mid ? 36 : 40} stroke={`rgb(245 245 240 / ${major ? 0.6 : 0.28})`} strokeWidth={major ? 1.2 : 0.8} />;
      })}
      {[0, 5, 10].map((n) => (
        <text key={n} x={10 + n * 22} y={62} textAnchor="middle" fill="rgb(245 245 240 / 0.5)" fontSize={7} letterSpacing="0.2em">
          {n} MG
        </text>
      ))}
      <g className="transition-transform duration-[1600ms] ease-cosmic" style={{ transform: `translateX(${on ? 110 : 0}px)` }}>
        <path d="M10 26 L-6 -6 L26 -6 Z" fill="url(#dose-cone)" opacity={0.7} />
        <line x1={10} x2={10} y1={22} y2={50} stroke="var(--color-flare)" strokeWidth={2} />
        <circle cx={10} cy={22} r={3.4} fill="var(--color-flare)" style={{ filter: "drop-shadow(0 0 6px rgb(232 184 109))" }} />
      </g>
      <defs>
        <linearGradient id="dose-cone" x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor="#f3d9a8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#f3d9a8" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** 30 gummies: a pouch's worth, lighting up one by one in the three formulas' colours */
function GummyGrid({ on }: { on: boolean }) {
  return (
    <div className="grid grid-cols-6 gap-1.5 sm:gap-2" aria-hidden>
      {Array.from({ length: 30 }, (_, i) => {
        const c = products[i % 3];
        return (
          <span
            key={i}
            className="aspect-square w-3 rounded-[4px] transition-[background-color,box-shadow,transform] duration-500 sm:w-4"
            style={{
              background: on ? c.color : "rgb(245 245 240 / 0.08)",
              boxShadow: on ? `0 0 10px ${c.glow}88, inset 0 1px 1px rgb(255 255 255 / 0.35)` : "none",
              transform: on ? "none" : "scale(0.7)",
              transitionDelay: `${on ? 200 + i * 45 : 0}ms`,
            }}
          />
        );
      })}
    </div>
  );
}

/** 3 formulas: three orbs in their colours, circling a tilted ring of light */
function FormulaOrbit() {
  const ring = "M10 40 A50 16 0 1 0 110 40 A50 16 0 1 0 10 40";
  return (
    <svg viewBox="0 0 120 80" className="h-full max-h-24 w-auto max-w-full overflow-visible" aria-hidden>
      <path d={ring} fill="none" stroke="rgb(243 217 168 / 0.35)" strokeWidth={0.8} />
      <ellipse cx={60} cy={40} rx={50} ry={16} fill="none" stroke="rgb(243 217 168 / 0.12)" strokeWidth={6} />
      <circle cx={60} cy={40} r={9} fill="url(#orbit-core)" />
      {products.map((pr, i) => (
        <circle key={pr.slug} r={5.5} fill={pr.color} style={{ filter: `drop-shadow(0 0 5px ${pr.glow})` }}>
          <animateMotion dur="9s" repeatCount="indefinite" begin={`${-i * 3}s`} path={ring} />
        </circle>
      ))}
      <defs>
        <radialGradient id="orbit-core">
          <stop offset="0" stopColor="#fff8e8" />
          <stop offset="0.5" stopColor="#e8b86d" stopOpacity="0.6" />
          <stop offset="1" stopColor="#e8b86d" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/** 100%: a ring that draws itself full, with a scan arc turning around it */
function TestedRing({ on }: { on: boolean }) {
  const C = 2 * Math.PI * 34;
  return (
    <svg viewBox="0 0 100 100" className="h-full max-h-24 w-auto overflow-visible wide:max-h-36" aria-hidden>
      <circle cx={50} cy={50} r={34} fill="none" stroke="rgb(245 245 240 / 0.1)" strokeWidth={5} />
      <circle
        cx={50}
        cy={50}
        r={34}
        fill="none"
        stroke="var(--color-flare)"
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={C}
        strokeDashoffset={on ? 0 : C}
        transform="rotate(-90 50 50)"
        style={{ transition: "stroke-dashoffset 1.8s cubic-bezier(0.22, 1, 0.36, 1)", filter: "drop-shadow(0 0 6px rgb(232 184 109 / 0.7))" }}
      />
      <g className="ring-spin">
        <path d="M50 6 A44 44 0 0 1 88 28" fill="none" stroke="rgb(243 217 168 / 0.7)" strokeWidth={1} strokeLinecap="round" />
        <circle cx={88} cy={28} r={1.8} fill="#f3d9a8" />
      </g>
      <circle cx={50} cy={50} r={44} fill="none" stroke="rgb(243 217 168 / 0.15)" strokeWidth={0.6} strokeDasharray="1.5 3" />
    </svg>
  );
}

/**
 * 5. Numbers, as DotDNA's bento: a centred heading over a grid of liquid-glass cards that rise in one after
 * another, each with its index, a cone of light and a small live drawing of what the figure means, while the
 * scene's seeds drift behind. The figures count up once the grid is in the middle of the screen.
 */
export function Numbers() {
  const ref = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useChapter(ref, undefined, true);
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setOn(true);
    }, { rootMargin: "-30% 0px -30% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const card = "ch-in liquid-glass relative flex overflow-hidden rounded-[22px] p-4 sm:p-6";
  const figure = "display text-5xl leading-none [text-shadow:0_2px_30px_rgb(5_8_22/0.6)] sm:text-6xl xl:text-7xl";
  const label = "label mt-2 text-[0.55rem] leading-relaxed text-star/75 sm:mt-3 sm:text-[0.62rem]";
  return (
    <section ref={ref} id="numbers" data-stage="4" className="relative z-10 -mt-[100svh] h-[200vh]">
      <div className="ch-out sticky top-0 flex h-svh flex-col justify-center px-5 pt-16 sm:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <div className="text-center">
            <p className="ch-in label text-ember">Cosmos in numbers</p>
            <h2 className="ch-in display mx-auto mt-3 max-w-2xl text-4xl text-balance sm:text-5xl">Small, steady and measured.</h2>
          </div>
          <div ref={grid} className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 wide:grid-cols-3 wide:[grid-auto-rows:minmax(0,min(27vh,250px))]">
            {/* 5 mg: wide */}
            <div className={`${card} flex-col justify-between gap-3 wide:col-span-2 wide:flex-row wide:items-end wide:gap-4`}>
              <CardChrome k={1} />
              <div className="relative">
                <p className={figure}>
                  <Count to={5} unit="mg" on={on} />
                </p>
                <p className={label}>Leaf extract in every gummy</p>
              </div>
              <div className="relative w-full self-center wide:w-auto wide:self-end wide:pb-2">
                <DoseRule on={on} />
              </div>
            </div>
            {/* 30: tall */}
            <div className={`${card} flex-col justify-between gap-4 wide:row-span-2`}>
              <CardChrome k={2} glow="rgb(183 156 255 / 0.3)" />
              <div className="relative grid flex-1 place-items-center pt-4">
                <GummyGrid on={on} />
              </div>
              <div className="relative">
                <p className={figure}>
                  <Count to={30} unit="" on={on} />
                </p>
                <p className={label}>Gummies in every pouch</p>
              </div>
            </div>
            {/* 3 formulas */}
            <div className={`${card} flex-col justify-between gap-3`}>
              <CardChrome k={3} glow="rgb(127 230 218 / 0.25)" />
              <div className="relative grid min-h-0 flex-1 place-items-center pt-3">
                <FormulaOrbit />
              </div>
              <div className="relative">
                <p className={figure}>
                  <Count to={3} unit="" on={on} />
                </p>
                <p className={label}>Formulas at launch, one need each</p>
              </div>
            </div>
            {/* 100% */}
            <div className={`${card} flex-col justify-between gap-3 wide:flex-row wide:items-end`}>
              <CardChrome k={4} />
              <div className="relative">
                <p className={figure}>
                  <Count to={100} unit="%" on={on} />
                </p>
                <p className={label}>Batches tested by an independent lab</p>
              </div>
              <div className="relative order-first grid min-h-0 flex-1 place-items-center pt-3 wide:order-last wide:flex wide:h-full wide:flex-none wide:items-center wide:pt-0">
                <TestedRing on={on} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { n: "01", title: "Take one gummy", body: "With or after food. Start with one, even if you have tried gummies before." },
  { n: "02", title: "Give it time", body: "It usually takes 45 to 90 minutes. Wait a full two hours before thinking about another." },
  { n: "03", title: "Note how you feel", body: "Your own notes become your dosing guide. Never drive after use." },
];
const MARKS = [
  { at: 0, label: "0 min" },
  { at: 45, label: "45 min" },
  { at: 90, label: "90 min" },
  { at: 120, label: "2 hours" },
];

/**
 * 6. How to take it: "Start low, go slow" in three steps on the left, and on the right a fern frond that
 * unfurls as you scroll through them (the "Planta" reference), from a tight fiddlehead to a full frond, while
 * a clock rail beside it runs from 0 minutes to 2 hours. The patience the steps ask for, shown as growth.
 * On portrait screens the fern grows above the steps.
 */
export function Dosing() {
  const ref = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  useChapter(ref, setP, true);
  const at = Math.min(2, Math.floor(p * 1.1 * 3));
  const grow = seg(p, 0.02, 0.86);
  const mins = Math.round(120 * grow);
  return (
    <section ref={ref} id="dosing" data-stage="5" className="relative z-10 -mt-[100svh] h-[300vh]">
      <div className="ch-out sticky top-0 h-svh overflow-hidden">
        <div className="relative mx-auto grid h-full max-w-6xl grid-rows-[minmax(0,1fr)_auto] px-5 pt-20 pb-20 sm:px-8 wide:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] wide:grid-rows-1 wide:items-center wide:gap-10 wide:pt-0 wide:pb-0">
          {/* the steps */}
          <div className="order-2 wide:order-1">
            <p className="ch-in label text-ember">How to take it</p>
            <h2 className="ch-in display mt-3 text-4xl sm:mt-4 sm:text-6xl">Start low, go slow.</h2>
            <ol className="ch-in mt-6 max-w-md space-y-4 sm:mt-8 sm:space-y-5">
              {STEPS.map((st, i) => (
                <li key={st.n} className="border-l-2 pl-5 transition-[opacity,border-color] duration-500" style={{ opacity: i === at ? 1 : 0.55, borderColor: i === at ? "var(--color-flare)" : "rgb(245 245 240 / 0.15)" }}>
                  <p className="label text-ember">{st.n}</p>
                  <p className="display mt-1 text-xl sm:text-2xl">{st.title}</p>
                  <p className={`mt-1 text-sm leading-relaxed text-star/75 ${i === at ? "block" : "hidden sm:block"}`}>{st.body}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* the fern, with the clock rail beside it */}
          <div className="ch-in relative order-1 h-full min-h-0 wide:order-2 wide:h-[82vh]">
            {/* the glow it grows in: dark at first, a soft green light as it opens */}
            <div
              className="pointer-events-none absolute inset-x-[10%] bottom-0 h-[85%] rounded-full blur-3xl"
              style={{ opacity: 0.15 + 0.55 * grow, background: "radial-gradient(ellipse 50% 55% at 50% 70%, rgb(90 150 70 / 0.45), rgb(40 80 40 / 0.15) 55%, transparent 75%)" }}
              aria-hidden
            />
            <Fern grow={grow} className="absolute inset-0 h-full w-full" />
            {/* the clock rail: 0 minutes at the foot to 2 hours at the top, a light climbing it with the fern */}
            <div className="absolute top-[8%] right-0 bottom-[3%] w-24 sm:w-28" aria-hidden>
              <span className="absolute top-0 right-3 bottom-0 w-px bg-star/15" />
              <span className="absolute right-3 bottom-0 w-px bg-flare/70 shadow-[0_0_8px_rgb(232_184_109/0.7)]" style={{ height: `${grow * 100}%` }} />
              {MARKS.map((m) => {
                const reached = mins >= m.at;
                return (
                  <span key={m.at} className="absolute right-0 flex translate-y-1/2 items-center gap-2" style={{ bottom: `${(m.at / 120) * 100}%` }}>
                    <span className={`label text-[0.5rem] transition-colors duration-500 sm:text-[0.55rem] ${reached ? "text-ember-soft" : "text-star/35"}`}>{m.label}</span>
                    <span className={`h-[7px] w-[7px] rounded-full border transition-colors duration-500 ${reached ? "border-flare bg-flare" : "border-star/40 bg-space"}`} />
                  </span>
                );
              })}
              <span
                className="absolute right-3 h-2.5 w-2.5 translate-x-1/2 translate-y-1/2 rounded-full bg-flare-soft shadow-[0_0_12px_3px_rgb(243_217_168/0.7)]"
                style={{ bottom: `${grow * 100}%` }}
              />
            </div>
            <p className="label absolute top-0 left-0 text-[0.55rem] text-star/55 wide:top-auto wide:bottom-0">
              [ {String(mins).padStart(3, "0")} min ]
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
