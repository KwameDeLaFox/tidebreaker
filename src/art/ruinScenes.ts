import { PALETTE as P, hash2, mulberry32 } from './palette';
import {
  broadLeafPlant,
  canopyCluster,
  carvedBand,
  fern,
  glyphBlock,
  grassTuft,
  hangingVine,
  leafSpray,
  mossDrape,
  palm,
  rock,
  stoneFace,
  treeTrunk,
} from './ruinKit';
import {
  createCanvas,
  fillPoly,
  getCtx,
  line,
  pixelDisc,
  px,
  rect,
  type Ctx,
  type Point,
} from './pixel';

export type RuinAssetId =
  | 'templeWall'
  | 'steppedTower'
  | 'brokenArch'
  | 'canopyTreeA'
  | 'canopyTreeB'
  | 'palmCluster'
  | 'boulderGrove'
  | 'fernBank'
  | 'fallenBlocks'
  | 'waterfallRuin'
  | 'simpleSpire'
  | 'simpleTree'
  | 'simpleFern'
  | 'edgeRock'
  | 'edgeFern'
  | 'edgeBush'
  | 'edgeGrass'
  | 'edgePalm'
  | 'edgeLog'
  | 'wallRelief'
  | 'guardianHead'
  | 'ruinNiche'
  | 'brokenColumn'
  | 'rootTangle'
  | 'fernShelf'
  | 'hangingCanopy'
  | 'rockSpire'
  | 'foreground';

export interface RuinAsset {
  id: RuinAssetId;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  worldWidth: number;
}

function canvasOf(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = createCanvas(w, h);
  return { canvas, ctx: getCtx(canvas) };
}

function topSurface(ctx: Ctx, pts: Point[], seed = 1): void {
  fillPoly(ctx, pts, P.ruinStoneMid);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.max(0, Math.floor(Math.min(...xs)));
  const maxX = Math.min(999, Math.ceil(Math.max(...xs)));
  const minY = Math.floor(Math.min(...ys));
  const maxY = Math.ceil(Math.max(...ys));
  for (let y = minY; y <= maxY; y += 2) {
    for (let x = minX; x <= maxX; x += 2) {
      const h = hash2(x + seed * 31, y + seed);
      if (h > 0.62) px(ctx, x, y, P.ruinStoneLight);
      else if (h < 0.16) px(ctx, x, y, P.ruinStoneShade);
    }
  }
  // Highlight the back/top edge
  const topPts = pts.slice().sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < topPts.length - 1; i++) {
    if (topPts[i + 1][0] > topPts[i][0]) {
      line(ctx, topPts[i][0], topPts[i][1], topPts[i + 1][0], topPts[i + 1][1], P.ruinStoneHi, 1);
      break;
    }
  }
}

function ledge(
  ctx: Ctx,
  x0: number,
  x1: number,
  y: number,
  seed: number,
  moss = true,
): void {
  rect(ctx, x0 - 3, y, x1 - x0 + 6, 3, P.ruinStoneDeep);
  rect(ctx, x0 - 4, y, x1 - x0 + 8, 4, P.ruinStoneLight);
  rect(ctx, x0 - 4, y, x1 - x0 + 8, 1, P.ruinStoneHi);
  rect(ctx, x0 - 2, y + 4, x1 - x0 + 4, 2, P.ruinStoneDeep);
  for (let x = x0 + 4; x < x1 - 4; x += 12) {
    if (hash2(x, seed) > 0.68) rect(ctx, x, y + 4, 4, 2, P.ruinStoneShade);
  }
  if (moss) {
    for (let x = x0; x < x1; x += 9) {
      if (hash2(x, seed + 47) > 0.48) {
        const mw = 4 + Math.floor(hash2(x, seed + 9) * 12);
        rect(ctx, x, y - 1, Math.min(mw, x1 - x), 3, P.ruinStoneMoss);
        if (hash2(x, seed + 11) > 0.5) rect(ctx, x + 1, y - 2, Math.min(4, mw), 1, P.ruinStoneMossLight);
      }
    }
  }
}

function basePlants(ctx: Ctx, y: number, xs: number[], seed = 1): void {
  rect(ctx, 0, y - 2, 340, 4, P.ruinLeafDeep);
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    broadLeafPlant(ctx, x, y, 20 + (i % 3) * 6, seed + i * 7);
    if (i % 2 === 0) fern(ctx, x + 22, y, 17 + (i % 2) * 4, seed + i * 11, i % 4 === 0);
  }
}

// ---------------------------------------------------------------- temple wall
function buildTempleWall(): RuinAsset {
  const W = 340;
  const H = 252;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 248;

  // Back canopy and a palm behind the ruin.
  canopyCluster(ctx, 52, 44, 38, 32, 31);
  canopyCluster(ctx, 212, 32, 46, 30, 37);
  palm(ctx, 26, 200, 150, 12, -8);
  palm(ctx, 300, 206, 138, 18, 10);

  // ---- Lower terrace
  const lowerX = 8;
  const lowerW = 308;
  const lowerTop = 164;
  // Right side face in shadow (three-quarter view)
  fillPoly(
    ctx,
    [
      [lowerX + lowerW, lowerTop],
      [lowerX + lowerW + 14, lowerTop - 12],
      [lowerX + lowerW + 14, baseY - 12],
      [lowerX + lowerW, baseY],
    ],
    P.ruinStoneShade,
  );
  for (let yy = lowerTop; yy < baseY; yy += 2) {
    for (let xx = lowerX + lowerW; xx < lowerX + lowerW + 14; xx += 2) {
      if (hash2(xx, yy + 5) > 0.4) rect(ctx, xx, yy, 2, 2, P.ruinStoneDeep);
    }
  }
  stoneFace(ctx, lowerX, lowerTop, lowerW, baseY - lowerTop, {
    seed: 101,
    blockW: 22,
    blockH: 11,
    moss: 0.24,
    lit: 'left',
    shadeSide: 'right',
  });
  topSurface(
    ctx,
    [
      [lowerX, lowerTop],
      [lowerX + 16, lowerTop - 11],
      [lowerX + lowerW + 14, lowerTop - 11],
      [lowerX + lowerW, lowerTop],
    ],
    101,
  );
  // Niches in the lower terrace
  for (const nx of [30, 216]) {
    rect(ctx, nx - 4, 186, 34, 50, P.ruinStoneDeep);
    rect(ctx, nx, 190, 26, 44, '#16211f');
    rect(ctx, nx - 1, 188, 28, 2, P.ruinStoneMid);
    rect(ctx, nx - 4, 182, 34, 4, P.ruinStoneLight);
    px(ctx, nx + 3, 196, P.ruinStoneMoss);
    px(ctx, nx + 4, 205, P.ruinStoneMossLight);
  }
  carvedBand(ctx, 66, 170, 140, 12, 131, 'step');

  // ---- Mid terrace
  const midX = 30;
  const midW = 238;
  const midTop = 92;
  fillPoly(
    ctx,
    [
      [midX + midW, midTop],
      [midX + midW + 12, midTop - 10],
      [midX + midW + 12, 158],
      [midX + midW, 166],
    ],
    P.ruinStoneShade,
  );
  for (let yy = midTop; yy < 162; yy += 2) {
    for (let xx = midX + midW; xx < midX + midW + 12; xx += 2) {
      if (hash2(xx + 3, yy) > 0.45) rect(ctx, xx, yy, 2, 2, P.ruinStoneDeep);
    }
  }
  stoneFace(ctx, midX, midTop, midW, 74, {
    seed: 102,
    blockW: 19,
    blockH: 10,
    moss: 0.28,
    lit: 'left',
    shadeSide: 'right',
  });
  topSurface(
    ctx,
    [
      [midX, midTop],
      [midX + 14, midTop - 10],
      [midX + midW + 12, midTop - 10],
      [midX + midW, midTop],
    ],
    102,
  );
  // Carved frieze and doorway
  carvedBand(ctx, midX + 6, midTop + 7, midW - 12, 13, 141, 'spiral');
  const doorX = 94;
  const doorW = 46;
  const doorTop = 122;
  rect(ctx, doorX - 8, doorTop - 10, doorW + 16, 10, P.ruinStoneLight);
  rect(ctx, doorX - 8, doorTop - 10, doorW + 16, 2, P.ruinStoneHi);
  rect(ctx, doorX - 8, doorTop - 12, doorW + 16, 3, P.ruinStoneDeep);
  rect(ctx, doorX - 5, doorTop, doorW + 10, 46, P.ruinStoneDeep);
  rect(ctx, doorX - 3, doorTop + 2, 4, 44, P.ruinStoneLight);
  rect(ctx, doorX + doorW - 1, doorTop + 2, 4, 44, P.ruinStoneShade);
  pixelDisc(ctx, doorX + doorW / 2, doorTop + 2, doorW / 2 + 1, P.ruinStoneDeep);
  rect(ctx, doorX, doorTop + 2, doorW, 44, '#15201e');
  pixelDisc(ctx, doorX + doorW / 2, doorTop + 2, doorW / 2 - 2, '#111b1a');
  rect(ctx, doorX + 6, doorTop + 20, 2, 22, '#1e2d29');
  rect(ctx, doorX + doorW - 10, doorTop + 26, 2, 14, '#1e2d29');
  px(ctx, doorX + 12, doorTop + 36, P.ruinStoneMoss);
  px(ctx, doorX + 13, doorTop + 37, P.ruinStoneMossLight);
  // Small glyph above the door
  carvedBand(ctx, doorX + 8, doorTop - 8, 30, 7, 151, 'diamond');

  // ---- Top roof comb
  const topX = 62;
  const topW = 150;
  const topTop = 42;
  fillPoly(
    ctx,
    [
      [topX + topW, topTop],
      [topX + topW + 9, topTop - 8],
      [topX + topW + 9, 84],
      [topX + topW, 92],
    ],
    P.ruinStoneShade,
  );
  stoneFace(ctx, topX, topTop, topW, 50, {
    seed: 103,
    blockW: 16,
    blockH: 9,
    moss: 0.34,
    lit: 'left',
    shadeSide: 'right',
  });
  topSurface(
    ctx,
    [
      [topX, topTop],
      [topX + 10, topTop - 8],
      [topX + topW + 9, topTop - 8],
      [topX + topW, topTop],
    ],
    103,
  );
  // Merlons / roof comb
  for (const [mx, mw, mh] of [
    [66, 22, 13],
    [98, 16, 18],
    [122, 26, 24],
    [158, 18, 15],
    [184, 20, 11],
  ] as Array<[number, number, number]>) {
    stoneFace(ctx, mx, topTop - mh, mw, mh, { seed: mx, blockW: 9, blockH: 6, moss: 0.2, lit: 'top' });
    rect(ctx, mx - 1, topTop - mh - 2, mw + 2, 3, P.ruinStoneLight);
    rect(ctx, mx - 1, topTop - mh - 2, mw + 2, 1, P.ruinStoneHi);
  }
  carvedBand(ctx, topX + 8, topTop + 10, topW - 16, 12, 161, 'spiral');
  // Broken patch on top terrace
  fillPoly(
    ctx,
    [
      [topX + 56, topTop - 8],
      [topX + 66, topTop - 8],
      [topX + 62, topTop + 2],
      [topX + 54, topTop + 1],
    ],
    P.ruinStoneDeep,
  );

  // ---- Staircase on the right end
  const stairBaseX = 250;
  for (let i = 0; i < 17; i++) {
    const sy = 94 + i * 9.05;
    const sx = stairBaseX + i * 3.4;
    const sw = 52;
    rect(ctx, sx, sy, sw, 4, P.ruinStoneLight);
    rect(ctx, sx, sy, sw, 1, P.ruinStoneHi);
    rect(ctx, sx, sy + 4, sw, 4, P.ruinStoneShade);
    rect(ctx, sx, sy + 8, sw, 2, P.ruinStoneDeep);
    // Side blocks
    rect(ctx, sx - 5, sy - 2, 6, 11, i % 2 === 0 ? P.ruinStoneMid : P.ruinStoneLight);
    rect(ctx, sx - 5, sy - 2, 6, 2, P.ruinStoneHi);
    rect(ctx, sx + sw - 2, sy - 2, 7, 11, P.ruinStoneShade);
    rect(ctx, sx + sw - 2, sy - 2, 2, 11, P.ruinStoneMid);
    if (hash2(i, 77) > 0.6) rect(ctx, sx + 10, sy + 2, 8, 2, P.ruinStoneMoss);
    if (hash2(i, 79) > 0.78) px(ctx, sx + sw - 10, sy, P.ruinStoneMossLight);
  }
  // Stair cheek walls
  fillPoly(
    ctx,
    [
      [242, 90],
      [252, 88],
      [338, 244],
      [326, 247],
    ],
    P.ruinStoneMid,
  );
  line(ctx, 242, 90, 326, 247, P.ruinStoneHi, 2);
  line(ctx, 252, 90, 337, 245, P.ruinStoneDeep, 2);

  // ---- Ledge lips, moss, and vines
  ledge(ctx, midX, midX + midW, 88, 201, true);
  ledge(ctx, topX, topX + topW, 36, 202, true);
  ledge(ctx, lowerX, lowerX + 236, 162, 203, true);
  mossDrape(ctx, 34, 90, 86, 301, 20);
  mossDrape(ctx, 128, 38, 74, 302, 16);
  mossDrape(ctx, 214, 94, 44, 303, 14);
  hangingVine(ctx, 74, 42, 74, 1.3);
  hangingVine(ctx, 148, 36, 102, 2.4);
  hangingVine(ctx, 232, 94, 58, 3.7);
  hangingVine(ctx, 292, 164, 70, 4.9);
  hangingVine(ctx, 48, 164, 52, 6.1);
  fern(ctx, 262, 88, 20, 401);
  fern(ctx, 206, 162, 18, 402, true);
  grassTuft(ctx, 122, 36, 8, 411);
  grassTuft(ctx, 168, 36, 9, 412);
  grassTuft(ctx, 248, 90, 8, 413);

  // ---- Foreground plants and rocks at the base
  basePlants(ctx, baseY, [22, 48, 76, 152, 188, 236], 501);
  broadLeafPlant(ctx, 118, baseY, 27, 522);
  fern(ctx, 312, baseY, 20, 523, true);
  rock(ctx, 14, baseY, 30, 20, 531, 0.8);
  rock(ctx, 200, baseY, 34, 22, 532, 0.7);
  hangingVine(ctx, 12, 174, 40, 7.4);

  return { id: 'templeWall', canvas, w: W, h: H, worldWidth: 24 };
}

// --------------------------------------------------------------- stepped tower
function buildSteppedTower(): RuinAsset {
  const W = 260;
  const H = 312;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 308;

  // Back canopy
  canopyCluster(ctx, 196, 34, 44, 30, 61);
  canopyCluster(ctx, 62, 22, 34, 22, 67);

  const drawRightFace = (x0: number, x1: number, yTop: number, yBottom: number, seed: number) => {
    fillPoly(
      ctx,
      [
        [x0, yTop],
        [x1, yTop - 6],
        [x1, yBottom - 8],
        [x0, yBottom],
      ],
      P.ruinStoneShade,
    );
    for (let yy = yTop; yy < yBottom - 6; yy += 2) {
      for (let xx = x0; xx < x1; xx += 2) {
        const h = hash2(xx + seed * 17, yy);
        if (h > 0.48) rect(ctx, xx, yy, 2, 2, P.ruinStoneDeep);
        else if (h < 0.12) rect(ctx, xx, yy, 2, 2, P.ruinStoneMid);
      }
    }
    for (let yy = yTop + 8; yy < yBottom - 10; yy += 12) {
      rect(ctx, x0, yy, x1 - x0, 1, P.ruinStoneDark);
    }
  };

  // ---- Base tier
  const t1x = 20;
  const t1w = 190;
  const t1top = 212;
  drawRightFace(t1x + t1w, t1x + t1w + 30, t1top, baseY, 1);
  stoneFace(ctx, t1x, t1top, t1w, baseY - t1top, {
    seed: 201,
    blockW: 21,
    blockH: 11,
    moss: 0.25,
    lit: 'left',
    shadeSide: 'right',
  });
  topSurface(
    ctx,
    [
      [t1x, t1top],
      [t1x + 20, t1top - 12],
      [t1x + t1w + 26, t1top - 12],
      [t1x + t1w, t1top],
    ],
    201,
  );
  carvedBand(ctx, t1x + 8, t1top + 12, 118, 13, 211, 'spiral');

  // ---- Tier 2
  const t2x = 46;
  const t2w = 152;
  const t2top = 128;
  drawRightFace(t2x + t2w, t2x + t2w + 26, t2top, t1top, 2);
  stoneFace(ctx, t2x, t2top, t2w, t1top - t2top, {
    seed: 202,
    blockW: 18,
    blockH: 10,
    moss: 0.3,
    lit: 'left',
    shadeSide: 'right',
  });
  topSurface(
    ctx,
    [
      [t2x, t2top],
      [t2x + 16, t2top - 11],
      [t2x + t2w + 22, t2top - 11],
      [t2x + t2w, t2top],
    ],
    202,
  );
  carvedBand(ctx, t2x + 48, t2top + 12, 98, 13, 212, 'step');
  // Tall dark niche on tier 2
  rect(ctx, 56, 158, 26, 46, P.ruinStoneDeep);
  rect(ctx, 59, 162, 20, 42, '#14201e');
  rect(ctx, 54, 154, 30, 4, P.ruinStoneLight);
  px(ctx, 65, 172, P.ruinStoneMoss);
  px(ctx, 66, 174, P.ruinStoneMossLight);

  // ---- Tier 3
  const t3x = 76;
  const t3w = 110;
  const t3top = 62;
  drawRightFace(t3x + t3w, t3x + t3w + 22, t3top, t2top, 3);
  stoneFace(ctx, t3x, t3top, t3w, t2top - t3top, {
    seed: 203,
    blockW: 16,
    blockH: 9,
    moss: 0.32,
    lit: 'left',
    shadeSide: 'right',
  });
  topSurface(
    ctx,
    [
      [t3x, t3top],
      [t3x + 14, t3top - 10],
      [t3x + t3w + 18, t3top - 10],
      [t3x + t3w, t3top],
    ],
    203,
  );
  carvedBand(ctx, t3x + 8, t3top + 12, 92, 12, 213, 'spiral');
  // Small doorway
  rect(ctx, 144, 88, 24, 36, P.ruinStoneDeep);
  rect(ctx, 147, 92, 18, 32, '#13201d');
  rect(ctx, 142, 85, 28, 3, P.ruinStoneLight);

  // ---- Summit shrine
  const sX = 100;
  const sW = 70;
  const sTop = 28;
  drawRightFace(sX + sW, sX + sW + 16, sTop, t3top, 4);
  stoneFace(ctx, sX, sTop, sW, t3top - sTop, {
    seed: 204,
    blockW: 14,
    blockH: 8,
    moss: 0.3,
    lit: 'left',
    shadeSide: 'right',
  });
  topSurface(
    ctx,
    [
      [sX, sTop],
      [sX + 10, sTop - 8],
      [sX + sW + 12, sTop - 8],
      [sX + sW, sTop],
    ],
    204,
  );
  carvedBand(ctx, sX + 8, sTop + 8, 54, 9, 214, 'diamond');
  // Roof comb
  for (const [mx, mw, mh] of [
    [104, 16, 10],
    [126, 20, 16],
    [152, 14, 11],
  ] as Array<[number, number, number]>) {
    stoneFace(ctx, mx, sTop - 8 - mh, mw, mh, { seed: mx, blockW: 8, blockH: 6, moss: 0.2, lit: 'top' });
    rect(ctx, mx - 1, sTop - 9 - mh, mw + 2, 2, P.ruinStoneLight);
    rect(ctx, mx - 1, sTop - 9 - mh, mw + 2, 1, P.ruinStoneHi);
  }

  // ---- Grand staircase facing left (toward the water)
  const stepCount = 25;
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const sy = 66 + t * 236;
    const sx = 110 - t * 76;
    const sw = Math.round(30 + t * 10);
    const x0 = Math.round(sx - sw / 2);
    // Tread and riser
    rect(ctx, x0, Math.round(sy), sw, 4, P.ruinStoneLight);
    rect(ctx, x0, Math.round(sy), sw, 1, P.ruinStoneHi);
    rect(ctx, x0, Math.round(sy) + 4, sw, 5, P.ruinStoneShade);
    rect(ctx, x0, Math.round(sy) + 9, sw, 1, P.ruinStoneDeep);
    // Left cheek block (lit) and right cheek block (shaded)
    rect(ctx, x0 - 6, Math.round(sy) - 2, 6, 12, i % 3 === 0 ? P.ruinStoneLight : P.ruinStoneMid);
    rect(ctx, x0 - 6, Math.round(sy) - 2, 6, 2, P.ruinStoneHi);
    rect(ctx, x0 + sw, Math.round(sy) - 2, 7, 12, P.ruinStoneShade);
    rect(ctx, x0 + sw, Math.round(sy) - 2, 2, 12, P.ruinStoneMid);
    if (hash2(i, 87) > 0.55) rect(ctx, x0 + 6, Math.round(sy) + 1, 7, 3, P.ruinStoneMoss);
    if (hash2(i, 89) > 0.82) px(ctx, x0 + sw - 6, Math.round(sy) + 1, P.ruinStoneMossLight);
  }
  // Carved rail along the staircase
  for (let k = 0; k < 6; k++) {
    const t = k / 6;
    const sy = Math.round(74 + t * 232);
    const sx = Math.round(116 - t * 80);
    rect(ctx, sx - 1, sy, 3, 12, P.ruinStoneLight);
    px(ctx, sx - 1, sy, P.ruinStoneHi);
  }

  // ---- Moss, vines, foliage
  ledge(ctx, 46, 198, 124, 621, true);
  ledge(ctx, 76, 186, 58, 622, true);
  ledge(ctx, 100, 170, 24, 623, true);
  mossDrape(ctx, 48, 126, 60, 631, 18);
  mossDrape(ctx, 108, 60, 68, 632, 16);
  mossDrape(ctx, 168, 126, 32, 633, 14);
  hangingVine(ctx, 70, 60, 86, 11.2);
  hangingVine(ctx, 146, 56, 112, 12.5);
  hangingVine(ctx, 184, 124, 72, 13.8);
  hangingVine(ctx, 222, 208, 66, 14.1);
  hangingVine(ctx, 40, 212, 54, 15.3);
  // Roots over the shaded right face
  for (let k = 0; k < 3; k++) {
    const rootY = 150 + k * 44;
    const pts: Point[] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      pts.push([216 + u * 30 + Math.sin(u * 7 + k) * 4, rootY + u * 22 + k * 6]);
    }
    for (let i = 1; i < pts.length; i++) {
      line(ctx, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], P.ruinTrunkDark, 2);
      px(ctx, pts[i][0], pts[i][1] - 1, P.ruinTrunkMoss);
    }
  }
  fern(ctx, 188, 122, 18, 641, true);
  fern(ctx, 52, 208, 20, 642);
  broadLeafPlant(ctx, 206, 210, 20, 643);
  grassTuft(ctx, 94, 22, 8, 644);
  grassTuft(ctx, 160, 22, 8, 645);

  // ---- Base plants and rocks
  basePlants(ctx, baseY, [22, 46, 74, 178, 208, 236], 651);
  fern(ctx, 150, baseY, 20, 652, true);
  rock(ctx, 24, baseY, 34, 24, 661, 0.8);
  rock(ctx, 232, baseY, 32, 22, 662, 0.8);
  rect(ctx, 0, baseY - 2, W, 4, P.ruinLeafDeep);

  return { id: 'steppedTower', canvas, w: W, h: H, worldWidth: 17 };
}

// ---------------------------------------------------------------- broken arch
function buildBrokenArch(): RuinAsset {
  const W = 230;
  const H = 178;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 174;

  // Canopy behind the arch
  canopyCluster(ctx, 44, 42, 34, 24, 71);
  canopyCluster(ctx, 188, 48, 32, 22, 73);
  palm(ctx, 18, 140, 104, 22, -5);

  // Pillars
  for (const [px0, pw, top] of [
    [26, 38, 72],
    [166, 38, 86],
  ] as Array<[number, number, number]>) {
    rect(ctx, px0 - 6, baseY - 10, pw + 12, 10, P.ruinStoneMid);
    rect(ctx, px0 - 6, baseY - 10, pw + 12, 2, P.ruinStoneHi);
    stoneFace(ctx, px0, top, pw, baseY - 10 - top, {
      seed: px0,
      blockW: 14,
      blockH: 9,
      moss: 0.3,
      lit: 'left',
      shadeSide: 'right',
    });
    rect(ctx, px0 - 4, top - 6, pw + 8, 8, P.ruinStoneMid);
    rect(ctx, px0 - 4, top - 6, pw + 8, 2, P.ruinStoneHi);
    rect(ctx, px0 - 2, top + 2, 3, 20, P.ruinStoneLight);
    carvedBand(ctx, px0 + 4, top + 14, pw - 8, 9, px0 + 3, 'spiral');
  }

  // Arch ring, broken on the right side
  const cx = 115;
  const cy = 74;
  const rOut = 74;
  const rIn = 46;
  const segments = 11;
  for (let i = 0; i < segments; i++) {
    const a0 = Math.PI - (i / segments) * Math.PI * 0.82;
    const a1 = Math.PI - ((i + 0.92) / segments) * Math.PI * 0.82;
    if (i < 2) continue; // left springer already meets the pillar
    if (i >= segments - 2) continue; // broken end
    const p: Point[] = [
      [cx + Math.cos(a0) * rOut, cy - Math.sin(a0) * rOut],
      [cx + Math.cos(a1) * rOut, cy - Math.sin(a1) * rOut],
      [cx + Math.cos(a1) * rIn, cy - Math.sin(a1) * rIn],
      [cx + Math.cos(a0) * rIn, cy - Math.sin(a0) * rIn],
    ];
    const tone = i < 4 ? P.ruinStoneLight : i < 7 ? P.ruinStoneMid : P.ruinStoneShade;
    fillPoly(ctx, p, tone);
    line(ctx, p[0][0], p[0][1], p[1][0], p[1][1], P.ruinStoneHi, 2);
    line(ctx, p[3][0], p[3][1], p[2][0], p[2][1], P.ruinStoneDeep, 2);
    line(ctx, p[1][0], p[1][1], p[2][0], p[2][1], P.ruinStoneDeep, 1);
    if (i % 2 === 0) {
      const mx = cx + Math.cos((a0 + a1) / 2) * (rOut + rIn) * 0.5;
      const my = cy - Math.sin((a0 + a1) / 2) * (rOut + rIn) * 0.5;
      rect(ctx, mx - 2, my - 2, 3, 3, P.ruinCarveDark);
      px(ctx, mx - 2, my - 2, P.ruinCarveLight);
    }
  }
  // Broken jagged edge on the right arch stub
  const stubA = Math.PI - 0.9 * Math.PI * 0.88;
  const sx = cx + Math.cos(stubA) * 56;
  const sy = cy - Math.sin(stubA) * 56;
  for (let k = 0; k < 8; k++) {
    const h = hash2(k, 99);
    rect(ctx, sx + k * 0.8, sy + k * 2.6 + h * 4, 5 + h * 5, 4 + h * 3, P.ruinStoneMid);
    px(ctx, sx + k * 0.8 + 1, sy + k * 2.6 + h * 4, P.ruinStoneHi);
  }
  // Missing chunk on the crown
  fillPoly(
    ctx,
    [
      [cx + 22, cy - rOut + 6],
      [cx + 38, cy - rOut + 10],
      [cx + 34, cy - rIn + 2],
      [cx + 20, cy - rIn - 1],
    ],
    P.ruinStoneDark,
  );

  // Carved stones at the pillars' spring points
  rect(ctx, 20, 62, 54, 12, P.ruinStoneLight);
  rect(ctx, 20, 62, 54, 2, P.ruinStoneHi);
  rect(ctx, 20, 72, 54, 4, P.ruinStoneDeep);
  carvedBand(ctx, 24, 64, 46, 8, 31, 'step');

  // Vines, moss, plants
  mossDrape(ctx, 40, 66, 38, 701, 18);
  mossDrape(ctx, 92, 22, 48, 702, 14);
  mossDrape(ctx, 148, 54, 28, 703, 12);
  hangingVine(ctx, 76, 42, 58, 2.2);
  hangingVine(ctx, 122, 22, 44, 3.4);
  hangingVine(ctx, 168, 70, 46, 4.6);
  hangingVine(ctx, 40, 76, 36, 5.8);
  fern(ctx, 66, 64, 15, 711, true);
  grassTuft(ctx, 110, 24, 8, 712);
  grassTuft(ctx, 132, 28, 7, 713);
  // Fallen blocks and plants at base
  rect(ctx, 0, baseY - 2, W, 4, P.ruinLeafDeep);
  rock(ctx, 16, baseY, 26, 18, 721, 0.7);
  glyphBlock(ctx, 88, baseY - 22, 30, 22, 12);
  rect(ctx, 90, baseY - 23, 26, 2, P.ruinLeafMid);
  px(ctx, 94, baseY - 24, P.ruinStoneMossLight);
  rock(ctx, 140, baseY, 24, 15, 722, 0.7);
  broadLeafPlant(ctx, 64, baseY, 22, 731);
  fern(ctx, 116, baseY, 18, 732, true);
  broadLeafPlant(ctx, 204, baseY, 20, 733);
  grassTuft(ctx, 28, baseY, 8, 734);
  grassTuft(ctx, 204, baseY, 8, 735);

  return { id: 'brokenArch', canvas, w: W, h: H, worldWidth: 14 };
}

// ---------------------------------------------------------------- canopy trees
function buildCanopyTree(variant: number): RuinAsset {
  const W = 320;
  const H = 250;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 246;
  const lean = variant === 0 ? -12 : 16;
  const seed = variant === 0 ? 801 : 811;
  const cx = 156 + (variant === 0 ? -4 : 8);

  // Back canopy mass
  canopyCluster(ctx, cx - 40, 78, 62, 48, seed + 1);
  canopyCluster(ctx, cx + 52, 82, 60, 46, seed + 2);
  canopyCluster(ctx, cx + 2, 54, 70, 38, seed + 3);

  // Trunk and branches
  treeTrunk(ctx, cx, baseY, 116, 30, seed, lean);
  const topX = cx + lean;
  line(ctx, topX, 122, cx - 78, 86, P.ruinTrunkDark, 7);
  line(ctx, topX, 122, cx - 78, 86, P.ruinTrunk, 4);
  line(ctx, topX - 2, 120, cx - 78, 85, P.ruinTrunkLight, 1);
  line(ctx, topX, 120, cx + 80, 90, P.ruinTrunkDark, 6);
  line(ctx, topX, 120, cx + 80, 90, P.ruinTrunk, 3);
  line(ctx, topX, 118, cx + 3, 62, P.ruinTrunkDark, 7);
  line(ctx, topX, 118, cx + 3, 62, P.ruinTrunk, 4);
  line(ctx, topX - 1, 116, cx + 3, 62, P.ruinTrunkLight, 1);
  // Branch foliage sprays
  leafSpray(ctx, cx - 82, 82, 18, seed + 5);
  leafSpray(ctx, cx + 84, 86, 18, seed + 6);

  // Front canopy clusters
  canopyCluster(ctx, cx, 72, 104, 52, seed + 7);
  canopyCluster(ctx, cx - 86, 92, 38, 34, seed + 8);
  canopyCluster(ctx, cx + 90, 94, 38, 34, seed + 9);
  canopyCluster(ctx, cx + 8, 34, 56, 28, seed + 10);

  // Hanging vines and moss from the crown
  const vineCount = 7;
  for (let i = 0; i < vineCount; i++) {
    const vx = cx - 96 + i * 31 + Math.round(hash2(i, seed) * 10);
    const vy = 96 + Math.round(hash2(i, seed + 2) * 22);
    hangingVine(ctx, vx, vy, 26 + Math.floor(hash2(i, seed + 4) * 46), seed + i);
  }
  mossDrape(ctx, cx - 60, 112, 54, seed + 21, 16);
  mossDrape(ctx, cx + 34, 108, 44, seed + 22, 14);

  // Ground-level ferns and rocks
  rect(ctx, 20, baseY - 2, W - 40, 4, P.ruinLeafDeep);
  fern(ctx, cx - 52, baseY, 24, seed + 31, true);
  fern(ctx, cx + 44, baseY, 24, seed + 32);
  broadLeafPlant(ctx, cx - 86, baseY, 24, seed + 33);
  broadLeafPlant(ctx, cx + 84, baseY, 25, seed + 34);
  grassTuft(ctx, cx - 24, baseY, 10, seed + 35);
  grassTuft(ctx, cx + 22, baseY, 9, seed + 36);
  rock(ctx, cx - 64, baseY, 30, 20, seed + 37, 0.8);
  rock(ctx, cx + 62, baseY, 28, 17, seed + 38, 0.75);
  // Mossy knots on trunk
  rect(ctx, cx - 6, 190, 5, 3, P.ruinTrunkMoss);
  rect(ctx, cx + 4, 165, 4, 2, P.ruinTrunkMoss);

  return {
    id: variant === 0 ? 'canopyTreeA' : 'canopyTreeB',
    canvas,
    w: W,
    h: H,
    worldWidth: 18,
  };
}

// ---------------------------------------------------------------- palm cluster
function buildPalmCluster(): RuinAsset {
  const W = 190;
  const H = 254;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 250;

  canopyCluster(ctx, 38, 92, 26, 24, 901);
  palm(ctx, 64, baseY, 168, 41, -12);
  palm(ctx, 132, baseY, 154, 43, 14);
  palm(ctx, 100, baseY, 216, 47, 6);
  // Dense base
  rect(ctx, 14, baseY - 2, W - 28, 4, P.ruinLeafDeep);
  broadLeafPlant(ctx, 34, baseY, 24, 911);
  fern(ctx, 66, baseY, 20, 912);
  broadLeafPlant(ctx, 100, baseY, 22, 913);
  fern(ctx, 134, baseY, 22, 914, true);
  broadLeafPlant(ctx, 164, baseY, 22, 915);
  rock(ctx, 48, baseY, 26, 16, 921, 0.8);
  rock(ctx, 146, baseY, 24, 15, 922, 0.8);
  grassTuft(ctx, 84, baseY, 9, 923);
  grassTuft(ctx, 116, baseY, 8, 924);

  return { id: 'palmCluster', canvas, w: W, h: H, worldWidth: 11 };
}

// ------------------------------------------------------------- boulders & ferns
function buildBoulderGrove(): RuinAsset {
  const W = 224;
  const H = 118;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 114;
  rect(ctx, 8, baseY - 3, W - 16, 4, P.ruinLeafDeep);
  // Back ferns
  fern(ctx, 40, baseY - 4, 26, 1001, true);
  fern(ctx, 106, baseY - 6, 30, 1002);
  fern(ctx, 170, baseY - 4, 26, 1003, true);
  broadLeafPlant(ctx, 78, baseY - 4, 25, 1004);
  broadLeafPlant(ctx, 144, baseY - 4, 25, 1005);
  // Boulders
  rock(ctx, 54, baseY, 64, 54, 1011, 0.75);
  rock(ctx, 120, baseY, 78, 70, 1012, 0.8);
  rock(ctx, 176, baseY, 52, 42, 1013, 0.7);
  rock(ctx, 22, baseY, 28, 20, 1014, 0.7);
  // Front greenery
  fern(ctx, 70, baseY, 20, 1021);
  fern(ctx, 142, baseY, 21, 1022);
  broadLeafPlant(ctx, 104, baseY, 19, 1023);
  grassTuft(ctx, 36, baseY, 8, 1024);
  grassTuft(ctx, 154, baseY, 8, 1025);
  grassTuft(ctx, 202, baseY, 8, 1026);

  return { id: 'boulderGrove', canvas, w: W, h: H, worldWidth: 15 };
}

function buildFernBank(): RuinAsset {
  const W = 224;
  const H = 106;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 102;
  rect(ctx, 6, baseY - 3, W - 12, 4, P.ruinLeafDeep);
  // Back row (darker, larger)
  broadLeafPlant(ctx, 42, baseY - 2, 32, 1101);
  fern(ctx, 80, baseY - 2, 34, 1102);
  broadLeafPlant(ctx, 122, baseY - 2, 34, 1103);
  fern(ctx, 164, baseY - 2, 32, 1104, true);
  broadLeafPlant(ctx, 196, baseY - 2, 28, 1105);
  // Small stones tucked under leaves
  rock(ctx, 62, baseY, 28, 18, 1106, 0.6);
  rock(ctx, 152, baseY, 30, 19, 1107, 0.6);
  // Front row
  fern(ctx, 28, baseY, 24, 1111);
  broadLeafPlant(ctx, 66, baseY, 24, 1112);
  fern(ctx, 104, baseY, 25, 1113, true);
  broadLeafPlant(ctx, 144, baseY, 23, 1114);
  fern(ctx, 186, baseY, 24, 1115);
  grassTuft(ctx, 46, baseY, 9, 1121);
  grassTuft(ctx, 92, baseY, 8, 1122);
  grassTuft(ctx, 132, baseY, 9, 1123);
  grassTuft(ctx, 206, baseY, 8, 1124);

  return { id: 'fernBank', canvas, w: W, h: H, worldWidth: 15 };
}

function buildFallenBlocks(): RuinAsset {
  const W = 164;
  const H = 98;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 94;
  rect(ctx, 8, baseY - 3, W - 16, 4, P.ruinLeafDeep);

  // Big tilted carved block
  fillPoly(
    ctx,
    [
      [28, 86],
      [20, 48],
      [72, 34],
      [82, 76],
    ],
    P.ruinStoneMid,
  );
  fillPoly(
    ctx,
    [
      [20, 48],
      [72, 34],
      [76, 42],
      [24, 56],
    ],
    P.ruinStoneHi,
  );
  fillPoly(
    ctx,
    [
      [72, 34],
      [82, 76],
      [74, 84],
      [66, 44],
    ],
    P.ruinStoneShade,
  );
  carvedBand(ctx, 34, 52, 34, 12, 1201, 'spiral');
  for (let i = 0; i < 7; i++) rect(ctx, 32 + i * 4, 70 + Math.floor(i * 2.2), 5, 3, i % 2 === 0 ? P.ruinStoneLight : P.ruinStoneMid);
  mossDrape(ctx, 24, 44, 30, 1202, 8);

  // Second smaller block
  fillPoly(
    ctx,
    [
      [94, 84],
      [90, 58],
      [130, 48],
      [138, 80],
    ],
    P.ruinStoneMid,
  );
  fillPoly(
    ctx,
    [
      [90, 58],
      [130, 48],
      [133, 54],
      [94, 64],
    ],
    P.ruinStoneLight,
  );
  fillPoly(
    ctx,
    [
      [130, 48],
      [138, 80],
      [132, 84],
      [126, 56],
    ],
    P.ruinStoneShade,
  );
  carvedBand(ctx, 100, 62, 22, 9, 1203, 'step');
  rect(ctx, 102, 76, 16, 3, P.ruinStoneMoss);

  // Small debris
  for (const [rx, ry, rw, rh] of [
    [18, 88, 16, 8],
    [144, 86, 14, 9],
    [138, 76, 8, 6],
  ] as Array<[number, number, number, number]>) {
    rect(ctx, rx, ry, rw, rh, P.ruinStoneMid);
    rect(ctx, rx, ry, rw, 2, P.ruinStoneLight);
    rect(ctx, rx, ry + rh - 2, rw, 2, P.ruinStoneDeep);
  }

  fern(ctx, 30, baseY, 20, 1211, true);
  broadLeafPlant(ctx, 78, baseY, 22, 1212);
  fern(ctx, 152, baseY, 22, 1213);
  grassTuft(ctx, 58, baseY, 8, 1221);
  grassTuft(ctx, 118, baseY, 9, 1222);
  grassTuft(ctx, 140, baseY, 7, 1223);

  return { id: 'fallenBlocks', canvas, w: W, h: H, worldWidth: 10 };
}

// ------------------------------------------------------------- waterfall ruin
function buildWaterfallRuin(): RuinAsset {
  const W = 184;
  const H = 248;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 244;

  canopyCluster(ctx, 136, 30, 34, 22, 1301);
  canopyCluster(ctx, 34, 42, 26, 20, 1302);

  // Lower wall
  fillPoly(
    ctx,
    [
      [162, 92],
      [176, 82],
      [176, 228],
      [162, 238],
    ],
    P.ruinStoneShade,
  );
  stoneFace(ctx, 24, 88, 138, baseY - 10 - 88, {
    seed: 1311,
    blockW: 18,
    blockH: 10,
    moss: 0.32,
    lit: 'left',
    shadeSide: 'right',
  });
  // Upper tier / shrine face
  fillPoly(
    ctx,
    [
      [140, 28],
      [152, 20],
      [152, 78],
      [140, 86],
    ],
    P.ruinStoneShade,
  );
  stoneFace(ctx, 48, 24, 94, 66, {
    seed: 1312,
    blockW: 16,
    blockH: 9,
    moss: 0.34,
    lit: 'top',
    shadeSide: 'right',
  });
  carvedBand(ctx, 58, 42, 74, 12, 1321, 'spiral');
  ledge(ctx, 24, 162, 84, 1331, true);
  ledge(ctx, 48, 142, 20, 1332, true);
  // Carved spout housing
  rect(ctx, 76, 116, 36, 26, P.ruinStoneDeep);
  rect(ctx, 79, 119, 30, 20, P.ruinStoneMid);
  rect(ctx, 79, 119, 30, 2, P.ruinStoneHi);
  pixelDisc(ctx, 94, 132, 9, P.ruinStoneDark);
  pixelDisc(ctx, 94, 130, 6, P.ruinStoneDeep);
  rect(ctx, 88, 134, 12, 8, P.ruinWaterfallShade);

  // Waterfall cascade
  const fallTop = 138;
  const fallBottom = 236;
  for (let y = fallTop; y < fallBottom; y++) {
    const t = (y - fallTop) / (fallBottom - fallTop);
    const width = 10 + t * 16;
    const sway = Math.round(Math.sin(y * 0.18 + 1.2) * 2 * (0.3 + t));
    const cx = 94 + sway;
    const x0 = Math.round(cx - width / 2);
    rect(ctx, x0, y, Math.round(width), 1, P.ruinWaterfallShade);
    rect(ctx, x0 + 2, y, Math.round(width) - 4, 1, P.ruinWaterfallMid);
    const coreShift = Math.round(Math.sin(y * 0.27) * 2);
    rect(ctx, x0 + 4 + coreShift, y, Math.max(2, Math.round(width * 0.4)), 1, P.ruinWaterfall);
    if (hash2(y, Math.floor(t * 40) + 7) > 0.72) {
      rect(ctx, x0 + Math.floor(hash2(y, 3) * width), y, 2, 2, P.ruinWaterFoam);
    }
  }
  // Foam at the base
  pixelDisc(ctx, 94, baseY - 6, 30, P.ruinWaterfallShade);
  pixelDisc(ctx, 94, baseY - 7, 24, P.ruinWaterfallMid);
  pixelDisc(ctx, 92, baseY - 8, 16, P.ruinWaterfall);
  for (let i = 0; i < 18; i++) {
    const fx = 58 + hash2(i, 71) * 74;
    const fy = baseY - 4 - hash2(i, 73) * 12;
    rect(ctx, fx, fy, 2 + Math.floor(hash2(i, 75) * 3), 2, i % 3 === 0 ? P.ruinWaterFoam : P.ruinWaterfallMid);
  }
  // Splash droplets
  for (let i = 0; i < 10; i++) {
    px(ctx, 64 + hash2(i, 81) * 60, baseY - 16 - hash2(i, 83) * 20, P.ruinWaterFoam);
  }

  // Vines and plants
  mossDrape(ctx, 28, 86, 46, 1341, 18);
  mossDrape(ctx, 116, 84, 48, 1342, 18);
  mossDrape(ctx, 50, 22, 42, 1343, 12);
  hangingVine(ctx, 54, 24, 50, 5.2);
  hangingVine(ctx, 134, 20, 66, 6.4);
  hangingVine(ctx, 150, 86, 66, 7.6);
  fern(ctx, 36, 86, 17, 1351, true);
  fern(ctx, 132, 84, 16, 1352);
  grassTuft(ctx, 70, 20, 8, 1353);
  grassTuft(ctx, 118, 20, 8, 1354);

  // Base rocks and plants
  rect(ctx, 8, baseY - 3, W - 16, 4, P.ruinLeafDeep);
  rock(ctx, 24, baseY + 2, 36, 24, 1361, 0.8);
  rock(ctx, 164, baseY + 2, 34, 24, 1362, 0.8);
  broadLeafPlant(ctx, 36, baseY - 2, 22, 1363);
  fern(ctx, 154, baseY - 2, 20, 1364, true);
  broadLeafPlant(ctx, 170, baseY, 19, 1365);

  return { id: 'waterfallRuin', canvas, w: W, h: H, worldWidth: 12 };
}

// ------------------------------------------------------------- filler pieces
function buildSimpleSpire(): RuinAsset {
  const W = 112;
  const H = 194;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 190;
  canopyCluster(ctx, 84, 28, 24, 18, 1401);
  fillPoly(
    ctx,
    [
      [74, 50],
      [88, 44],
      [90, 164],
      [76, 174],
    ],
    P.ruinStoneShade,
  );
  stoneFace(ctx, 32, 44, 46, baseY - 14 - 44, {
    seed: 1411,
    blockW: 13,
    blockH: 8,
    moss: 0.34,
    lit: 'left',
    shadeSide: 'right',
  });
  // Broken top
  for (const [mx, mw, mh] of [
    [34, 12, 10],
    [50, 10, 16],
    [62, 12, 8],
  ] as Array<[number, number, number]>) {
    stoneFace(ctx, mx, 44 - mh, mw, mh, { seed: mx, blockW: 7, blockH: 5, moss: 0.2, lit: 'top' });
  }
  carvedBand(ctx, 36, 92, 38, 12, 1421, 'spiral');
  mossDrape(ctx, 34, 42, 30, 1422, 12);
  hangingVine(ctx, 68, 44, 46, 2.6);
  rect(ctx, 20, baseY - 6, 70, 6, P.ruinStoneMid);
  rect(ctx, 20, baseY - 6, 70, 2, P.ruinStoneHi);
  fern(ctx, 24, baseY, 18, 1431, true);
  broadLeafPlant(ctx, 86, baseY, 20, 1432);
  grassTuft(ctx, 48, baseY, 8, 1433);
  return { id: 'simpleSpire', canvas, w: W, h: H, worldWidth: 7.5 };
}

function buildSimpleTree(): RuinAsset {
  const W = 152;
  const H = 154;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 150;
  canopyCluster(ctx, 76, 62, 54, 40, 1501);
  treeTrunk(ctx, 74, baseY, 76, 18, 1502, 4);
  canopyCluster(ctx, 52, 72, 32, 24, 1503);
  canopyCluster(ctx, 102, 74, 30, 24, 1504);
  canopyCluster(ctx, 78, 38, 36, 20, 1505);
  hangingVine(ctx, 44, 76, 28, 3.2);
  hangingVine(ctx, 108, 78, 32, 4.4);
  fern(ctx, 36, baseY, 18, 1511, true);
  fern(ctx, 110, baseY, 18, 1512);
  grassTuft(ctx, 66, baseY, 8, 1513);
  grassTuft(ctx, 90, baseY, 8, 1514);
  rock(ctx, 26, baseY, 22, 14, 1515, 0.7);
  return { id: 'simpleTree', canvas, w: W, h: H, worldWidth: 10 };
}

function buildSimpleFern(): RuinAsset {
  const W = 134;
  const H = 76;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 72;
  rect(ctx, 8, baseY - 3, W - 16, 4, P.ruinLeafDeep);
  rock(ctx, 40, baseY, 36, 24, 1601, 0.8);
  rock(ctx, 88, baseY, 30, 20, 1602, 0.7);
  fern(ctx, 28, baseY, 22, 1611, true);
  fern(ctx, 62, baseY, 24, 1612);
  broadLeafPlant(ctx, 96, baseY, 22, 1613);
  fern(ctx, 114, baseY, 20, 1614, true);
  grassTuft(ctx, 18, baseY, 8, 1621);
  grassTuft(ctx, 76, baseY, 9, 1622);
  grassTuft(ctx, 116, baseY, 8, 1623);
  return { id: 'simpleFern', canvas, w: W, h: H, worldWidth: 9 };
}

// ------------------------------------------------------------- foreground
function buildForegroundCanvas(): HTMLCanvasElement {
  const W = 176;
  const H = 112;
  const { canvas, ctx } = canvasOf(W, H);

  const drawSplitLeaf = (
    bx: number,
    by: number,
    tx: number,
    ty: number,
    halfW: number,
    seed: number,
  ): void => {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const steps = 18;
    const upper: Point[] = [];
    const lower: Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = bx + dx * t;
      const cy = by + dy * t;
      const profile = Math.pow(Math.sin(Math.PI * t), 0.72) * halfW;
      const notch = i % 4 === 1 ? 0.8 : 1;
      const w = Math.max(0.6, profile * notch);
      upper.push([cx - nx * w - ux * 2, cy - ny * w - uy * 2]);
      lower.push([cx + nx * w + ux * 2, cy + ny * w + uy * 2]);
    }
    fillPoly(ctx, [...upper, ...lower.slice().reverse()], '#0e2c25');
    // Lit upper half
    const litUpper: Point[] = [];
    const litMid: Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = bx + dx * t;
      const cy = by + dy * t;
      const profile = Math.pow(Math.sin(Math.PI * t), 0.72) * halfW * 0.66;
      litUpper.push([cx - nx * profile - ux, cy - ny * profile - uy]);
      litMid.push([cx, cy]);
    }
    fillPoly(ctx, [...litUpper, ...litMid.slice().reverse()], '#173b2d');
    // Leaf veins and lit rim
    for (let i = 2; i < steps; i += 3) {
      const t = i / steps;
      const cx = bx + dx * t;
      const cy = by + dy * t;
      const profile = Math.pow(Math.sin(Math.PI * t), 0.72) * halfW * 0.9;
      line(ctx, cx, cy, cx - nx * profile, cy - ny * profile, '#2d5e41', 1);
      if (i % 2 === 0) line(ctx, cx, cy, cx + nx * profile * 0.8, cy + ny * profile * 0.8, '#14352b', 1);
      if (hash2(i, seed) > 0.4) {
        px(ctx, cx - nx * profile, cy - ny * profile, '#4c8a4a');
      }
    }
    line(ctx, bx, by, tx, ty, '#28583c', 2);
    line(ctx, bx, by - 1, tx, ty - 1, '#356b45', 1);
  };

  const drawFrond = (
    bx: number,
    by: number,
    tipX: number,
    tipY: number,
    lift: number,
    spineW: number,
    seed: number,
  ): void => {
    const rng = mulberry32(seed * 53 + 7);
    const mx = (bx + tipX) / 2;
    const my = Math.min(by, tipY) - lift;
    const pts: Point[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const u = 1 - t;
      pts.push([
        u * u * bx + 2 * u * t * mx + t * t * tipX,
        u * u * by + 2 * u * t * my + t * t * tipY,
      ]);
    }
    for (let i = 1; i < pts.length; i++) {
      line(ctx, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#0f2e27', spineW);
      line(ctx, pts[i - 1][0], pts[i - 1][1] - 1, pts[i][0], pts[i][1] - 1, '#1c4636', Math.max(1, spineW - 2));
    }
    for (let i = 2; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const prog = i / pts.length;
      const ll = Math.round((7 + rng() * 5) * (1 - prog * 0.4));
      for (const side of [-1, 1]) {
        const ex = x0 + ll * 0.9;
        const ey = y0 + side * ll;
        line(ctx, x0, y0, ex, ey, '#12342b', 3);
        line(ctx, x0 + 1, y0 + (side < 0 ? -1 : 0), ex - 1, ey, side < 0 ? '#346a45' : '#214c39', 1);
        if (side < 0 && rng() > 0.4) px(ctx, ex - 1, ey, '#4c8a4a');
      }
    }
    const endPt = pts[pts.length - 1];
    px(ctx, endPt[0], endPt[1], '#4c8a4a');
  };

  // Broad leaves form the solid dark corner mass.
  drawSplitLeaf(0, 108, 92, 30, 21, 1);
  drawSplitLeaf(4, 112, 128, 72, 18, 2);
  drawSplitLeaf(12, 112, 46, 18, 14, 3);
  // A few leafy fronds break the top silhouette of the corner.
  drawFrond(0, 108, 70, 8, 18, 4, 11);
  drawFrond(2, 112, 150, 50, 8, 4, 12);
  drawFrond(16, 112, 122, 98, 4, 3, 13);
  fillPoly(
    ctx,
    [
      [0, 112],
      [0, 96],
      [24, 98],
      [56, 104],
      [104, 112],
    ],
    '#0b241f',
  );
  return canvas;
}

function mirrorCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = createCanvas(src.width, src.height);
  const ctx = getCtx(out);
  ctx.save();
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  ctx.restore();
  return out;
}

// --------------------------------------------------------- shoreline details
function buildEdgeRock(): RuinAsset {
  const W = 58;
  const H = 38;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 35;
  rect(ctx, 8, baseY - 2, 42, 3, P.ruinLeafDeep);
  rock(ctx, 24, baseY, 32, 24, 1701, 0.85);
  rock(ctx, 43, baseY, 22, 16, 1702, 0.7);
  grassTuft(ctx, 10, baseY, 9, 1703);
  fern(ctx, 49, baseY, 13, 1704, true);
  return { id: 'edgeRock', canvas, w: W, h: H, worldWidth: 4.2 };
}

function buildEdgeFern(): RuinAsset {
  const W = 62;
  const H = 46;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 43;
  rect(ctx, 8, baseY - 2, 46, 3, P.ruinLeafDeep);
  rock(ctx, 14, baseY, 20, 13, 1711, 0.6);
  broadLeafPlant(ctx, 30, baseY, 17, 1712);
  fern(ctx, 22, baseY, 22, 1713, true);
  fern(ctx, 42, baseY, 25, 1714);
  grassTuft(ctx, 52, baseY, 8, 1715);
  return { id: 'edgeFern', canvas, w: W, h: H, worldWidth: 4.8 };
}

function buildEdgeBush(): RuinAsset {
  const W = 66;
  const H = 48;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 45;
  rect(ctx, 8, baseY - 2, 50, 3, P.ruinLeafDeep);
  broadLeafPlant(ctx, 20, baseY, 25, 1721);
  broadLeafPlant(ctx, 42, baseY, 28, 1722);
  fern(ctx, 32, baseY, 18, 1723);
  grassTuft(ctx, 56, baseY, 9, 1724);
  rock(ctx, 8, baseY, 16, 10, 1725, 0.5);
  return { id: 'edgeBush', canvas, w: W, h: H, worldWidth: 5.0 };
}

function buildEdgeGrass(): RuinAsset {
  const W = 46;
  const H = 38;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 35;
  rect(ctx, 6, baseY - 2, 34, 3, P.ruinLeafDeep);
  // Tall reeds and blades
  const rng = mulberry32(1731);
  for (let i = 0; i < 13; i++) {
    const rx = 8 + rng() * 28;
    const h = 12 + rng() * 20;
    const bend = (rng() - 0.5) * 6;
    for (let k = 0; k < h; k++) {
      const t = k / h;
      const x = Math.round(rx + bend * t * t);
      px(ctx, x, baseY - k, k > h * 0.72 ? P.ruinFernHi : k > h * 0.38 ? P.ruinFernLight : P.ruinFern);
    }
    px(ctx, Math.round(rx + bend), baseY - Math.floor(h), P.ruinFernHi);
  }
  grassTuft(ctx, 12, baseY, 8, 1732);
  grassTuft(ctx, 34, baseY, 9, 1733);
  rock(ctx, 40, baseY, 11, 7, 1734, 0.4);
  return { id: 'edgeGrass', canvas, w: W, h: H, worldWidth: 3.2 };
}

function buildEdgePalm(): RuinAsset {
  const W = 56;
  const H = 78;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 75;
  rect(ctx, 10, baseY - 2, 36, 3, P.ruinLeafDeep);
  palm(ctx, 27, baseY, 58, 1741, 3);
  grassTuft(ctx, 12, baseY, 9, 1742);
  broadLeafPlant(ctx, 42, baseY, 15, 1743);
  rock(ctx, 16, baseY, 14, 9, 1744, 0.5);
  return { id: 'edgePalm', canvas, w: W, h: H, worldWidth: 3.9 };
}

function buildEdgeLog(): RuinAsset {
  const W = 62;
  const H = 32;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 29;
  rect(ctx, 6, baseY - 2, 50, 3, P.ruinLeafDeep);
  fillPoly(
    ctx,
    [
      [11, 26],
      [15, 15],
      [45, 11],
      [53, 19],
      [49, 26],
      [17, 29],
    ],
    P.ruinTrunkDark,
  );
  fillPoly(
    ctx,
    [
      [14, 23],
      [18, 17],
      [44, 14],
      [49, 18],
      [45, 22],
      [19, 25],
    ],
    P.ruinTrunk,
  );
  line(ctx, 18, 17, 44, 14, P.ruinTrunkLight, 2);
  line(ctx, 22, 22, 44, 19, P.ruinTrunkDark, 1);
  pixelDisc(ctx, 14, 22, 6, P.ruinTrunkDark);
  pixelDisc(ctx, 14, 22, 4, P.ruinTrunkLight);
  pixelDisc(ctx, 14, 22, 2, P.ruinTrunkDark);
  px(ctx, 16, 14, P.ruinStoneMoss);
  for (let i = 0; i < 7; i++) {
    const mx = 20 + i * 4;
    pixelDisc(ctx, mx, 13 + (i % 2), 2, i % 2 === 0 ? P.ruinStoneMoss : P.ruinStoneMossLight);
  }
  fern(ctx, 48, baseY, 12, 1751, true);
  grassTuft(ctx, 56, baseY, 7, 1752);
  return { id: 'edgeLog', canvas, w: W, h: H, worldWidth: 4.4 };
}


// ------------------------------------------------------- set piece props

function rootStrand(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bend: number,
  thick: number,
): void {
  const steps = 16;
  let lx = x0;
  let ly = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const cx = (x0 + x1) / 2 + bend;
    const cy = (y0 + y1) / 2;
    const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
    const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    line(ctx, lx, ly, x, y, P.ruinTrunkDark, thick + 2);
    line(ctx, lx, ly - 1, x, y - 1, P.ruinTrunk, thick);
    line(ctx, lx - 1, ly - 2, x - 1, y - 2, P.ruinTrunkLight, 1);
    if (i % 4 === 0) rect(ctx, Math.round(x) - 1, Math.round(y) - 2, 3, 2, P.ruinTrunkMoss);
    lx = x;
    ly = y;
  }
}

function buildWallRelief(): RuinAsset {
  const W = 108;
  const H = 120;
  const { canvas, ctx } = canvasOf(W, H);
  // Slab with broken corners.
  stoneFace(ctx, 10, 12, 88, 96, {
    seed: 2101,
    blockW: 16,
    blockH: 11,
    moss: 0.16,
    lit: 'left',
    shadeSide: 'right',
  });
  ctx.clearRect(82, 10, 24, 9);
  ctx.clearRect(4, 98, 12, 12);
  ctx.clearRect(90, 88, 14, 12);
  rect(ctx, 10, 12, 88, 2, P.ruinStoneHi);
  rect(ctx, 10, 106, 88, 2, P.ruinStoneDeep);
  // Carved frame bands
  carvedBand(ctx, 16, 18, 76, 11, 2103, 'step');
  carvedBand(ctx, 16, 88, 76, 9, 2104, 'diamond');
  rect(ctx, 16, 32, 2, 55, P.ruinStoneHi);
  rect(ctx, 90, 32, 2, 55, P.ruinStoneShade);
  // Large carved guardian mask in relief
  rect(ctx, 26, 36, 56, 7, P.ruinStoneHi);
  rect(ctx, 26, 43, 56, 3, P.ruinStoneDeep);
  rect(ctx, 28, 47, 16, 8, '#111b1b');
  rect(ctx, 64, 47, 16, 8, '#111b1b');
  px(ctx, 31, 50, P.ruinStoneMossLight);
  px(ctx, 67, 50, P.ruinStoneMossLight);
  rect(ctx, 31, 54, 10, 2, P.ruinStoneShade);
  rect(ctx, 67, 54, 10, 2, P.ruinStoneShade);
  rect(ctx, 48, 46, 12, 26, P.ruinStoneLight);
  rect(ctx, 56, 46, 4, 26, P.ruinStoneShade);
  rect(ctx, 42, 69, 24, 4, P.ruinStoneShade);
  rect(ctx, 34, 77, 40, 6, '#111b1b');
  rect(ctx, 34, 83, 40, 2, P.ruinStoneHi);
  rect(ctx, 36, 75, 36, 2, P.ruinStoneLight);
  // Cheek lines and chips
  for (const sx of [22, 80]) {
    rect(ctx, sx, 50, 4, 26, P.ruinStoneShade);
    rect(ctx, sx + 1, 52, 2, 22, P.ruinStoneLight);
  }
  mossDrape(ctx, 12, 10, 34, 2105, 12);
  mossDrape(ctx, 62, 9, 30, 2106, 9);
  hangingVine(ctx, 20, 14, 28, 3.7);
  hangingVine(ctx, 86, 16, 22, 4.9);
  grassTuft(ctx, 16, 108, 7, 2107);
  return { id: 'wallRelief', canvas, w: W, h: H, worldWidth: 4.8 };
}

function buildGuardianHead(): RuinAsset {
  const W = 108;
  const H = 130;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 126;
  // Plinth
  stoneFace(ctx, 8, 104, 92, 20, { seed: 2111, blockW: 18, blockH: 10, moss: 0.25, lit: 'top' });
  rect(ctx, 8, 104, 92, 2, P.ruinStoneHi);
  carvedBand(ctx, 14, 110, 80, 10, 2112, 'step');
  // Head block with cut crown corners
  stoneFace(ctx, 16, 18, 76, 86, {
    seed: 2113,
    blockW: 15,
    blockH: 10,
    moss: 0.2,
    lit: 'left',
    shadeSide: 'right',
  });
  ctx.clearRect(16, 10, 16, 9);
  ctx.clearRect(76, 10, 16, 9);
  // Headdress
  rect(ctx, 24, 12, 60, 12, P.ruinStoneLight);
  rect(ctx, 24, 12, 60, 2, P.ruinStoneHi);
  rect(ctx, 28, 16, 52, 4, P.ruinStoneShade);
  for (let gx = 30; gx < 78; gx += 12) rect(ctx, gx, 14, 6, 3, P.ruinStoneMoss);
  // Brow
  rect(ctx, 22, 44, 60, 7, P.ruinStoneHi);
  rect(ctx, 22, 51, 60, 4, P.ruinStoneShade);
  // Eyes
  rect(ctx, 26, 55, 20, 12, '#111b1b');
  rect(ctx, 62, 55, 20, 12, '#111b1b');
  rect(ctx, 30, 59, 8, 4, '#0b1414');
  rect(ctx, 66, 59, 8, 4, '#0b1414');
  px(ctx, 33, 58, P.ruinStoneMossLight);
  px(ctx, 69, 58, P.ruinStoneMossLight);
  // Nose
  rect(ctx, 46, 50, 16, 32, P.ruinStoneLight);
  rect(ctx, 56, 50, 6, 32, P.ruinStoneShade);
  rect(ctx, 42, 78, 24, 5, P.ruinStoneShade);
  // Mouth
  rect(ctx, 32, 88, 44, 9, '#111b1b');
  rect(ctx, 32, 97, 48, 4, P.ruinStoneHi);
  rect(ctx, 36, 86, 36, 2, P.ruinStoneLight);
  // Cheeks
  for (const sx of [20, 82]) {
    rect(ctx, sx, 58, 4, 26, P.ruinStoneShade);
    rect(ctx, sx + 1, 60, 2, 22, P.ruinStoneLight);
  }
  mossDrape(ctx, 24, 10, 34, 2115, 10);
  mossDrape(ctx, 60, 11, 26, 2116, 8);
  hangingVine(ctx, 18, 22, 30, 5.2);
  hangingVine(ctx, 88, 24, 26, 6.4);
  fern(ctx, 14, baseY, 16, 2117, true);
  fern(ctx, 94, baseY, 16, 2118);
  broadLeafPlant(ctx, 26, baseY, 13, 2119);
  grassTuft(ctx, 56, baseY, 8, 2120);
  return { id: 'guardianHead', canvas, w: W, h: H, worldWidth: 5.2 };
}

function buildRuinNiche(): RuinAsset {
  const W = 98;
  const H = 134;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 130;
  // Lintel and upper wall
  stoneFace(ctx, 8, 10, 82, 28, { seed: 2131, blockW: 15, blockH: 9, moss: 0.3, lit: 'top' });
  ctx.clearRect(8, 10, 14, 8);
  ctx.clearRect(76, 10, 14, 10);
  carvedBand(ctx, 14, 20, 70, 12, 2132, 'spiral');
  // Columns
  stoneFace(ctx, 8, 34, 20, 92, { seed: 2133, blockW: 10, blockH: 12, moss: 0.22, lit: 'left', shadeSide: 'right' });
  stoneFace(ctx, 70, 34, 20, 92, { seed: 2134, blockW: 10, blockH: 12, moss: 0.28, lit: 'left', shadeSide: 'right' });
  // Capitals and bases
  for (const cx of [6, 68]) {
    rect(ctx, cx, 34, 24, 6, P.ruinStoneLight);
    rect(ctx, cx, 34, 24, 2, P.ruinStoneHi);
    rect(ctx, cx, 39, 24, 2, P.ruinStoneDeep);
    rect(ctx, cx - 2, 112, 28, 6, P.ruinStoneMid);
    rect(ctx, cx - 2, 112, 28, 2, P.ruinStoneLight);
    rect(ctx, cx - 1, 118, 26, 6, P.ruinStoneShade);
  }
  // Arch shoulders
  fillPoly(
    ctx,
    [
      [28, 44],
      [34, 34],
      [64, 34],
      [70, 44],
      [64, 48],
      [34, 48],
    ],
    P.ruinStoneLight,
  );
  rect(ctx, 34, 34, 30, 3, P.ruinStoneHi);
  // Dark recess with an urn on a pedestal
  fillPoly(
    ctx,
    [
      [28, 118],
      [28, 58],
      [32, 48],
      [42, 42],
      [56, 42],
      [66, 48],
      [70, 58],
      [70, 118],
    ],
    '#14201e',
  );
  fillPoly(
    ctx,
    [
      [28, 118],
      [28, 58],
      [31, 50],
      [35, 48],
      [35, 118],
    ],
    '#0c1514',
  );
  rect(ctx, 40, 86, 18, 6, P.ruinStoneMid);
  rect(ctx, 40, 86, 18, 2, P.ruinStoneLight);
  rect(ctx, 44, 92, 10, 14, P.ruinStoneShade);
  rect(ctx, 44, 92, 3, 14, P.ruinStoneLight);
  fillPoly(
    ctx,
    [
      [42, 82],
      [46, 70],
      [52, 68],
      [58, 70],
      [62, 82],
    ],
    P.ruinStoneMid,
  );
  rect(ctx, 45, 74, 3, 8, P.ruinStoneLight);
  // Sill
  rect(ctx, 24, 118, 50, 4, P.ruinStoneLight);
  rect(ctx, 24, 118, 50, 1, P.ruinStoneHi);
  mossDrape(ctx, 14, 9, 32, 2135, 12);
  mossDrape(ctx, 58, 10, 26, 2136, 9);
  hangingVine(ctx, 30, 44, 30, 7.1);
  hangingVine(ctx, 66, 46, 34, 8.3);
  fern(ctx, 12, baseY, 15, 2137, true);
  broadLeafPlant(ctx, 84, baseY, 13, 2138);
  grassTuft(ctx, 50, baseY, 7, 2139);
  return { id: 'ruinNiche', canvas, w: W, h: H, worldWidth: 4.2 };
}

function buildBrokenColumn(): RuinAsset {
  const W = 46;
  const H = 132;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 128;
  // Stepped base
  stoneFace(ctx, 4, 108, 38, 18, { seed: 2151, blockW: 12, blockH: 8, moss: 0.35, lit: 'top' });
  rect(ctx, 4, 108, 38, 2, P.ruinStoneHi);
  rect(ctx, 8, 102, 30, 6, P.ruinStoneMid);
  rect(ctx, 8, 102, 30, 2, P.ruinStoneLight);
  // Fluted shaft
  const shaftX = 11;
  const shaftW = 24;
  rect(ctx, shaftX, 26, shaftW, 78, P.ruinStoneLight);
  for (let x = shaftX + 2; x < shaftX + shaftW - 1; x += 5) {
    rect(ctx, x, 26, 2, 78, P.ruinStoneShade);
    rect(ctx, x + 2, 26, 1, 78, P.ruinStoneHi);
  }
  rect(ctx, shaftX, 26, 3, 78, P.ruinStoneHi);
  rect(ctx, shaftX + shaftW - 3, 26, 3, 78, P.ruinStoneShade);
  for (let y = 48; y < 104; y += 18) {
    rect(ctx, shaftX, y, shaftW, 2, P.ruinStoneDeep);
    rect(ctx, shaftX, y + 2, shaftW, 1, P.ruinStoneLight);
  }
  // Broken top chunks
  fillPoly(
    ctx,
    [
      [11, 28],
      [14, 16],
      [21, 12],
      [26, 20],
      [33, 14],
      [35, 28],
    ],
    P.ruinStoneLight,
  );
  line(ctx, 14, 16, 21, 12, P.ruinStoneHi, 2);
  line(ctx, 26, 20, 33, 14, P.ruinStoneHi, 1);
  rect(ctx, 18, 26, 12, 4, P.ruinStoneShade);
  // Moss and vines
  for (const [mx, my, mw] of [
    [12, 58, 8],
    [22, 78, 10],
    [14, 96, 7],
  ] as Array<[number, number, number]>) {
    rect(ctx, mx, my, mw, 3, P.ruinStoneMoss);
    rect(ctx, mx + 1, my - 1, Math.max(2, mw - 3), 2, P.ruinStoneMossLight);
  }
  hangingVine(ctx, 32, 30, 42, 9.2);
  hangingVine(ctx, 14, 36, 22, 9.8);
  fern(ctx, 8, baseY, 14, 2152, true);
  fern(ctx, 38, baseY, 13, 2153);
  grassTuft(ctx, 24, baseY, 7, 2154);
  return { id: 'brokenColumn', canvas, w: W, h: H, worldWidth: 2.6 };
}

function buildRootTangle(): RuinAsset {
  // Top anchored: the root mass attaches along the top edge and hangs down.
  const W = 128;
  const H = 92;
  const { canvas, ctx } = canvasOf(W, H);
  // Thick root crown along the top.
  fillPoly(
    ctx,
    [
      [6, 0],
      [122, 0],
      [118, 12],
      [104, 18],
      [88, 12],
      [72, 20],
      [56, 12],
      [38, 19],
      [22, 12],
      [10, 15],
    ],
    P.ruinTrunkDark,
  );
  fillPoly(
    ctx,
    [
      [12, 0],
      [116, 0],
      [110, 9],
      [90, 11],
      [70, 8],
      [48, 11],
      [28, 8],
      [16, 10],
    ],
    P.ruinTrunk,
  );
  line(ctx, 18, 3, 108, 3, P.ruinTrunkLight, 2);
  rootStrand(ctx, 20, 8, 10, 68, -8, 4);
  rootStrand(ctx, 40, 8, 34, 82, 5, 5);
  rootStrand(ctx, 62, 8, 58, 56, -4, 4);
  rootStrand(ctx, 80, 8, 88, 86, 8, 5);
  rootStrand(ctx, 100, 8, 116, 62, 6, 4);
  rootStrand(ctx, 52, 10, 74, 70, 6, 3);
  canopyCluster(ctx, 26, 10, 22, 12, 2161);
  canopyCluster(ctx, 100, 10, 24, 13, 2162);
  canopyCluster(ctx, 66, 6, 18, 9, 2163);
  hangingVine(ctx, 24, 14, 46, 10.2);
  hangingVine(ctx, 72, 15, 54, 10.7);
  hangingVine(ctx, 110, 14, 38, 11.3);
  for (let k = 0; k < 8; k++) {
    const lx = 12 + hash2(k, 2165) * 104;
    const ly = 14 + hash2(k, 2166) * 48;
    px(ctx, lx, ly, P.ruinVineLight);
  }
  return { id: 'rootTangle', canvas, w: W, h: H, worldWidth: 6.4 };
}

function buildFernShelf(): RuinAsset {
  const W = 116;
  const H = 74;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 70;
  rect(ctx, 8, baseY - 5, 100, 5, P.ruinLeafDeep);
  rock(ctx, 42, baseY, 60, 28, 2171, 0.85);
  rock(ctx, 86, baseY, 44, 24, 2172, 0.75);
  rock(ctx, 12, baseY, 24, 15, 2173, 0.6);
  fern(ctx, 20, baseY, 25, 2174, true);
  broadLeafPlant(ctx, 36, baseY, 23, 2175);
  fern(ctx, 58, baseY, 28, 2176);
  broadLeafPlant(ctx, 78, baseY, 25, 2177);
  fern(ctx, 98, baseY, 24, 2178, true);
  hangingVine(ctx, 26, baseY - 4, 20, 12.1);
  hangingVine(ctx, 70, baseY - 5, 24, 12.5);
  grassTuft(ctx, 12, baseY, 9, 2179);
  grassTuft(ctx, 106, baseY, 8, 2180);
  return { id: 'fernShelf', canvas, w: W, h: H, worldWidth: 5.0 };
}

function buildHangingCanopy(): RuinAsset {
  // Top anchored: branches grip the top edge and leaf masses hang below.
  const W = 176;
  const H = 116;
  const { canvas, ctx } = canvasOf(W, H);
  // Upper branch band
  rootStrand(ctx, 8, 6, 168, 8, 0, 5);
  rootStrand(ctx, 40, 8, 92, 20, 10, 4);
  rootStrand(ctx, 130, 8, 86, 22, -10, 4);
  canopyCluster(ctx, 44, 22, 38, 24, 2191);
  canopyCluster(ctx, 132, 22, 40, 25, 2192);
  canopyCluster(ctx, 88, 14, 34, 18, 2193);
  canopyCluster(ctx, 34, 46, 26, 18, 2194);
  canopyCluster(ctx, 142, 48, 26, 19, 2195);
  canopyCluster(ctx, 86, 52, 24, 16, 2196);
  leafSpray(ctx, 24, 40, 30, 2197);
  leafSpray(ctx, 152, 42, 30, 2198);
  hangingVine(ctx, 24, 30, 54, 13.2);
  hangingVine(ctx, 66, 36, 62, 13.8);
  hangingVine(ctx, 104, 34, 58, 14.4);
  hangingVine(ctx, 146, 30, 50, 15.1);
  // Trim the bottom so the drape has an irregular tip edge.
  ctx.clearRect(0, 102, W, 14);
  for (let k = 0; k < 10; k++) {
    const lx = 10 + hash2(k, 2199) * 156;
    const ly = 66 + hash2(k, 2200) * 30;
    rect(ctx, lx, ly, 3, 3, P.ruinLeafLight);
    px(ctx, lx, ly - 1, P.ruinLeafHi);
  }
  return { id: 'hangingCanopy', canvas, w: W, h: H, worldWidth: 9.2 };
}

function buildRockSpire(): RuinAsset {
  const W = 80;
  const H = 164;
  const { canvas, ctx } = canvasOf(W, H);
  const baseY = 160;
  rect(ctx, 6, baseY - 4, 68, 4, P.ruinLeafDeep);
  rock(ctx, 40, baseY, 68, 50, 2211, 0.85);
  rock(ctx, 36, baseY - 44, 48, 44, 2212, 0.7);
  rock(ctx, 42, baseY - 80, 34, 40, 2213, 0.6);
  rock(ctx, 36, baseY - 110, 24, 34, 2214, 0.5);
  rock(ctx, 41, baseY - 130, 15, 22, 2215, 0.35);
  // Moss shelves and a crown of ferns.
  for (const [mx, my, mw] of [
    [18, 104, 18],
    [40, 88, 16],
    [28, 62, 14],
    [48, 48, 12],
  ] as Array<[number, number, number]>) {
    rect(ctx, mx, my, mw, 3, P.ruinStoneMoss);
    rect(ctx, mx + 2, my - 1, Math.max(3, mw - 5), 2, P.ruinStoneMossLight);
  }
  fern(ctx, 34, baseY - 128, 15, 2216);
  fern(ctx, 10, baseY, 18, 2217, true);
  broadLeafPlant(ctx, 68, baseY, 16, 2218);
  grassTuft(ctx, 30, baseY, 8, 2219);
  hangingVine(ctx, 22, 104, 28, 16.2);
  hangingVine(ctx, 56, 90, 22, 16.8);
  return { id: 'rockSpire', canvas, w: W, h: H, worldWidth: 4.0 };
}

let cachedAssets: Record<RuinAssetId, RuinAsset> | null = null;

export function getRuinAssets(): Record<RuinAssetId, RuinAsset> {
  if (cachedAssets) return cachedAssets;
  const fg = buildForegroundCanvas();
  cachedAssets = {
    templeWall: buildTempleWall(),
    steppedTower: buildSteppedTower(),
    brokenArch: buildBrokenArch(),
    canopyTreeA: buildCanopyTree(0),
    canopyTreeB: buildCanopyTree(1),
    palmCluster: buildPalmCluster(),
    boulderGrove: buildBoulderGrove(),
    fernBank: buildFernBank(),
    fallenBlocks: buildFallenBlocks(),
    waterfallRuin: buildWaterfallRuin(),
    simpleSpire: buildSimpleSpire(),
    simpleTree: buildSimpleTree(),
    simpleFern: buildSimpleFern(),
    edgeRock: buildEdgeRock(),
    edgeFern: buildEdgeFern(),
    edgeBush: buildEdgeBush(),
    edgeGrass: buildEdgeGrass(),
    edgePalm: buildEdgePalm(),
    edgeLog: buildEdgeLog(),
    wallRelief: buildWallRelief(),
    guardianHead: buildGuardianHead(),
    ruinNiche: buildRuinNiche(),
    brokenColumn: buildBrokenColumn(),
    rootTangle: buildRootTangle(),
    fernShelf: buildFernShelf(),
    hangingCanopy: buildHangingCanopy(),
    rockSpire: buildRockSpire(),
    foreground: {
      id: 'foreground',
      canvas: fg,
      w: fg.width,
      h: fg.height,
      worldWidth: 0,
    },
  };
  return cachedAssets;
}

let cachedFgRight: HTMLCanvasElement | null = null;
export function getForegroundRight(): HTMLCanvasElement {
  if (!cachedFgRight) cachedFgRight = mirrorCanvas(getRuinAssets().foreground.canvas);
  return cachedFgRight;
}

export function getForegroundLeft(): HTMLCanvasElement {
  return getRuinAssets().foreground.canvas;
}
