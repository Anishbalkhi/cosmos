"use client";

import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/data";
import { FACES } from "@/components/PackFace";
import type { PouchFace } from "../pouch/pouch";
import type { Shelf as ShelfScene } from "./shelfScene";
import { picks as picksStore, usePicks } from "@/lib/picks";
import { whenStill } from "@/lib/whenStill";
import { pngOffThread } from "@/lib/pngOffThread";

/**
 * The range, as a row of the real pouches (the user's pick from two prompts, 3 Dec 2026: "Folio Room", its books
 * made Cosmos's stand-up pouches; the orbit layout dropped the same day at the user's ask). Drag one and throw it,
 * click one to open it beside its details, or filter gummies from bites. The scene is in shelfScene.ts; this is its
 * words and buttons.
 */
export function Shelf({ items, faces }: { items: Product[]; faces: PouchFace[] | null }) {
  const host = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const scene = useRef<ShelfScene | null>(null);
  // a pick opened from the header before the scene was up: opened as soon as it is
  const pending = useRef<number | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [turned, setTurned] = useState(false);
  // the saved picks live in a shared store: their pill is in the header
  const picks = usePicks((s) => s.picks);
  const [toast, setToast] = useState<{ msg: string; k: number } | null>(null);
  const [mini, setMini] = useState(0);
  const [seen, setSeen] = useState(false);

  // the headline rises in the first time the section comes into view
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => picksStore.load(), []);
  const savePicks = picksStore.save;

  // the toast leaves on its own
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(id);
  }, [toast]);

  // the little pouch in the headline turns to the next face every 2.6 s
  // (the same PNGs as before, encoded on a background thread (see pngOffThread): toBlob copied each canvas's pixels on
  // the page's own thread, and all five at once held a scroll for 0.1 s. They are also made one at a time, each in a
  // still, idle moment (perf audit, 3 and 4 Dec 2026). The header's picks keep using them.)
  const [thumbs, setThumbs] = useState<string[]>([]);
  useEffect(() => {
    if (!faces) return;
    let alive = true;
    const made: string[] = [];
    const idle = () =>
      new Promise<void>((res) =>
        "requestIdleCallback" in window ? requestIdleCallback(() => res(), { timeout: 1000 }) : setTimeout(res, 50),
      );
    const one = async (c: HTMLCanvasElement) => {
      const b = await pngOffThread(c);
      const u = b ? URL.createObjectURL(b) : c.toDataURL("image/png");
      if (b) made.push(u);
      return u;
    };
    void (async () => {
      const us: string[] = [];
      for (const f of faces) {
        // (half a second without a scroll: a copy landing just as a scroll starts would still be felt)
        await whenStill(4000, 500);
        await idle();
        if (!alive) return;
        us.push(await one(f.canvas));
      }
      if (alive) setThumbs(us);
    })();
    return () => {
      alive = false;
      // (only when the faces are drawn again: the header's list may still be showing these)
      setTimeout(() => made.forEach((u) => URL.revokeObjectURL(u)), 4000);
    };
  }, [faces]);
  useEffect(() => {
    if (!faces) return;
    const id = setInterval(() => setMini((m) => m + 1), 2600);
    return () => clearInterval(id);
  }, [faces]);

  // the scene, once the pack faces are drawn
  useEffect(() => {
    if (!faces || !host.current || !cv.current) return;
    let alive = true;
    let made: ShelfScene | null = null;
    // (built in a still moment, unless the shelf is already on screen: see whenStill)
    const onScreen = () => {
      const r = host.current?.getBoundingClientRect();
      return !!r && r.bottom > 0 && r.top < innerHeight;
    };
    const waitStill = onScreen() ? Promise.resolve() : whenStill();
    void Promise.all([import("./shelfScene"), waitStill]).then(([{ createShelf }]) => {
      if (!alive || !host.current || !cv.current) return;
      try {
        made = createShelf(
          host.current,
          cv.current,
          items.map((p, i) => ({ face: faces[i], kind: p.kind, name: p.name })),
          {
            hover(i, x, y) {
              const t = tip.current;
              if (!t) return;
              if (i === null) {
                t.style.opacity = "0";
                return;
              }
              t.textContent = `${items[i].name} · ${items[i].strength ? `Strength ${items[i].strength} of 4` : "Off the scale"}`;
              t.style.opacity = "1";
              t.style.transform = `translate3d(${x + 16}px, ${y + 18}px, 0)`;
            },
            focus(i) {
              setFocus(i);
              setTurned(false);
            },
            toast(msg) {
              setToast({ msg, k: Date.now() });
            },
          },
        );
        scene.current = made;
        if (pending.current !== null) {
          const i = pending.current;
          pending.current = null;
          setTimeout(() => scene.current?.open(i), 400);
        }
      } catch (err) {
        // no WebGL: the range's words and the stats below still stand
        console.warn("shelf scene failed", err);
      }
    });
    return () => {
      alive = false;
      made?.dispose();
      scene.current = null;
    };
  }, [faces, items]);

  // the header's list shows each pick's picture and name, and opening one glides here and opens its pouch
  useEffect(() => {
    picksStore.setInfo(Object.fromEntries(items.map((it, i) => [it.slug, { name: it.name, thumb: thumbs[i] }])));
  }, [items, thumbs]);
  useEffect(() => {
    picksStore.setOpener((slug) => {
      const i = items.findIndex((it) => it.slug === slug);
      const el = host.current;
      if (i < 0 || !el) return;
      const go = () => {
        if (scene.current) scene.current.open(i);
        else pending.current = i;
      };
      const top = el.getBoundingClientRect().top;
      if (Math.abs(top) < 4) return go();
      window.dispatchEvent(new CustomEvent("cosmos:scrollto", { detail: window.scrollY + top }));
      setTimeout(go, 1500);
    });
    return () => picksStore.setOpener(null);
  }, [items]);

  const sc = () => scene.current;
  const p = focus !== null ? items[focus] : null;
  const face = p ? FACES[p.slug] : null;
  const picked = p ? picks.includes(p.slug) : false;
  const count = (k: string) => items.filter((it) => it.kind === k).length;

  // a copy of the pack flies along an arc into the picks pill
  const addPick = () => {
    if (!p || focus === null) return;
    if (picked) {
      savePicks(picks.filter((x) => x !== p.slug));
      return;
    }
    savePicks([...picks, p.slug]);
    const from = sc()?.rectOf(focus);
    const to = document.querySelector("[data-picks-pill]")?.getBoundingClientRect();
    if (from && to && thumbs[focus] && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const img = document.createElement("img");
      img.src = thumbs[focus];
      img.alt = "";
      Object.assign(img.style, { position: "fixed", left: `${from.x}px`, top: `${from.y + (from.h - from.w) / 2}px`, width: `${from.w}px`, height: `${from.w}px`, zIndex: "80", borderRadius: "10px", pointerEvents: "none" });
      document.body.appendChild(img);
      const dx = to.left + to.width / 2 - (from.x + from.w / 2), dy = to.top + to.height / 2 - (from.y + from.h / 2);
      const a = img.animate(
        [
          { transform: "translate(0,0) rotate(0) scale(1)" },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 160}px) rotate(-120deg) scale(.45)`, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) rotate(-260deg) scale(.08)`, opacity: 0.6 },
        ],
        { duration: 900, easing: "cubic-bezier(.16,1,.3,1)" },
      );
      a.onfinish = () => {
        img.remove();
        picksStore.bump();
      };
    } else picksStore.bump();
  };

  const pickFilter = (k: string) => {
    const next = filter === k ? null : k;
    setFilter(next);
    sc()?.setFilter(next);
  };
  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div ref={host} className={`shelf${seen ? " in" : ""}${focus !== null ? " focus" : ""}`}>
      <canvas ref={cv} className="shelf-cv" aria-hidden />
      <div className="shelf-copy">
        <span className="chip">Our formulas</span>
        <h2>
          <span className="ln">
            <span>Pick your evening,</span>
          </span>
          <span className="ln">
            <span>
              then your{" "}
              <button
                type="button"
                className="mini"
                aria-label="Shuffle the range"
                onPointerDown={stop}
                onClick={() => sc()?.shuffle()}
              >
                {thumbs.length > 0 && <img key={mini} src={thumbs[mini % thumbs.length]} alt="" />}
              </button>{" "}
              formula.
            </span>
          </span>
        </h2>
        <p className="sub">Four gummies on one strength scale and a bite of dried fruit with crushed leaf, each made from the sativa leaf alone, for adults only.</p>
        <div className="acts" onPointerDown={stop}>
          <div className="chips" role="group" aria-label="Filter the range">
            {["Gummies", "Bites"].map((k) => (
              <button key={k} type="button" aria-pressed={filter === k} onClick={() => pickFilter(k)}>
                {k} <em>{count(k)}</em>
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="hint" aria-hidden>
        Click a pouch to open it · Drag to throw
      </p>

      {/* the open pouch's details */}
      <div className="panel" aria-live="polite" onPointerDown={stop}>
        {p && face && (
          <div key={p.slug}>
            <p className="kick" style={{ color: "#9fc657" }}>
              {p.kind} · {p.strength ? `Strength ${p.strength} of 4` : "Off the scale"}
            </p>
            <h3>{p.name}</h3>
            <p className="by">{p.tagline}</p>
            <dl className="meta">
              <div>
                <dt>Dose</dt>
                <dd>[XX] mg</dd>
              </div>
              <div>
                <dt>In a pouch</dt>
                <dd>[XX] ct</dd>
              </div>
              <div>
                <dt>Made from</dt>
                <dd>Sativa leaf</dd>
              </div>
            </dl>
            <p className="note">{p.description}</p>
            <p className="for">For {p.purpose.replace(/\.$/, "").toLowerCase()}</p>
            <div className="btns">
              <button
                type="button"
                className="dark"
                onClick={() => {
                  setTurned((t) => !t);
                  sc()?.turn();
                }}
              >
                {turned ? "Show the front" : "Turn it round"}
              </button>
              <button type="button" className={`line${picked ? " on" : ""}`} onClick={addPick}>
                {picked ? "In your picks ✓" : "Save to my picks"}
              </button>
            </div>
          </div>
        )}
      </div>
      <button type="button" className="close" aria-label="Close" onPointerDown={stop} onClick={() => sc()?.close()}>
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <div className="arrows" onPointerDown={stop}>
        <button type="button" aria-label="Previous formula" onClick={() => sc()?.step(-1)}>
          ←
        </button>
        <button type="button" aria-label="Next formula" onClick={() => sc()?.step(1)}>
          →
        </button>
      </div>

      <div ref={tip} className="tip" aria-hidden />
      {toast && (
        <p key={toast.k} className="toast" role="status">
          {toast.msg}
        </p>
      )}
    </div>
  );
}
