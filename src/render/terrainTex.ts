import { PALETTE as P } from '../art/palette';
import { fillPoly, px, rect, type Ctx, type Point } from '../art/pixel';

export type StoneStyle = 'wall' | 'front' | 'side' | 'bridge' | 'bridgeSide' | 'bank' | 'cliff';

interface StyleDef {
  /** Four flat tones: dark, base, alt, light. Blocks use only these. */
  courses: [string, string, string, string];
  seam: string;
  cornice: string;
  corniceHi: string;
  friezeA: string;
  friezeB: string;
  wet: string;
  wetAlt: string;
  moss: string;
  mossHi: string;
}

const STYLES: Record<StoneStyle, StyleDef> = {
  wall: {
    courses: [P.ruinStoneShade, P.ruinStoneMid, P.ruinStoneLight, P.ruinStoneHi],
    seam: P.ruinStoneDeep,
    cornice: P.ruinStoneLight,
    corniceHi: P.ruinStoneHi,
    friezeA: P.ruinStoneShade,
    friezeB: P.ruinCarveLight,
    wet: P.ruinStoneDeep,
    wetAlt: '#3d5750',
    moss: P.ruinStoneMoss,
    mossHi: P.ruinStoneMossLight,
  },
  front: {
    courses: [P.ruinStoneMid, P.ruinStoneLight, P.ruinStoneLight, P.ruinStoneHi],
    seam: P.ruinStoneDeep,
    cornice: P.ruinStoneLight,
    corniceHi: P.ruinStoneHi,
    friezeA: P.ruinStoneShade,
    friezeB: P.ruinCarveLight,
    wet: P.ruinStoneDeep,
    wetAlt: P.ruinStoneShade,
    moss: P.ruinStoneMoss,
    mossHi: P.ruinStoneMossLight,
  },
  side: {
    courses: [P.ruinStoneDeep, P.ruinStoneShade, P.ruinStoneMid, P.ruinStoneMid],
    seam: '#2c3e3b',
    cornice: P.ruinStoneShade,
    corniceHi: P.ruinStoneMid,
    friezeA: P.ruinStoneDeep,
    friezeB: P.ruinStoneShade,
    wet: '#31443f',
    wetAlt: P.ruinStoneDeep,
    moss: '#4f6c48',
    mossHi: P.ruinStoneMoss,
  },
  bridge: {
    courses: [P.ruinStoneShade, P.ruinStoneMid, P.ruinStoneLight, P.ruinStoneHi],
    seam: P.ruinStoneDeep,
    cornice: P.ruinStoneLight,
    corniceHi: P.ruinStoneHi,
    friezeA: P.ruinStoneShade,
    friezeB: P.ruinCarveLight,
    wet: P.ruinStoneDeep,
    wetAlt: P.ruinStoneShade,
    moss: P.ruinStoneMoss,
    mossHi: P.ruinStoneMossLight,
  },
  bridgeSide: {
    courses: [P.ruinStoneDeep, P.ruinStoneShade, P.ruinStoneMid, P.ruinStoneMid],
    seam: '#273936',
    cornice: P.ruinStoneMid,
    corniceHi: P.ruinStoneLight,
    friezeA: P.ruinStoneDeep,
    friezeB: P.ruinStoneMid,
    wet: '#2c403c',
    wetAlt: P.ruinStoneDeep,
    moss: '#50704a',
    mossHi: P.ruinStoneMoss,
  },
  bank: {
    courses: [P.ruinSandShade, P.ruinSandMid, P.ruinSandLight, P.ruinSandHi],
    seam: P.ruinSandShade,
    cornice: P.ruinSandLight,
    corniceHi: P.ruinSandHi,
    friezeA: P.ruinSandShade,
    friezeB: P.ruinSandLight,
    wet: P.ruinSandWet,
    wetAlt: P.ruinStoneShade,
    moss: P.ruinStoneMoss,
    mossHi: P.ruinStoneMossLight,
  },
  cliff: {
    courses: [P.ruinCliffShade, P.ruinCliffLight, P.ruinCliffMid, P.ruinCliffHi],
    seam: P.ruinCliffDeep,
    cornice: P.ruinCliffLight,
    corniceHi: P.ruinCliffHi,
    friezeA: P.ruinCliffShade,
    friezeB: P.ruinCliffLight,
    wet: P.ruinCliffWet,
    wetAlt: P.ruinCliffShade,
    moss: P.ruinCliffMoss,
    mossHi: P.ruinCliffMossLight,
  },
};

function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export interface StoneColumnOptions {
  coord: number; // world coordinate along the face in metres
  hBottom: number; // absolute world height of the face bottom
  hTop: number; // absolute world height of the face top
  style: StoneStyle;
  seed: number;
  wetBase?: boolean;
  frieze?: boolean;
  mossTop?: number; // 0..1 chance of moss clumps along the top edge
  door?: { center: number; halfW: number; topH: number };
  columnWidth?: number;
  /** Spacing in metres for vertical pilasters (0 or undefined turns them off). */
  pilaster?: number;
}

function drawMossCap(
  ctx: Ctx,
  x: number,
  topPx: number,
  coord: number,
  seed: number,
  mossTop: number,
  style: StyleDef,
  pxPerM: number,
  heightPx: number,
  cliff: boolean,
): void {
  if (mossTop <= 0) return;
  const clumpW = cliff ? 2.8 : 1.7;
  const shifted = coord + seed * 0.41;
  const cid = Math.floor(shifted / clumpW);
  const f = (((shifted % clumpW) + clumpW) % clumpW) / clumpW;
  const hc = hash(cid + seed, 9);
  if (hc >= mossTop * 1.45) return;
  const bump = Math.sin(f * Math.PI);
  const cap = Math.max(1, Math.min(Math.round(heightPx * 0.22), Math.round(1 + bump * (cliff ? 5 : 3))));
  rect(ctx, x, topPx, 1, cap, style.moss);
  if (bump > 0.62) px(ctx, x, topPx, style.mossHi);
  if (!cliff) return;
  // Ragged hanging vine curtains fall from the middle of some clumps.
  if (f > 0.25 && f < 0.75 && hc < mossTop * 1.05) {
    const strandSeed = Math.floor(shifted * 3.0) + seed * 7;
    const sh = hash(strandSeed, cid + 17);
    if (sh > 0.22) {
      const len = Math.max(3, Math.min(46, Math.round((0.8 + sh * 2.2) * pxPerM)));
      const sway = sh > 0.62 ? 1 : 0;
      const startY = topPx + cap;
      for (let j = 0; j < len; j++) {
        if (j > 5 && (j + strandSeed) % 7 === 0) continue;
        const vx = x + (j > 4 && sway === 1 ? 1 : 0);
        const col = j % 5 === 0 ? style.mossHi : j % 3 === 0 ? style.moss : P.ruinLeafMid;
        px(ctx, vx, startY + j, col);
      }
    }
  }
}

/**
 * Paints one screen column of a vertical stone or cliff face with clean flat
 * blocks, hard bevels, and clustered moss. Heights are absolute world metres.
 */
export function paintStoneColumn(
  ctx: Ctx,
  x: number,
  yTop: number,
  yBottom: number,
  opts: StoneColumnOptions,
): void {
  if (yBottom - yTop < 0.5) return;
  const style = STYLES[opts.style];
  const spanH = Math.max(0.001, opts.hTop - opts.hBottom);
  const pxPerM = (yBottom - yTop) / spanH;
  const colW = opts.columnWidth ?? 1;
  const toY = (h: number): number => Math.round(yBottom - (h - opts.hBottom) * pxPerM);
  const topPx = Math.max(Math.round(yTop), toY(opts.hTop));
  const botPx = Math.min(Math.round(yBottom), toY(opts.hBottom));
  if (botPx - topPx < 1) return;
  const heightPx = botPx - topPx;
  const cliff = opts.style === 'cliff';

  const inDoor =
    opts.door !== undefined &&
    Math.abs(opts.coord - opts.door.center) <= opts.door.halfW &&
    opts.hBottom < opts.door.topH;

  let pilasterLight = false;
  let pilasterShade = false;
  if (opts.pilaster && spanH > 1.5) {
    const p = ((opts.coord % opts.pilaster) + opts.pilaster) % opts.pilaster;
    pilasterLight = p < 0.45;
    pilasterShade = p >= 0.45 && p < 0.72;
  }

  if (inDoor && opts.door) {
    const door = opts.door;
    const topDoor = Math.min(opts.hTop, door.topH);
    if (opts.hTop > topDoor + 0.08) {
      paintStoneColumn(ctx, x, yTop, toY(topDoor), {
        ...opts,
        hBottom: topDoor,
        wetBase: false,
        door: undefined,
        frieze: false,
        mossTop: 0,
      });
    }
    const dTop = Math.max(topPx, toY(topDoor));
    const dBot = botPx;
    if (dBot > dTop + 1) {
      const inFrame = Math.abs(opts.coord - door.center) > door.halfW - 0.24;
      if (inFrame) {
        rect(ctx, x, dTop, colW, dBot - dTop, style.courses[2]);
        rect(ctx, x, dTop, colW, 1, style.corniceHi);
        rect(ctx, x, dBot - 1, colW, 1, style.seam);
      } else {
        rect(ctx, x, dTop, colW, dBot - dTop, '#111b1b');
        const edge = Math.abs(opts.coord - door.center) > door.halfW - 0.55;
        if (edge) rect(ctx, x, dTop + 1, colW, Math.max(1, dBot - dTop - 2), '#1c2c28');
        // A soft lighter falloff on the lit side of the recess.
        if (opts.coord < door.center - door.halfW + 0.95 && opts.coord > door.center - door.halfW + 0.62) {
          rect(ctx, x, dTop + 2, colW, Math.max(1, dBot - dTop - 4), '#182827');
        }
      }
      rect(ctx, x, dTop - 2, colW, 2, style.corniceHi);
      rect(ctx, x, dTop - 3, colW, 1, style.seam);
    }
    return;
  }

  if (pilasterShade) {
    rect(ctx, x, topPx, colW, heightPx, style.seam);
    return;
  }

  // Small or far columns use three flat bands, so they stay clean at distance.
  if (heightPx < 42) {
    const topBand = Math.max(1, Math.min(3, Math.round(heightPx * 0.2)));
    const wetBand = opts.wetBase ? Math.max(1, Math.round(heightPx * 0.18)) : 0;
    const courseSpan = cliff ? 1.55 : 0.95;
    const relH = cliff ? spanH - 0.3 : spanH - 0.55;
    const rowIdx = Math.floor(Math.max(0, relH) / courseSpan);
    const blockW = cliff ? 3.1 : 2.0;
    const offset = (rowIdx % 2 === 0 ? 0 : blockW * 0.5) + opts.seed * 0.31;
    const blockIdx = Math.floor((opts.coord + offset) / blockW);
    const r = hash(blockIdx * 3 + opts.seed, rowIdx * 5 + 1);
    const region = hash(Math.floor(blockIdx / 2) + opts.seed, Math.floor(rowIdx / 2) + 9);
    const body = pilasterLight
      ? style.courses[3]
      : cliff
        ? region < 0.24
          ? style.courses[2]
          : region < 0.8
            ? style.courses[1]
            : style.courses[0]
        : r < 0.18
          ? style.courses[0]
          : r < 0.72
            ? style.courses[1]
            : r < 0.9
              ? style.courses[2]
              : style.courses[3];
    let cy = topPx;
    rect(ctx, x, cy, colW, topBand, cliff ? style.corniceHi : style.cornice);
    cy += topBand;
    const rem = botPx - wetBand - cy;
    if (opts.frieze && !cliff && rem > 5) {
      const fh = Math.max(1, Math.min(3, Math.round(heightPx * 0.14)));
      const unit = (((opts.coord + opts.seed * 0.17) % 0.62) + 0.62) % 0.62;
      rect(ctx, x, cy, colW, fh, unit < 0.28 ? style.friezeB : style.friezeA);
      cy += fh;
      if (cy < botPx - wetBand) px(ctx, x, cy, style.seam);
    }
    if (botPx - wetBand > cy) rect(ctx, x, cy, colW, botPx - wetBand - cy, body);
    if (wetBand > 0) {
      rect(ctx, x, botPx - wetBand, colW, wetBand, style.wet);
      if (wetBand > 2) px(ctx, x, botPx - wetBand, style.wetAlt);
    }
    drawMossCap(ctx, x, topPx, opts.coord, opts.seed, opts.mossTop ?? 0, style, pxPerM, heightPx, cliff);
    return;
  }

  if (cliff) {
    // Warm rock wall: thick strata, broad tone masses, long fissures, and moss.
    const wetH = opts.wetBase ? 0.62 : 0;
    const bodyTop = spanH - 0.16;
    const pattern = [1.5, 1.15, 1.85, 1.3, 1.65, 1.45];
    const rows: Array<{ h1: number; h0: number; rowIdx: number }> = [];
    let cursor = wetH;
    let rIdx = 0;
    while (cursor < bodyTop - 0.01) {
      const h0 = cursor;
      const h1 = Math.min(bodyTop, h0 + pattern[rIdx % pattern.length]);
      rows.push({ h1, h0, rowIdx: rIdx });
      cursor = h1;
      rIdx += 1;
    }
    for (const row of rows) {
      const yt = Math.max(topPx, toY(opts.hBottom + row.h1));
      const yb = Math.min(botPx, toY(opts.hBottom + row.h0));
      if (yb <= yt) continue;
      const rowBlockW = 2.4 + ((row.rowIdx * 7) % 3) * 0.55;
      const offset = (row.rowIdx % 2) * 0.5 * rowBlockW + opts.seed * 0.29;
      const bx = opts.coord + offset;
      const blockIdx = Math.floor(bx / rowBlockW);
      const local = bx - blockIdx * rowBlockW;
      const region = hash(Math.floor(blockIdx / 2) + opts.seed, Math.floor(row.rowIdx / 2) + 9);
      const r = hash(blockIdx * 3 + opts.seed, row.rowIdx * 7 + 2);
      let tone: string;
      if (region < 0.24) tone = style.courses[2];
      else if (region < 0.8) tone = style.courses[1];
      else tone = style.courses[0];
      if (r > 0.86) tone = style.courses[3];
      if (r < 0.07) tone = style.courses[0];

      let col = tone;
      const edgeR = local > rowBlockW - 0.13;
      const fissure = edgeR && hash(blockIdx + opts.seed + 5, row.rowIdx + 3) > 0.44;
      if (fissure) col = style.seam;
      else if (local < 0.09 && hash(blockIdx + opts.seed + 7, row.rowIdx + 5) > 0.5) {
        col = region < 0.24 ? style.courses[2] : style.corniceHi;
      }
      // Deep cracks inside shadowed blocks.
      if (region < 0.24 && local > rowBlockW * 0.4 && local < rowBlockW * 0.4 + 0.16) {
        col = style.seam;
      }
      // Long vertical fissures cross several strata.
      const crackPos = (((opts.coord + opts.seed * 0.7) % 13) + 13) % 13;
      if (crackPos < 0.085) col = style.seam;
      rect(ctx, x, yt, colW, yb - yt, col);
      if (yb - yt >= 3) {
        if (fissure || col === style.seam) {
          // keep deep seam
        } else if (r > 0.5) {
          px(ctx, x, yt, region < 0.24 ? style.cornice : style.corniceHi);
        }
        px(ctx, x, yb - 1, style.seam);
      }
    }
    // Fern and moss tufts grow from ledges across the rock face.
    const tuftW = 3.6;
    const shifted = opts.coord + opts.seed * 0.53;
    const tid = Math.floor(shifted / tuftW);
    const tf = (((shifted % tuftW) + tuftW) % tuftW) / tuftW;
    const th = hash(tid + opts.seed, 37);
    if (th > 0.58) {
      const bump = Math.sin(tf * Math.PI);
      const tj = Math.max(1, Math.round(bump * (2 + (th - 0.58) * 9)));
      const ty = Math.max(
        topPx + 14,
        Math.min(
          botPx - 8,
          Math.round(
            yBottom -
              pxPerM *
                (wetH + (spanH - wetH) * (0.34 + hash(tid + opts.seed, 43) * 0.32)),
          ),
        ),
      );
      const leaf = th > 0.82 ? P.ruinLeafMid : style.moss;
      rect(ctx, x, ty, colW, tj, leaf);
      if (bump > 0.7) px(ctx, x, ty - 1, style.mossHi);
      if (bump > 0.5 && th > 0.7) px(ctx, x, ty + tj, P.ruinLeafDark);
    }

    // Sunlit top cap of the cliff.
    const capH = Math.max(1, Math.min(3, Math.round(pxPerM * 0.16)));
    rect(ctx, x, topPx, colW, capH, style.corniceHi);
    if (capH >= 2) px(ctx, x, topPx + capH, style.cornice);

    if (opts.wetBase && wetH > 0) {
      const yw = Math.max(topPx, toY(opts.hBottom + wetH));
      if (botPx > yw) {
        const wetTone = hash(Math.floor(opts.coord / 2.4), opts.seed + 5) > 0.5 ? style.wet : style.wetAlt;
        rect(ctx, x, yw, colW, botPx - yw, wetTone);
        if (botPx - yw > 2) px(ctx, x, yw, style.seam);
      }
    }
    drawMossCap(ctx, x, topPx, opts.coord, opts.seed, opts.mossTop ?? 0, style, pxPerM, heightPx, true);
    return;
  }

  // Clean masonry: flat cornice, optional carved frieze, large blocks, wet base.
  const corniceH = Math.min(0.3, spanH * 0.22);
  const corniceBottomY = toY(opts.hBottom + spanH - corniceH);
  rect(ctx, x, topPx, colW, Math.max(1, corniceBottomY - topPx), pilasterLight ? style.corniceHi : style.cornice);
  px(ctx, x, topPx, style.corniceHi);
  if (corniceBottomY - topPx > 2) px(ctx, x, corniceBottomY - 1, style.seam);

  let bodyTopH = spanH - corniceH;
  const friezeOn = opts.frieze === true && spanH > 1.5;
  if (friezeOn) {
    const friezeH = 0.55;
    const fyTop = toY(opts.hBottom + bodyTopH);
    const fyBot = toY(opts.hBottom + bodyTopH - friezeH);
    if (fyBot > fyTop) {
      const unit = (((opts.coord + opts.seed * 0.17) % 0.62) + 0.62) % 0.62;
      const fc = unit < 0.28 ? style.friezeB : style.friezeA;
      rect(ctx, x, fyTop, colW, fyBot - fyTop, fc);
      if (fyBot - fyTop >= 3) {
        px(ctx, x, fyTop, style.corniceHi);
        px(ctx, x, fyBot - 1, style.seam);
      }
    }
    bodyTopH -= friezeH;
  }

  const wetH = opts.wetBase ? Math.min(0.58, spanH * 0.3) : 0;
  const courseH = 0.95;
  const blockW = 2.0;
  let h1 = bodyTopH;
  let rowIdx = Math.max(0, Math.floor((h1 - 0.0005) / courseH));
  while (h1 > wetH + 0.01) {
    const h0 = Math.max(wetH, h1 - courseH);
    const yt = Math.max(topPx, toY(opts.hBottom + h1));
    const yb = Math.min(botPx, toY(opts.hBottom + h0));
    if (yb > yt) {
      const offset = (rowIdx % 2 === 0 ? 0 : blockW * 0.5) + opts.seed * 0.31;
      const bx = opts.coord + offset;
      const blockIdx = Math.floor(bx / blockW);
      const local = bx - blockIdx * blockW;
      const r = hash(blockIdx * 3 + opts.seed, rowIdx * 7 + 3);
      let tone: string;
      if (pilasterLight) tone = r < 0.5 ? style.courses[2] : style.courses[3];
      else if (r < 0.18) tone = style.courses[0];
      else if (r < 0.72) tone = style.courses[1];
      else if (r < 0.9) tone = style.courses[2];
      else tone = style.courses[3];
      let col = tone;
      if (local < 0.09) col = r > 0.3 ? style.cornice : style.courses[3];
      else if (local > blockW - 0.11) col = style.seam;
      rect(ctx, x, yt, colW, yb - yt, col);
      if (yb - yt >= 3) {
        if (r > 0.32 && local >= 0.09 && local <= blockW - 0.11) px(ctx, x, yt, style.corniceHi);
        px(ctx, x, yb - 1, style.seam);
      }
    }
    h1 = h0;
    rowIdx -= 1;
  }

  if (wetH > 0) {
    const yw = Math.max(topPx, toY(opts.hBottom + wetH));
    if (botPx > yw) {
      const wetTone = hash(Math.floor(opts.coord / 2.4), opts.seed + 5) > 0.5 ? style.wet : style.wetAlt;
      rect(ctx, x, yw, colW, botPx - yw, wetTone);
      if (botPx - yw > 2) px(ctx, x, yw, style.seam);
    }
  }

  drawMossCap(ctx, x, topPx, opts.coord, opts.seed, opts.mossTop ?? 0, style, pxPerM, heightPx, false);
}

/**
 * Fill a top-surface strip with a flat lit base, a bright near lip, and a few
 * clean block patches. No per-pixel dither.
 */
export function paintTopSurface(
  ctx: Ctx,
  quad: Point[],
  seed: number,
  base: string = P.ruinStoneLight,
  detail: string = P.ruinStoneMid,
  hi: string = P.ruinStoneHi,
): void {
  if (quad.length < 3) return;
  fillPoly(ctx, quad, base);
  const xs = quad.map((p) => p[0]);
  const ys = quad.map((p) => p[1]);
  const minX = Math.floor(Math.min(...xs));
  const maxX = Math.ceil(Math.max(...xs));
  const minY = Math.floor(Math.min(...ys));
  const maxY = Math.ceil(Math.max(...ys));
  if (maxX - minX < 2 || maxY - minY < 2) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(Math.round(quad[0][0]), Math.round(quad[0][1]));
  for (let i = 1; i < quad.length; i++) {
    ctx.lineTo(Math.round(quad[i][0]), Math.round(quad[i][1]));
  }
  ctx.closePath();
  ctx.clip();

  const h = maxY - minY;
  // Broad shadow strip under the far edge.
  if (h > 7) {
    rect(ctx, minX, minY, maxX - minX, 2, detail);
  }
  // Large, sparse slabs of lighter or darker paving.
  const cellW = 22;
  const cellH = 7;
  for (let by = minY + 4; by < maxY - 1; by += cellH) {
    for (let bx = minX; bx < maxX; bx += cellW) {
      const r = hash(Math.floor(bx / cellW) + seed * 17, Math.floor(by / cellH) + seed * 3);
      const off = Math.floor(r * 9);
      if (r > 0.62) {
        rect(ctx, bx + off, by, 8 + Math.floor(r * 7), 2, detail);
      } else if (r < 0.2) {
        rect(ctx, bx + off, by, 6 + Math.floor(r * 10), 1, hi);
      }
    }
  }
  // Bright strip along the near edge (bottom of the strip).
  if (h > 4) {
    const r = hash(seed, 5);
    if (r > 0.35) rect(ctx, minX, maxY - 2, maxX - minX, 1, hi);
    rect(ctx, minX, maxY - 1, maxX - minX, 1, detail);
  }
  ctx.restore();
}
