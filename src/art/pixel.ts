export type Ctx = CanvasRenderingContext2D;
export type Point = [number, number];

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function getCtx(canvas: HTMLCanvasElement): Ctx {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function px(ctx: Ctx, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

export function hline(ctx: Ctx, x: number, y: number, length: number, color: string): void {
  rect(ctx, x, y, length, 1, color);
}

export function vline(ctx: Ctx, x: number, y: number, length: number, color: string): void {
  rect(ctx, x, y, 1, length, color);
}

export function line(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
): void {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - x);
  const dy = -Math.abs(ty - y);
  const sx = x < tx ? 1 : -1;
  const sy = y < ty ? 1 : -1;
  let err = dx + dy;
  const half = Math.floor(thickness / 2);
  for (let guard = 0; guard < 10000; guard++) {
    if (thickness <= 1) {
      px(ctx, x, y, color);
    } else {
      rect(ctx, x - half, y - half, thickness, thickness, color);
    }
    if (x === tx && y === ty) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

export function strokePoly(ctx: Ctx, pts: Point[], color: string, thickness = 1): void {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    line(ctx, a[0], a[1], b[0], b[1], color, thickness);
  }
}

export function fillPoly(ctx: Ctx, pts: Point[], color: string): void {
  if (pts.length < 3) return;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  ctx.fillStyle = color;
  const yStart = Math.ceil(minY);
  const yEnd = Math.floor(maxY);
  for (let y = yStart; y <= yEnd; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + (b[0] - a[0]) * t);
      }
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.ceil(xs[i]);
      const xb = Math.floor(xs[i + 1]);
      if (xb >= xa) ctx.fillRect(xa, y, xb - xa + 1, 1);
    }
  }
}

export function mirrorPts(pts: Point[], cx: number): Point[] {
  return pts.map(([x, y]) => [cx * 2 - x, y]);
}

export function fillPolySym(ctx: Ctx, pts: Point[], color: string, cx: number): void {
  fillPoly(ctx, pts, color);
  fillPoly(ctx, mirrorPts(pts, cx), color);
}

export function pixelDisc(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  const rr = Math.max(0, r);
  const y0 = Math.floor(cy - rr);
  const y1 = Math.ceil(cy + rr);
  ctx.fillStyle = color;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const d2 = rr * rr - dy * dy;
    if (d2 < 0) continue;
    const half = Math.sqrt(d2);
    const xa = Math.ceil(cx - half - 0.5);
    const xb = Math.floor(cx + half - 0.5);
    if (xb >= xa) ctx.fillRect(xa, y, xb - xa + 1, 1);
  }
}

export function pixelRing(
  ctx: Ctx,
  cx: number,
  cy: number,
  outer: number,
  thickness: number,
  color: string,
): void {
  const inner = Math.max(0, outer - thickness);
  const y0 = Math.floor(cy - outer);
  const y1 = Math.ceil(cy + outer);
  ctx.fillStyle = color;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const out2 = outer * outer - dy * dy;
    if (out2 < 0) continue;
    const outHalf = Math.sqrt(out2);
    const in2 = inner * inner - dy * dy;
    const inHalf = in2 > 0 ? Math.sqrt(in2) : 0;
    const outA = Math.ceil(cx - outHalf - 0.5);
    const outB = Math.floor(cx + outHalf - 0.5);
    const inA = Math.ceil(cx - inHalf - 0.5);
    const inB = Math.floor(cx + inHalf - 0.5);
    if (in2 <= 0) {
      if (outB >= outA) ctx.fillRect(outA, y, outB - outA + 1, 1);
    } else {
      if (inA - 1 >= outA) ctx.fillRect(outA, y, inA - outA, 1);
      if (outB >= inB + 1) ctx.fillRect(inB + 1, y, outB - inB, 1);
    }
  }
}

export function pixelEllipse(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  ctx.fillStyle = color;
  for (let y = y0; y <= y1; y++) {
    const dy = (y + 0.5 - cy) / Math.max(0.001, ry);
    const k = 1 - dy * dy;
    if (k < 0) continue;
    const half = rx * Math.sqrt(k);
    const xa = Math.ceil(cx - half - 0.5);
    const xb = Math.floor(cx + half - 0.5);
    if (xb >= xa) ctx.fillRect(xa, y, xb - xa + 1, 1);
  }
}

/** Limit rows to a vertical range so ring drawing can clip at the waterline. */
export function pixelRingClipped(
  ctx: Ctx,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  color: string,
  minY: number,
  maxY: number,
): void {
  const y0 = Math.max(Math.floor(minY), Math.floor(cy - outer));
  const y1 = Math.min(Math.floor(maxY), Math.ceil(cy + outer));
  ctx.fillStyle = color;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const out2 = outer * outer - dy * dy;
    if (out2 < 0) continue;
    const outHalf = Math.sqrt(out2);
    const in2 = inner * inner - dy * dy;
    const inHalf = in2 > 0 ? Math.sqrt(in2) : 0;
    const outA = Math.ceil(cx - outHalf - 0.5);
    const outB = Math.floor(cx + outHalf - 0.5);
    const inA = Math.ceil(cx - inHalf - 0.5);
    const inB = Math.floor(cx + inHalf - 0.5);
    if (in2 <= 0) {
      if (outB >= outA) ctx.fillRect(outA, y, outB - outA + 1, 1);
    } else {
      if (inA - 1 >= outA) ctx.fillRect(outA, y, inA - outA, 1);
      if (outB >= inB + 1) ctx.fillRect(inB + 1, y, outB - inB, 1);
    }
  }
}

export function mod(value: number, period: number): number {
  return ((value % period) + period) % period;
}
