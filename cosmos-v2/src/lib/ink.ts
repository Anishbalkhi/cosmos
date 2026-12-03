/**
 * The ink wipe (the client's reel, 29 Nov 2026): a dark blot with a slowly moving, noisy edge and a dithered rim
 * of violet dots, drawn on a 2D canvas.
 *   mode 1: a blot spreading out of a point (r is its radius)
 *   mode 2: the whole canvas inked, with a hole opening in the middle (r is the hole's radius)
 *   mode 0: nothing
 * Positions and radii are in CSS pixels of the canvas.
 */
const INK = "#050505";
const RIM = "#9fc657";

const edge = (a: number, t: number, s: number) =>
  0.09 * Math.sin(3 * a + s + t * 0.4) + 0.06 * Math.sin(5 * a + s * 2.1 - t * 0.3) + 0.035 * Math.sin(11 * a + s * 3.3 + t * 0.7) + 0.02 * Math.sin(23 * a + s * 1.7 - t);

// the rim's dots: an angle, how far into the rim (0 = on the edge), and a size; fixed, so they never flicker
let dots: [number, number, number][] | null = null;
function rimDots() {
  if (dots) return dots;
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  dots = Array.from({ length: 2600 }, () => [rnd() * Math.PI * 2, Math.pow(rnd(), 1.7), 0.7 + rnd() * 1.1] as [number, number, number]);
  return dots;
}

function outline(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, s: number) {
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240) * Math.PI * 2;
    const rr = r * (1 + edge(a, t, s));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

export function drawInk(cv: HTMLCanvasElement, mode: 0 | 1 | 2, cx = 0, cy = 0, r = 0, t = 0, s = 0) {
  const d = Math.min(window.devicePixelRatio || 1, 1.25);
  const box = cv.getBoundingClientRect();
  const W = Math.round(box.width * d);
  const H = Math.round(box.height * d);
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);
  if (!mode) return;
  if (r <= 0) {
    if (mode === 2) {
      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, W, H);
    }
    return;
  }
  cx *= d;
  cy *= d;
  r *= d;
  const band = Math.min(W, H) * 0.08;
  ctx.fillStyle = INK;
  ctx.beginPath();
  if (mode === 2) ctx.rect(0, 0, W, H);
  outline(ctx, cx, cy, r, t, s);
  ctx.fill("evenodd");
  // a soft violet glow along the edge
  ctx.strokeStyle = "rgba(96,70,210,.5)";
  ctx.lineWidth = 8 * d;
  ctx.beginPath();
  outline(ctx, cx, cy, r, t, s);
  ctx.stroke();
  // the dithered rim: dots just outside a spreading blot, or just inside an opening hole
  ctx.fillStyle = RIM;
  for (const [a, u, size] of rimDots()) {
    const rr = r * (1 + edge(a, t, s)) + (mode === 1 ? u : -u) * band;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
    ctx.globalAlpha = 0.95 - u * 0.8;
    const q = size * 2.2 * d;
    ctx.fillRect(x - q / 2, y - q / 2, q, q);
  }
  ctx.globalAlpha = 1;
}
