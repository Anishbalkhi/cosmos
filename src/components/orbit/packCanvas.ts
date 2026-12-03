/**
 * A pack face (PackFace's SVG, already on the page) drawn onto a canvas for the 3D packs by the planets. The artwork
 * goes through an image of the SVG; the words are drawn on the canvas with the page's own Montserrat, which an SVG
 * image cannot reach.
 */
export async function packCanvas(svg: SVGSVGElement, size = 768): Promise<HTMLCanvasElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const texts = Array.from(svg.querySelectorAll("text"));
  clone.querySelectorAll("text").forEach((t) => t.remove());
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(size));
  clone.setAttribute("height", String(size));
  clone.removeAttribute("class");
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  await img.decode();
  await document.fonts?.ready;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, size, size);
  const k = size / 300;
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montserrat").trim() || "sans-serif";
  for (const t of texts) {
    const num = (a: string, d = 0) => parseFloat(t.getAttribute(a) ?? "") || d;
    g.font = `${t.getAttribute("font-weight") ?? "400"} ${num("font-size", 10) * k}px ${fam}`;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${num("letter-spacing") * k}px`;
    g.fillStyle = t.getAttribute("fill") ?? "#000";
    g.textAlign = t.getAttribute("text-anchor") === "end" ? "right" : "left";
    g.fillText(t.textContent ?? "", num("x") * k, num("y") * k);
  }
  return c;
}
