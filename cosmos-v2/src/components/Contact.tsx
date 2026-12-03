"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

/**
 * 3. Contact, after the manifesto (the user's motionsites prompt, 2 Dec 2026): a white page with a glossy figure
 * on the right that turns its head as you move the mouse across the screen (it plays by itself on phones and
 * tablets), a typed headline, and pills to say what you would like to talk about. The glass leaf from the
 * manifesto flies down into the figure and stays held against its chest: the figure's place in the frame is
 * marked by [data-hold], which the scene (Stage.tsx) follows.
 *
 * Kept from the prompt: its layout, the scrubbed video, the typewriter, the pills and the banner. Changed for
 * Cosmos: the site's own header and fonts in place of the prompt's navbar and Inter, the prompt's greens turned to
 * the site's black, white and orange, and the pills' words. The video is the prompt's own, served from its host.
 */
const VIDEO = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260601_110537_3a579fa0-7bbc-4d94-9d25-0e816c7840f5.mp4";
const FRAME = { w: 3840, h: 2160 };
// where the leaf rests in the video's frame (share of its width and height): in front of the figure's chest,
// as if held there; h is the leaf's height as a share of the frame's
const HOLD = { u: 0.655, v: 0.78, h: 0.34 };
const SERVICES = ["The range", "Stocking Cosmos", "Press", "Something else"];
const HEADLINE = "we’d love to\nhear from you!";

/** types `text` out a letter at a time once `go` is true; the whole line at once for reduced motion */
function useTypewriter(text: string, speed = 38, startDelay = 600, go = true) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!go || reduced) return;
    let iv = 0;
    const to = window.setTimeout(() => {
      iv = window.setInterval(() => {
        setN((k) => {
          if (k >= text.length) {
            window.clearInterval(iv);
            return k;
          }
          return k + 1;
        });
      }, speed);
    }, startDelay);
    return () => {
      window.clearTimeout(to);
      window.clearInterval(iv);
    };
  }, [text, speed, startDelay, go, reduced]);
  const shown = reduced ? text.length : n;
  return { displayed: text.slice(0, shown), done: shown >= text.length };
}

export function Contact() {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const hold = useRef<HTMLElement>(null);
  const inView = useRef(false);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [services, setServices] = useState<string[]>([]);
  const { displayed, done } = useTypewriter(HEADLINE, 38, 600, seen);

  // the 3.7 MB video only loads once the section is close, so it never slows the hero; the headline types once
  // the section is properly in view
  useEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "150% 0px" });
    const io2 = new IntersectionObserver(
      ([e]) => {
        inView.current = e.isIntersecting;
        if (e.isIntersecting) setSeen(true);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    io2.observe(el);
    return () => {
      io.disconnect();
      io2.disconnect();
    };
  }, []);

  // [data-hold] sits on the figure's chest wherever the video is drawn: the video covers its box, anchored right
  // (and bottom on wide screens), so the frame's point (u, v) lands at its offset plus u, v of the drawn size
  useEffect(() => {
    const b = box.current;
    const h = hold.current;
    if (!b || !h) return;
    const place = () => {
      const w = b.clientWidth;
      const ht = b.clientHeight;
      const k = Math.max(w / FRAME.w, ht / FRAME.h);
      const dw = FRAME.w * k;
      const dh = FRAME.h * k;
      const ox = w - dw;
      const oy = (ht - dh) * (window.innerWidth >= 1024 ? 1 : 0.5);
      h.style.left = `${ox + HOLD.u * dw}px`;
      h.style.top = `${oy + HOLD.v * dh}px`;
      h.style.height = `${HOLD.h * dh}px`;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(b);
    return () => ro.disconnect();
  }, []);

  // wide screens: moving the mouse across the screen scrubs the video (a full sweep is 0.8 of its length)
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let prev: number | null = null;
    let target = 0;
    let seeking = false;
    let pending = false;
    const seek = () => {
      seeking = true;
      v.currentTime = target;
    };
    const onMove = (e: MouseEvent) => {
      const x = e.clientX;
      if (window.innerWidth < 1024 || !inView.current || !v.duration || prev === null) {
        prev = x;
        return;
      }
      const delta = x - prev;
      prev = x;
      target = Math.min(v.duration, Math.max(0, target + (delta / window.innerWidth) * 0.8 * v.duration));
      // one seek at a time: the next goes out when this one lands, so it follows the mouse frame to frame
      if (seeking) pending = true;
      else seek();
    };
    const onSeeked = () => {
      seeking = false;
      if (pending) {
        pending = false;
        seek();
      }
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    v.addEventListener("seeked", onSeeked);
    return () => {
      window.removeEventListener("mousemove", onMove);
      v.removeEventListener("seeked", onSeeked);
    };
  }, []);

  // phones and tablets: no scrubbing, it plays by itself once the video itself is well in view (there it comes
  // after the words), from the start each time it comes back into view
  useEffect(() => {
    const v = video.current;
    const b = box.current;
    if (!v || !b || !near) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || window.innerWidth >= 1024) return;
        v.autoplay = true;
        if (v.ended) v.currentTime = 0;
        void v.play().catch(() => {});
      },
      { threshold: 0.6 },
    );
    io.observe(b);
    return () => io.disconnect();
  }, [near]);

  const toggle = (s: string) => setServices((xs) => (xs.includes(s) ? xs.filter((x) => x !== s) : [...xs, s]));
  const subject = `Cosmos: ${services.join(", ")}`;

  return (
    <section
      id="contact"
      data-light
      aria-labelledby="contact-h"
      className="relative flex flex-col overflow-x-hidden pb-24 text-neutral-900 lg:pb-0 antialiased selection:bg-ember/25 selection:text-black lg:block lg:min-h-screen"
    >
      {/* the white page, under the scene's canvas so the leaf shows in front of it */}
      <div className="absolute inset-0 z-[1] bg-white" aria-hidden />
      <div
        ref={box}
        className="pointer-events-none relative z-[2] order-last aspect-square w-full overflow-hidden bg-neutral-50 md:aspect-video lg:absolute lg:inset-0 lg:order-none lg:aspect-auto lg:h-full lg:bg-transparent"
        aria-hidden
      >
        <video
          ref={video}
          src={near ? VIDEO : undefined}
          muted
          playsInline
          preload="auto"
          className="h-full w-full object-cover object-right lg:object-right-bottom"
        />
        <i ref={hold} data-hold className="absolute w-0" />
      </div>

      <div className="relative z-10 order-first flex w-full flex-col pb-8 lg:order-none lg:min-h-screen lg:pb-0">
        <div id="spade-hero" className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-6 pt-28 pb-12 lg:py-12">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={seen ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.6 }}>
            <h2
              id="contact-h"
              aria-label={HEADLINE.replace("\n", " ")}
              className="mb-8 w-full text-5xl leading-[1.08] font-normal tracking-tight whitespace-pre-wrap text-black select-none md:text-6xl lg:text-[76px]"
            >
              <span aria-hidden>
                {displayed}
                {!done && <span className="animate-blink ml-[2px] inline-block h-[1.1em] w-[2px] bg-black align-middle" />}
              </span>
            </h2>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={seen ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.6, delay: 0.1 }}>
            <p className="mb-14 max-w-2xl text-lg leading-relaxed font-normal text-neutral-600 md:text-xl">
              Whether you have questions, feedback, <br className="hidden sm:block" />
              drop us a message and we&rsquo;ll get back to you as soon as possible.
            </p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={seen ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.6, delay: 0.2 }} className="max-w-2xl">
            <h3 className="mb-2 text-2xl font-medium tracking-tight text-black">What would you like to talk about?</h3>
            <p className="mb-8 text-neutral-500 opacity-85">Select all that apply</p>
            <div className="flex flex-wrap gap-3" role="group" aria-label="Topics">
              {SERVICES.map((s) => {
                const on = services.includes(s);
                return (
                  <motion.button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(s)}
                    whileTap={{ scale: 0.96 }}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-[15px] transition-colors ${
                      on ? "transform bg-[#0b0b0b] text-white shadow-md shadow-black/10" : "border border-neutral-200 bg-white text-[#0b0b0b] hover:bg-neutral-100"
                    }`}
                  >
                    <AnimatePresence initial={false}>
                      {on && (
                        <motion.svg
                          key="check"
                          viewBox="0 0 24 24"
                          className="h-4 w-4 fill-none stroke-ember"
                          strokeWidth={2.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ opacity: 0, scale: 0.4, y: -6, width: 0 }}
                          animate={{ opacity: 1, scale: 1, y: 0, width: 16 }}
                          exit={{ opacity: 0, scale: 0.4, width: 0 }}
                          transition={{ type: "spring", stiffness: 300, damping: 20 }}
                          aria-hidden
                        >
                          <path d="M5 12.5 10 17 19 7" />
                        </motion.svg>
                      )}
                    </AnimatePresence>
                    {s}
                  </motion.button>
                );
              })}
            </div>

            <div className="mt-6 min-h-16" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {services.length === 0 ? (
                  <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }} className="text-xs text-neutral-900 italic">
                    Please click to select topics above.
                  </motion.p>
                ) : (
                  <motion.div
                    key="ready"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 26 }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-5 py-4">
                      <p className="text-sm text-neutral-700">
                        Ready to ask about: <b className="font-medium text-black">{services.join(", ")}</b>
                      </p>
                      {/* no Cosmos address yet: this opens a new mail with the topics as its subject */}
                      <a href={`mailto:?subject=${encodeURIComponent(subject)}`} className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold tracking-wider text-ember uppercase hover:opacity-70">
                        Let&rsquo;s go
                        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </a>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
