import clsx from "clsx";

// the logo's seven leaflets: angle (degrees, 0 = right, counter-clockwise) and length
const LEAFLETS: [number, number][] = [
  [90, 1],
  [42, 0.88],
  [138, 0.88],
  [-10, 0.7],
  [190, 0.7],
  [-45, 0.48],
  [225, 0.48],
];

function leaflet(a: number, len: number) {
  const r = (a * Math.PI) / 180;
  const tx = Math.cos(r) * len;
  const ty = -Math.sin(r) * len;
  const w = len * 0.1;
  const nx = -Math.sin(r) * w;
  const ny = -Math.cos(r) * w;
  const f = (n: number) => n.toFixed(3);
  return `M0 0Q${f(tx / 2 + nx)} ${f(ty / 2 + ny)} ${f(tx)} ${f(ty)}Q${f(tx / 2 - nx)} ${f(ty / 2 - ny)} 0 0Z`;
}

/** The mark's leaflets alone, for drawing inside another SVG (1 unit = the longest leaflet, origin at the stem). */
export function LeafPaths({ color = "#9fc657" }: { color?: string }) {
  return (
    <>
      {LEAFLETS.map(([a, l]) => (
        <path key={a} d={leaflet(a, l)} fill={color} />
      ))}
    </>
  );
}

/** The Cosmos mark: seven thin leaflets meeting at one point. */
export function LeafMark({ className, color = "#9fc657" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="-0.92 -1.04 1.84 1.46" className={clsx("block", className)} aria-hidden>
      {LEAFLETS.map(([a, l]) => (
        <path key={a} d={leaflet(a, l)} fill={color} />
      ))}
    </svg>
  );
}

/** COSMOS with the mark in place of the first O (white letters, green mark), as in the logo. */
export function Wordmark({ className, letters = "currentColor" }: { className?: string; letters?: string }) {
  return (
    <span className={clsx("inline-flex items-center font-[family-name:var(--font-montserrat)] font-normal tracking-[0.06em]", className)} style={{ color: letters }} aria-label="Cosmos">
      <span aria-hidden>C</span>
      <LeafMark className="mx-[0.04em] h-[0.95em] w-[0.95em] translate-y-[-0.04em]" />
      <span aria-hidden>SMOS</span>
    </span>
  );
}
