import * as THREE from "three";
import type { Product } from "@/lib/data";

/**
 * A pouch front, drawn on a canvas: each formula has its own celestial body as its character (the
 * client's illustrated-pouch reference). No leaf on the label (project brief).
 */
const W = 512;
const H = 700;

function blackHole(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const glow = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 1.4);
  glow.addColorStop(0, "rgba(255,210,140,0.55)");
  glow.addColorStop(1, "rgba(255,210,140,0)");
  g.fillStyle = glow;
  g.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3);
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.18);
  g.strokeStyle = "#ffd9a0";
  g.lineWidth = r * 0.09;
  g.beginPath();
  g.ellipse(0, 0, r * 1.15, r * 0.26, 0, Math.PI, Math.PI * 2);
  g.stroke();
  g.restore();
  g.fillStyle = "#07060d";
  g.beginPath();
  g.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(255,230,190,0.9)";
  g.lineWidth = r * 0.04;
  g.beginPath();
  g.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
  g.stroke();
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.18);
  g.strokeStyle = "#ffe7bf";
  g.lineWidth = r * 0.1;
  g.beginPath();
  g.ellipse(0, 0, r * 1.15, r * 0.26, 0, 0, Math.PI);
  g.stroke();
  g.restore();
}

function elevator(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const planet = g.createRadialGradient(cx - r * 0.3, cy + r * 0.9, r * 0.2, cx, cy + r * 1.6, r * 1.6);
  planet.addColorStop(0, "#bfe9ff");
  planet.addColorStop(0.5, "#2a7fb8");
  planet.addColorStop(1, "#0b2240");
  g.fillStyle = planet;
  g.beginPath();
  g.arc(cx, cy + r * 1.75, r * 1.3, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.85)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx, cy - r * 1.1);
  g.lineTo(cx, cy + r * 0.5);
  g.stroke();
  g.fillStyle = "#ffe7bf";
  g.beginPath();
  g.roundRect(cx - r * 0.13, cy - r * 0.32, r * 0.26, r * 0.34, r * 0.06);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.9)";
  g.fillRect(cx - r * 0.3, cy - r * 1.16, r * 0.6, r * 0.08);
}

function moon(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const m = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  m.addColorStop(0, "#f4efe2");
  m.addColorStop(1, "#8d877a");
  g.fillStyle = m;
  g.beginPath();
  g.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(90,84,74,0.35)";
  for (const [x, y, s] of [
    [-0.3, -0.2, 0.16],
    [0.2, 0.25, 0.12],
    [0.32, -0.25, 0.08],
    [-0.1, 0.4, 0.07],
  ]) {
    g.beginPath();
    g.arc(cx + x * r, cy + y * r, s * r, 0, Math.PI * 2);
    g.fill();
  }
  // the terminator: night on the right
  const sh = g.createLinearGradient(cx - r * 0.2, cy, cx + r * 0.85, cy);
  sh.addColorStop(0, "rgba(10,10,20,0)");
  sh.addColorStop(1, "rgba(10,10,20,0.85)");
  g.fillStyle = sh;
  g.beginPath();
  g.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
  g.fill();
}

export function pouchLabel(p: Product): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, p.glow);
  bg.addColorStop(0.55, p.color);
  bg.addColorStop(1, p.color);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // heat seal
  g.fillStyle = "rgba(0,0,0,0.14)";
  g.fillRect(0, 0, W, 54);
  g.fillStyle = "rgba(255,255,255,0.14)";
  for (let x = 4; x < W; x += 7) g.fillRect(x, 8, 2, 38);
  // name of the house (plain letters: the leaf mark stays off the label)
  g.fillStyle = "#0a0912";
  g.textAlign = "center";
  g.font = "600 30px Montserrat, sans-serif";
  g.letterSpacing = "10px";
  g.fillText("COSMOS", W / 2, 120);
  g.letterSpacing = "0px";
  // the window with the formula's celestial character
  const cx = W / 2;
  const cy = 320;
  const r = 132;
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  const sky = g.createRadialGradient(cx, cy - r * 0.4, 10, cx, cy, r);
  sky.addColorStop(0, "#1c1f44");
  sky.addColorStop(1, "#06071a");
  g.fillStyle = sky;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.fillStyle = "rgba(255,255,255,0.8)";
  for (let i = 0; i < 40; i++) {
    const a = Math.sin(i * 91.7) * 0.5 + 0.5;
    const b = Math.sin(i * 47.3 + 3) * 0.5 + 0.5;
    g.fillRect(cx - r + a * r * 2, cy - r + b * r * 2, 1.6, 1.6);
  }
  if (p.slug === "event-horizon") blackHole(g, cx, cy, r * 0.72);
  else if (p.slug === "nirvana") elevator(g, cx, cy, r * 0.72);
  else moon(g, cx, cy, r * 0.9);
  g.restore();
  g.strokeStyle = "#0a0912";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy, r + 4, 0, Math.PI * 2);
  g.stroke();
  // names and facts
  g.fillStyle = "#0a0912";
  g.font = "800 46px Montserrat, sans-serif";
  const short = p.name.toUpperCase();
  let size = 46;
  while (g.measureText(short).width > W - 70 && size > 26) {
    size -= 2;
    g.font = `800 ${size}px Montserrat, sans-serif`;
  }
  g.fillText(short, W / 2, 540);
  g.font = "600 20px Montserrat, sans-serif";
  g.letterSpacing = "4px";
  g.fillText(`FOR ${p.need.toUpperCase()} · ${p.count} GUMMIES · ${p.mg} MG`, W / 2, 584);
  g.font = "500 16px Montserrat, sans-serif";
  g.fillText(`${p.flavour.toUpperCase()} · LAB TESTED`, W / 2, 618);
  g.letterSpacing = "0px";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
