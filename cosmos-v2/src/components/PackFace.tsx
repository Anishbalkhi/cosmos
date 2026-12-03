/**
 * The five pack faces (the client's "Cosmic Gummies: refined 6 × 6 cm faces", shared 2 Dec 2026), redrawn as SVG
 * so they stay sharp at any size: COSMOS and the strength dots along the top, a night-sky window with each
 * product's picture, the name, the tagline, and the small print. The [XX] mg and [XX] ct stay placeholders until
 * Cosmos gives the doses and counts.
 */
type Face = {
  bg: string;
  ink: string; // the name and small print
  accent: string; // tagline and dots
  kind: string; // small print, left
  dots: number | "EARTHY";
};

export const FACES: Record<string, Face> = {
  "space-elevator": { bg: "#f2f4fb", ink: "#1a2a5e", accent: "#3a66d4", kind: "CANNABIS GUMMIES · MILDEST", dots: 1 },
  "lunar-landing": { bg: "#d8d2c2", ink: "#383836", accent: "#8a6a22", kind: "CANNABIS GUMMIES · BALANCED", dots: 2 },
  "asteroid-belt": { bg: "#a94b2b", ink: "#f7ecdc", accent: "#f7ecdc", kind: "CANNABIS GUMMIES · BOLD", dots: 3 },
  "event-horizon": { bg: "#0b0b0e", ink: "#ffffff", accent: "#9fc657", kind: "CANNABIS GUMMIES · STRONGEST", dots: 4 },
  "nirvana-bites": { bg: "#5b7b46", ink: "#f4e8c8", accent: "#f2c95c", kind: "CANNABIS BITES · DRIED FRUIT", dots: "EARTHY" },
};

// the panel: x 17..283, y 34..160 in a 300 × 300 face
const PX = 17, PY = 34, PW = 266, PH = 128;

/** a few stars, always in the same places for the same seed */
function starField(n: number, seed: number) {
  const out: { x: number; y: number; r: number; o: number }[] = [];
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) out.push({ x: PX + 8 + r() * (PW - 16), y: PY + 6 + r() * (PH * 0.55), r: 0.6 + r() * 0.5, o: 0.5 + r() * 0.5 });
  return out;
}

function Stars({ n, seed, color = "#fff" }: { n: number; seed: number; color?: string }) {
  return (
    <g fill={color}>
      {starField(n, seed).map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.r} opacity={st.o} />
      ))}
    </g>
  );
}

function Picture({ slug, id }: { slug: string; id: string }) {
  const cx = PX + PW / 2;
  switch (slug) {
    case "space-elevator":
      return (
        <>
          <defs>
            <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2c4cc6" />
              <stop offset="0.65" stopColor="#7d93e0" />
              <stop offset="1" stopColor="#d6def6" />
            </linearGradient>
          </defs>
          <rect x={PX} y={PY} width={PW} height={PH} fill={`url(#${id}-sky)`} />
          <Stars n={9} seed={3} />
          {/* the tether down to the ground, and the ring station at its top */}
          <line x1={cx} y1={PY + 18} x2={cx} y2={PY + PH - 10} stroke="#fff" strokeWidth="1.4" />
          <ellipse cx={cx} cy={PY + 18} rx="28" ry="4" fill="none" stroke="#fff" strokeWidth="1.6" />
          <rect x={cx - 8} y={PY + 15.5} width="16" height="5" rx="2.5" fill="#fff" />
          {/* clouds along the ground */}
          <path d={`M${PX} ${PY + PH - 12} q30 -12 64 -4 q30 -16 70 -2 q36 -14 70 0 q34 -10 62 2 V${PY + PH} H${PX} Z`} fill="#f2f4fb" />
        </>
      );
    case "lunar-landing":
      return (
        <>
          <rect x={PX} y={PY} width={PW} height={PH} fill="#1b1c22" />
          <Stars n={8} seed={7} />
          <circle cx={PX + 197} cy={PY + 36} r="29" fill="#ebe5d1" />
          <circle cx={PX + 186} cy={PY + 30} r="5" fill="#d6cfb8" />
          <circle cx={PX + 205} cy={PY + 47} r="7" fill="#d6cfb8" />
          <circle cx={PX + 210} cy={PY + 24} r="3" fill="#d6cfb8" />
          {/* the surface */}
          <path d={`M${PX} ${PY + PH - 14} Q${cx} ${PY + PH - 34} ${PX + PW} ${PY + PH - 14} V${PY + PH} H${PX} Z`} fill="#cfc9b8" />
          <ellipse cx={PX + 40} cy={PY + PH - 12} rx="12" ry="2.5" fill="#b9b3a2" />
          <ellipse cx={PX + 200} cy={PY + PH - 9} rx="16" ry="3" fill="#b9b3a2" />
          {/* an astronaut, and the orange flag */}
          <g transform={`translate(${PX + 92} ${PY + 50})`}>
            <circle cx="0" cy="0" r="8" fill="#fff" />
            <rect x="-5" y="-3" width="10" height="5" rx="2.5" fill="#1b1c22" />
            <rect x="-7" y="9" width="14" height="15" rx="4" fill="#fff" />
            <path d="M-4 24 L-14 42 M4 24 L13 42" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <line x1={PX + 133} y1={PY + 103} x2={PX + 133} y2={PY + 84} stroke="#e9e4d4" strokeWidth="1.4" />
          <rect x={PX + 133} y={PY + 84} width="12" height="8" fill="#f0a63a" />
        </>
      );
    case "asteroid-belt": {
      const hexes: [number, number, number][] = [
        [150, 38, 10], [88, 56, 12], [200, 72, 12], [36, 89, 13], [142, 96, 12], [224, 103, 9],
      ];
      const hex = (x: number, y: number, r: number) =>
        Array.from({ length: 6 }, (_, i) => {
          const a = (Math.PI / 3) * i + Math.PI / 6;
          return `${x + Math.cos(a) * r},${y + Math.sin(a) * r}`;
        }).join(" ");
      return (
        <>
          <rect x={PX} y={PY} width={PW} height={PH} fill="#1f1411" />
          <Stars n={7} seed={11} />
          {hexes.map(([x, y, r], i) => (
            <g key={i}>
              <polygon points={hex(PX + x, PY + y, r)} fill="#d9774a" />
              <circle cx={PX + x + r * 0.35} cy={PY + y + r * 0.1} r={r * 0.17} fill="#8a3a1c" />
            </g>
          ))}
        </>
      );
    }
    case "event-horizon":
      return (
        <>
          <rect x={PX} y={PY} width={PW} height={PH} fill="#0e0e12" />
          <Stars n={8} seed={5} />
          {/* the far side of the ring, the hole, its lit edge, then the near side over it */}
          <ellipse cx={cx} cy={PY + 62} rx="102" ry="15" fill="none" stroke="#e8823a" strokeWidth="5" opacity="0.9" />
          <circle cx={cx} cy={PY + 62} r="37" fill="#050505" />
          <path d={`M${cx - 33} ${PY + 58} Q${cx} ${PY + 30} ${cx + 33} ${PY + 58}`} fill="none" stroke="#fff1e0" strokeWidth="1.8" />
          <path d={`M${cx - 102} ${PY + 62} A102 15 0 0 0 ${cx + 102} ${PY + 62}`} fill="none" stroke="#ff9a4a" strokeWidth="5" />
          <ellipse cx={cx} cy={PY + 62} rx="94" ry="11" fill="none" stroke="#ffc18a" strokeWidth="1" opacity="0.7" />
        </>
      );
    default: {
      // Nirvana Bites: two orange slices and an apple slice among crushed leaves
      const orange = (x: number, y: number, r: number) => (
        <g>
          <circle cx={x} cy={y} r={r} fill="#f6b24a" />
          <circle cx={x} cy={y} r={r - 3} fill="#f39a2f" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (Math.PI / 4) * i;
            return <line key={i} x1={x} y1={y} x2={x + Math.cos(a) * (r - 3)} y2={y + Math.sin(a) * (r - 3)} stroke="#ffd58a" strokeWidth="1.1" />;
          })}
        </g>
      );
      const leaves: [number, number, number][] = [
        [20, 26, 30], [70, 12, -20], [110, 30, 40], [168, 14, 10], [236, 20, -35], [250, 64, 60], [16, 84, -40], [96, 104, 20], [150, 112, -10], [204, 108, 35], [244, 108, -25], [60, 118, 70],
      ];
      return (
        <>
          <rect x={PX} y={PY} width={PW} height={PH} fill="#2f4a28" />
          {leaves.map(([x, y, a], i) => (
            <ellipse key={i} cx={PX + x} cy={PY + y} rx="5" ry="2.2" fill="#a2cc5e" transform={`rotate(${a} ${PX + x} ${PY + y})`} />
          ))}
          {orange(PX + 76, PY + 64, 37)}
          <g>
            <circle cx={PX + 141} cy={PY + 44} r="27" fill="#d9483e" />
            <circle cx={PX + 141} cy={PY + 44} r="22" fill="#f7e7c4" />
            <path d={`M${PX + 137} ${PY + 38} q-2 3 0 6 M${PX + 145} ${PY + 38} q2 3 0 6 M${PX + 140} ${PY + 50} q4 2 6 -1`} stroke="#5a3a1e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
          {orange(PX + 204, PY + 76, 36)}
        </>
      );
    }
  }
}

export function PackFace({ slug, name, tagline, className = "", label = true }: { slug: string; name: string; tagline: string; className?: string; label?: boolean }) {
  const f = FACES[slug];
  if (!f) return null;
  const id = `pf-${slug}`;
  return (
    <svg viewBox="0 0 300 300" className={className} role={label ? "img" : undefined} aria-label={label ? `${name} pack: ${tagline}` : undefined} aria-hidden={label ? undefined : true}>
      <defs>
        <clipPath id={`${id}-clip`}>
          <rect x={PX} y={PY} width={PW} height={PH} rx="9" />
        </clipPath>
      </defs>
      <rect width="300" height="300" fill={f.bg} />
      <g fontFamily="var(--font-montserrat), ui-sans-serif, system-ui, sans-serif">
        <text x={PX + 1} y="23" fontSize="6.4" fontWeight="700" letterSpacing="1.4" fill={f.ink}>
          COSMOS
        </text>
        {f.dots === "EARTHY" ? (
          <text x={PX + PW - 1} y="23" fontSize="6.4" fontWeight="700" letterSpacing="1.4" fill={f.ink} textAnchor="end">
            EARTHY
          </text>
        ) : (
          <g>
            {[0, 1, 2, 3].map((i) => (
              <circle key={i} cx={PX + PW - 30 + i * 9.5} cy="20.5" r="3" fill={i < (f.dots as number) ? f.accent : "none"} stroke={f.accent} strokeWidth="1.1" />
            ))}
          </g>
        )}
        <g clipPath={`url(#${id}-clip)`}>
          <Picture slug={slug} id={id} />
        </g>
        <text x={PX + 1} y="189" fontSize="22" fontWeight="800" letterSpacing="-0.3" fill={f.ink}>
          {name}
        </text>
        <text x={PX + 1} y="207" fontSize="9" fontWeight="700" fill={f.accent}>
          {tagline}
        </text>
        <text x={PX + 1} y="279" fontSize="5.8" fontWeight="700" letterSpacing="0.9" fill={f.ink}>
          {f.kind}
        </text>
        <text x={PX + PW - 1} y="279" fontSize="6" fontWeight="600" fill={f.ink} textAnchor="end">
          [XX] mg · [XX] ct
        </text>
      </g>
    </svg>
  );
}
