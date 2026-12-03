import type { CSSProperties, ReactNode } from "react";
import { products } from "@/lib/data";

/**
 * The pictures for The Art of Microdosing, drawn after Kiva's edibles pages (the user's references, 3 Dec 2026:
 * "What to expect from edibles", "Why choose edibles?", "The microdosing movement" and their brand-wordmark grid),
 * in Cosmos's black, white and the logo's green. One per screen:
 *   0  a still life of gummies spilling from a glass beside the idea, and the golden rule as three steps
 *   1  what to expect as three pictures: dosing (a stand of gummies, one lifted), onset (an hourglass), and how
 *      long (sun to moon); then what to do if it is too much
 *   2  the strength scale as wordmark tiles, one per formula, each on a step one higher than the last
 *   3  why a gummy as four pictures: familiar, no flame, discreet, measured
 * Kiva's THC/CBD chemistry and its effect claims are left out (Cosmos makes no effect claims; dose figures stay
 * [XX] until Cosmos confirms them). Parts build in when their screen shows (`.is-in`, set by Chapters.tsx),
 * staggered by `--i`. The shared gradients live in <EvDefs />, rendered once by Chapters.tsx.
 */
export function EduVisual({ k }: { k: number }) {
  if (k === 0) return <Intro />;
  if (k === 1) return <Expect />;
  if (k === 2) return <Scale />;
  return <Why />;
}

const st = (i: number) => ({ "--i": i }) as CSSProperties;
const MONT = { fontFamily: "var(--font-montserrat), sans-serif" } as const;
const INK = "#151515";
const PAPER = "#f3eee6";

export function EvDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        <linearGradient id="ev-or" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d4e8a6" />
          <stop offset=".45" stopColor="#9fc657" />
          <stop offset="1" stopColor="#6e9633" />
        </linearGradient>
        <linearGradient id="ev-cr" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffaf2" />
          <stop offset="1" stopColor="#e2d6c3" />
        </linearGradient>
        <linearGradient id="ev-sd" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#efd0a6" />
          <stop offset="1" stopColor="#b07a45" />
        </linearGradient>
        <radialGradient id="ev-glow">
          <stop offset="0" stopColor="#b7d67c" stopOpacity=".2" />
          <stop offset=".55" stopColor="#9fc657" stopOpacity=".05" />
          <stop offset="1" stopColor="#9fc657" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ev-marble" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#f8f5f0" />
          <stop offset="1" stopColor="#d6cdc0" />
        </radialGradient>
        <linearGradient id="ev-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#b9b0a0" />
          <stop offset=".6" stopColor="#e9e3d6" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// the logo's leaf, seven leaflets from one point, as a unit shape (base at 0,0, about 1 tall)
const LEAFLETS: [number, number][] = [
  [0, 0.64],
  [-30, 0.52],
  [30, 0.52],
  [-60, 0.4],
  [60, 0.4],
  [-94, 0.24],
  [94, 0.24],
];
function Leaf({ s, fill, op = 1 }: { s: number; fill: string; op?: number }) {
  return (
    <g transform={`scale(${s}) translate(0 .3)`} fill={fill} fillOpacity={op}>
      {LEAFLETS.map(([a, l]) => (
        <ellipse key={a} cx="0" cy={-l / 2} rx={l * 0.15} ry={l / 2} transform={`rotate(${a})`} />
      ))}
      <rect x="-.03" y="0" width=".06" height=".18" rx=".03" />
    </g>
  );
}

// a gummy: a soft square with depth (its side shows below it), a shine, and the leaf pressed into it
const TONE = {
  or: { face: "url(#ev-or)", side: "#4d6b20", mark: "#3e5719" },
  cr: { face: "url(#ev-cr)", side: "#b6a184", mark: "#9c8466" },
  sd: { face: "url(#ev-sd)", side: "#7f5226", mark: "#6f4520" },
};
type Tone = keyof typeof TONE;
function Gum({ x, y, s, r = 0, t = "or" }: { x: number; y: number; s: number; r?: number; t?: Tone }) {
  const c = TONE[t];
  const h = s / 2;
  const rx = s * 0.3;
  return (
    <g>
      <g transform={`translate(${x} ${y + s * 0.15}) rotate(${r})`}>
        <rect x={-h} y={-h} width={s} height={s} rx={rx} fill={c.side} />
      </g>
      <g transform={`translate(${x} ${y}) rotate(${r})`}>
        <rect x={-h} y={-h} width={s} height={s} rx={rx} fill={c.face} />
        {s >= 8 && <path d={`M${-h + s * 0.14} ${-h + s * 0.42}Q${-h + s * 0.12} ${-h + s * 0.12} ${-h + s * 0.42} ${-h + s * 0.13}`} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth={s * 0.07} strokeLinecap="round" />}
        {s >= 11 && <Leaf s={s * 0.56} fill={c.mark} op={0.45} />}
      </g>
    </g>
  );
}

// a stand-up pouch: sealed top, the orange label with the leaf, a shine down its side
function Pouch({ x, y, h, r = 0 }: { x: number; y: number; h: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${h / 100})`}>
      <path d="M-35-50H35L39 42Q0 52-39 42Z" fill="url(#ev-cr)" />
      <path d="M-35-50H35L35.6-40H-35.6Z" fill="#d9cbb5" />
      <path d="M-29-45H29" stroke="#a8957a" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
      <path d="M-37.1-8H37.1L38.1 16H-38.1Z" fill="url(#ev-or)" />
      <g transform="translate(0 6)">
        <Leaf s={17} fill="#fff" op={0.95} />
      </g>
      <path d="M-26-34L-24 34" stroke="#fff" strokeOpacity=".8" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

// a picture's frame: a soft warm glow behind it, like Kiva's halo
function Pic({ children, label }: { children: ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 160 120" className="block h-auto w-full overflow-visible" role="img" aria-label={label}>
      <ellipse cx="80" cy="64" rx="62" ry="52" fill="url(#ev-glow)" />
      {children}
    </svg>
  );
}

/* ---------------- 0: the idea, beside a still life ---------------- */

function Spill() {
  // falling out of the glass towards the top left: bigger and nearer at the front
  const g: [number, number, number, number, Tone][] = [
    [34, 36, 20, 16, "cr"],
    [66, 28, 18, -22, "or"],
    [28, 76, 24, 34, "or"],
    [62, 62, 26, 6, "sd"],
    [98, 46, 20, -34, "cr"],
    [52, 108, 22, -12, "cr"],
    [92, 88, 27, 24, "or"],
    [124, 74, 18, -8, "sd"],
    [80, 134, 20, 48, "sd"],
    [114, 118, 22, 14, "cr"],
  ];
  return (
    <svg viewBox="0 0 200 200" className="block h-auto w-full" role="img" aria-label="Gummies spilling from a glass onto marble">
      <rect width="200" height="200" fill="url(#ev-marble)" />
      <g fill="none" stroke="#b3a796" strokeOpacity=".5" strokeWidth=".7">
        <path d="M-5 40C30 52 48 30 80 46S140 30 205 60" />
        <path d="M20 205C40 160 90 170 110 130S170 120 205 90" />
        <path d="M120-5C112 30 130 44 124 70" strokeWidth=".4" />
      </g>
      <g style={{ filter: "drop-shadow(2px 4px 3px rgb(70 45 20 / 0.28))" }}>
        {g.map(([x, y, s, r, t], i) => (
          <g key={i} className="ev-pop" style={st(i * 0.16)}>
            <Gum x={x} y={y} s={s} r={r} t={t} />
          </g>
        ))}
      </g>
      {/* the tipped glass, bottom right, mouth towards the gummies */}
      <g transform="translate(158 156) rotate(-40)">
        <ellipse cx="2" cy="44" rx="30" ry="6" fill="#6b5a45" fillOpacity=".18" transform="rotate(40)" />
        <path d="M-26-38L-20 34Q0 42 20 34L26-38" fill="#fff" fillOpacity=".42" stroke="#8d9799" strokeOpacity=".8" strokeWidth="1.2" />
        <Gum x={-6} y={-18} s={17} r={20} t="or" />
        <Gum x={9} y={4} s={16} r={-12} t="cr" />
        <ellipse cx="0" cy="-38" rx="26" ry="8" fill="#fff" fillOpacity=".25" stroke="#8d9799" strokeOpacity=".85" strokeWidth="1.2" />
        <path d="M-19-24L-15 26M15-24L13 14" stroke="#fff" strokeOpacity=".9" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function Intro() {
  return (
    <div className="mt-6">
      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-7">
        <figure className="ev-pop overflow-hidden rounded-2xl shadow-[0_24px_60px_rgb(0_0_0/0.65)] ring-1 ring-white/15" style={st(0)}>
          <Spill />
        </figure>
        <div>
          <p className="label text-[0.6rem] text-ember">Small · measured · unhurried</p>
          <p className="mt-2.5 text-[14px] leading-relaxed text-star/85 sm:text-base">
            Microdosing means small, measured amounts, taken with care. Begin with one, and let the evening tell you whether you need more.
          </p>
        </div>
      </div>
      {/* the golden rule, each step with its own small picture */}
      <ol className="mt-6 grid grid-cols-3 gap-2 sm:gap-3" aria-label="The golden rule">
        {[
          {
            t: "Take one",
            icon: (
              <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
                <Gum x={16} y={14} s={18} r={-8} />
              </svg>
            ),
          },
          {
            t: "Wait two hours",
            icon: (
              <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
                <circle cx="16" cy="16" r="12" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="1.6" />
                <path d="M16 4a12 12 0 0 1 10.4 6" fill="none" stroke="#9fc657" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M16 9v7l4.5 2.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ),
          },
          {
            t: "Then decide",
            icon: (
              <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
                <rect x="6" y="4" width="16" height="22" rx="3" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" />
                <path d="M10 10h8M10 14h8M10 18h5" stroke="#fff" strokeOpacity=".4" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="23" cy="23" r="6" fill="#9fc657" />
                <path d="M20.5 23l1.8 1.8 3.2-3.6" fill="none" stroke="#0f1705" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ),
          },
        ].map((s, i) => (
          <li key={s.t} className="ev-pop relative flex flex-col items-center gap-1.5 rounded-xl bg-black/60 px-1.5 py-2.5 text-center ring-1 ring-white/10 sm:flex-row sm:gap-2.5 sm:px-3 sm:py-2 sm:text-left" style={st(1.5 + i * 0.5)}>
            {s.icon}
            <span className="min-w-0">
              <b className="block font-[family-name:var(--font-montserrat)] text-[9px] font-semibold tracking-[0.14em] text-ember">0{i + 1}</b>
              <span className="block text-[12px] leading-tight text-star sm:text-[13px]">{s.t}</span>
            </span>
            {i < 2 && (
              <span className="absolute top-1/2 -right-[0.6rem] z-10 grid h-4 w-4 -translate-y-1/2 place-items-center rounded-full bg-ember text-[#0f1705] sm:-right-[0.8rem] sm:h-5 sm:w-5" aria-hidden>
                <svg viewBox="0 0 10 10" className="h-2.5 w-2.5">
                  <path d="M3.5 2l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------- 1: what to expect ---------------- */

function DosePic() {
  const row = (y: number, n: number, s: number, gap: number, x0: number, r = 0) =>
    Array.from({ length: n }, (_, i) => <Gum key={`${y}-${x0}-${i}`} x={x0 + i * gap} y={y} s={s} r={r} t={(["or", "cr", "sd"] as Tone[])[(i + Math.round(y)) % 3]} />);
  return (
    <Pic label="A stand of gummies with one lifted away">
      <ellipse cx="80" cy="108" rx="54" ry="3.5" fill="#000" fillOpacity=".45" />
      <rect x="78.6" y="21" width="2.8" height="83" rx="1.4" fill="url(#ev-sd)" />
      <circle cx="80" cy="15.5" r="5" fill="none" stroke="url(#ev-sd)" strokeWidth="2.2" />
      <rect x="50" y="44" width="60" height="4" rx="2" fill="url(#ev-cr)" />
      <rect x="38" y="72" width="84" height="4" rx="2" fill="url(#ev-cr)" />
      <rect x="26" y="102" width="108" height="4.5" rx="2.2" fill="url(#ev-cr)" />
      {row(37.5, 2, 8, 10, 57, 45)}
      {row(37.5, 2, 8, 10, 93, 45)}
      {row(64.5, 3, 9, 10.5, 46)}
      {row(64.5, 2, 9, 10.5, 94)}
      {row(94.5, 5, 8, 9, 32)}
      {row(94.5, 4, 8, 9, 92)}
      {/* the one you take, lifted from the gap on the middle shelf */}
      <path className="ev-draw" pathLength={1} d="M118 62Q134 54 136 40" fill="none" stroke="#fff" strokeOpacity=".6" strokeDasharray="1.5 3.5" />
      <g className="ev-bob">
        <Gum x={137} y={25} s={17} r={-14} />
        <path d="M151 12l3-3M154 24h4M124 10l-2-3" stroke="#cfe3a0" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </Pic>
  );
}

function OnsetPic() {
  return (
    <Pic label="An hourglass">
      <ellipse cx="80" cy="110" rx="34" ry="3" fill="#000" fillOpacity=".45" />
      <rect x="50" y="12" width="60" height="7" rx="2.5" fill="url(#ev-sd)" />
      <rect x="50" y="101" width="60" height="7" rx="2.5" fill="url(#ev-sd)" />
      <rect x="50" y="17" width="60" height="2" fill="#7f5226" />
      <rect x="50" y="101" width="60" height="2" fill="#7f5226" />
      <rect x="54" y="19" width="3.5" height="82" rx="1" fill="#9a6532" />
      <rect x="102.5" y="19" width="3.5" height="82" rx="1" fill="#9a6532" />
      <path d="M63 19C63 46 76 52 78 60C76 68 63 74 63 101H97C97 74 84 68 82 60C84 52 97 46 97 19Z" fill="#fff" fillOpacity=".1" stroke="#fff" strokeOpacity=".6" />
      <path className="ev-sand-top" d="M67 28C67 43 76 50 80 58C84 50 93 43 93 28Z" fill="url(#ev-cr)" />
      <rect x="79.4" y="58" width="1.2" height="40" fill="#fffaf2" fillOpacity=".7" />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} className="ev-grain" style={st(i)} cx="80" cy="62" r="1" fill="#ffffff" />
      ))}
      <path className="ev-sand-bot" d="M65 100C68 88 76 83 80 83C84 83 92 88 95 100Z" fill="url(#ev-cr)" />
      <path d="M67 23C67 34 70 40 74 45M67 97C67 88 70 82 73 78" stroke="#fff" strokeOpacity=".75" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </Pic>
  );
}

function LastsPic() {
  return (
    <Pic label="The sun setting and the moon rising over clouds">
      <mask id="ev-moon">
        <rect width="160" height="120" fill="#fff" />
        <circle cx="130" cy="27" r="12.5" fill="#000" />
      </mask>
      {/* the hours passing, sun to moon */}
      <path className="ev-draw" pathLength={1} d="M42 72Q70 10 106 30" fill="none" stroke="#fff" strokeOpacity=".55" strokeDasharray="1.5 4" />
      <g stroke="#cfe3a0" strokeWidth="1.8" strokeLinecap="round">
        <path d="M36 60v-7M21 66l-5-5M51 66l5-5M13 80H6M59 80h7" />
      </g>
      <circle cx="36" cy="84" r="17" fill="url(#ev-cr)" />
      <circle cx="122" cy="34" r="15" fill="url(#ev-cr)" mask="url(#ev-moon)" />
      <g fill="#fff">
        <path className="ev-twinkle" d="M100 13l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
        <path className="ev-twinkle" style={st(4)} d="M147 52l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
        <circle cx="110" cy="54" r=".9" />
        <circle cx="146" cy="14" r=".9" />
      </g>
      {/* clouds over the horizon */}
      <path d="M4 106c2-10 13-13 19-8 4-11 22-12 27-1 9-2 15 3 14 9Z" fill="url(#ev-cr)" />
      <path d="M82 106c1-9 11-13 18-9 5-12 24-11 28 0 10-3 18 3 17 9Z" fill="url(#ev-cr)" />
      <path d="M50 106c2-5 8-6 11-3 3-5 12-5 14 1 5-1 8 1 8 2Z" fill="#fff" fillOpacity=".8" />
    </Pic>
  );
}

function Expect() {
  const items = [
    { k: "Dosing", tag: "One gummy", v: "Start with one, with or after food, even if you have tried gummies before.", pic: <DosePic /> },
    { k: "Onset", tag: "45–90 min", v: "It usually takes this long to begin. Wait a full two hours before thinking about another.", pic: <OnsetPic /> },
    { k: "How long", tag: "A few hours", v: "Keep the evening free, and never drive after use.", pic: <LastsPic /> },
  ];
  return (
    <div className="mt-5 sm:mt-7">
      <ul className="grid gap-3.5 sm:grid-cols-3 sm:gap-6">
        {items.map((e, i) => (
          <li key={e.k} className="ev-pop grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3.5 sm:block" style={st(i * 0.45)}>
            <span className="block">{e.pic}</span>
            <span className="block sm:mt-3">
              <span className="label inline-block rounded-full bg-ember/15 px-2 py-0.5 text-[0.55rem] whitespace-nowrap text-ember ring-1 ring-ember/30">{e.tag}</span>
              <b className="mt-1.5 block font-[family-name:var(--font-montserrat)] text-[1.05rem] font-normal tracking-[-0.01em] text-star sm:text-[1.2rem]">{e.k}</b>
              <span className="mt-1 block text-[13px] leading-snug text-star/75 sm:mt-1.5">{e.v}</span>
            </span>
          </li>
        ))}
      </ul>
      {/* what to do if it is too much, as five plain steps */}
      <p className="label mt-5 text-[0.6rem] text-ember sm:mt-7">Took too much?</p>
      <ul className="mt-2.5 flex flex-wrap gap-2">
        {["Stay calm", "Drink water", "Find somewhere quiet", "Keep someone with you", "Never drive"].map((t, i) => (
          <li key={t} className="ev-pop rounded-full bg-black/60 px-3 py-1.5 text-[12px] text-star/85 ring-1 ring-white/12" style={st(1.6 + i * 0.2)}>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- 2: the scale, as wordmark tiles on steps ---------------- */

// each formula's name set as its own wordmark, like the brands in Kiva's family
function Mark({ slug }: { slug: string }) {
  const t = (props: Record<string, unknown>, s: string) => (
    <text textAnchor="middle" fill={INK} style={MONT} {...props}>
      {s}
    </text>
  );
  switch (slug) {
    case "space-elevator":
      return (
        <>
          <path d="M100 16V54" stroke="#9fc657" strokeWidth="2" />
          <rect x="91" y="52" width="18" height="14" rx="2.5" fill="#9fc657" />
          <rect x="95" y="56" width="10" height="5" rx="1" fill={PAPER} />
          <g transform="translate(100 0) scale(.6 1.32)">
            {t({ x: 0, y: 86, fontSize: 34, fontWeight: 600, letterSpacing: 6 }, "SPACE")}
            {t({ x: 0, y: 114, fontSize: 34, fontWeight: 600, letterSpacing: 2 }, "ELEVATOR")}
          </g>
        </>
      );
    case "lunar-landing":
      return (
        <>
          <circle cx="100" cy="64" r="21" fill="#9fc657" />
          <circle cx="109.5" cy="57.5" r="18" fill={PAPER} />
          {t({ x: 100, y: 126, fontSize: 30, fontWeight: 300, letterSpacing: 9 }, "LUNAR")}
          {t({ x: 100, y: 152, fontSize: 15, fontWeight: 500, letterSpacing: 7.5 }, "LANDING")}
        </>
      );
    case "asteroid-belt":
      return (
        <>
          <ellipse cx="100" cy="114" rx="88" ry="22" fill="none" stroke="#9fc657" strokeWidth="2" transform="rotate(-10 100 114)" />
          {/* the paper-coloured outline breaks the ring where it crosses the letters */}
          <g stroke={PAPER} strokeWidth="7" strokeLinejoin="round" style={{ paintOrder: "stroke" }}>
            {t({ x: 100, y: 104, fontSize: 27, fontWeight: 800, letterSpacing: -0.5 }, "ASTEROID")}
            {t({ x: 100, y: 146, fontSize: 44, fontWeight: 800, letterSpacing: 8 }, "BELT")}
          </g>
          <circle cx="24" cy="94" r="4.5" fill="#9fc657" />
          <circle cx="176" cy="128" r="3.5" fill="#9fc657" />
        </>
      );
    case "event-horizon":
      return (
        <>
          {/* the name over the top, COSMOS under the bottom, both reading the right way up */}
          <path id="ev-hz-top" d="M34 100A66 66 0 0 1 166 100" fill="none" />
          <path id="ev-hz-bot" d="M24 100A76 76 0 0 0 176 100" fill="none" />
          <text fill={INK} style={MONT} fontSize="17" fontWeight="600" letterSpacing="3.6">
            <textPath href="#ev-hz-top" startOffset="50%" textAnchor="middle">
              EVENT HORIZON
            </textPath>
          </text>
          <text fill={INK} style={MONT} fontSize="11" fontWeight="500" letterSpacing="6">
            <textPath href="#ev-hz-bot" startOffset="50%" textAnchor="middle">
              · COSMOS ·
            </textPath>
          </text>
          <circle cx="100" cy="100" r="36" fill="none" stroke="#9fc657" strokeWidth="3.5" />
          <circle cx="100" cy="100" r="28" fill={INK} />
        </>
      );
    default:
      return (
        <>
          <path id="ev-nb" d="M24 120Q100 56 176 120" fill="none" />
          <text fill={INK} style={MONT} fontSize="34" fontWeight="800" letterSpacing="1">
            <textPath href="#ev-nb" startOffset="50%" textAnchor="middle">
              NIRVANA
            </textPath>
          </text>
          {t({ x: 100, y: 150, fontSize: 18, fontWeight: 500, letterSpacing: 9 }, "BITES")}
          <circle cx="100" cy="54" r="9" fill="#9fc657" />
        </>
      );
  }
}

function Tile({ slug, name }: { slug: string; name: string }) {
  return (
    <span className="block aspect-square overflow-hidden rounded-xl bg-[#f3eee6] shadow-[0_14px_34px_rgb(0_0_0/0.55)] ring-1 ring-black/5 [text-shadow:none]">
      <svg viewBox="0 0 200 200" className="block h-full w-full" role="img" aria-label={`${name} wordmark`}>
        <Mark slug={slug} />
      </svg>
    </span>
  );
}

function Scale() {
  const scale = products.filter((g) => g.strength).sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0));
  const bites = products.find((g) => !g.strength);
  return (
    <div className="mt-6">
      <ol className="grid grid-cols-4 items-end gap-2 sm:gap-3.5" aria-label="The strength scale, from mildest to strongest">
        {scale.map((g, i) => (
          <li key={g.slug} className="flex flex-col">
            <span className={`ev-drop label mb-1.5 self-start rounded-full px-1.5 py-[3px] text-[0.48rem] tracking-[0.12em] whitespace-nowrap sm:px-2 sm:text-[0.55rem] ${i === 0 ? "bg-ember text-[#0f1705]" : "text-star/75 ring-1 ring-white/20"}`} style={st(i * 0.45)}>
              {i === 0 ? "Start here" : `Step ${i + 1}`}
            </span>
            <span className="ev-drop block" style={st(i * 0.45)}>
              <Tile slug={g.slug} name={g.name} />
            </span>
            {/* the step it stands on, one higher each time, with its name and strength on the tread */}
            <span
              className="ev-rise mt-2 flex origin-bottom flex-col gap-1.5 rounded-t-lg border-t-2 border-ember/80 bg-gradient-to-b from-white/[0.13] to-white/[0.015] px-1.5 pt-2 sm:px-2.5"
              style={{ height: `${3 + i * 1.15}rem`, ...st(i * 0.45 - 0.2) }}
            >
              <b className="font-[family-name:var(--font-montserrat)] text-[10px] leading-tight font-semibold text-star sm:text-[13px]">{g.name}</b>
              <span className="flex gap-[3px]" aria-label={`Strength ${g.strength} of 4`}>
                {[1, 2, 3, 4].map((n) => (
                  <i key={n} className={`h-1 w-2 rounded-full sm:w-3.5 ${n <= (g.strength ?? 0) ? "bg-ember" : "bg-star/20"}`} />
                ))}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {/* the direction of the scale */}
      <p className="ev-fade label mt-2.5 flex items-center gap-2 text-[0.55rem] text-star/60" style={st(2)} aria-hidden>
        Mildest
        <svg viewBox="0 0 100 8" preserveAspectRatio="none" className="h-2 flex-1 text-ember/70">
          <path d="M0 4h98m-4-3 4 3-4 3" fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
        Strongest
      </p>
      <p className="mt-4 text-[13px] leading-snug text-star/80 sm:text-sm">Move up a step only once you know the one below it.</p>
      {bites && (
        <p className="ev-pop mt-3.5 flex items-center gap-3.5 rounded-2xl bg-black/55 p-2.5 pr-4 text-left text-[13px] text-star/80 ring-1 ring-white/10" style={st(2.4)}>
          <span className="block w-14 shrink-0 sm:w-16">
            <Tile slug={bites.slug} name={bites.name} />
          </span>
          <span>
            <span className="label block text-[0.55rem] text-ember">Off the scale</span>
            <b className="mt-0.5 block font-[family-name:var(--font-montserrat)] text-[14px] font-semibold text-star">{bites.name}</b>
            {bites.tagline}
          </span>
        </p>
      )}
    </div>
  );
}

/* ---------------- 3: why a gummy ---------------- */

function FamiliarPic() {
  return (
    <Pic label="A pouch and gummies under a glass dome">
      <ellipse cx="80" cy="111" rx="40" ry="3" fill="#000" fillOpacity=".45" />
      <path d="M70 98L66 110H94L90 98Z" fill="url(#ev-sd)" />
      <rect x="30" y="94" width="100" height="5" rx="2.5" fill="url(#ev-sd)" />
      <Pouch x={80} y={74} h={36} r={-4} />
      <Gum x={52} y={86} s={13} r={-10} />
      <Gum x={107} y={86} s={13} r={14} t="cr" />
      <Gum x={119} y={88} s={9} r={-20} t="sd" />
      <path d="M38 94A42 42 0 0 1 122 94Z" fill="#fff" fillOpacity=".1" stroke="#fff" strokeOpacity=".6" />
      <path d="M48 80A33 33 0 0 1 66 58" stroke="#fff" strokeOpacity=".85" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M73 52Q80 41 87 52Z" fill="url(#ev-sd)" />
    </Pic>
  );
}

function FlamePic() {
  return (
    <Pic label="A struck match, crossed out">
      <circle cx="80" cy="60" r="40" fill="#9fc657" fillOpacity=".07" stroke="#9fc657" strokeWidth="5" />
      <rect x="77.2" y="56" width="5.6" height="36" rx="2.2" fill="url(#ev-sd)" />
      <ellipse cx="80" cy="54" rx="5.6" ry="7" fill="#3e5719" />
      <path d="M80 20C90 32 92 39 87 47C85 50 75 50 73 47C68 39 70 32 80 20Z" fill="url(#ev-flame)" />
      <path d="M80 32C84.5 37.5 84.5 42 82.4 45C81.4 46 78.6 46 77.6 45C75.5 42 75.5 37.5 80 32Z" fill="#9a9182" fillOpacity=".55" />
      {/* a dark edge under the bar so it reads where it crosses the flame */}
      <path d="M52 32L108 88" stroke="#000" strokeOpacity=".6" strokeWidth="10" strokeLinecap="round" />
      <path d="M52 32L108 88" stroke="#9fc657" strokeWidth="5" strokeLinecap="round" />
    </Pic>
  );
}

function PocketPic() {
  return (
    <Pic label="A pouch tucked into a pocket">
      <Gum x={118} y={22} s={11} r={30} t="cr" />
      <Gum x={131} y={36} s={9} r={-12} />
      <Pouch x={80} y={44} h={56} r={-6} />
      <path d="M42 54H118L115 94Q80 114 45 94Z" fill="url(#ev-sd)" />
      <path d="M47.5 59H112.5L110.2 91Q80 108 49.8 91Z" fill="none" stroke="#fff5e6" strokeOpacity=".8" strokeDasharray="2.5 2.5" />
      <rect x="40" y="51" width="80" height="5.5" rx="2" fill="#8a5a2e" />
      <ellipse cx="80" cy="112" rx="32" ry="2.5" fill="#000" fillOpacity=".4" />
    </Pic>
  );
}

function MeasuredPic() {
  return (
    <Pic label="A balance: one gummy against its measured amount">
      <ellipse cx="80" cy="110" rx="30" ry="3" fill="#000" fillOpacity=".45" />
      <path d="M80 66L63 106H97Z" fill="url(#ev-or)" />
      <rect x="18" y="62" width="124" height="4.5" rx="2.2" fill="url(#ev-sd)" />
      <Gum x={40} y={50} s={21} r={0} t="cr" />
      {/* the weight: the amount on the pouch */}
      <path d="M116 44a6 6 0 0 1 12 0" fill="none" stroke="url(#ev-sd)" strokeWidth="2.5" />
      <path d="M99 62L105 42H139L145 62Z" fill="url(#ev-sd)" />
      <text x="122" y="55.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#3b2410" style={MONT}>
        [XX] mg
      </text>
    </Pic>
  );
}

function Why() {
  const why = [
    { k: "Familiar", v: "A small gummy: easy to take, easy to understand.", pic: <FamiliarPic /> },
    { k: "No flame", v: "Nothing to light, nothing to inhale.", pic: <FlamePic /> },
    { k: "Discreet", v: "It fits in a pocket, with nothing else to carry.", pic: <PocketPic /> },
    { k: "Measured", v: "The same [XX] mg in every piece, printed on the pouch.", pic: <MeasuredPic /> },
  ];
  return (
    <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:mt-7 sm:grid-cols-4 sm:gap-5">
      {why.map((w, i) => (
        <li key={w.k} className="ev-pop" style={st(i * 0.4)}>
          <span className="mx-auto block w-[62%] sm:w-full">{w.pic}</span>
          <b className="mt-1 block font-[family-name:var(--font-montserrat)] text-[1rem] font-normal tracking-[-0.01em] text-star sm:mt-2 sm:text-[1.1rem]">{w.k}</b>
          <span className="mt-1 block text-[12.5px] leading-snug text-star/75">{w.v}</span>
        </li>
      ))}
    </ul>
  );
}
