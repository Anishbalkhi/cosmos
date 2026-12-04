/**
 * "The gaze" (the user's reference video, 3 Dec 2026: "the girl part only, and when it zooms to the eyes it goes into
 * space"): a woman's profile, backlit in the logo's lime light so she is almost a silhouette with a glowing rim and
 * hair; the camera pushes in to her eye until her iris fills the screen, the pupil opens into space with a ring of
 * light round it, a white flash, light-speed streaks, and the streaks slow into stars. Everything is drawn here on a
 * 2D canvas, from a hand-made profile; nothing is taken from the reference.
 *
 * The drawing is driven by `p` (0..1, the scroll through the section) and `t` (seconds, for the small living
 * motions). Design units: the head is drawn in a 1000 × 1000 box, facing right; the camera closes in on IRIS.
 */

type Pt = [number, number];
// one cubic segment: from the previous end through two controls to its end; `hair` segments get strands
type Seg = { c1: Pt; c2: Pt; to: Pt; hair?: boolean };

const START: Pt = [470, 150];
// clockwise from the crown: over the front hair, down the face, the neck and shoulder, back up the hair
const OUTLINE: Seg[] = [
  { c1: [560, 138], c2: [632, 168], to: [656, 228], hair: true },
  { c1: [666, 252], c2: [668, 276], to: [670, 296] },
  // forehead to brow
  { c1: [676, 322], c2: [684, 350], to: [686, 378] },
  { c1: [688, 396], c2: [686, 412], to: [680, 422] },
  // the dip between the brows, the bridge of the nose, the tip
  { c1: [676, 428], c2: [676, 434], to: [678, 440] },
  { c1: [690, 470], c2: [714, 504], to: [728, 524] },
  { c1: [735, 533], c2: [736, 545], to: [724, 550] },
  // under the nose, the lips
  { c1: [714, 554], c2: [706, 553], to: [703, 559] },
  { c1: [704, 567], c2: [710, 576], to: [714, 584] },
  { c1: [716, 590], c2: [708, 594], to: [702, 596] },
  { c1: [708, 599], c2: [713, 607], to: [710, 615] },
  { c1: [707, 623], c2: [697, 626], to: [696, 635] },
  // chin, jaw, neck
  { c1: [696, 649], c2: [706, 662], to: [704, 676] },
  { c1: [702, 690], c2: [690, 700], to: [672, 702] },
  { c1: [655, 703], c2: [640, 708], to: [634, 721] },
  { c1: [636, 760], c2: [640, 800], to: [648, 840] },
  { c1: [660, 900], c2: [700, 960], to: [730, 1030] },
  { c1: [750, 1100], c2: [770, 1250], to: [780, 1400] },
  // across the bottom (well below the screen), then up the back of the shoulder into the hair
  { c1: [500, 1400], c2: [300, 1400], to: [100, 1400] },
  { c1: [140, 1200], c2: [200, 1000], to: [226, 884] },
  // the hair down the back, in waves, up to the crown
  { c1: [196, 830], c2: [232, 776], to: [210, 724], hair: true },
  { c1: [190, 672], c2: [236, 622], to: [222, 570], hair: true },
  { c1: [210, 518], c2: [250, 470], to: [262, 420], hair: true },
  { c1: [276, 360], c2: [298, 300], to: [340, 246], hair: true },
  { c1: [380, 192], c2: [420, 160], to: START, hair: true },
];
// the iris, a little in from the profile at eye level: a narrow oval (we see it from the side), and its pupil
const IRIS: Pt = [664, 452];
const IRIS_R = 6.5;
const IRIS_SQUASH = 0.62;
const PUPIL_R = 2.5;
// the light: in front of her, high
const LIGHT: Pt = [900, 300];

const bez = (a: Pt, s: Seg, t: number): Pt => {
  const u = 1 - t;
  const k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
  return [k0 * a[0] + k1 * s.c1[0] + k2 * s.c2[0] + k3 * s.to[0], k0 * a[1] + k1 * s.c1[1] + k2 * s.c2[1] + k3 * s.to[1]];
};

// the outline sampled into points, each with how much light it catches (its outward side facing the light, near it)
type Sample = { p: Pt; n: Pt; lit: number; hair: boolean };
function sampleOutline(): Sample[] {
  const out: Sample[] = [];
  let a = START;
  for (const s of OUTLINE) {
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const p = bez(a, s, i / steps);
      const q = bez(a, s, (i + 1) / steps);
      const tx = q[0] - p[0], ty = q[1] - p[1];
      const len = Math.hypot(tx, ty) || 1;
      // clockwise in screen space (y down): the outward normal is the tangent turned left
      const n: Pt = [ty / len, -tx / len];
      const lx = LIGHT[0] - p[0], ly = LIGHT[1] - p[1];
      const ld = Math.hypot(lx, ly) || 1;
      const facing = Math.max(0, (n[0] * lx + n[1] * ly) / ld);
      const near = Math.exp(-ld / 600);
      // the top of the head catches some light all the way back (the glow is big and soft)
      const crown = s.hair ? Math.max(0, -n[1]) * 0.35 : 0;
      const lit = Math.min(1, Math.pow(facing, 1.2) * (0.45 + 0.55 * near) + crown);
      out.push({ p, n, lit: p[1] > 1000 ? 0 : lit, hair: !!s.hair });
    }
    a = s.to;
  }
  return out;
}

// fine strands of backlit hair: mostly lying along the hair's edge, a few flyaways standing off it
type Strand = { a: Pt; c: Pt; b: Pt; w: number; lit: number; phase: number };
function makeStrands(samples: Sample[]): Strand[] {
  const rnd = mulberry(7);
  const out: Strand[] = [];
  for (const s of samples) {
    if (!s.hair || s.lit < 0.06) continue;
    const n = 2 + Math.floor(rnd() * 2);
    for (let k = 0; k < n; k++) {
      const fly = rnd() < 0.12;
      const len = fly ? 18 + rnd() * 30 : 10 + rnd() * 22;
      // along the edge (the tangent, which way the hair falls: clockwise is towards the face at the top), a little out
      const tx = -s.n[1], ty = s.n[0];
      const dir = rnd() < 0.7 ? 1 : -1;
      const outK = fly ? 0.5 + rnd() * 0.6 : 0.05 + rnd() * 0.25;
      const a: Pt = [s.p[0] - s.n[0] * rnd() * 4, s.p[1] - s.n[1] * rnd() * 4];
      const b: Pt = [a[0] + (tx * dir + s.n[0] * outK) * len, a[1] + (ty * dir + s.n[1] * outK) * len];
      const bow = (rnd() - 0.3) * len * 0.3;
      const c: Pt = [(a[0] + b[0]) / 2 + s.n[0] * bow, (a[1] + b[1]) / 2 + s.n[1] * bow];
      out.push({ a, c, b, w: fly ? 0.45 : 0.5 + rnd() * 0.6, lit: s.lit * (0.35 + rnd() * 0.65), phase: rnd() * 6.28 });
    }
  }
  return out;
}

// the upper lashes, curling forward and up off the lid above the iris
const LASHES: { a: Pt; c: Pt; b: Pt }[] = Array.from({ length: 9 }, (_, i) => {
  const k = i / 8;
  const a: Pt = [660 + k * 12, 444.5 + k * 1.2];
  const b: Pt = [676 + k * 13, 436 + k * 2.5 - Math.sin(k * Math.PI) * 3];
  const c: Pt = [a[0] + 7, a[1] - 1];
  return { a, c, b };
});

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);

export type Gaze = { resize(): void; draw(p: number, t: number): void; dispose(): void };

export function createGaze(cv: HTMLCanvasElement, opts: { reduced: boolean }): Gaze {
  const ctx = cv.getContext("2d")!;
  const samples = sampleOutline();
  const strands = makeStrands(samples);
  const shape = new Path2D();
  {
    shape.moveTo(START[0], START[1]);
    for (const s of OUTLINE) shape.bezierCurveTo(s.c1[0], s.c1[1], s.c2[0], s.c2[1], s.to[0], s.to[1]);
    shape.closePath();
  }
  // the rim drawn on its own layer, then laid over blurred (one blur per frame, not one per stroke)
  const rim = document.createElement("canvas");
  const rctx = rim.getContext("2d")!;
  // film grain, tiled
  const grain = document.createElement("canvas");
  grain.width = grain.height = 160;
  {
    const g = grain.getContext("2d")!;
    const im = g.createImageData(160, 160);
    const rnd = mulberry(3);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = (rnd() * 255) | 0;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  const rnd = mulberry(11);
  // the iris's fibres: angle, inner and outer reach, brightness
  const fibres = Array.from({ length: 150 }, () => ({ a: rnd() * Math.PI * 2, r0: 0.95 + rnd() * 0.25, r1: 0.55 + rnd() * 0.45, l: rnd() }));
  // stars for the pupil and the warp: angle, distance (0..1), speed, size, tint
  const stars = Array.from({ length: 560 }, () => ({ a: rnd() * Math.PI * 2, d: rnd(), v: 0.4 + rnd() * 0.9, s: 0.4 + rnd() * 1.3, tint: rnd() }));

  let W = 1, H = 1, dpr = 1;
  const resize = () => {
    dpr = Math.min(1.25, window.devicePixelRatio || 1);
    W = cv.clientWidth || 1;
    H = cv.clientHeight || 1;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    rim.width = cv.width;
    rim.height = cv.height;
  };
  resize();

  // the stars round a centre: at speed 0 they are points; with speed they stretch outward into streaks
  const drawStars = (cx: number, cy: number, maxR: number, alpha: number, speed: number, p: number, tt: number) => {
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const s of stars) {
      const d = (s.d + tt * 0.01 * s.v + p * 2.4 * s.v) % 1;
      const r0 = Math.pow(d, 1.5) * maxR;
      const len = speed * (6 + 300 * d * d) * s.v;
      const ca = Math.cos(s.a), sa = Math.sin(s.a);
      const x0 = cx + ca * r0, y0 = cy + sa * r0;
      const a = alpha * Math.min(1, d * 4) * (0.45 + 0.55 * (s.s / 1.7));
      const col = s.tint < 0.72 ? "255,255,255" : s.tint < 0.92 ? "214,240,160" : "190,220,255";
      if (len < 1.5) {
        ctx.fillStyle = `rgba(${col},${a})`;
        ctx.beginPath();
        ctx.arc(x0, y0, s.s * (0.5 + d), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(${col},${a})`;
        ctx.lineWidth = s.s * (0.5 + d * 1.4);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + ca * len, y0 + sa * len);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const draw = (p: number, t: number) => {
    const tt = opts.reduced ? 0 : t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.filter = "none";

    // ---- the camera: the head fits the screen, then it pushes in until the iris fills it ----
    const tall = W / H < 0.85;
    const s0 = tall ? Math.min(W / 600, H / 900) : (H / 1000) * 1.05;
    const at0: Pt = tall ? [W * 0.64, H * 0.4] : [W * 0.6, H * 0.43];
    // how big the iris ends up: its height a bit more than the screen's
    const zMax = (Math.max(H, W * 0.8) * 0.62) / (IRIS_R * s0);
    const zp = smooth(seg(p, 0.1, 0.7));
    const z = Math.exp(Math.log(zMax) * Math.pow(zp, 1.35)) * (1 + 0.004 * Math.sin(tt * 0.8));
    const drift = smooth(seg(p, 0.08, 0.55));
    const ax = at0[0] + (W / 2 - at0[0]) * drift;
    const ay = at0[1] + (H / 2 - at0[1]) * drift;
    const k = s0 * z;
    const S = (q: Pt): Pt => [ax + (q[0] - IRIS[0]) * k, ay + (q[1] - IRIS[1]) * k];
    const off = (A: Pt, B: Pt, m: number) =>
      (A[0] < -m && B[0] < -m) || (A[0] > W + m && B[0] > W + m) || (A[1] < -m && B[1] < -m) || (A[1] > H + m && B[1] > H + m);

    // ---- the light behind: a pale core, lime, falling to near black ----
    const L = S(LIGHT);
    const R = Math.max(W, H) * 0.85 * Math.min(8, Math.pow(z, 0.6)) * (1 + 0.025 * Math.sin(tt * 0.9));
    ctx.fillStyle = "#020301";
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(L[0], L[1], 0, L[0], L[1], R);
    g.addColorStop(0, "rgba(248,255,222,1)");
    g.addColorStop(0.08, "rgba(224,246,160,0.95)");
    g.addColorStop(0.26, "rgba(159,198,87,0.72)");
    g.addColorStop(0.5, "rgba(70,100,30,0.38)");
    g.addColorStop(0.8, "rgba(18,26,8,0.12)");
    g.addColorStop(1, "rgba(4,6,2,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // the face is gone once the pupil has opened over the screen
    const opened = seg(p, 0.7, 0.8);
    if (opened < 1) {
      // ---- the rim layer: the lit edge ----
      rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rctx.clearRect(0, 0, W, H);
      rctx.lineCap = "round";
      const lw = Math.min(30, 6 * k);
      for (let i = 0; i < samples.length - 1; i++) {
        const a = samples[i], b = samples[i + 1];
        if (a.lit < 0.02) continue;
        const A = S(a.p), B = S(b.p);
        if (off(A, B, 60)) continue;
        rctx.strokeStyle = `rgba(240,255,200,${Math.min(1, a.lit * 1.6)})`;
        rctx.lineWidth = lw;
        rctx.beginPath();
        rctx.moveTo(A[0], A[1]);
        rctx.lineTo(B[0], B[1]);
        rctx.stroke();
      }

      // ---- the glow spilling round her, the silhouette, then a sharp rim just inside the edge ----
      ctx.globalCompositeOperation = "lighter";
      ctx.filter = `blur(${Math.min(40, 12 * k).toFixed(1)}px)`;
      ctx.globalAlpha = 0.7;
      ctx.drawImage(rim, 0, 0, W, H);
      ctx.filter = "none";
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      ctx.save();
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (ax - IRIS[0] * k), dpr * (ay - IRIS[1] * k));
      ctx.fillStyle = "#050604";
      ctx.fill(shape);
      ctx.clip(shape);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.filter = `blur(${Math.min(14, 1.2 * k).toFixed(1)}px)`;
      ctx.drawImage(rim, 0, 0, W, H);
      ctx.filter = `blur(${Math.min(30, 5 * k).toFixed(1)}px)`;
      ctx.globalAlpha = 0.45;
      ctx.drawImage(rim, 0, 0, W, H);
      ctx.filter = "none";
      ctx.globalAlpha = 1;
      ctx.restore();

      // ---- the hair strands, lit, stirring a little ----
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (const s of strands) {
        const sway = Math.sin(tt * 0.7 + s.phase) * 1.8;
        const A = S(s.a), C = S([s.c[0] + sway, s.c[1] + sway * 0.4]), B = S([s.b[0] + sway * 1.5, s.b[1] + sway * 0.5]);
        if (off(A, B, 20)) continue;
        ctx.strokeStyle = `rgba(232,252,184,${Math.min(0.8, s.lit * 0.85)})`;
        ctx.lineWidth = Math.max(0.5, s.w * Math.min(k, 3));
        ctx.beginPath();
        ctx.moveTo(A[0], A[1]);
        ctx.quadraticCurveTo(C[0], C[1], B[0], B[1]);
        ctx.stroke();
      }

      // ---- the eye: the iris, coming out of the dark as we close in ----
      const I = S(IRIS);
      const irisOn = seg(z, 7, 28);
      if (irisOn > 0) {
        ctx.save();
        ctx.translate(I[0], I[1]);
        // the oval turns round to face us as we go in, so the pupil we fall into is round
        const sq = IRIS_SQUASH + (1 - IRIS_SQUASH) * smooth(seg(p, 0.45, 0.72));
        ctx.scale(sq, 1);
        const r = IRIS_R * k;
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = irisOn;
        // its colour: deep olive, lit from the top right
        const ig = ctx.createRadialGradient(r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
        ig.addColorStop(0, "#9fc657");
        ig.addColorStop(0.45, "#4d6a22");
        ig.addColorStop(0.85, "#1c2a0c");
        ig.addColorStop(1, "#070a03");
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // the fibres, running in to the pupil
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";
        for (const f of fibres) {
          const ca = Math.cos(f.a), sa = Math.sin(f.a);
          const lit = 0.5 + 0.5 * (ca * 0.6 - sa * 0.8);
          ctx.strokeStyle = `rgba(200,236,130,${irisOn * (0.05 + 0.22 * f.l * lit)})`;
          ctx.lineWidth = Math.max(0.6, r * 0.012);
          ctx.beginPath();
          ctx.moveTo(ca * r * PUPIL_R / IRIS_R * f.r0, sa * r * PUPIL_R / IRIS_R * f.r0);
          ctx.lineTo(ca * r * f.r1, sa * r * f.r1);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
        // the dark ring round the iris
        ctx.strokeStyle = `rgba(3,4,2,${0.8 * irisOn})`;
        ctx.lineWidth = r * 0.08;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.97, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      // the lashes, dark against the light
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "#050604";
      ctx.lineCap = "round";
      for (const l of LASHES) {
        const A = S(l.a), C = S(l.c), B = S(l.b);
        if (off(A, B, 40)) continue;
        ctx.lineWidth = Math.max(0.6, 0.45 * k);
        ctx.beginPath();
        ctx.moveTo(A[0], A[1]);
        ctx.quadraticCurveTo(C[0], C[1], B[0], B[1]);
        ctx.stroke();
      }
    }

    // ---- the pupil: dark, with stars in it once we are close, then it opens over everything ----
    const I = S(IRIS);
    const open = seg(p, 0.66, 0.8);
    const pr0 = PUPIL_R * k;
    const pr = pr0 + Math.pow(open, 2.2) * (Math.hypot(W, H) * 0.8);
    if (pr > 0.6) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(I[0], I[1], pr, 0, Math.PI * 2);
      ctx.fillStyle = "#010101";
      ctx.fill();
      ctx.clip();
      const starsOn = seg(z, 25, 60);
      if (starsOn > 0) drawStars(I[0], I[1], pr * 1.1, starsOn * (0.3 + 0.7 * open), 0, p, tt);
      ctx.restore();
      // a ring of light round the opening, as it sweeps out
      if (open > 0 && open < 1) {
        ctx.globalCompositeOperation = "lighter";
        const ring = Math.sin(Math.PI * open);
        const rg = ctx.createRadialGradient(I[0], I[1], pr * 0.9, I[0], I[1], pr * 1.25);
        rg.addColorStop(0, "rgba(159,198,87,0)");
        rg.addColorStop(0.3, `rgba(236,255,200,${0.85 * ring})`);
        rg.addColorStop(0.55, `rgba(159,198,87,${0.5 * ring})`);
        rg.addColorStop(1, "rgba(159,198,87,0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(I[0], I[1], pr * 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
      }
    }
    // the glint: the light caught on the eye, top right of the pupil
    if (p < 0.72) {
      const gx = I[0] + PUPIL_R * 0.9 * k, gy = I[1] - PUPIL_R * 1.1 * k;
      const gr = Math.max(1.6, 0.7 * k) * (1 - seg(p, 0.66, 0.72));
      ctx.globalCompositeOperation = "lighter";
      const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr * 3);
      gg.addColorStop(0, "rgba(255,255,245,0.95)");
      gg.addColorStop(0.3, "rgba(236,255,200,0.5)");
      gg.addColorStop(1, "rgba(159,198,87,0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gx, gy, gr * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }

    // ---- through: light-speed streaks, a white flash, then the streaks settle into stars ----
    if (p > 0.79) {
      const cx = W / 2 + (I[0] - W / 2) * (1 - smooth(seg(p, 0.79, 0.86)));
      const cy = H / 2 + (I[1] - H / 2) * (1 - smooth(seg(p, 0.79, 0.86)));
      ctx.fillStyle = "#010101";
      ctx.fillRect(0, 0, W, H);
      const speed = Math.sin(Math.PI * clamp((p - 0.79) / 0.16));
      drawStars(cx, cy, Math.hypot(W, H) * 0.6, 1, speed, p, tt);
      const flash = Math.exp(-Math.pow((p - 0.845) / 0.02, 2));
      if (flash > 0.01) {
        ctx.globalCompositeOperation = "lighter";
        const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W, H) * 0.7);
        fg.addColorStop(0, `rgba(255,255,250,${0.95 * flash})`);
        fg.addColorStop(0.5, `rgba(226,248,190,${0.6 * flash})`);
        fg.addColorStop(1, `rgba(159,198,87,${0.25 * flash})`);
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
      }
    }

    // ---- grain and a soft vignette, for a filmed look ----
    if (opened < 1) {
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = 0.06;
      const ox = opts.reduced ? 0 : ((tt * 60) | 0) % 160;
      ctx.save();
      ctx.translate(-ox, -((ox * 7) % 160));
      ctx.fillStyle = ctx.createPattern(grain, "repeat")!;
      ctx.fillRect(0, 0, W + 160, H + 160);
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  };

  return {
    resize,
    draw,
    dispose() {
      rim.width = rim.height = 0;
    },
  };
}
