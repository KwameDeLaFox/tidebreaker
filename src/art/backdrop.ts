import { PALETTE as P, hash2, mulberry32 } from './palette';
import {
  createCanvas,
  getCtx,
  line,
  pixelDisc,
  px,
  rect,
  vline,
  type Ctx,
} from './pixel';

export const BACKDROP_H = 128;
export const FAR_TILE_W = 480;
export const MID_TILE_W = 640;
const FAR_BASE = 116;
const MID_BASE = 122;

export interface Backdrop {
  sky: HTMLCanvasElement;
  clouds: HTMLCanvasElement;
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
}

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
  const bayer = [
    [0, 2],
    [3, 1],
  ];
  for (let by = 0; by < h; by += cell) {
    for (let bx = 0; bx < w; bx += cell) {
      const t = (by + cell / 2) / h;
      const threshold = (bayer[(by / cell) % 2][(bx / cell) % 2] + 0.5) / 4;
      ctx.fillStyle = t > threshold ? bottom : top;
      ctx.fillRect(x0 + bx, y0 + by, Math.min(cell, w - bx), Math.min(cell, h - by));
    }
  }
}

function drawCloud(
  ctx: Ctx,
  cx: number,
  cy: number,
  width: number,
  height: number,
  seed: number,
  colors: { light: string; mid: string; shadow: string; dark: string },
): void {
  const rng = mulberry32(seed);
  const puffs = 6 + Math.floor(rng() * 3);
  const puffData: Array<{ x: number; y: number; r: number }> = [];
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1) - 0.5;
    puffData.push({
      x: cx + t * width * 0.82 + (rng() - 0.5) * 10,
      y: cy + (rng() - 0.5) * height * 0.35,
      r: height * (0.3 + (1 - Math.abs(t) * 1.4) * 0.28 + rng() * 0.16),
    });
  }
  // Shadow mass
  for (const p of puffData) pixelDisc(ctx, p.x + 2, p.y + height * 0.16, p.r, colors.shadow);
  // Mid body
  for (const p of puffData) pixelDisc(ctx, p.x, p.y, p.r * 0.92, colors.mid);
  // Lit tops
  for (const p of puffData) pixelDisc(ctx, p.x - 3, p.y - height * 0.2, p.r * 0.62, colors.light);

  // Flat dark streaks near the base
  const streaks = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < streaks; i++) {
    const sw = width * (0.16 + rng() * 0.3);
    const sx = cx - width * 0.42 + rng() * (width * 0.84 - sw);
    const sy = cy + height * (0.05 + rng() * 0.32);
    rect(ctx, sx, sy, sw, 2, i % 2 === 0 ? colors.dark : colors.shadow);
    rect(ctx, sx + 4, sy - 2, sw * 0.55, 1, colors.shadow);
  }
  // Wispy tails
  rect(ctx, cx - width * 0.62, cy + height * 0.25, width * 0.38, 2, colors.shadow);
  rect(ctx, cx - width * 0.55, cy + height * 0.25 + 2, width * 0.2, 1, colors.mid);
  rect(ctx, cx + width * 0.28, cy + height * 0.12, width * 0.36, 2, colors.mid);
  // Lit specks on top edge
  for (let i = 0; i < 8; i++) {
    const p = puffData[Math.floor(rng() * puffData.length)];
    px(ctx, p.x - p.r * 0.4 + rng() * p.r * 0.6, p.y - p.r * 0.72, colors.light);
  }
}

function buildSky(): { sky: HTMLCanvasElement; clouds: HTMLCanvasElement } {
  const sky = createCanvas(480, 112);
  const ctx = getCtx(sky);

  const stops: Array<{ y: number; color: string }> = [
    { y: 0, color: P.skyTop },
    { y: 20, color: P.skyUpper },
    { y: 46, color: P.skyMid },
    { y: 68, color: P.skyWarm },
    { y: 86, color: P.skyLow },
    { y: 108, color: P.skyHaze },
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    ditherGradient(ctx, 0, a.y, 480, b.y - a.y, a.color, b.color, 2);
  }

  // Low sun and halo
  pixelDisc(ctx, 236, 80, 34, P.skyWarm);
  pixelDisc(ctx, 236, 80, 28, P.sunGlow);
  pixelDisc(ctx, 236, 80, 20, P.sunCore);
  pixelDisc(ctx, 240, 83, 17, P.sunGlow);
  pixelDisc(ctx, 236, 80, 15, P.sunCore);
  // Sun dither edge
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    const r = 21 + hash2(i, 3) * 6;
    px(ctx, 236 + Math.cos(a) * r, 80 + Math.sin(a) * r, P.sunGlow);
  }

  const warm = {
    light: P.cloudLight,
    mid: P.cloudMid,
    shadow: P.cloudShadow,
    dark: P.cloudDark,
  };
  const slate = {
    light: P.cloudSlate,
    mid: P.skyTop,
    shadow: P.cloudDark,
    dark: '#626d70',
  };

  // High slate cloud bank
  drawCloud(ctx, 92, 18, 210, 40, 101, slate);
  drawCloud(ctx, 28, 30, 120, 28, 102, slate);
  drawCloud(ctx, 428, 15, 160, 32, 103, slate);
  // Warm mid clouds
  drawCloud(ctx, 332, 34, 176, 36, 104, warm);
  drawCloud(ctx, 56, 60, 132, 24, 105, warm);
  drawCloud(ctx, 408, 60, 170, 26, 106, warm);
  drawCloud(ctx, 228, 66, 170, 20, 107, warm);
  drawCloud(ctx, 356, 86, 120, 14, 108, warm);
  // Long horizon streaks
  for (let i = 0; i < 10; i++) {
    const x = 30 + hash2(i, 41) * 420;
    const y = 86 + Math.floor(hash2(i, 42) * 16);
    const w = 20 + Math.floor(hash2(i, 43) * 54);
    rect(ctx, x, y, w, 1, i % 3 === 0 ? P.cloudLight : P.cloudMid);
  }

  // Slow drift layer
  const clouds = createCanvas(480, 112);
  const cctx = getCtx(clouds);
  drawCloud(cctx, 116, 44, 110, 20, 201, warm);
  drawCloud(cctx, 364, 52, 132, 22, 202, warm);
  drawCloud(cctx, 250, 24, 96, 16, 203, slate);
  // Fade the top of drift clouds slightly with dither specks
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(hash2(i, 71) * 480);
    const y = Math.floor(hash2(i, 72) * 22);
    if (cctx.getImageData(x, y, 1, 1).data[3] > 0) {
      px(cctx, x, y, P.skyTop);
    }
  }

  return { sky, clouds };
}

function drawWindows(
  ctx: Ctx,
  x: number,
  y: number,
  cols: number,
  rows: number,
  cellW: number,
  cellH: number,
  winW: number,
  winH: number,
  seed: number,
  frame: string,
  glass: string,
  glassHi: string,
  lit: string,
  litChance: number,
): void {
  const rng = mulberry32(seed);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + c * cellW;
      const wy = y + r * cellH;
      rect(ctx, wx - 1, wy - 1, winW + 2, winH + 2, frame);
      const isLit = rng() < litChance;
      if (isLit) {
        rect(ctx, wx, wy, winW, winH, lit);
        rect(ctx, wx, wy, winW, 1, P.orangeHi);
        px(ctx, wx + winW - 2, wy + 2, P.barrelLight);
      } else {
        rect(ctx, wx, wy, winW, winH, glass);
        rect(ctx, wx, wy, 1, winH, glassHi);
        px(ctx, wx + 1, wy + 1, glassHi);
      }
    }
  }
}

function drawHazyBlock(
  ctx: Ctx,
  x: number,
  w: number,
  h: number,
  seed: number,
  wrapW: number,
): void {
  const y = FAR_BASE - h;
  const paint = (dx: number) => {
    rect(ctx, dx, y, w, h + 4, P.farShadow);
    rect(ctx, dx + 1, y + 1, w - 2, h + 2, P.farMid);
    rect(ctx, dx + 1, y + 1, Math.max(4, Math.floor(w * 0.28)), h + 2, P.farLight);
    rect(ctx, dx + w - 4, y + 1, 3, h + 2, P.farShadow);
    rect(ctx, dx - 1, y - 1, w + 2, 2, P.farLight);
    const cols = Math.max(1, Math.floor((w - 8) / 7));
    const rows = Math.max(1, Math.floor((h - 8) / 8));
    drawWindows(
      ctx,
      dx + 5,
      y + 5,
      cols,
      rows,
      7,
      8,
      3,
      4,
      seed,
      P.farShadow,
      P.farWindow,
      P.farMid,
      P.farLit,
      0.16,
    );
    // Rooftop details
    if (w > 24 && hash2(seed, 9) > 0.45) {
      const tw = 8 + Math.floor(hash2(seed, 10) * 8);
      const tx = dx + 6 + Math.floor(hash2(seed, 11) * (w - tw - 12));
      rect(ctx, tx, y - 6, tw, 5, P.farShadow);
      rect(ctx, tx + 1, y - 5, tw - 2, 2, P.farLight);
      rect(ctx, tx + 1, y - 3, tw - 2, 1, P.farMid);
    } else if (w > 30) {
      const ax = dx + Math.floor(w * 0.65);
      vline(ctx, ax, y - 12, 11, P.farShadow);
      px(ctx, ax, y - 13, P.farLight);
    }
  };
  paint(x);
  paint(x - wrapW);
  paint(x + wrapW);
}

function drawFarDome(ctx: Ctx, cx: number, baseY: number, r: number): void {
  // Drum
  rect(ctx, cx - r - 6, baseY - 8, (r + 6) * 2, 8, P.farShadow);
  rect(ctx, cx - r - 5, baseY - 8, (r + 5) * 2, 2, P.farLight);
  for (let i = -2; i <= 2; i++) {
    rect(ctx, cx + i * 8 - 2, baseY - 6, 4, 4, P.farWindow);
  }
  // Dome
  pixelDisc(ctx, cx, baseY - 8, r, P.farShadow);
  rect(ctx, cx - r, baseY - 8, r * 2 + 1, 2, P.farShadow);
  pixelDisc(ctx, cx - 2, baseY - 11, r - 4, P.domeShadow);
  pixelDisc(ctx, cx - 5, baseY - 14, r - 9, P.farLight);
  pixelDisc(ctx, cx - 7, baseY - 16, Math.max(2, r - 14), P.farLit);
  // Ribs
  line(ctx, cx, baseY - 8, cx, baseY - 8 - r + 2, P.farShadow, 1);
  line(ctx, cx - r * 0.55, baseY - 9, cx - 2, baseY - 8 - r + 2, P.farLight, 1);
  line(ctx, cx + r * 0.55, baseY - 9, cx + 2, baseY - 8 - r + 2, P.farShadow, 1);
  // Finial
  rect(ctx, cx - 1, baseY - 10 - r, 2, 7, P.farDark);
  px(ctx, cx, baseY - 12 - r, P.farLit);
  px(ctx, cx - 2, baseY - 11 - r, P.farLit);
  px(ctx, cx + 2, baseY - 11 - r, P.farLit);
}

function drawFarTree(ctx: Ctx, x: number, baseY: number, size: number, seed: number): void {
  const rng = mulberry32(seed);
  rect(ctx, x, baseY - size * 0.5, 2, size * 0.5, P.farGreenDark);
  const blobs = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < blobs; i++) {
    pixelDisc(
      ctx,
      x + 1 + (rng() - 0.5) * size * 0.8,
      baseY - size * 0.6 - rng() * size * 0.35,
      size * (0.28 + rng() * 0.18),
      i % 2 === 0 ? P.farGreen : P.farGreenDark,
    );
  }
  pixelDisc(ctx, x - 1, baseY - size * 0.85, size * 0.2, P.farLight);
}

function buildFarTile(): HTMLCanvasElement {
  const canvas = createCanvas(FAR_TILE_W, BACKDROP_H);
  const ctx = getCtx(canvas);

  // Low continuous haze wall across the tile seam
  rect(ctx, 0, 104, FAR_TILE_W, 24, P.farMid);
  rect(ctx, 0, 104, FAR_TILE_W, 2, P.farLight);
  for (let x = 0; x < FAR_TILE_W; x += 4) {
    const h = 2 + Math.floor(hash2(x, 51) * 5);
    rect(ctx, x, 106, 4, h, P.farShadow);
  }

  const blocks: Array<[number, number, number, number]> = [
    [4, 32, 24, 1],
    [34, 24, 44, 2],
    [60, 34, 30, 3],
    [96, 26, 54, 4],
    [124, 38, 34, 5],
    [164, 30, 26, 6],
    [196, 44, 36, 7],
    [318, 34, 46, 8],
    [352, 24, 28, 9],
    [378, 42, 38, 10],
    [422, 34, 56, 11],
    [456, 24, 32, 12],
  ];
  for (const [x, w, h, seed] of blocks) drawHazyBlock(ctx, x, w, h, seed, FAR_TILE_W);

  // Domed landmark
  const domeX = 264;
  rect(ctx, domeX - 44, FAR_BASE - 28, 88, 30, P.farShadow);
  rect(ctx, domeX - 43, FAR_BASE - 27, 86, 28, P.farMid);
  rect(ctx, domeX - 43, FAR_BASE - 27, 22, 28, P.farLight);
  rect(ctx, domeX - 46, FAR_BASE - 30, 92, 4, P.farLight);
  rect(ctx, domeX - 44, FAR_BASE - 29, 88, 2, P.farLight);
  drawWindows(
    ctx,
    domeX - 36,
    FAR_BASE - 21,
    10,
    2,
    8,
    9,
    4,
    5,
    77,
    P.farShadow,
    P.farWindow,
    P.farMid,
    P.farLit,
    0.18,
  );
  drawFarDome(ctx, domeX, FAR_BASE - 30, 24);

  // Thin minarets and antennas
  const minaret = (x: number, h: number) => {
    rect(ctx, x, FAR_BASE - h, 6, h, P.farShadow);
    rect(ctx, x + 1, FAR_BASE - h, 4, h - 2, P.farMid);
    rect(ctx, x - 1, FAR_BASE - h + 8, 8, 2, P.farLight);
    rect(ctx, x, FAR_BASE - h - 5, 6, 5, P.farShadow);
    rect(ctx, x + 2, FAR_BASE - h - 9, 2, 5, P.farDark);
    px(ctx, x + 3, FAR_BASE - h - 10, P.farLit);
  };
  minaret(148, 62);
  minaret(408, 66);

  // Tree clusters
  drawFarTree(ctx, 178, FAR_BASE, 18, 5);
  drawFarTree(ctx, 304, FAR_BASE, 14, 6);
  drawFarTree(ctx, 476, FAR_BASE, 16, 7);
  drawFarTree(ctx, 144, FAR_BASE, 12, 8);

  // Haze dithering along the base
  for (let i = 0; i < 220; i++) {
    const x = Math.floor(hash2(i, 91) * FAR_TILE_W);
    const y = FAR_BASE - 2 - Math.floor(hash2(i, 92) * 9);
    if (hash2(i, 93) > 0.5) px(ctx, x, y, P.skyHaze);
    else px(ctx, x + 1, y, P.sunGlow);
  }

  return canvas;
}

function drawAwning(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  main: string,
  light: string,
  dark: string,
): void {
  rect(ctx, x - 2, y, w + 4, 9, P.midWallDeep);
  for (let i = 0; i < w; i += 8) {
    rect(ctx, x + i, y + 1, 4, 6, main);
    rect(ctx, x + i + 4, y + 1, 4, 6, light);
    rect(ctx, x + i, y + 1, 4, 1, light);
    rect(ctx, x + i, y + 6, 4, 2, dark);
  }
  rect(ctx, x - 2, y + 8, w + 4, 2, dark);
  for (let i = 2; i < w + 2; i += 8) {
    px(ctx, x - 2 + i, y + 10, main);
    px(ctx, x - 1 + i, y + 10, main);
  }
}

function drawBalcony(ctx: Ctx, x: number, y: number, w: number): void {
  rect(ctx, x - 2, y, w + 4, 4, P.midWallDeep);
  rect(ctx, x - 1, y + 1, w + 2, 2, P.midTrim);
  rect(ctx, x, y + 4, w, 3, P.midWallShadow);
  for (let i = 1; i < w; i += 5) {
    vline(ctx, x + i, y + 2, 5, P.midWallDeep);
  }
  rect(ctx, x, y + 6, w, 1, P.midWallDeep);
}

function drawSign(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number): void {
  rect(ctx, x - 1, y - 1, w + 2, h + 2, P.midWallDeep);
  rect(ctx, x, y, w, h, P.signCream);
  rect(ctx, x, y, w, 1, P.cloudLight);
  rect(ctx, x, y + h - 1, w, 1, P.stoneMid);
  const glyphs = Math.max(2, Math.floor((w - 4) / 7));
  for (let i = 0; i < glyphs; i++) {
    const gx = x + 3 + i * 7;
    const gy = y + 3;
    const kind = Math.floor(hash2(seed, i + 1) * 4);
    px(ctx, gx, gy, P.signInk);
    px(ctx, gx + 1, gy + 1, P.signInk);
    px(ctx, gx + 2, gy, P.signInk);
    px(ctx, gx + 2, gy + 2, P.signInk);
    if (kind % 2 === 0) px(ctx, gx, gy + 3, P.signInk);
    if (kind % 3 === 0) px(ctx, gx + 1, gy + 3, P.awningRed);
    if (kind === 3) px(ctx, gx + 1, gy, P.awningTeal);
  }
}

function drawDome(ctx: Ctx, cx: number, baseY: number, r: number): void {
  // Drum with columns
  rect(ctx, cx - r - 6, baseY - 12, (r + 6) * 2, 12, P.midWallDeep);
  rect(ctx, cx - r - 5, baseY - 12, (r + 5) * 2, 10, P.midWallShadow);
  rect(ctx, cx - r - 5, baseY - 12, (r + 5) * 2, 2, P.midTrim);
  for (let i = -3; i <= 3; i++) {
    const wx = cx + i * 8;
    rect(ctx, wx - 2, baseY - 9, 4, 7, P.midWindow);
    rect(ctx, wx - 2, baseY - 9, 1, 6, P.midWindowHi);
    rect(ctx, wx - 3, baseY - 10, 6, 2, P.midTrim);
  }
  // Dome
  pixelDisc(ctx, cx, baseY - 12, r, P.domeDeep);
  pixelDisc(ctx, cx, baseY - 13, r - 2, P.domeShadow);
  pixelDisc(ctx, cx - 3, baseY - 17, r - 6, P.domeGold);
  pixelDisc(ctx, cx - 6, baseY - 21, r - 10, P.domeLight);
  pixelDisc(ctx, cx - 8, baseY - 24, Math.max(2, r - 15), P.gateHighlight);
  rect(ctx, cx - r, baseY - 12, r * 2 + 1, 2, P.domeShadow);
  rect(ctx, cx - r, baseY - 14, r * 2 + 1, 1, P.domeGold);
  // Ribs
  line(ctx, cx, baseY - 13, cx, baseY - 13 - r + 3, P.domeShadow, 1);
  line(ctx, cx - Math.round(r * 0.58), baseY - 14, cx - 3, baseY - 14 - r + 4, P.domeGold, 1);
  line(ctx, cx + Math.round(r * 0.58), baseY - 14, cx + 3, baseY - 14 - r + 4, P.domeShadow, 1);
  line(ctx, cx - Math.round(r * 0.86), baseY - 14, cx - 8, baseY - 18 - Math.round(r * 0.5), P.domeGold, 1);
  // Highlight glints
  px(ctx, cx - Math.round(r * 0.45), baseY - 22, P.gateWhite);
  px(ctx, cx - Math.round(r * 0.45) - 1, baseY - 21, P.gateWhite);
  px(ctx, cx - Math.round(r * 0.5), baseY - 20, P.gateHighlight);
  // Finial
  rect(ctx, cx - 1, baseY - 17 - r, 2, 9, P.domeDeep);
  rect(ctx, cx - 1, baseY - 17 - r, 1, 7, P.domeGold);
  rect(ctx, cx - 3, baseY - 12 - r, 7, 2, P.domeGold);
  px(ctx, cx - 4, baseY - 12 - r, P.domeGold);
  px(ctx, cx + 4, baseY - 12 - r, P.domeGold);
  pixelDisc(ctx, cx, baseY - 19 - r, 2, P.domeGold);
  px(ctx, cx - 1, baseY - 21 - r, P.gateHighlight);
}

function drawMiniPalm(ctx: Ctx, x: number, baseY: number, height: number, lean: number, seed: number): void {
  const rng = mulberry32(seed);
  const topX = x + lean * height * 0.18;
  const topY = baseY - height;
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const px0 = Math.round(x + (topX - x) * Math.sin(t * Math.PI * 0.55));
    const py0 = Math.round(baseY - t * (baseY - topY));
    rect(ctx, px0 - 1, py0 - 3, 3, 4, i % 3 === 0 ? P.palmTrunkLight : P.palmTrunk);
    px(ctx, px0 - 1, py0 - 3, P.palmTrunkDark);
  }
  const crownY = topY;
  const fronds: Array<[number, number, number]> = [
    [-height * 0.45, -height * 0.08, 10],
    [height * 0.45, -height * 0.06, 10],
    [-height * 0.3, -height * 0.32, 6],
    [height * 0.34, -height * 0.3, 6],
    [-height * 0.48, height * 0.12, 4],
    [height * 0.46, height * 0.14, 4],
    [height * 0.06, -height * 0.4, 4],
  ];
  for (const [dx, dy, lift] of fronds) {
    const midX = topX + dx * 0.5;
    const midY = crownY + dy * 0.3 - lift;
    let prevX = topX;
    let prevY = crownY;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      const nx = u * u * topX + 2 * u * t * midX + t * t * (topX + dx);
      const ny = u * u * crownY + 2 * u * t * midY + t * t * (crownY + dy);
      line(ctx, prevX, prevY + 1, nx, ny + 1, P.palmDark, 3);
      line(ctx, prevX, prevY, nx, ny, P.palmMid, 2);
      if (i % 3 === 0) {
        px(ctx, nx, ny - 1, P.palmLight);
        px(ctx, nx + (rng() > 0.5 ? 1 : -1), ny + 2, P.palmDark);
      }
      prevX = nx;
      prevY = ny;
    }
  }
  pixelDisc(ctx, topX, crownY, 3, P.palmDark);
  px(ctx, topX - 1, crownY - 2, P.palmHighlight);
  px(ctx, topX + 1, crownY - 1, P.palmLight);
}

interface BlockOptions {
  seed: number;
  windows?: { cols: number; rows: number; x: number; y: number; cw: number; ch: number; w: number; h: number };
  awning?: { x: number; y: number; w: number; teal: boolean };
  balcony?: { y: number; inset: number };
  sign?: { x: number; y: number; w: number; h: number };
  tank?: boolean;
  arches?: { y: number; count: number; w: number; h: number; inset: number };
  stairs?: { side: 'left' | 'right'; h: number; w: number };
  litChance?: number;
  trimTop?: boolean;
}

function midBlock(ctx: Ctx, x: number, yTop: number, w: number, h: number, opt: BlockOptions): void {
  const y = yTop;
  const seed = opt.seed;
  // Outline and main wall
  rect(ctx, x, y, w, h + 2, P.midWallDeep);
  rect(ctx, x + 1, y + 1, w - 2, h, P.midWall);
  rect(ctx, x + 1, y + 1, Math.max(5, Math.round(w * 0.22)), h, P.midWallLight);
  rect(ctx, x + w - 5, y + 1, 4, h, P.midWallShadow);
  // Roof cornice
  rect(ctx, x - 2, y - 2, w + 4, 4, P.midWallDeep);
  rect(ctx, x - 1, y - 1, w + 2, 2, P.midTrim);
  rect(ctx, x, y + 2, w, 2, P.midWallShadow);
  for (let i = 4; i < w - 2; i += 7) px(ctx, x + i, y + 2, P.midTrim);

  // Stone block texture
  const rng = mulberry32(seed * 97 + 13);
  for (let i = 0; i < Math.floor(w * h * 0.018); i++) {
    const bx = x + 3 + Math.floor(rng() * (w - 8));
    const by = y + 8 + Math.floor(rng() * (h - 12));
    rect(ctx, bx, by, 2 + Math.floor(rng() * 3), 1, rng() > 0.5 ? P.midWallShadow : P.midWallLight);
  }

  if (opt.stairs) {
    const sw = opt.stairs.w;
    const sx = opt.stairs.side === 'left' ? x + 3 : x + w - sw - 3;
    for (let i = 0; i < opt.stairs.h; i += 2) {
      const stepW = Math.round(sw * (1 - i / opt.stairs.h));
      const stepX = opt.stairs.side === 'left' ? sx + (sw - stepW) : sx;
      rect(ctx, stepX, y + 10 + i, stepW, 2, i % 4 === 0 ? P.midTrim : P.midWallShadow);
      rect(ctx, stepX, y + 12 + i, stepW, 1, P.midWallDeep);
    }
  }

  if (opt.arches) {
    const a = opt.arches;
    const span = (w - a.inset * 2) / a.count;
    for (let i = 0; i < a.count; i++) {
      const ax = Math.round(x + a.inset + i * span + 2);
      const aw = Math.max(5, Math.round(span - 4));
      rect(ctx, ax - 1, a.y - 1, aw + 2, a.h + 1, P.midWallDeep);
      rect(ctx, ax, a.y + 2, aw, a.h - 2, P.midWindow);
      pixelDisc(ctx, ax + aw / 2, a.y + 3, aw / 2, P.midWindow);
      rect(ctx, ax, a.y + 2, Math.max(1, Math.floor(aw * 0.25)), a.h - 2, P.midWindowHi);
      rect(ctx, ax + aw - 1, a.y + 3, 1, a.h - 3, P.midWallDeep);
      rect(ctx, ax - 2, a.y + a.h, aw + 4, 2, P.midTrim);
      if (i % 2 === 0) rect(ctx, ax + 1, a.y + a.h - 5, 2, 5, P.awningRed);
    }
  }

  if (opt.windows) {
    const wd = opt.windows;
    drawWindows(
      ctx,
      x + wd.x,
      y + wd.y,
      wd.cols,
      wd.rows,
      wd.cw,
      wd.ch,
      wd.w,
      wd.h,
      seed,
      P.midWallDeep,
      P.midWindow,
      P.midWindowHi,
      P.midWindowLit,
      opt.litChance ?? 0.12,
    );
    // Sills and lintels
    for (let r = 0; r < wd.rows; r++) {
      for (let c = 0; c < wd.cols; c++) {
        const wx = x + wd.x + c * wd.cw;
        const wy = y + wd.y + r * wd.ch;
        rect(ctx, wx - 2, wy + wd.h + 1, wd.w + 4, 2, P.midTrim);
        rect(ctx, wx - 2, wy + wd.h + 3, wd.w + 4, 1, P.midWallShadow);
        rect(ctx, wx + Math.floor(wd.w / 2), wy, 1, wd.h, P.midWallDeep);
      }
    }
  }

  if (opt.balcony) {
    drawBalcony(ctx, x + opt.balcony.inset, y + opt.balcony.y, w - opt.balcony.inset * 2);
  }
  if (opt.awning) {
    const a = opt.awning;
    drawAwning(
      ctx,
      x + a.x,
      y + a.y,
      a.w,
      a.teal ? P.awningTeal : P.awningRed,
      a.teal ? P.awningTealLight : P.awningRedLight,
      a.teal ? '#1b5b61' : '#74251f',
    );
  }
  if (opt.sign) {
    const s = opt.sign;
    drawSign(ctx, x + s.x, y + s.y, s.w, s.h, seed);
  }
  if (opt.tank) {
    const tx = x + Math.round(w * 0.62);
    const ty = y - 18;
    rect(ctx, tx, ty + 6, 3, 10, P.midWallDeep);
    rect(ctx, tx + 13, ty + 6, 3, 10, P.midWallDeep);
    rect(ctx, tx - 1, ty, 19, 9, P.midWallDeep);
    rect(ctx, tx, ty + 1, 17, 6, P.woodMid);
    rect(ctx, tx + 1, ty + 1, 4, 6, P.woodLight);
    rect(ctx, tx + 12, ty + 1, 4, 6, P.woodDark);
    rect(ctx, tx - 1, ty, 19, 2, P.metalMid);
    rect(ctx, tx, ty - 2, 17, 2, P.metalDark);
    rect(ctx, tx + 2, ty + 7, 13, 2, P.woodDark);
  }

  // Bottom base band
  rect(ctx, x, y + h - 3, w, 4, P.midWallShadow);
  rect(ctx, x, y + h - 3, w, 1, P.midWallDeep);
  rect(ctx, x + 1, y + h, w - 2, 2, P.midWallDeep);
}

function wrapMid(x: number, fn: (dx: number) => void): void {
  fn(x);
  fn(x - MID_TILE_W);
  fn(x + MID_TILE_W);
}

function tinyDockCrane(ctx: Ctx, x: number, baseY: number, flip: boolean): void {
  const paint = (dx: number, dir: number) => {
    const fx = (v: number) => dx + (dir === 1 ? v : -v);
    const bx = fx(0);
    // Mast lattice
    rect(ctx, Math.min(bx, fx(10)), baseY - 40, 10, 40, P.craneShadow);
    rect(ctx, Math.min(bx + 1, fx(9)), baseY - 39, 8, 38, P.craneGold);
    for (let y = baseY - 34; y < baseY - 4; y += 8) {
      line(ctx, fx(1), y, fx(8), y + 6, P.craneShadow, 1);
      line(ctx, fx(8), y, fx(1), y + 6, P.craneDark, 1);
    }
    // Boom
    line(ctx, fx(5), baseY - 37, fx(36), baseY - 56, P.craneShadow, 5);
    line(ctx, fx(5), baseY - 38, fx(36), baseY - 57, P.craneGold, 3);
    line(ctx, fx(6), baseY - 39, fx(35), baseY - 58, P.craneLight, 1);
    for (let i = 1; i < 5; i++) {
      const t = i / 5;
      line(
        ctx,
        fx(5 + 31 * t),
        baseY - 39 - 19 * t,
        fx(5 + 31 * t + 3),
        baseY - 35 - 19 * t,
        P.craneDark,
        1,
      );
    }
    // Cables
    vline(ctx, fx(35), baseY - 55, 22, P.metalDark);
    rect(ctx, Math.min(fx(33), fx(38)), baseY - 33, 5, 5, P.craneDark);
    rect(ctx, Math.min(fx(34), fx(37)), baseY - 32, 3, 2, P.craneGold);
    // Cab
    rect(ctx, Math.min(bx - 4, fx(12)), baseY - 24, 16, 14, P.craneDark);
    rect(ctx, Math.min(bx - 3, fx(11)), baseY - 23, 14, 12, P.craneGold);
    rect(ctx, Math.min(fx(5), fx(9)), baseY - 20, 4, 4, P.midWindow);
    px(ctx, fx(6), baseY - 19, P.midWindowHi);
  };
  paint(x, flip ? -1 : 1);
  if (x + 50 > MID_TILE_W) paint(x - MID_TILE_W, flip ? -1 : 1);
  if (x - 50 < 0) paint(x + MID_TILE_W, flip ? -1 : 1);
}

function buildMidTile(): HTMLCanvasElement {
  const canvas = createCanvas(MID_TILE_W, BACKDROP_H);
  const ctx = getCtx(canvas);

  // Continuous low wall behind the buildings
  rect(ctx, 0, 102, MID_TILE_W, 26, P.midWallShadow);
  rect(ctx, 0, 102, MID_TILE_W, 2, P.midWallLight);
  for (let x = 0; x < MID_TILE_W; x += 12) {
    rect(ctx, x, 104, 6, 22, P.midWall);
    rect(ctx, x + 2, 106, 3, 10, P.midWallDeep);
    px(ctx, x + 1, 103, P.midTrim);
    px(ctx, x + 7, 103, P.midTrim);
  }
  for (let x = 0; x < MID_TILE_W; x += 4) {
    const h = 8 + Math.floor(hash2(x, 301) * 12);
    rect(ctx, x, 128 - h, 4, h, P.midWallDeep);
  }

  // Back-row silhouettes for depth
  wrapMid(136, (dx) => {
    midBlock(ctx, dx, 56, 44, 66, {
      seed: 401,
      windows: { cols: 3, rows: 5, x: 8, y: 10, cw: 11, ch: 11, w: 5, h: 6 },
      litChance: 0.08,
    });
  });
  wrapMid(540, (dx) => {
    midBlock(ctx, dx, 62, 48, 60, {
      seed: 402,
      windows: { cols: 3, rows: 4, x: 9, y: 11, cw: 12, ch: 12, w: 5, h: 6 },
      litChance: 0.08,
    });
  });

  // Mini palms between the big buildings
  wrapMid(196, (dx) => drawMiniPalm(ctx, dx, 104, 48, -1, 11));
  wrapMid(302, (dx) => drawMiniPalm(ctx, dx, 104, 40, 1, 12));
  wrapMid(446, (dx) => drawMiniPalm(ctx, dx, 104, 52, 1, 13));
  wrapMid(592, (dx) => drawMiniPalm(ctx, dx, 104, 44, -1, 14));
  wrapMid(40, (dx) => drawMiniPalm(ctx, dx, 104, 42, 1, 15));

  // Tiny dock crane in the distance
  tinyDockCrane(ctx, 560, 104, true);
  tinyDockCrane(ctx, 232, 104, false);

  // 1. Low arcade at left
  wrapMid(8, (dx) => {
    midBlock(ctx, dx, 86, 104, 36, {
      seed: 501,
      arches: { y: 100, count: 4, w: 18, h: 22, inset: 8 },
      balcony: { y: 8, inset: 6 },
      sign: { x: 58, y: 16, w: 38, h: 12 },
    });
    // Stairs on the right
    for (let i = 0; i < 10; i += 2) {
      rect(ctx, dx + 86 + i, 112 + i, 22 - i, 2, i % 4 === 0 ? P.midTrim : P.midWallShadow);
      rect(ctx, dx + 86 + i, 114 + i, 22 - i, 1, P.midWallDeep);
    }
  });

  // 2. Tall sandstone block with balconies
  wrapMid(124, (dx) => {
    midBlock(ctx, dx, MID_BASE - 74, 58, 74, {
      seed: 502,
      windows: { cols: 3, rows: 5, x: 9, y: 12, cw: 14, ch: 11, w: 7, h: 7 },
      balcony: { y: 26, inset: 4 },
      awning: { x: 6, y: 62, w: 46, teal: true },
      tank: true,
      litChance: 0.16,
    });
    // Second balcony rail
    drawBalcony(ctx, dx + 4, MID_BASE - 74 + 52, 50);
  });

  // 3. Low market arcade
  wrapMid(192, (dx) => {
    midBlock(ctx, dx, 92, 78, 30, {
      seed: 503,
      arches: { y: 104, count: 3, w: 20, h: 18, inset: 8 },
      awning: { x: 5, y: 8, w: 68, teal: false },
      sign: { x: 12, y: 18, w: 24, h: 9 },
    });
  });

  // 4. Narrow tower
  wrapMid(280, (dx) => {
    midBlock(ctx, dx, 66, 36, 56, {
      seed: 504,
      windows: { cols: 2, rows: 5, x: 6, y: 10, cw: 12, ch: 9, w: 5, h: 6 },
      balcony: { y: 22, inset: 2 },
      litChance: 0.2,
    });
    // Pointed roof and finial
    rect(ctx, dx - 2, 60, 40, 6, P.midWallDeep);
    rect(ctx, dx - 1, 61, 38, 3, P.midTrim);
    for (let i = 0; i < 14; i++) {
      const w = Math.max(2, 30 - i * 2);
      rect(ctx, dx + 18 - w / 2, 48 + i, w, 1, i % 2 === 0 ? P.midWallDeep : P.midRoof);
    }
    vline(ctx, dx + 18, 38, 11, P.midRoof);
    px(ctx, dx + 18, 36, P.hazard);
  });

  // 5. Grand domed building (landmark)
  wrapMid(326, (dx) => {
    const w = 128;
    midBlock(ctx, dx, 88, w, 34, {
      seed: 505,
      windows: { cols: 8, rows: 2, x: 12, y: 12, cw: 14, ch: 11, w: 6, h: 6 },
      arches: { y: 106, count: 3, w: 24, h: 16, inset: 26 },
      litChance: 0.14,
    });
    // Side wings
    rect(ctx, dx - 12, 82, 14, 40, P.midWallDeep);
    rect(ctx, dx - 11, 83, 12, 38, P.midWall);
    rect(ctx, dx - 11, 83, 4, 38, P.midWallLight);
    rect(ctx, dx - 13, 80, 16, 3, P.midTrim);
    rect(ctx, dx + w - 2, 82, 14, 40, P.midWallDeep);
    rect(ctx, dx + w - 1, 83, 12, 38, P.midWall);
    rect(ctx, dx + w + 8, 83, 3, 38, P.midWallShadow);
    rect(ctx, dx + w - 3, 80, 16, 3, P.midTrim);
    for (let i = 0; i < 3; i++) {
      rect(ctx, dx - 8 + i * 4, 90, 2, 6, P.midWindow);
      rect(ctx, dx + w + 2 + i * 4, 90, 2, 6, P.midWindow);
    }
    drawDome(ctx, dx + w / 2, 88, 31);
    // Roof flags
    vline(ctx, dx + 8, 74, 9, P.midWallDeep);
    rect(ctx, dx + 9, 74, 8, 5, P.awningTeal);
    px(ctx, dx + 9, 74, P.awningTealLight);
    vline(ctx, dx + w - 8, 74, 9, P.midWallDeep);
    rect(ctx, dx + w - 16, 74, 8, 5, P.awningRed);
  });

  // 6. Stepped tower with shrine roof
  wrapMid(470, (dx) => {
    midBlock(ctx, dx, 74, 48, 48, {
      seed: 506,
      windows: { cols: 2, rows: 4, x: 8, y: 11, cw: 16, ch: 10, w: 8, h: 6 },
      balcony: { y: 22, inset: 3 },
      litChance: 0.12,
    });
    midBlock(ctx, dx + 7, 58, 34, 16, {
      seed: 507,
      windows: { cols: 2, rows: 1, x: 5, y: 5, cw: 12, ch: 8, w: 5, h: 5 },
      litChance: 0.3,
    });
    // Shrine cap
    rect(ctx, dx + 3, 54, 42, 4, P.midWallDeep);
    rect(ctx, dx + 4, 55, 40, 2, P.midTrim);
    for (let i = 0; i < 8; i++) {
      const w = 28 - i * 3;
      rect(ctx, dx + 24 - w / 2, 46 + i, w, 1, i % 2 === 0 ? P.domeShadow : P.domeGold);
    }
    rect(ctx, dx + 22, 40, 4, 6, P.domeDeep);
    pixelDisc(ctx, dx + 24, 39, 2, P.domeGold);
    // Outside stair on the right
    for (let i = 0; i < 18; i += 2) {
      rect(ctx, dx + 46 + Math.floor(i / 3), 104 + i, 18 - Math.floor(i / 3), 2, i % 4 === 0 ? P.midTrim : P.midWallShadow);
    }
  });

  // 7. Workshop with sloped roof and awning
  wrapMid(518, (dx) => {
    midBlock(ctx, dx, 96, 74, 26, {
      seed: 508,
      awning: { x: 6, y: 9, w: 62, teal: true },
      sign: { x: 10, y: 19, w: 32, h: 9 },
    });
    // Sloped roof
    for (let i = 0; i < 12; i++) {
      rect(ctx, dx - 2 + i, 92 - i, 78 - i * 2, 2, i % 3 === 0 ? P.midRoof : P.midWallDeep);
      if (i % 2 === 0) rect(ctx, dx + i, 92 - i, 62 - i * 2, 1, P.midTrim);
    }
    // Rooftop mast
    vline(ctx, dx + 60, 74, 14, P.midWallDeep);
    rect(ctx, dx + 54, 76, 12, 1, P.midWallDeep);
  });

  // 8. Low block crossing the tile seam
  wrapMid(604, (dx) => {
    midBlock(ctx, dx, 98, 58, 24, {
      seed: 509,
      windows: { cols: 3, rows: 1, x: 9, y: 9, cw: 14, ch: 8, w: 7, h: 6 },
      awning: { x: 4, y: 17, w: 48, teal: false },
      litChance: 0.25,
    });
  });

  // Palms in front of the seam and landmarks
  wrapMid(612, (dx) => drawMiniPalm(ctx, dx, 108, 58, 1, 21));
  wrapMid(250, (dx) => drawMiniPalm(ctx, dx, 108, 46, -1, 22));
  wrapMid(462, (dx) => drawMiniPalm(ctx, dx, 108, 42, 1, 23));

  // Soft haze band at the foot of the tile
  for (let i = 0; i < 300; i++) {
    const x = Math.floor(hash2(i, 351) * MID_TILE_W);
    const y = 102 + Math.floor(hash2(i, 352) * 12);
    px(ctx, x, y, (i % 3 === 0) ? P.sunGlow : P.skyHaze);
  }

  return canvas;
}

let cachedBackdrop: Backdrop | null = null;

export function getBackdrop(): Backdrop {
  if (cachedBackdrop) return cachedBackdrop;
  const { sky, clouds } = buildSky();
  cachedBackdrop = {
    sky,
    clouds,
    far: buildFarTile(),
    mid: buildMidTile(),
  };
  return cachedBackdrop;
}
