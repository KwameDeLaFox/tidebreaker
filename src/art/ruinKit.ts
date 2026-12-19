import { PALETTE as P, hash2, mulberry32 } from './palette';
import {
  fillPoly,
  line,
  pixelDisc,
  px,
  rect,
  type Ctx,
  type Point,
} from './pixel';

export interface StoneOptions {
  seed?: number;
  blockW?: number;
  blockH?: number;
  moss?: number;
  lit?: 'left' | 'top' | 'full';
  shadeSide?: 'left' | 'right' | 'none';
}

const STONE_TONES = [P.ruinStoneLight, P.ruinStoneMid, P.ruinStoneMid, P.ruinStoneShade];

/** Draw a masonry face with varied blocks, bevels, seams, cracks, and moss. */
export function stoneFace(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: StoneOptions = {},
): void {
  const seed = opts.seed ?? 1;
  const bw = opts.blockW ?? 20;
  const bh = opts.blockH ?? 10;
  const moss = opts.moss ?? 0.15;
  const rng = mulberry32(seed * 9173 + 13);
  rect(ctx, x, y, w, h, P.ruinStoneShade);
  let row = 0;
  for (let by = y; by < y + h; by += bh, row++) {
    const rowH = Math.min(bh, y + h - by);
    const offset = row % 2 === 0 ? 0 : -Math.floor(bw / 2);
    for (let bx = x + offset; bx < x + w; bx += bw) {
      const x0 = Math.max(x, bx);
      const x1 = Math.min(x + w, bx + bw);
      if (x1 <= x0) continue;
      const cellW = x1 - x0;
      const r = rng();
      let tone: string;
      if (r < 0.3) tone = STONE_TONES[0];
      else if (r < 0.7) tone = STONE_TONES[1];
      else if (r < 0.9) tone = STONE_TONES[2];
      else tone = STONE_TONES[3];
      // Inset block face
      rect(ctx, x0 + 1, by + 1, Math.max(0, cellW - 2), Math.max(0, rowH - 2), tone);
      // Warm top-left bevel, cool bottom-right seam
      if (cellW > 4 && rowH > 4) {
        rect(ctx, x0 + 1, by + 1, cellW - 2, 1, r > 0.35 ? P.ruinStoneHi : P.ruinStoneLight);
        rect(ctx, x0 + 1, by + 1, 1, rowH - 2, P.ruinStoneLight);
        rect(ctx, x0 + 1, by + rowH - 2, cellW - 2, 1, P.ruinStoneDeep);
        rect(ctx, x1 - 2, by + 2, 1, rowH - 3, P.ruinStoneShade);
      }
      // Chips and cracks
      if (r > 0.72 && cellW > 8 && rowH > 6) {
        const cx = x0 + 2 + Math.floor(rng() * (cellW - 5));
        const cy = by + 2 + Math.floor(rng() * (rowH - 4));
        rect(ctx, cx, cy, 1, 2, P.ruinStoneDeep);
        px(ctx, cx + 1, cy + 1, P.ruinStoneSeam);
        if (r > 0.9) px(ctx, cx + 2, cy + 2, P.ruinStoneDeep);
      }
      if (r < 0.14 && cellW > 10) {
        // Broken corner
        rect(ctx, x1 - 5, by + rowH - 3, 4, 2, P.ruinStoneDeep);
        px(ctx, x1 - 4, by + rowH - 4, P.ruinStoneShade);
      }
      // Moss in seams
      if (rng() < moss) {
        const mx = x0 + Math.floor(rng() * Math.max(1, cellW - 4));
        const mw = 2 + Math.floor(rng() * Math.min(6, Math.max(1, cellW - mx + x0 - 2)));
        const my = rng() > 0.5 ? by + 1 : by + rowH - 3;
        rect(ctx, mx, my, Math.min(mw, x1 - mx - 1), 2, rng() > 0.5 ? P.ruinStoneMoss : P.ruinLeafMid);
        if (rng() > 0.45) px(ctx, mx + 1, my - 1, P.ruinStoneMossLight);
      }
    }
  }
  if (opts.lit === 'left' || opts.lit === 'full') {
    rect(ctx, x, y, Math.max(2, Math.floor(w * 0.06)), h, P.ruinStoneLight);
    rect(ctx, x, y, 1, h, P.ruinStoneHi);
  }
  if (opts.lit === 'top' || opts.lit === 'full') {
    rect(ctx, x, y, w, 2, P.ruinStoneHi);
    rect(ctx, x, y + 2, w, 1, P.ruinStoneLight);
  }
  if (opts.shadeSide === 'right') {
    const sw = Math.max(3, Math.floor(w * 0.14));
    for (let yy = y; yy < y + h; yy += 2) {
      for (let xx = x + w - sw; xx < x + w; xx += 2) {
        if (hash2(xx, yy + seed) > 0.35) rect(ctx, xx, yy, 2, 2, P.ruinStoneDeep);
      }
    }
  } else if (opts.shadeSide === 'left') {
    const sw = Math.max(3, Math.floor(w * 0.14));
    for (let yy = y; yy < y + h; yy += 2) {
      for (let xx = x; xx < x + sw; xx += 2) {
        if (hash2(xx + seed, yy) > 0.4) rect(ctx, xx, yy, 2, 2, P.ruinStoneDeep);
      }
    }
  }
}

/** Carved relief band with repeating geometric motifs. */
export function carvedBand(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  seed = 1,
  motif: 'spiral' | 'step' | 'diamond' = 'spiral',
): void {
  rect(ctx, x, y, w, h, P.ruinStoneShade);
  rect(ctx, x, y, w, 1, P.ruinStoneHi);
  rect(ctx, x, y + h - 1, w, 1, P.ruinStoneDeep);
  rect(ctx, x, y + 1, w, 1, P.ruinCarveLight);
  const cell = h + 2;
  const count = Math.max(1, Math.floor(w / cell));
  for (let i = 0; i < count; i++) {
    const gx = x + Math.floor((i * w) / count) + Math.floor((w / count - 8) / 2);
    const gy = y + 2;
    const s = Math.min(8, h - 4);
    const dark = P.ruinCarveDark;
    const light = P.ruinCarveLight;
    if (motif === 'spiral') {
      // Square spiral, 7x7
      rect(ctx, gx, gy, 7, 1, dark);
      rect(ctx, gx + 6, gy, 1, 7, dark);
      rect(ctx, gx, gy + 6, 7, 1, dark);
      rect(ctx, gx, gy, 1, 6, dark);
      rect(ctx, gx + 2, gy + 2, 4, 1, dark);
      rect(ctx, gx + 5, gy + 2, 1, 3, dark);
      rect(ctx, gx + 2, gy + 4, 4, 1, dark);
      rect(ctx, gx + 2, gy + 2, 1, 3, dark);
      px(ctx, gx + 3, gy + 3, dark);
      rect(ctx, gx + 1, gy + 7, 6, 1, light);
      rect(ctx, gx + 7, gy + 1, 1, 6, light);
    } else if (motif === 'step') {
      for (let k = 0; k < 4; k++) {
        rect(ctx, gx + k, gy + k, 7 - k * 2, 1, dark);
        rect(ctx, gx + k, gy + 6 - k, 1, Math.max(1, 3 - k), dark);
        rect(ctx, gx + k + 1, gy + k + 1, 5 - k * 2, 1, k % 2 === 0 ? light : P.ruinStoneLight);
      }
    } else {
      rect(ctx, gx + 3, gy, 2, 2, dark);
      rect(ctx, gx + 2, gy + 2, 4, 3, dark);
      rect(ctx, gx + 3, gy + 5, 2, 2, dark);
      px(ctx, gx + 3, gy + 2, P.ruinStoneMossLight);
      px(ctx, gx + 4, gy + 4, P.ruinStoneHi);
    }
    if (i > 0 && hash2(seed, i) > 0.6) {
      rect(ctx, gx - 2, gy + Math.floor(hash2(i, seed + 4) * (s - 2)), 2, 2, P.ruinStoneMoss);
    }
  }
}

/** Weeping moss and short vines along a ledge. */
export function mossDrape(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  seed = 1,
  maxLen = 18,
): void {
  rect(ctx, x, y, w, 3, P.ruinLeafDark);
  for (let i = 0; i < w; i += 2) {
    const r = hash2(seed + i, 17);
    const len = Math.floor(r * r * maxLen) + 1;
    const col = r > 0.62 ? P.ruinVine : r > 0.32 ? P.ruinLeafMid : P.ruinLeafDark;
    rect(ctx, x + i, y - 1 + Math.floor(hash2(i, seed) * 2), 2, 2, col);
    if (len > 3) {
      const sway = Math.round(Math.sin(i * 0.6 + seed) * 1.5);
      for (let j = 0; j < len; j += 2) {
        rect(ctx, x + i + Math.round(Math.sin(j * 0.5 + i) * 1.2) + sway, y + 2 + j, 1, 2, col);
        if (j % 4 === 0 && r > 0.5) px(ctx, x + i + sway, y + 2 + j, P.ruinVineLight);
      }
    }
  }
}

export function hangingVine(ctx: Ctx, x: number, y: number, length: number, seed = 1): void {
  let cx = x;
  for (let i = 0; i < length; i++) {
    const ny = y + i;
    cx = x + Math.round(Math.sin(i * 0.17 + seed * 1.3) * (2 + i * 0.03));
    px(ctx, cx, ny, i % 3 === 0 ? P.ruinVineLight : P.ruinVine);
    if (i > 1 && i % 5 === 0) {
      const side = (i / 5 + seed) % 2 < 1 ? -1 : 1;
      rect(ctx, cx + side * 2, ny, 2, 1, P.ruinLeafMid);
      rect(ctx, cx + side * 3, ny - 1, 1, 2, P.ruinLeafLight);
      px(ctx, cx + side * 4, ny, P.ruinLeafBright);
    }
  }
  rect(ctx, cx - 1, y + length - 1, 2, 2, P.ruinVineLight);
}

function bezierPts(
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  x1: number,
  y1: number,
  steps: number,
): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * x0 + 2 * u * t * cx1 + t * t * x1,
      u * u * y0 + 2 * u * t * cy1 + t * t * y1,
    ]);
  }
  return pts;
}

/** A lush fern growing from a base point. */
export function fern(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  seed = 1,
  flip = false,
): void {
  const rng = mulberry32(seed * 337 + 5);
  const fronds = 6 + Math.floor(rng() * 3);
  const dir = flip ? -1 : 1;
  for (let i = 0; i < fronds; i++) {
    const spread = (i / (fronds - 1) - 0.5) * 2;
    const angle = spread * 1.15 * dir;
    const len = size * (0.7 + rng() * 0.35);
    const tipX = x + Math.sin(angle) * len;
    const tipY = y - Math.cos(angle) * len * 0.72 - size * 0.1;
    const ctrlX = x + Math.sin(angle) * len * 0.45;
    const ctrlY = y - len * (0.95 - Math.abs(spread) * 0.3);
    const pts = bezierPts(x, y, ctrlX, ctrlY, tipX, tipY, Math.max(8, Math.round(len / 3)));
    const shade = i % 3 === 0 ? P.ruinFernLight : i % 3 === 1 ? P.ruinFern : P.ruinLeafLight;
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1];
      const [bx, by] = pts[k];
      line(ctx, ax, ay, bx, by, P.ruinLeafDark, 2);
      line(ctx, ax, ay - 1, bx, by - 1, shade, 1);
    }
    // Leaflets along the stem
    for (let k = 2; k < pts.length - 1; k += 1) {
      const [bx, by] = pts[k];
      const prog = k / pts.length;
      const leafLen = Math.max(1, Math.round(size * 0.16 * (1 - prog * 0.55)));
      for (const side of [-1, 1]) {
        px(ctx, bx + side * 1, by - 1, shade);
        px(ctx, bx + side * leafLen, by - Math.ceil(leafLen * 0.45), side < 0 ? P.ruinFernHi : P.ruinFern);
        if (leafLen > 2) {
          px(ctx, bx + side * Math.ceil(leafLen * 0.6), by - Math.ceil(leafLen * 0.4), P.ruinFernLight);
        }
      }
    }
    const [tx, ty] = pts[pts.length - 1];
    px(ctx, tx, ty, P.ruinFernHi);
  }
  pixelDisc(ctx, x, y - 1, 2, P.ruinLeafDeep);
  px(ctx, x - 1, y - 2, P.ruinFernLight);
}

/** Broad-leaf jungle plant with large oval leaves. */
export function broadLeafPlant(ctx: Ctx, x: number, y: number, size: number, seed = 1): void {
  const rng = mulberry32(seed * 523 + 7);
  const leaves = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < leaves; i++) {
    const t = i / Math.max(1, leaves - 1);
    const spread = (t - 0.5) * 2;
    const angle = spread * 1.05;
    const len = size * (0.72 + rng() * 0.32);
    const tipX = x + Math.sin(angle) * len;
    const tipY = y - Math.cos(angle) * len - 2;
    const midX = x + Math.sin(angle) * len * 0.48;
    const midY = y - len * 0.62;
    // Stem
    line(ctx, x, y, midX, midY, P.ruinLeafDark, 2);
    line(ctx, x, y - 1, midX, midY - 1, P.ruinLeafMid, 1);
    // Leaf body as two bezier edges around the midrib
    const wLeaf = Math.max(3, len * 0.26);
    const upper: Point[] = [];
    const lower: Point[] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const cx = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * midX + u * u * tipX;
      const cy = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * midY + u * u * tipY;
      const bulge = Math.sin(u * Math.PI) * wLeaf;
      const nx = Math.cos(angle) * bulge;
      const ny = Math.sin(angle) * bulge * 0.6;
      upper.push([cx - nx, cy - ny * 0.4 - bulge * 0.35]);
      lower.push([cx + nx, cy + ny * 0.5 + bulge * 0.45]);
    }
    fillPoly(ctx, [...upper, ...lower.reverse()], i % 2 === 0 ? P.ruinLeafMid : P.ruinLeafDark);
    // Lit half
    const litPts: Point[] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const cx = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * midX + u * u * tipX;
      const cy = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * midY + u * u * tipY;
      litPts.push([cx, cy]);
    }
    for (let k = 0; k < upper.length; k += 2) {
      const [lx, ly] = litPts[k];
      px(ctx, lx - 1, ly, P.ruinLeafLight);
      px(ctx, lx - 2, ly + 1, P.ruinLeafBright);
    }
    // Midrib
    line(ctx, x, y, tipX, tipY, P.ruinLeafBright, 1);
    for (let k = 3; k < 8; k += 2) {
      const u = k / 8;
      const cx = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * midX + u * u * tipX;
      const cy = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * midY + u * u * tipY;
      px(ctx, cx - 2, cy - 1, P.ruinLeafHi);
      px(ctx, cx + 2, cy + 1, P.ruinLeafDark);
    }
  }
  pixelDisc(ctx, x, y, 3, P.ruinLeafDeep);
  px(ctx, x - 1, y - 2, P.ruinLeafLight);
}

export function grassTuft(ctx: Ctx, x: number, y: number, size: number, seed = 1): void {
  const rng = mulberry32(seed * 71 + 3);
  const blades = 5 + Math.floor(rng() * 5);
  for (let i = 0; i < blades; i++) {
    const off = Math.round((i - blades / 2) * 2.2 + (rng() - 0.5) * 2);
    const h = Math.max(2, Math.round(size * (0.45 + rng() * 0.6)));
    const bend = Math.round((rng() - 0.5) * size * 0.35);
    for (let j = 0; j < h; j += 1) {
      const bx = x + off + Math.round((bend * j) / h);
      px(ctx, bx, y - j, j > h * 0.62 ? P.ruinFernHi : j > h * 0.3 ? P.ruinFernLight : P.ruinLeafLight);
    }
    px(ctx, x + off + bend, y - h, P.ruinFernHi);
  }
  rect(ctx, x - Math.round(size * 0.35), y, Math.round(size * 0.7), 1, P.ruinLeafDark);
}

/** Faceted mossy boulder with a lit upper-left face. */
export function rock(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  seed = 1,
  moss = 0.55,
): void {
  const rng = mulberry32(seed * 211 + 19);
  const points: Point[] = [
    [x - w / 2, y],
    [x - w * 0.44, y - h * 0.48],
    [x - w * 0.22, y - h * 0.86],
    [x - w * 0.04, y - h],
    [x + w * 0.18, y - h * 0.9],
    [x + w * 0.4, y - h * 0.58],
    [x + w / 2, y - h * 0.08],
    [x + w * 0.36, y],
  ];
  fillPoly(ctx, points, P.ruinRockMid);
  // Lit upper-left plane
  fillPoly(
    ctx,
    [
      [x - w * 0.44, y - h * 0.48],
      [x - w * 0.22, y - h * 0.86],
      [x - w * 0.04, y - h],
      [x + w * 0.04, y - h * 0.48],
      [x - w * 0.18, y - h * 0.2],
      [x - w * 0.42, y - h * 0.1],
    ],
    P.ruinRockLight,
  );
  // Shaded right face
  fillPoly(
    ctx,
    [
      [x + w * 0.04, y - h * 0.48],
      [x + w * 0.18, y - h * 0.9],
      [x + w * 0.4, y - h * 0.58],
      [x + w / 2, y - h * 0.08],
      [x + w * 0.34, y],
      [x + w * 0.12, y - h * 0.12],
    ],
    P.ruinRockShade,
  );
  fillPoly(
    ctx,
    [
      [x + w * 0.18, y - h * 0.9],
      [x + w * 0.4, y - h * 0.58],
      [x + w * 0.3, y - h * 0.38],
      [x + w * 0.12, y - h * 0.62],
    ],
    P.ruinRockDark,
  );
  // Edge highlights and cracks
  line(ctx, x - w * 0.43, y - h * 0.48, x - w * 0.04, y - h, P.ruinStoneHi, 1);
  line(ctx, x - w * 0.04, y - h, x + w * 0.16, y - h * 0.9, P.ruinRockLight, 1);
  px(ctx, x - w * 0.16, y - h * 0.72, P.sprayWhite);
  px(ctx, x - w * 0.22, y - h * 0.65, P.ruinStoneHi);
  line(ctx, x + w * 0.04, y - h * 0.48, x + w * 0.2, y - h * 0.1, P.ruinRockDark, 1);
  line(ctx, x - w * 0.18, y - h * 0.2, x - w * 0.08, y - h * 0.42, P.ruinRockShade, 1);
  // Base shadow
  rect(ctx, x - w * 0.5, y - 2, w, 2, P.ruinRockDark);
  // Moss cap
  if (rng() < moss) {
    const mw = w * (0.28 + rng() * 0.28);
    const mx = x - w * 0.33 + rng() * (w * 0.3);
    for (let i = 0; i < 5; i++) {
      const px0 = mx + (rng() - 0.5) * mw;
      const py0 = y - h * (0.72 + rng() * 0.22);
      pixelDisc(ctx, px0, py0, 2 + rng() * 2.5, i % 2 === 0 ? P.ruinStoneMoss : P.ruinLeafMid);
      px(ctx, px0 - 1, py0 - 2, P.ruinStoneMossLight);
    }
    for (let i = 0; i < 3; i++) {
      const gx = x - w * 0.2 + rng() * w * 0.45;
      grassTuft(ctx, gx, y - h * 0.35, 6 + rng() * 5, seed + i);
    }
  }
}

/** Soft, layered canopy mound. Highlights sit on the upper-left edge. */
export function canopyCluster(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed = 1,
  depth = 0,
): void {
  const rng = mulberry32(seed * 733 + depth * 41 + 3);
  type Clump = { x: number; y: number; r: number };
  const clumps: Clump[] = [];
  const count = depth === 0 ? 30 : 16;
  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng());
    clumps.push({
      x: cx + Math.cos(ang) * rx * rad * 0.92,
      y: cy + Math.sin(ang) * ry * rad * 0.88,
      r: (depth === 0 ? 5 : 3) + rng() * Math.max(5, ry * 0.26),
    });
  }

  // Soft shadow under the lower-right side of the canopy.
  for (const c of clumps) {
    if (rng() > 0.3) pixelDisc(ctx, c.x + 2, c.y + 3, c.r + 1, P.ruinLeafDeep);
  }
  // Dark base leaf masses.
  for (let i = 0; i < clumps.length; i++) {
    const c = clumps[i];
    pixelDisc(ctx, c.x, c.y, c.r, i % 4 === 0 ? P.ruinCanopyMidShade : P.ruinLeafDark);
  }
  // Mid-green leaf clumps shifted toward the upper-left light.
  for (let i = 0; i < clumps.length; i++) {
    const c = clumps[i];
    const r = c.r * 0.72;
    pixelDisc(ctx, c.x - c.r * 0.26, c.y - c.r * 0.3, r, i % 3 === 0 ? P.ruinCanopyMid : P.ruinLeafMid);
  }
  // Sunlit tips.
  for (let i = 0; i < clumps.length; i++) {
    const c = clumps[i];
    if (i % 4 === 3) continue;
    const r = c.r * 0.46;
    pixelDisc(ctx, c.x - c.r * 0.48, c.y - c.r * 0.52, r, i % 3 === 0 ? P.ruinLeafBright : P.ruinLeafLight);
    if (i % 5 === 0) {
      rect(ctx, c.x - c.r * 0.65, c.y - c.r * 0.85, 2, 2, P.ruinLeafBright);
      px(ctx, c.x - c.r * 0.65, c.y - c.r * 0.85, P.ruinLeafHi);
    }
  }
  // Small leaf tufts break up the silhouette so the crown is not a smooth blob.
  for (let i = 0; i < 38; i++) {
    const ang = rng() * Math.PI * 2;
    const rr = 0.78 + rng() * 0.34;
    const lx = cx + Math.cos(ang) * rx * rr;
    const ly = cy + Math.sin(ang) * ry * rr;
    const lit = Math.sin(ang) < 0.1 || Math.cos(ang) < -0.15;
    const tw = 2 + Math.floor(rng() * 3);
    rect(ctx, lx, ly, tw, 2, lit ? P.ruinLeafLight : P.ruinLeafDark);
    px(ctx, lx, ly, lit ? P.ruinLeafBright : P.ruinLeafDeep);
    if (lit && rng() > 0.55) px(ctx, lx - 1, ly - 1, P.ruinLeafHi);
  }

  if (depth < 1) {
    canopyCluster(ctx, cx - rx * 0.45, cy + ry * 0.28, rx * 0.5, ry * 0.5, seed + 17, depth + 1);
    canopyCluster(ctx, cx + rx * 0.42, cy + ry * 0.22, rx * 0.52, ry * 0.55, seed + 31, depth + 1);
  }
}

/** A detailed palm with a ringed trunk and arching fronds. */
export function palm(
  ctx: Ctx,
  x: number,
  y: number,
  height: number,
  seed = 1,
  lean = 0,
): void {
  const rng = mulberry32(seed * 173 + 9);
  const topX = x + lean;
  const topY = y - height;
  const steps = Math.max(10, Math.round(height / 3));
  // Trunk
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const px0 = x + (topX - x) * (t * t * 0.85 + t * 0.15);
    const py0 = y - (y - topY) * t;
    const wT = 6 - t * 2;
    rect(ctx, px0 - wT / 2 - 1, py0 - 3, wT + 2, 4, P.ruinTrunkDark);
    rect(ctx, px0 - wT / 2, py0 - 3, wT, 3, i % 3 === 0 ? P.ruinTrunkLight : P.ruinTrunk);
    rect(ctx, px0 - wT / 2, py0 - 3, 1, 3, P.ruinTrunkLight);
    if (i % 3 === 1) rect(ctx, px0 + wT / 2 - 2, py0 - 3, 2, 3, P.ruinTrunkMoss);
  }
  // Root flare
  pixelDisc(ctx, x, y - 1, 5, P.ruinTrunkDark);
  rect(ctx, x - 7, y - 2, 14, 3, P.ruinTrunkDark);
  px(ctx, x - 4, y - 3, P.ruinTrunkLight);
  px(ctx, x + 3, y - 2, P.ruinTrunk);

  // Fronds radiate from the crown
  const crownR = height * 0.3;
  const fronds = 9 + Math.floor(rng() * 3);
  for (let i = 0; i < fronds; i++) {
    const ang = -Math.PI + (i / (fronds - 1)) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const len = crownR * (0.8 + rng() * 0.42);
    const droop = len * (0.35 + rng() * 0.28);
    const ex = topX + Math.cos(ang) * len;
    const ey = topY + Math.sin(ang) * len * 0.55 + droop;
    const ctrlX = topX + Math.cos(ang) * len * 0.55;
    const ctrlY = topY + Math.sin(ang) * len * 0.3 - len * 0.28;
    const pts = bezierPts(topX, topY, ctrlX, ctrlY, ex, ey, 12);
    const mainCol = i % 3 === 0 ? P.ruinLeafLight : i % 3 === 1 ? P.ruinLeafMid : P.ruinLeafDark;
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1];
      const [bx, by] = pts[k];
      line(ctx, ax, ay + 1, bx, by + 1, P.ruinLeafDeep, 2);
      line(ctx, ax, ay, bx, by, mainCol, 2);
    }
    for (let k = 2; k < pts.length; k += 1) {
      const [bx, by] = pts[k];
      const prog = k / pts.length;
      const leafLen = Math.max(2, Math.round(crownR * 0.26 * (1 - prog * 0.5)));
      for (const side of [-1, 1]) {
        const lx = bx + side * Math.round(Math.cos(ang) * 1.5);
        const ly = by + side * leafLen;
        px(ctx, lx, ly, side < 0 ? P.ruinLeafBright : P.ruinLeafLight);
        px(ctx, bx + side * 1, by + side * Math.ceil(leafLen * 0.55), mainCol);
        if (leafLen > 3) px(ctx, lx - 1, ly - 1, P.ruinLeafHi);
      }
    }
    const [tx, ty] = pts[pts.length - 1];
    px(ctx, tx, ty, P.ruinLeafBright);
    px(ctx, tx + Math.cos(ang) * 2, ty + 2, P.ruinLeafMid);
  }
  // Coconuts and crown shadow
  pixelDisc(ctx, topX, topY + 2, 4, P.ruinTrunkDark);
  pixelDisc(ctx, topX - 3, topY + 2, 2, P.ruinTrunk);
  pixelDisc(ctx, topX + 3, topY + 3, 2, P.ruinTrunk);
  px(ctx, topX - 4, topY, P.ruinTrunkLight);
  px(ctx, topX - 1, topY - 2, P.ruinLeafHi);
}

/** Gnarled jungle trunk with buttress roots and bark highlights. */
export function treeTrunk(
  ctx: Ctx,
  x: number,
  baseY: number,
  topY: number,
  width: number,
  seed = 1,
  lean = 0,
): void {
  const rng = mulberry32(seed * 421 + 11);
  const height = baseY - topY;
  const steps = Math.max(8, Math.round(height / 4));
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const cx = x + lean * (t * t) + Math.sin(t * 4.2 + seed) * width * 0.2 * (1 - t);
    const cy = baseY - height * t;
    const w = width * (1 - t * 0.42) * (1 + Math.sin(t * 7 + seed) * 0.08);
    rect(ctx, cx - w / 2 - 1, cy - 4, w + 2, 5, P.ruinTrunkDark);
    rect(ctx, cx - w / 2, cy - 4, w, 4, i % 4 === 0 ? P.ruinTrunkLight : P.ruinTrunk);
    rect(ctx, cx - w / 2, cy - 4, Math.max(1, w * 0.22), 4, P.ruinTrunkLight);
    rect(ctx, cx + w / 2 - 2, cy - 4, 2, 4, P.ruinTrunkDark);
    if (rng() > 0.55) px(ctx, cx + (rng() - 0.5) * w, cy - 3, P.ruinTrunkMoss);
    if (rng() > 0.72) px(ctx, cx - w * 0.2, cy - 2, P.ruinTrunkDark);
  }
  // Buttress roots
  for (const side of [-1, 1]) {
    const rx = x + side * width * 0.4;
    fillPoly(
      ctx,
      [
        [rx, baseY - height * 0.22],
        [x + side * width * 1.25, baseY],
        [x + side * width * 0.9, baseY + 2],
        [x + side * width * 0.22, baseY + 1],
      ],
      side < 0 ? P.ruinTrunk : P.ruinTrunkDark,
    );
    line(
      ctx,
      x + side * width * 0.55,
      baseY - height * 0.08,
      x + side * width * 1.05,
      baseY,
      side < 0 ? P.ruinTrunkLight : P.ruinTrunk,
      1,
    );
  }
  rect(ctx, x - width * 1.15, baseY, width * 2.3, 3, P.ruinLeafDeep);
}

/** A cluster of foliage where a branch ends. */
export function leafSpray(ctx: Ctx, x: number, y: number, size: number, seed = 1): void {
  const rng = mulberry32(seed * 97 + 3);
  for (let i = 0; i < 16; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = rng() * size;
    const lx = x + Math.cos(ang) * dist;
    const ly = y + Math.sin(ang) * dist * 0.6;
    const len = 2 + rng() * size * 0.24;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang) * 0.6 - 0.3;
    line(ctx, lx, ly, lx + dx * len, ly + dy * len, i % 3 === 0 ? P.ruinLeafLight : P.ruinLeafMid, 2);
    px(ctx, lx + dx * len, ly + dy * len, P.ruinLeafBright);
  }
}

/** Draws a small carved glyph block, useful for fallen stones and lintels. */
export function glyphBlock(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 1): void {
  rect(ctx, x, y, w, h, P.ruinStoneDeep);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, P.ruinStoneMid);
  rect(ctx, x + 1, y + 1, w - 2, 2, P.ruinStoneLight);
  rect(ctx, x + 1, y + 1, 2, h - 2, P.ruinStoneLight);
  rect(ctx, x + 1, y + h - 3, w - 2, 2, P.ruinStoneShade);
  carvedBand(ctx, x + 4, y + 4, Math.max(6, w - 8), Math.max(6, h - 8), seed, 'spiral');
}
