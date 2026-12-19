import { PALETTE as P, hash2, mulberry32 } from './palette';
import {
  createCanvas,
  getCtx,
  line,
  pixelDisc,
  pixelEllipse,
  px,
  rect,
  type Ctx,
} from './pixel';

export const CLOUD_TILE_W = 840;
export const CLOUD_TILE_H = 150;
export const MOUNTAIN_TILE_W = 960;
export const MOUNTAIN_FAR_H = 118;
export const MOUNTAIN_NEAR_H = 94;
export const CANOPY_TILE_W = 960;
export const CANOPY_H = 104;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function ditherGradient(
  ctx: Ctx,
  x0: number,
  y0: number,
  w: number,
  h: number,
  top: string,
  bottom: string,
  cell = 2,
): void {
  for (let by = 0; by < h; by += cell) {
    for (let bx = 0; bx < w; bx += cell) {
      const t = (by + cell / 2) / h;
      const threshold = (BAYER4[(by / cell) % 4][(bx / cell) % 4] + 0.5) / 16;
      ctx.fillStyle = t > threshold ? bottom : top;
      ctx.fillRect(x0 + bx, y0 + by, Math.min(cell, w - bx), Math.min(cell, h - by));
    }
  }
}

// ---------------------------------------------------------------------- sky
let skyCache: { key: string; canvas: HTMLCanvasElement } | null = null;

export function getRuinSky(width: number, horizonY: number): HTMLCanvasElement {
  const key = `${width}x${horizonY}`;
  if (skyCache && skyCache.key === key) return skyCache.canvas;
  const h = horizonY + 16;
  const canvas = createCanvas(width, h);
  const ctx = getCtx(canvas);

  const stops: Array<{ y: number; color: string }> = [
    { y: 0, color: P.ruinSkyTop },
    { y: Math.round(h * 0.28), color: P.ruinSkyMid },
    { y: Math.round(h * 0.58), color: P.ruinSkyLow },
    { y: Math.round(h * 0.84), color: P.ruinSkyHaze },
    { y: h, color: '#dfeade' },
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    ditherGradient(ctx, 0, a.y, width, b.y - a.y, a.color, b.color, 2);
  }

  // Soft, warm sun haze high on the left. It stays subtle so it never reads as a disc.
  const sunX = Math.round(width * 0.17);
  const sunY = Math.round(horizonY * 0.3);
  const rMax = Math.round(horizonY * 0.44);
  for (let y = Math.max(0, sunY - rMax); y < Math.min(h, sunY + rMax); y++) {
    for (let x = Math.max(0, sunX - rMax); x < Math.min(width, sunX + rMax); x++) {
      const dx = x - sunX;
      const dy = (y - sunY) * 1.3;
      const dist = Math.hypot(dx, dy) / rMax;
      if (dist >= 1) continue;
      const strength = (1 - dist) * (1 - dist);
      const threshold = (BAYER4[y % 4][x % 4] + 0.5) / 16;
      if (strength > threshold + 0.22) {
        px(ctx, x, y, dist < 0.12 ? '#e9e1c3' : dist < 0.34 ? P.ruinSkyHaze : P.ruinSkyLow);
      }
    }
  }
  // A few faint high streaks
  for (let i = 0; i < 5; i++) {
    const sy = Math.round(h * (0.1 + hash2(i, 31) * 0.3));
    const sx = Math.round(hash2(i, 32) * width);
    const len = 24 + Math.floor(hash2(i, 33) * 64);
    for (let k = 0; k < len; k += 4) {
      const yy = sy + Math.round(Math.sin(k * 0.2 + i) * 1.2);
      px(ctx, (sx + k) % width, yy, k % 8 === 0 ? P.ruinCloudMid : P.ruinSkyLow);
    }
  }

  skyCache = { key, canvas };
  return canvas;
}

// ------------------------------------------------------------------- clouds
function buildCloudTile(): HTMLCanvasElement {
  const canvas = createCanvas(CLOUD_TILE_W, CLOUD_TILE_H);
  const ctx = getCtx(canvas);

  const drawCloud = (
    cx: number,
    cy: number,
    width: number,
    height: number,
    seed: number,
  ): void => {
    const rng = mulberry32(seed * 137 + 9);

    // Wide, flat blue-gray base and mid body (lozenge shapes, not spheres).
    pixelEllipse(ctx, cx + 4, cy + height * 0.34, width * 0.52, height * 0.26, P.ruinCloudShadow);
    pixelEllipse(ctx, cx, cy + height * 0.22, width * 0.46, height * 0.24, P.ruinCloudDeep);
    pixelEllipse(ctx, cx + 3, cy + height * 0.12, width * 0.5, height * 0.26, P.ruinCloudShadow);
    pixelEllipse(ctx, cx, cy + height * 0.02, width * 0.42, height * 0.26, P.ruinCloudMid);

    // Small billowing crowns across the top edge.
    const crowns = 6 + Math.floor(rng() * 3);
    for (let i = 0; i < crowns; i++) {
      const t = i / (crowns - 1) - 0.5;
      const px0 = cx + t * width * 0.7 + (rng() - 0.5) * 8;
      const profile = 1 - Math.abs(t) * 1.3;
      const r = height * (0.18 + Math.max(0, profile) * 0.2 + rng() * 0.07);
      const py0 = cy - height * (0.06 + profile * 0.12) + (rng() - 0.5) * 4;
      pixelDisc(ctx, px0 + 2, py0 + 3, r + 1, P.ruinCloudShadow);
      pixelDisc(ctx, px0, py0, r, P.ruinCloudMid);
      pixelDisc(ctx, px0 - r * 0.3, py0 - r * 0.35, r * 0.64, P.ruinCloudLight);
      if (rng() > 0.4) rect(ctx, px0 - r * 0.15, py0 - r * 0.75, Math.max(2, r * 0.4), 2, P.ruinCloudLight);
    }

    // Long horizontal streaks give the cloud a windswept base.
    for (let i = 0; i < 5; i++) {
      const sy = cy + Math.round(height * (0.08 + rng() * 0.36));
      const sw = width * (0.2 + rng() * 0.34);
      const sx = cx - width * 0.44 + rng() * (width * 0.88 - sw);
      rect(ctx, sx, sy, sw, 2, i % 2 === 0 ? P.ruinCloudShadow : P.ruinCloudMid);
      rect(ctx, sx + 4, sy - 2, sw * 0.55, 1, P.ruinCloudLight);
    }
    rect(ctx, cx - width * 0.68, cy + height * 0.2, width * 0.36, 2, P.ruinCloudShadow);
    rect(ctx, cx - width * 0.6, cy + height * 0.26, width * 0.2, 1, P.ruinCloudMid);
    rect(ctx, cx + width * 0.22, cy + height * 0.04, width * 0.4, 2, P.ruinCloudMid);
    rect(ctx, cx + width * 0.3, cy + height * 0.08, width * 0.22, 1, P.ruinCloudShadow);

    // Dithered dissolve at the ends
    for (let i = 0; i < 22; i++) {
      const ex = cx + (rng() - 0.5) * width * 1.36;
      const ey = cy + (rng() - 0.5) * height * 0.8;
      px(ctx, ex, ey, rng() > 0.5 ? P.ruinCloudMid : P.ruinCloudShadow);
    }
  };

  drawCloud(150, 62, 230, 42, 1);
  drawCloud(420, 40, 180, 32, 2);
  drawCloud(658, 68, 220, 40, 3);
  drawCloud(796, 120, 120, 20, 4);
  drawCloud(68, 120, 128, 22, 5);

  return canvas;
}

// ---------------------------------------------------------------- mountains
function ridgeHeight(
  x: number,
  tileW: number,
  base: number,
  parts: Array<[number, number, number]>,
): number {
  let h = base;
  for (const [cycles, amp, phase] of parts) {
    h += Math.sin((x / tileW) * Math.PI * 2 * cycles + phase) * amp;
  }
  return h;
}

function buildMountainTile(
  tileW: number,
  tileH: number,
  base: number,
  parts: Array<[number, number, number]>,
  colors: { light: string; mid: string; shade: string; deep: string; haze: string },
  seed: number,
): HTMLCanvasElement {
  const canvas = createCanvas(tileW, tileH);
  const ctx = getCtx(canvas);
  const heights = new Float32Array(tileW);
  for (let x = 0; x < tileW; x++) heights[x] = ridgeHeight(x, tileW, base, parts);
  const noise = mulberry32(seed * 7919 + 3);

  for (let x = 0; x < tileW; x++) {
    const h = heights[x];
    const top = Math.round(tileH - h);
    const slope = heights[(x + 3) % tileW] - heights[(x - 3 + tileW) % tileW];
    // Lit left-facing slopes, shaded right-facing slopes.
    let topTone: string;
    if (slope > 0.15) topTone = colors.light;
    else if (slope < -0.15) topTone = colors.shade;
    else topTone = colors.mid;
    const facetH = Math.max(8, Math.round(h * 0.38));
    rect(ctx, x, top, 1, tileH - top, colors.mid);
    rect(ctx, x, top, 1, facetH, topTone);
    rect(ctx, x, top, 1, 2, colors.light);
    // Tree-like ridge teeth on the silhouette
    if (hash2(x, seed) > 0.72 && x % 3 === 0) {
      rect(ctx, x, top - 2 - Math.floor(hash2(x, seed + 4) * 3), 2, 4, topTone);
    }
    // Lower body: faceted shade that dissolves into organic mist toward the foot.
    const lowerStart = top + facetH;
    const lowerH = tileH - lowerStart;
    if (lowerH > 0) {
      rect(ctx, x, lowerStart, 1, lowerH, colors.shade);
      const mistStart = tileH - 32;
      for (let y = lowerStart; y < tileH; y++) {
        const r = noise();
        if (y >= mistStart) {
          const t = (y - mistStart) / 32;
          if (r < t * 0.78) {
            rect(ctx, x, y, 1, 1, colors.haze);
          } else if (r < t * 0.78 + 0.08) {
            rect(ctx, x, y, 1, 1, colors.deep);
          }
        } else if (r < 0.1) {
          rect(ctx, x, y, 1, 1, colors.deep);
        } else if (r < 0.2) {
          rect(ctx, x, y, 1, 1, colors.mid);
        }
      }
    }
  }
  return canvas;
}

// ------------------------------------------------------------------- canopy
function buildCanopyTile(): HTMLCanvasElement {
  const tileW = CANOPY_TILE_W;
  const H = CANOPY_H;
  const canvas = createCanvas(tileW, H);
  const ctx = getCtx(canvas);
  const rng = mulberry32(5701);

  type Ramp = [string, string, string, string, string]; // deep, dark, mid, light, bright
  const FAR: Ramp = [
    P.ruinCanopyFarShade,
    P.ruinCanopyFarShade,
    P.ruinCanopyFar,
    P.ruinCanopyFarLight,
    P.ruinMist,
  ];
  const MID: Ramp = [
    P.ruinCanopyMidShade,
    P.ruinCanopyMidShade,
    P.ruinCanopyMid,
    P.ruinCanopyMidLight,
    P.ruinLeafBright,
  ];
  const NEAR: Ramp = [
    P.ruinLeafDeep,
    P.ruinCanopyDark,
    P.ruinCanopyMidShade,
    P.ruinCanopyMid,
    P.ruinCanopyMidLight,
  ];

  const leafMass = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    ramp: Ramp,
    seed: number,
  ): void => {
    const r = mulberry32(seed * 199 + 7);
    type Cl = { x: number; y: number; r: number };
    const clumps: Cl[] = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const ang = r() * Math.PI * 2;
      const rad = Math.sqrt(r());
      clumps.push({
        x: cx + Math.cos(ang) * rx * rad * 0.9,
        y: cy + Math.sin(ang) * ry * rad * 0.85,
        r: Math.max(3, ry * (0.28 + r() * 0.28)),
      });
    }
    for (const c of clumps) pixelDisc(ctx, c.x + 2, c.y + 3, c.r + 1, ramp[0]);
    for (let i = 0; i < clumps.length; i++) {
      const c = clumps[i];
      pixelDisc(ctx, c.x, c.y, c.r, i % 3 === 0 ? ramp[2] : ramp[1]);
    }
    for (let i = 0; i < clumps.length; i++) {
      const c = clumps[i];
      if (i % 4 === 3) continue;
      pixelDisc(ctx, c.x - c.r * 0.3, c.y - c.r * 0.34, c.r * 0.62, ramp[2]);
    }
    for (let i = 0; i < clumps.length; i++) {
      const c = clumps[i];
      if (i % 4 !== 0) continue;
      pixelDisc(ctx, c.x - c.r * 0.5, c.y - c.r * 0.52, c.r * 0.38, ramp[3]);
      rect(ctx, c.x - c.r * 0.72, c.y - c.r * 0.72, 3, 1, ramp[4]);
      if (i % 8 === 0) px(ctx, c.x - c.r * 0.55, c.y - c.r * 0.86, ramp[4]);
    }
    // Jagged leafy edge
    for (let i = 0; i < 12; i++) {
      const ang = r() * Math.PI * 2;
      const lx = cx + Math.cos(ang) * rx * (0.82 + r() * 0.24);
      const ly = cy + Math.sin(ang) * ry * (0.82 + r() * 0.24);
      const lit = Math.sin(ang) < 0 || Math.cos(ang) < -0.2;
      rect(ctx, lx, ly, 2 + Math.floor(r() * 3), 2, lit ? ramp[2] : ramp[0]);
      if (lit) px(ctx, lx, ly, ramp[3]);
    }
  };

  const drawWrapped = (x: number, fn: (dx: number) => void): void => {
    fn(x - tileW);
    fn(x);
    fn(x + tileW);
  };

  // ---- Far layer: a low hazy tree line across the whole tile with taller groves at the sides.
  for (let i = 0; i < 16; i++) {
    const tx = (i / 16) * tileW + (rng() - 0.5) * 30;
    const top = 66 + rng() * 14;
    const rx = 34 + rng() * 16;
    const ry = 16 + rng() * 9;
    drawWrapped(tx, (dx) => leafMass(dx, top + ry * 0.5, rx, ry, FAR, 700 + i));
  }
  for (const [gx, gy, grx, gry, sd] of [
    [140, 46, 84, 34, 801],
    [252, 58, 56, 26, 802],
    [742, 48, 84, 34, 803],
    [852, 60, 56, 26, 804],
  ] as Array<[number, number, number, number, number]>) {
    drawWrapped(gx, (dx) => leafMass(dx, gy, grx, gry, FAR, sd));
  }
  rect(ctx, 0, 80, tileW, H - 80, P.ruinCanopyFarShade);
  for (let x = 0; x < tileW; x += 4) {
    const top = 74 + Math.floor(hash2(x, 5702) * 10);
    rect(ctx, x, top, 4, H - top, P.ruinCanopyFarShade);
    if (hash2(x, 5703) > 0.55) rect(ctx, x, top + 2, 2, 4, P.ruinCanopyFar);
  }

  // ---- Distant ruined temple tops peeking from the tree line
  const drawTempleTop = (cx: number, baseY: number, w: number, h: number): void => {
    drawWrapped(cx, (dx) => {
      const x0 = Math.round(dx - w / 2);
      rect(ctx, x0, baseY - h, w, h, P.ruinCanopyFarShade);
      rect(ctx, x0 + 2, baseY - h, Math.floor(w * 0.45), h, '#5e8d84');
      rect(ctx, x0 + 4, baseY - h - 6, w - 8, 6, '#5e8d84');
      rect(ctx, x0 + 8, baseY - h - 12, w - 16, 6, '#4f817a');
      rect(ctx, x0 + w * 0.58, baseY - h - 4, w * 0.3, h + 4, '#47756e');
      for (let k = 0; k < 4; k++) {
        rect(ctx, x0 + w * 0.12, baseY - h + 8 + k * 8, w * 0.24, 1, '#78a094');
        rect(ctx, x0 + w * 0.58, baseY - h + 6 + k * 8, w * 0.3, 1, '#3d6b65');
      }
    });
  };
  drawTempleTop(356, 88, 40, 34);
  drawTempleTop(636, 88, 34, 28);

  // ---- Mid layer: tall groves on the left and right, low growth in the center valley.
  for (const [gx, gy, grx, gry, sd] of [
    [118, 48, 72, 32, 901],
    [208, 36, 66, 32, 902],
    [288, 60, 42, 22, 903],
    [90, 72, 56, 22, 904],
    [724, 62, 42, 22, 905],
    [790, 38, 68, 32, 906],
    [872, 52, 62, 28, 907],
  ] as Array<[number, number, number, number, number]>) {
    drawWrapped(gx, (dx) => leafMass(dx, gy, grx, gry, MID, sd));
  }
  // Low valley canopy
  for (let i = 0; i < 9; i++) {
    const tx = 330 + i * 40 + (rng() - 0.5) * 14;
    const ty = 84 + rng() * 8;
    const rx = 26 + rng() * 12;
    const ry = 11 + rng() * 5;
    leafMass(tx, ty, rx, ry, MID, 920 + i);
  }

  // Tall palms at the valley edges
  const drawPalmSilhouette = (
    bx: number,
    height: number,
    lean: number,
    color: string,
    light: string,
  ): void => {
    drawWrapped(bx, (dx) => {
      const topX = dx + lean;
      const topY = H - height;
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const px0 = dx + (topX - dx) * (t * t);
        const py0 = H - (H - topY) * t;
        rect(ctx, px0 - 1, py0 - 4, 3, 5, color);
        if (i % 4 === 0) px(ctx, px0 - 1, py0 - 4, light);
      }
      const fronds = 9;
      for (let f = 0; f < fronds; f++) {
        const ang = -Math.PI + (f / (fronds - 1)) * Math.PI * 2;
        const len = 16 + (f % 2) * 7;
        const ex = topX + Math.cos(ang) * len;
        const ey = topY + Math.sin(ang) * len * 0.5 + 9;
        line(ctx, topX, topY, topX + Math.cos(ang) * len * 0.5, topY - 6, color, 2);
        line(ctx, topX + Math.cos(ang) * len * 0.5, topY - 6, ex, ey, color, 2);
        px(ctx, ex, ey, light);
        px(ctx, topX + Math.cos(ang) * len * 0.5, topY - 7, light);
      }
    });
  };
  drawPalmSilhouette(96, 74, -8, P.ruinCanopyMidShade, P.ruinCanopyMidLight);
  drawPalmSilhouette(328, 88, 8, P.ruinCanopyMidShade, P.ruinCanopyMidLight);
  drawPalmSilhouette(664, 86, -9, P.ruinCanopyMidShade, P.ruinCanopyMidLight);
  drawPalmSilhouette(918, 72, 6, P.ruinCanopyMidShade, P.ruinCanopyMidLight);

  // ---- Near dark bushes along the bottom
  for (let i = 0; i < 20; i++) {
    const tx = (i / 20) * tileW + (rng() - 0.5) * 24;
    const ty = 92 + rng() * 7;
    const rx = 26 + rng() * 14;
    const ry = 10 + rng() * 5;
    drawWrapped(tx, (dx) => leafMass(dx, ty, rx, ry, NEAR, 1000 + i));
  }
  rect(ctx, 0, H - 12, tileW, 12, P.ruinCanopyDark);
  for (let x = 0; x < tileW; x += 3) {
    const top = H - 16 - Math.floor(hash2(x, 5799) * 6);
    rect(ctx, x, top, 3, H - top, P.ruinCanopyMidShade);
    if (hash2(x, 5798) > 0.72) rect(ctx, x, top, 2, 2, P.ruinCanopyMidLight);
  }

  return canvas;
}

export interface RuinBackdrop {
  clouds: HTMLCanvasElement;
  mountainFar: HTMLCanvasElement;
  mountainNear: HTMLCanvasElement;
  canopy: HTMLCanvasElement;
}

let cachedBackdrop: RuinBackdrop | null = null;

export function getRuinBackdrop(): RuinBackdrop {
  if (cachedBackdrop) return cachedBackdrop;
  cachedBackdrop = {
    clouds: buildCloudTile(),
    mountainFar: buildMountainTile(
      MOUNTAIN_TILE_W,
      MOUNTAIN_FAR_H,
      78,
      [
        [2, 18, 0.4],
        [5, 9, 1.3],
        [9, 4, 2.2],
      ],
      {
        light: P.ruinMountainFarLight,
        mid: P.ruinMountainFar,
        shade: P.ruinMountainFarShade,
        deep: P.ruinMountainNear,
        haze: P.ruinMist,
      },
      6001,
    ),
    mountainNear: buildMountainTile(
      MOUNTAIN_TILE_W,
      MOUNTAIN_NEAR_H,
      56,
      [
        [3, 14, 2.1],
        [7, 7, 0.2],
        [11, 3, 1.7],
      ],
      {
        light: P.ruinMountainNearLight,
        mid: P.ruinMountainNear,
        shade: P.ruinMountainNearShade,
        deep: P.ruinCanopyFarShade,
        haze: P.ruinMist,
      },
      6002,
    ),
    canopy: buildCanopyTile(),
  };
  return cachedBackdrop;
}
