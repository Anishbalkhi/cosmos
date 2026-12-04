/**
 * A small dot-matrix picture for each footer stat (the user's reference, 3 Dec 2026: a stats footer whose icons are
 * retro dot-matrix glyphs). Drawn here as a 7×7 grid of dots, lit dots white and the rest faint, so no font is needed.
 */
const GLYPHS = {
  // a stand-up pouch with its tear notch and label
  pouch: [".##.##.", "#######", "#.....#", "#.###.#", "#.....#", "#.....#", "#######"],
  // four steps of one strength scale
  steps: ["......#", "......#", "....#.#", "....#.#", "..#.#.#", "..#.#.#", "#.#.#.#"],
  // a fan leaf
  leaf: ["...#...", "#..#..#", ".#.#.#.", "..###..", "##.#.##", "...#...", "...#..."],
  // adults only
  plus: [".......", "...#...", "...#...", ".#####.", "...#...", "...#...", "......."],
} as const;

export type Glyph = keyof typeof GLYPHS;

export function DotGlyph({ name }: { name: Glyph }) {
  const rows = GLYPHS[name];
  return (
    <svg viewBox="0 0 70 70" className="glyph" aria-hidden>
      {rows.flatMap((row, y) =>
        [...row].map((c, x) => <circle key={`${x}-${y}`} cx={x * 10 + 5} cy={y * 10 + 5} r={3.6} className={c === "#" ? "on" : "off"} />),
      )}
    </svg>
  );
}
