import { PALETTE as P } from '../art/palette';
import { fillPoly, px, rect, type Ctx, type Point } from '../art/pixel';

export type StoneStyle = 'wall' | 'front' | 'side' | 'bridge' | 'bridgeSide' | 'bank';

interface StyleDef {
  courses: string[];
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
    courses: [P.ruinStoneShade, P.ruinStoneMid, P.ruinStoneShade, P.ruinStoneLight],
    seam: P.ruinStoneDeep,
    cornice: P.ruinStoneLight,
    corniceHi: P.ruinStoneHi,
    friezeA: P.ruinStoneShade,
    friezeB: P.ruinStoneHi,
    wet: P.ruinStoneDeep,
    wetAlt: '#3d5750',
    moss: P.ruinStoneMoss,
    mossHi: P.ruinStoneMossLight,
  },
  front: {
    courses: [P.ruinStoneMid, P.ruinStoneLight, P.ruinStoneMid, P.ruinStoneLight],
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
    courses: [P.ruinStoneDeep, P.ruinStoneShade, P.ruinStoneDeep, P.ruinStoneShade],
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
    courses: [P.ruinStoneMid, P.ruinStoneShade, P.ruinStoneMid, P.ruinStoneLight],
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
    courses: [P.ruinStoneDeep, P.ruinStoneShade, P.ruinStoneShade, P.ruinStoneMid],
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
    courses: [P.ruinSandMid, P.ruinStoneShade, P.ruinSandShade, P.ruinStoneMid],
    seam: P.ruinStoneDeep,
    cornice: P.ruinSandLight,
    corniceHi: P.ruinSandHi,
    friezeA: P.ruinStoneShade,
    friezeB: P.ruinSandMid,
    wet: P.ruinSandWet,
    wetAlt: P.ruinStoneShade,
    moss: P.ruinStoneMoss,
    mossHi: P.ruinStoneMossLight,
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
  mossTop?: number; // 0..1 chance of moss along the top edge
  door?: { center: number; halfW: number; topH: number };
  columnWidth?: number;
  /** Spacing in metres for vertical pilasters (0 or undefined turns them off). */
  pilaster?: number;
}

/**
 * Paints one screen column of a vertical stone face. Heights are absolute
 * world metres relative to the local water datum. Pixel runs are aligned so
 * there are no gaps between stone courses.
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

  const inDoor =
    opts.door !== undefined &&
    Math.abs(opts.coord - opts.door.center) <= opts.door.halfW &&
    opts.hBottom < opts.door.topH;

  let pilasterLight = false;
  let pilasterShade = false;
  if (opts.pilaster && opts.hTop - opts.hBottom > 1.5) {
    const p = ((opts.coord % opts.pilaster) + opts.pilaster) % opts.pilaster;
    pilasterLight = p < 0.5;
    pilasterShade = p >= 0.5 && p < 0.78;
  }

  if (inDoor && opts.door) {
    const door = opts.door;
    const topDoor = Math.min(opts.hTop, door.topH);
    if (opts.hTop > topDoor + 0.02) {
      paintStoneColumn(ctx, x, yTop, toY(topDoor), {
        ...opts,
        hBottom: topDoor,
        wetBase: false,
        door: undefined,
        mossTop: 0,
      });
    }
    const dTop = toY(topDoor);
    const dBot = Math.min(Math.round(yBottom), toY(opts.hBottom));
    if (dBot > dTop + 1) {
      const inFrame = Math.abs(opts.coord - door.center) > door.halfW - 0.22;
      rect(ctx, x, dTop, colW, dBot - dTop, inFrame ? style.courses[1] : '#111b1b');
      if (inFrame) {
        rect(ctx, x, dTop, colW, 1, style.corniceHi);
        if (hash(Math.floor(opts.coord * 4), 7) > 0.72) {
          rect(ctx, x, dTop + Math.floor((dBot - dTop) * 0.5), colW, 2, style.seam);
        }
      } else {
        const edge = Math.abs(opts.coord - door.center) > door.halfW - 0.5;
        if (edge) {
          rect(ctx, x, dTop + 1, colW, Math.max(1, dBot - dTop - 2), '#1c2c28');
        }
        if (hash(Math.floor(opts.coord * 3), 5) > 0.72) {
          rect(
            ctx,
            x,
            dTop + Math.floor((dBot - dTop) * 0.56),
            colW,
            Math.max(1, Math.floor((dBot - dTop) * 0.16)),
            '#0b1414',
          );
        }
        if (hash(Math.floor(opts.coord * 5), 9) > 0.82) {
          px(ctx, x, dTop + Math.floor((dBot - dTop) * 0.3), style.moss);
        }
      }
      rect(ctx, x, dTop - 1, colW, 1, style.corniceHi);
    }
    return;
  }

  if (pilasterShade) {
    const yt = Math.max(Math.round(yTop), toY(opts.hTop));
    const yb = Math.min(Math.round(yBottom), toY(opts.hBottom));
    if (yb > yt) rect(ctx, x, yt, colW, yb - yt, style.seam);
    return;
  }

  // Far or small columns use a cheaper set of bands. Near columns keep the
  // full masonry detail.
  const heightPx = yBottom - yTop;
  if (heightPx < 38) {
    const yt = Math.max(Math.round(yTop), toY(opts.hTop));
    const yb = Math.min(Math.round(yBottom), toY(opts.hBottom));
    const hpx = yb - yt;
    if (hpx <= 0) return;
    if (hpx < 3) {
      rect(
        ctx,
        x,
        yt,
        colW,
        hpx,
        pilasterLight ? style.courses[3] : style.courses[1],
      );
      return;
    }
    const topBand = Math.max(1, Math.min(3, Math.round(hpx * 0.16)));
    const bottomBand = opts.wetBase ? Math.max(1, Math.round(hpx * 0.16)) : 0;
    const friezeBand = opts.frieze && hpx > 22 ? Math.max(1, Math.round(hpx * 0.17)) : 0;
    const blockIdx = Math.floor(opts.coord / 1.8 + opts.seed * 0.3);
    const r = hash(blockIdx, 5);
    const body = pilasterLight
      ? style.courses[3]
      : r < 0.35
        ? style.courses[0]
        : r < 0.72
          ? style.courses[1]
          : style.courses[2];
    rect(ctx, x, yt, colW, topBand, pilasterLight ? style.corniceHi : style.cornice);
    if (hpx > 8) rect(ctx, x, yt, colW, 1, style.corniceHi);
    let cy = yt + topBand;
    if (friezeBand > 0) {
      const pat = Math.floor((opts.coord + opts.seed * 0.37) * 2.3);
      rect(ctx, x, cy, colW, friezeBand, pat % 3 === 0 ? style.friezeB : style.friezeA);
      cy += friezeBand;
    }
    const bodyEnd = yb - bottomBand;
    if (bodyEnd > cy) rect(ctx, x, cy, colW, bodyEnd - cy, body);
    if (bottomBand > 0) rect(ctx, x, Math.max(cy, bodyEnd), colW, yb - Math.max(cy, bodyEnd), style.wet);
    return;
  }

  type Band = { top: number; bottom: number; color: string; kind: 'cornice' | 'frieze' | 'course' | 'wet' };
  const bands: Band[] = [];

  // Cornice
  const corniceH = 0.26;
  const corniceBottom = opts.hTop - corniceH;
  bands.push({ top: opts.hTop, bottom: corniceBottom, color: pilasterLight ? style.corniceHi : style.cornice, kind: 'cornice' });

  let courseTop = corniceBottom;
  // Frieze
  if (opts.frieze && courseTop - 0.64 > opts.hBottom + 0.45) {
    const fBottom = courseTop - 0.64;
    const pat = Math.floor((opts.coord + opts.seed * 0.37) * 2.3);
    const sel = pat % 4;
    let fc: string;
    if (sel === 0) fc = style.friezeA;
    else if (sel === 1) fc = style.friezeB;
    else if (sel === 2) fc = ((pat >> 1) & 1) === 0 ? style.friezeA : style.friezeB;
    else fc = style.courses[1];
    bands.push({ top: courseTop, bottom: fBottom, color: fc, kind: 'frieze' });
    courseTop = fBottom;
  }

  // Wet base
  const wetTop = opts.wetBase ? opts.hBottom + 0.42 : opts.hBottom;
  // Courses
  const courseH = 0.42;
  let h = courseTop;
  let courseIdx = Math.floor(h / courseH);
  while (h > wetTop + 0.02) {
    const next = Math.max(wetTop, h - courseH);
    const blockIdx = Math.floor(opts.coord / 1.45 + (courseIdx % 2 === 0 ? 0 : 0.5));
    const r = hash(blockIdx + opts.seed * 31, courseIdx * 7 + 3);
    const idx = r < 0.28 ? 0 : r < 0.62 ? 1 : r < 0.85 ? 2 : 3;
    let tone = style.courses[pilasterLight ? 3 : idx];
    if (!pilasterLight && hash(blockIdx + 11, courseIdx + opts.seed) > 0.86) tone = style.moss;
    bands.push({ top: h, bottom: next, color: tone, kind: 'course' });
    h = next;
    courseIdx -= 1;
  }
  if (opts.wetBase) {
    const wetTone = hash(Math.floor(opts.coord * 1.6), opts.seed) > 0.5 ? style.wet : style.wetAlt;
    bands.push({ top: wetTop, bottom: opts.hBottom, color: wetTone, kind: 'wet' });
  }

  bands.sort((a, b) => b.top - a.top);
  const bottomLimit = Math.min(Math.round(yBottom), toY(opts.hBottom));
  let curY = Math.max(Math.round(yTop), toY(opts.hTop));
  let topBand = true;
  for (const b of bands) {
    const yB = Math.min(bottomLimit, toY(b.bottom));
    const yT = Math.max(Math.round(yTop), toY(b.top));
    const runTop = Math.max(curY, yT);
    if (yB > runTop) {
      rect(ctx, x, runTop, colW, yB - runTop, b.color);
      if (topBand) {
        rect(ctx, x, runTop, colW, 1, style.corniceHi);
      } else if (b.kind === 'course') {
        // Dark overhang shadow directly under the cornice or frieze.
        rect(ctx, x, runTop, colW, 1, style.seam);
        if (hash(Math.floor(opts.coord * 2.2), yB) > 0.84) {
          rect(ctx, x, yB - 1, colW, 1, style.seam);
        }
      }
    }
    curY = Math.max(curY, yB);
    topBand = false;
    if (curY >= bottomLimit) break;
  }

  if (opts.mossTop && hash(Math.floor(opts.coord * 3.1) + opts.seed, 9) < opts.mossTop) {
    const topPx = toY(opts.hTop);
    rect(ctx, x, topPx, colW, 2, style.moss);
    if (hash(Math.floor(opts.coord * 3.1) + opts.seed, 12) > 0.5) {
      px(ctx, x, topPx - 1, style.mossHi);
    }
  }
}

/** Fill a top-surface strip with a lit base, a back highlight, and sparse dither. */
export function paintTopSurface(
  ctx: Ctx,
  quad: Point[],
  seed: number,
  base: string = P.ruinStoneLight,
  detail: string = P.ruinStoneMid,
  hi: string = P.ruinStoneHi,
): void {
  fillPoly(ctx, quad, base);
  const xs = quad.map((p) => p[0]);
  const ys = quad.map((p) => p[1]);
  const minX = Math.floor(Math.min(...xs));
  const maxX = Math.ceil(Math.max(...xs));
  const minY = Math.floor(Math.min(...ys));
  const maxY = Math.ceil(Math.max(...ys));
  for (let y = minY; y <= maxY; y += 2) {
    for (let x = minX; x <= maxX; x += 2) {
      const h = hash(x + seed * 17, y + seed * 3);
      if (h > 0.78) rect(ctx, x, y, 2, 1, detail);
      else if (h < 0.1) px(ctx, x, y, hi);
    }
  }
  // bright far edge
  const top = quad.slice().sort((a, b) => a[1] - b[1]);
  if (top.length >= 2) {
    let a = top[0];
    let b = top[1];
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const px0 = Math.round(a[0] + (b[0] - a[0]) * t);
      const py0 = Math.round(a[1] + (b[1] - a[1]) * t);
      if (hash(px0, py0 + seed) > 0.18) px(ctx, px0, py0, hi);
    }
  }
}
