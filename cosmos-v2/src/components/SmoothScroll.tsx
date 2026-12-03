"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** Lenis smooth scrolling, driven by GSAP's ticker so ScrollTrigger stays in step. Off for reduced motion. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.09 });
    lenis.on("scroll", ScrollTrigger.update);
    // dev only: lets checks jump straight to a scroll position
    if (process.env.NODE_ENV !== "production") (window as unknown as { __lenis: Lenis }).__lenis = lenis;
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // anchor links glide
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href")!.slice(1);
      const el = id ? document.getElementById(id) : null;
      if (!el && id !== "top") return;
      e.preventDefault();
      lenis.scrollTo(el ?? 0, { duration: 1.6 });
    };
    document.addEventListener("click", onClick);
    // other parts of the page ask for a glide to a scroll position (the range's product switcher)
    const onGlide = (e: Event) => lenis.scrollTo((e as CustomEvent<number>).detail, { duration: 1.4 });
    window.addEventListener("cosmos:scrollto", onGlide);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("cosmos:scrollto", onGlide);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
  return null;
}
