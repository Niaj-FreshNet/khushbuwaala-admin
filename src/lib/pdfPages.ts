// Helpers for turning an on-screen invoice into a PDF (a copy lives in the shop: keep both alike).
//
// 1. plainColours: the capture library cannot read the newer colour formats Tailwind uses
//    (oklch / lab). They used to be replaced with white or near-black, which wiped the invoice's
//    green header, the DUE stamp and every other colour. Now each colour is converted to the same
//    colour in plain rgb, by letting the browser paint it on a 1-pixel canvas and reading it back.
// 2. rowBreaks + addPages: a long invoice runs onto more A4 pages, and each page ends just above a
//    table row or a section, so no row is ever cut in half.
import type { jsPDF } from "jspdf";

const COLOUR_PROPS = [
  "color",
  "backgroundColor",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
  "outlineColor",
  "textDecorationColor",
] as const;

/** Rewrites every modern colour in the copied page as plain rgb (call it in html2canvas's onclone). */
export function plainColours(doc: Document) {
  const view = doc.defaultView ?? window;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const seen = new Map<string, string>();
  const toRgb = (value: string) => {
    if (!/(lab|lch|color)\(/.test(value)) return null;
    const known = seen.get(value);
    if (known) return known;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const rgb = `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;
    seen.set(value, rgb);
    return rgb;
  };

  doc.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const cs = view.getComputedStyle(el);
    for (const prop of COLOUR_PROPS) {
      const rgb = toRgb(cs[prop]);
      if (rgb) el.style[prop] = rgb;
    }
    // shadows and gradients cannot be converted one colour at a time; they are decoration only
    if (/(lab|lch|color)\(/.test(cs.boxShadow)) el.style.boxShadow = "none";
    if (/(lab|lch|color)\(/.test(cs.backgroundImage)) el.style.backgroundImage = "none";
  });
}

/** Where a page may end, in CSS pixels from the top of `root`: above each table row and section. */
export function rowBreaks(root: HTMLElement): number[] {
  const top = root.getBoundingClientRect().top;
  const spots = new Set<number>();
  root.querySelectorAll<HTMLElement>("tr, :scope > *, :scope > * > *").forEach((el) => {
    const y = Math.round(el.getBoundingClientRect().top - top);
    if (y > 0) spots.add(y);
  });
  return [...spots].sort((a, b) => a - b);
}

/**
 * Puts the captured invoice on as many A4 pages as it needs (8 mm margins), ending each page at
 * the last allowed break that fits. `cssWidth` is the captured element's width in CSS pixels.
 */
export function addPages(pdf: jsPDF, canvas: HTMLCanvasElement, breaksCss: number[], cssWidth: number, margin = 8) {
  const usableW = pdf.internal.pageSize.getWidth() - margin * 2;
  const usableH = pdf.internal.pageSize.getHeight() - margin * 2;
  const pxPerMm = canvas.width / usableW;
  const pagePx = Math.floor(usableH * pxPerMm);
  const ratio = canvas.width / cssWidth; // canvas pixels per CSS pixel
  const breaks = breaksCss.map((b) => Math.round(b * ratio));

  let y = 0;
  let page = 0;
  while (y < canvas.height) {
    let end = Math.min(canvas.height, y + pagePx);
    if (end < canvas.height) {
      // the last break that still fits, unless it would leave the page nearly empty
      const fit = breaks.filter((b) => b > y + pagePx * 0.4 && b <= end);
      if (fit.length) end = fit[fit.length - 1];
    }
    const h = end - y;
    const part = document.createElement("canvas");
    part.width = canvas.width;
    part.height = h;
    const ctx = part.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, part.width, part.height);
    ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    if (page > 0) pdf.addPage();
    pdf.addImage(part.toDataURL("image/jpeg", 0.95), "JPEG", margin, margin, usableW, h / pxPerMm);
    y = end;
    page++;
  }
}
