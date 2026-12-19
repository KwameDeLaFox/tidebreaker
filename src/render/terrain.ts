import { PALETTE as P, hash2 } from '../art/palette';
import { px, rect, type Ctx } from '../art/pixel';
import {
  BANK_OUTER_LAT,
  BANK_OUTLET_RIGHT_S,
  BANK_SLICE_S,
  BANK_STAIRS_RIGHT_END_S,
  BANK_STAIRS_RIGHT_START_S,
  BANK_WALL_LAT,
  PILOT_END_S,
  STAIRS_END_S,
  STAIRS_START_S,
  TERRACE_END_S,
  TERRACE_HEIGHT,
  TERRACE_OUTER_LAT,
  TERRACE_START_S,
  TERRACE_WALL_LAT,
  bankHeightAt,
} from './depthConfig';
import type { RenderView } from './depth';
import { paintStoneColumn, paintTopSurface, type StoneStyle } from './terrainTex';
import { project, type Camera } from './projection';
import type { Track } from '../game/track';

const TERRACE_SEED = 17;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function isStairsS(s: number): boolean {
  return s >= STAIRS_START_S && s <= STAIRS_END_S;
}

/** Quantized wall height: flat terrace except for the stair rise. */
export function terraceTopHeightAt(s: number): number {
  if (isStairsS(s)) {
    const t = (s - STAIRS_START_S) / (STAIRS_END_S - STAIRS_START_S);
    const steps = 11;
    return (TERRACE_HEIGHT * (Math.floor(t * steps) + 1)) / steps;
  }
  return TERRACE_HEIGHT;
}

/**
 * Draw one slice of the left-bank retaining wall. Columns run across the
 * slice along the track, so the face follows curves and the elevation crest.
 */
export function drawTerraceSlice(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
  s0: number,
  s1: number,
): void {
  if (!view.depth) return;
  const from = Math.max(s0, TERRACE_START_S, cam.s + 1.1);
  const to = Math.min(s1, TERRACE_END_S);
  if (to <= from + 0.05) return;

  const hA = terraceTopHeightAt(from);
  const hB = terraceTopHeightAt(to);
  const eA = track.elevationAt(from);
  const eB = track.elevationAt(to);

  const bA = project(view, cam, track, bendProfile, from, TERRACE_WALL_LAT, 0);
  const bB = project(view, cam, track, bendProfile, to, TERRACE_WALL_LAT, 0);
  const tA = project(view, cam, track, bendProfile, from, TERRACE_WALL_LAT, hA);
  const tB = project(view, cam, track, bendProfile, to, TERRACE_WALL_LAT, hB);
  if (!bA || !bB || !tA || !tB) return;

  const xL = bA.x;
  const xR = bB.x;
  if (xR - xL < 0.35) return;
  if (xR < -8 || xL > view.width + 8) return;
  const xStart = Math.max(-2, Math.floor(xL));
  const xEnd = Math.min(view.width + 2, Math.ceil(xR));
  const stairsMid = isStairsS((from + to) / 2);
  const avgScale = (bA.scale + bB.scale) * 0.5;
  const shadowColor = P.ruinWaterShadow;
  const shadowAlt = P.ruinWaterDeep;
  const reflectA = P.ruinStoneShade;
  const reflectB = P.ruinStoneLight;
  const reflectH = clamp(Math.round(avgScale * 1.6), 5, 44);
  const shadowH = clamp(Math.round(avgScale * 0.35), 1, 6);

  for (let x = xStart; x <= xEnd; x++) {
    const t = clamp((x - xL) / (xR - xL), 0, 1);
    const yBase = bA.y + (bB.y - bA.y) * t;
    const sWorld = from + (to - from) * t;
    const localE = eA + (eB - eA) * t;
    const scaleCol = bA.scale + (bB.scale - bA.scale) * t;
    const hTop = terraceTopHeightAt(sWorld);
    const yTop = yBase - hTop * scaleCol;

    if (yBase - yTop >= 0.6) {
      paintStoneColumn(ctx, x, yTop, yBase, {
        coord: sWorld,
        hBottom: localE,
        hTop: localE + hTop,
        style: stairsMid ? 'front' : 'wall',
        seed: TERRACE_SEED,
        wetBase: true,
        frieze: !stairsMid && hTop > 1.9,
        mossTop: stairsMid ? 0 : 0.4,
        pilaster: stairsMid ? 0 : 15,
      });
    }

    // Dark contact shadow and broken reflection on the water below the wall.
    const baseRow = Math.round(yBase);
    if (baseRow < view.height) {
      for (let k = 1; k <= shadowH; k++) {
        const yy = baseRow + k;
        if (yy >= view.height) break;
        if (k <= 2 || (x + yy) % 2 === 0) {
          px(ctx, x, yy, shadowColor);
        }
      }
      // foam fleck at the base
      if (hash2(x + TERRACE_SEED, Math.floor(yBase)) > 0.58) {
        px(ctx, x, baseRow + 1, P.ruinWaterFoam);
      }
      const ripple = Math.floor(sWorld * 0.9 + (x % 5) * 0.37);
      for (let j = 0; j < reflectH; j++) {
        const yy = baseRow + shadowH + 1 + j;
        if (yy >= view.height) break;
        const band = Math.floor(yy / 3);
        const h = hash2(ripple + band * 13, x * 3 + 1);
        if (h < 0.42) continue;
        const fade = 1 - j / reflectH;
        if (h < 0.42 + fade * 0.32) {
          px(ctx, x, yy, j % 2 === 0 ? reflectA : reflectB);
        } else if (h > 0.9) {
          px(ctx, x, yy, shadowAlt);
        }
      }
    }
  }

  // Lit top surface strip of the terrace between the wall lip and the outer edge.
  const oA = project(view, cam, track, bendProfile, from, TERRACE_OUTER_LAT, hA);
  const oB = project(view, cam, track, bendProfile, to, TERRACE_OUTER_LAT, hB);
  if (oA && oB) {
    paintTopSurface(
      ctx,
      [
        [tA.x, tA.y],
        [tB.x, tB.y],
        [oB.x, oB.y],
        [oA.x, oA.y],
      ],
      Math.floor(to),
    );
    // dark outer lip so the top plane reads as a solid slab
    rect(ctx, Math.round(oA.x), Math.round(oA.y), Math.max(1, Math.round(Math.abs(tA.x - oA.x))), 2, P.ruinStoneShade);
  }
}

/** Slices of the terrace sorted for the world pass. */
export function terraceSliceItems(camS: number, step: number): Array<{ s: number; s0: number; s1: number }> {
  const items: Array<{ s: number; s0: number; s1: number }> = [];
  const start = Math.max(TERRACE_START_S, camS + 1.15);
  for (let s0 = start; s0 < TERRACE_END_S; s0 += step) {
    const s1 = Math.min(TERRACE_END_S, s0 + step);
    if (s1 - s0 < 0.2) continue;
    items.push({ s: s1, s0, s1 });
  }
  return items;
}


// ------------------------------------------------------------ generic banks

export type BankSide = -1 | 1;

export function bankTopHeightAt(s: number, side: BankSide): number {
  return bankHeightAt(s, side);
}

export interface BankSliceItem {
  side: BankSide;
  s0: number;
  s1: number;
  s: number;
}

/** Slice intervals for both banks in zone 0, excluding the special left terrace. */
export function bankSliceItems(camS: number, farDist: number): BankSliceItem[] {
  const lo = Math.max(0.8, camS + 1.15);
  const hi = Math.min(PILOT_END_S, camS + farDist);
  if (hi <= lo) return [];
  const items: BankSliceItem[] = [];
  const start = Math.floor(lo / BANK_SLICE_S) * BANK_SLICE_S;

  const pushRange = (side: BankSide, a: number, b: number): void => {
    if (b - a < 0.25) return;
    items.push({ side, s0: a, s1: b, s: b });
  };

  for (let base = start; base < hi; base += BANK_SLICE_S) {
    const a = Math.max(lo, base);
    const b = Math.min(hi, base + BANK_SLICE_S);
    if (b - a < 0.25) continue;
    // Right bank: continuous through the whole zone.
    pushRange(1, a, b);
    // Left bank: split around the high terrace.
    if (b <= TERRACE_START_S || a >= TERRACE_END_S) {
      pushRange(-1, a, b);
    } else {
      if (a < TERRACE_START_S) pushRange(-1, a, TERRACE_START_S);
      if (b > TERRACE_END_S) pushRange(-1, TERRACE_END_S, b);
    }
  }
  return items;
}

/** Small stone drain outlet with a cascade into the canal. */
function drawBankOutlet(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  side: BankSide,
  s: number,
  time: number,
): void {
  const lat = side * BANK_WALL_LAT;
  const pBase = project(view, cam, track, bend, s, lat, 0);
  if (!pBase) return;
  const scale = pBase.scale;
  const cx = pBase.x;
  const yBase = pBase.y;
  const halfW = Math.max(4, Math.min(34, Math.round(2.3 * scale)));
  const topY = Math.round(yBase - 1.05 * scale);
  const openBottomY = Math.round(yBase - 0.32 * scale);
  if (cx + halfW < -10 || cx - halfW > view.width + 10) return;

  // Stone frame and dark recess
  const x0 = Math.round(cx - halfW);
  const jamb = Math.max(2, Math.round(0.14 * scale) + 1);
  const lintel = Math.max(3, Math.round(0.22 * scale) + 1);
  rect(ctx, x0 - jamb, topY - lintel, halfW * 2 + jamb * 2, lintel, P.ruinStoneLight);
  rect(ctx, x0 - jamb, topY - lintel, halfW * 2 + jamb * 2, 1, P.ruinStoneHi);
  rect(ctx, x0 - jamb, topY - 1, halfW * 2 + jamb * 2, 1, P.ruinStoneDeep);
  rect(ctx, x0 - jamb, topY, jamb, openBottomY - topY + jamb, P.ruinStoneMid);
  rect(ctx, x0 + halfW, topY, jamb, openBottomY - topY + jamb, P.ruinStoneShade);
  rect(ctx, x0, topY, halfW * 2, Math.max(2, openBottomY - topY), '#101b1a');
  // inner side shadows and glint
  rect(ctx, x0 + 1, topY + 1, 1, Math.max(1, openBottomY - topY - 2), P.ruinStoneDeep);
  rect(ctx, x0 + halfW - 2, topY + 1, 1, Math.max(1, openBottomY - topY - 2), P.ruinStoneMid);
  px(ctx, x0 + halfW - 1, topY + 2, P.ruinStoneMoss);

  // Cascade from the outlet to the water
  const fallTop = openBottomY;
  const fallBottom = Math.round(yBase) + 2;
  for (let y = fallTop; y < fallBottom; y++) {
    const t = Math.max(0, Math.min(1, (y - fallTop) / Math.max(1, fallBottom - fallTop)));
    const w = Math.max(2, Math.round(halfW * 2 * (0.5 + t * 0.32)));
    const sway = Math.round(Math.sin(y * 0.37 + time * 6 + s) * (0.5 + t * 2));
    const fx = Math.round(cx - w / 2 + sway);
    rect(ctx, fx, y, w, 1, P.ruinWaterfallShade);
    rect(ctx, fx + 1, y, Math.max(1, w - 2), 1, P.ruinWaterfallMid);
    const coreW = Math.max(1, Math.round(w * 0.42));
    if (hash2(Math.floor(y * 0.7 + time * 8), Math.floor(s)) > 0.25) {
      rect(ctx, fx + Math.round((w - coreW) / 2), y, coreW, 1, P.ruinWaterfall);
    }
    if (hash2(y, Math.floor(time * 10) + 3) > 0.8) px(ctx, fx + 1, y, P.ruinWaterFoam);
  }
  // Foam burst at the base
  const baseY = Math.round(yBase);
  for (let k = 0; k < 4; k++) {
    const half = halfW + 2 + k * 2;
    if (baseY + k >= view.height) break;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x += 1) {
      const h = hash2(x + k * 7, baseY + k + Math.floor(time * 6));
      if (h < 0.42 - k * 0.06) continue;
      px(ctx, x, baseY + k, h > 0.7 ? P.ruinWaterFoam : P.ruinWaterFoamShade);
    }
  }
  for (let k = 0; k < 8; k++) {
    const dx = Math.round((hash2(k, Math.floor(time * 7) + 5) - 0.5) * (halfW * 2 + 14));
    const dy = Math.round(hash2(k + 9, Math.floor(time * 9)) * 5);
    px(ctx, cx + dx, baseY + 2 + dy, P.sprayWhite);
  }
}

/** Stone staircase cut into the right-bank wall, drawn as light treads and dark risers. */
function drawBankStairFace(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
  from: number,
  to: number,
): void {
  const a = Math.max(from, BANK_STAIRS_RIGHT_START_S);
  const b = Math.min(to, BANK_STAIRS_RIGHT_END_S);
  if (b - a < 0.05) return;
  const lat = BANK_WALL_LAT;
  const hA = bankHeightAt(a, 1);
  const hB = bankHeightAt(b, 1);
  const bA = project(view, cam, track, bendProfile, a, lat, 0);
  const bB = project(view, cam, track, bendProfile, b, lat, 0);
  const tA = project(view, cam, track, bendProfile, a, lat, hA);
  const tB = project(view, cam, track, bendProfile, b, lat, hB);
  if (!bA || !bB || !tA || !tB) return;
  const xA = bA.x;
  const xB = bB.x;
  if (Math.abs(xB - xA) < 0.3) return;
  if (Math.max(xA, xB) < -8 || Math.min(xA, xB) > view.width + 8) return;
  const xStart = Math.max(-2, Math.floor(Math.min(xA, xB)));
  const xEnd = Math.min(view.width + 2, Math.ceil(Math.max(xA, xB)));
  const STEPS = 8;

  for (let x = xStart; x <= xEnd; x++) {
    const t = clamp((x - xA) / (xB - xA), 0, 1);
    const sWorld = a + (b - a) * t;
    const yBase = bA.y + (bB.y - bA.y) * t;
    const hCol = bankHeightAt(sWorld, 1);
    const scaleCol = bA.scale + (bB.scale - bA.scale) * t;
    const yTop = yBase - hCol * scaleCol;
    const topPx = Math.round(yTop);
    const basePx = Math.round(yBase);
    if (basePx - topPx < 2) continue;
    // Side jambs frame the stair bay.
    const edgeDist = Math.min(
      sWorld - BANK_STAIRS_RIGHT_START_S,
      BANK_STAIRS_RIGHT_END_S - sWorld,
    );
    if (edgeDist < 0.55) {
      rect(ctx, x, topPx, 1, basePx - topPx, P.ruinStoneMid);
      if (edgeDist > 0.42) rect(ctx, x, topPx, 1, basePx - topPx, P.ruinStoneShade);
      px(ctx, x, topPx, P.ruinStoneHi);
      continue;
    }
    const rise = hCol / STEPS;
    for (let y = topPx; y < basePx; y++) {
      const hAboveBase = (yBase - (y + 0.5)) / scaleCol;
      if (hAboveBase < 0) continue;
      const idx = Math.min(STEPS - 1, Math.max(0, Math.floor(hAboveBase / rise)));
      const frac = (hAboveBase - idx * rise) / rise;
      // Each step: light tread on top, darker riser below.
      let color: string;
      if (frac > 0.52) {
        color = idx % 2 === 0 ? P.ruinStoneHi : P.ruinStoneLight;
        if (y === topPx) color = P.ruinStoneHi;
      } else {
        color = frac > 0.36 ? P.ruinStoneMid : P.ruinStoneShade;
      }
      const n = hash2(idx + 3, Math.floor(sWorld * 0.8));
      if (n > 0.82 && frac > 0.52) color = P.ruinStoneLight;
      px(ctx, x, y, color);
    }
    // Landing edge at the top of the bay
    rect(ctx, x, topPx, 1, 1, P.ruinStoneHi);
    // Light wear and moss at the waterline
    if (hash2(Math.floor(sWorld * 1.7) + 4, 11) > 0.58) {
      const my = Math.round(yBase - Math.min(4, 0.3 * scaleCol));
      px(ctx, x, my, P.ruinStoneMoss);
    }
  }
}

/** Draws one slice of a generic zone-0 bank on one side. */
export function drawBankSlice(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
  s0: number,
  s1: number,
  side: BankSide,
  time: number,
): void {
  if (!view.depth) return;
  const from = Math.max(s0, cam.s + 1.1, 0);
  const to = Math.min(s1, PILOT_END_S);
  if (to <= from + 0.05) return;
  const wallLat = side * BANK_WALL_LAT;
  const outerLat = side * BANK_OUTER_LAT;
  const hA = bankTopHeightAt(from, side);
  const hB = bankTopHeightAt(to, side);
  const eA = track.elevationAt(from);
  const eB = track.elevationAt(to);
  const bA = project(view, cam, track, bendProfile, from, wallLat, 0);
  const bB = project(view, cam, track, bendProfile, to, wallLat, 0);
  const tA = project(view, cam, track, bendProfile, from, wallLat, hA);
  const tB = project(view, cam, track, bendProfile, to, wallLat, hB);
  if (!bA || !bB || !tA || !tB) return;
  const xA = bA.x;
  const xB = bB.x;
  if (Math.abs(xB - xA) < 0.35) return;
  if (Math.max(xA, xB) < -8 || Math.min(xA, xB) > view.width + 8) return;
  const xStart = Math.max(-2, Math.floor(Math.min(xA, xB)));
  const xEnd = Math.min(view.width + 2, Math.ceil(Math.max(xA, xB)));
  const avgTop = (hA + hB) * 0.5;
  const avgScale = (bA.scale + bB.scale) * 0.5;
  const shadowH = clamp(Math.round(avgScale * 0.3), 1, 5);
  const reflectH = clamp(Math.round(avgScale * (0.7 + avgTop * 0.55)), 3, 42);
  const shadowColor = P.ruinWaterShadow;
  const shadowAlt = P.ruinWaterDeep;
  const reflectA = P.ruinStoneShade;
  const reflectB = P.ruinStoneLight;

  for (let x = xStart; x <= xEnd; x++) {
    const t = clamp((x - xA) / (xB - xA), 0, 1);
    const yBase = bA.y + (bB.y - bA.y) * t;
    const sWorld = from + (to - from) * t;
    const localE = eA + (eB - eA) * t;
    const scaleCol = bA.scale + (bB.scale - bA.scale) * t;
    const hCol = bankTopHeightAt(sWorld, side);
    const yTop = yBase - hCol * scaleCol;
    const style: StoneStyle = hCol < 1.05 ? 'bank' : 'wall';

    if (hCol > 0.12 && yBase - yTop >= 0.5) {
      paintStoneColumn(ctx, x, yTop, yBase, {
        coord: sWorld,
        hBottom: localE,
        hTop: localE + hCol,
        style,
        seed: 31 + (side > 0 ? 7 : 0),
        wetBase: true,
        frieze: style === 'wall' && hCol > 1.85,
        mossTop: style === 'bank' ? 0.42 : 0.38,
        pilaster: style === 'wall' ? 15 : 0,
      });
      // stain and moss at the foot of the wall
      const basePx = Math.round(yBase);
      if (basePx < view.height && hash2(Math.floor(sWorld * 2.2) + (side > 0 ? 7 : 3), 11) > 0.72) {
        const my = Math.round(yBase - Math.min(5, 0.35 * scaleCol));
        px(ctx, x, my, P.ruinStoneMoss);
        px(ctx, x, my + 1, P.ruinStoneMossLight);
      }
    }

    // Contact shadow, foam fleck, and broken reflection on the water.
    const baseRow = Math.round(yBase);
    if (baseRow < view.height) {
      for (let k = 1; k <= shadowH; k++) {
        const yy = baseRow + k;
        if (yy >= view.height) break;
        if (k <= 2 || (x + yy) % 2 === 0) px(ctx, x, yy, shadowColor);
      }
      if (hash2(x + side * 3, baseRow) > 0.62) px(ctx, x, baseRow + 1, P.ruinWaterFoam);
      const ripple = Math.floor(sWorld * 0.9 + (x % 5) * 0.37);
      for (let j = 0; j < reflectH; j++) {
        const yy = baseRow + shadowH + 1 + j;
        if (yy >= view.height) break;
        const band = Math.floor(yy / 3);
        const h = hash2(ripple + band * 13, x * 3 + 1);
        if (h < 0.46) continue;
        const fade = 1 - j / reflectH;
        if (h < 0.46 + fade * 0.3) px(ctx, x, yy, j % 2 === 0 ? reflectA : reflectB);
        else if (h > 0.91) px(ctx, x, yy, shadowAlt);
      }
    }
  }

  // Staircase landing cut into the right bank.
  if (side === 1) {
    drawBankStairFace(ctx, view, cam, track, bendProfile, from, to);
  }

  // Drain outlet and cascade on the right bank.
  if (
    side === 1 &&
    BANK_OUTLET_RIGHT_S >= from - 0.01 &&
    BANK_OUTLET_RIGHT_S <= to + 0.01 &&
    bankTopHeightAt(BANK_OUTLET_RIGHT_S, 1) > 0.9
  ) {
    drawBankOutlet(ctx, view, cam, track, bendProfile, side, BANK_OUTLET_RIGHT_S, time);
  }

  // Lit top surface strip and its dark outer lip.
  const oA = project(view, cam, track, bendProfile, from, outerLat, hA);
  const oB = project(view, cam, track, bendProfile, to, outerLat, hB);
  if (oA && oB) {
    const low = avgTop < 1.05;
    paintTopSurface(
      ctx,
      [
        [tA.x, tA.y],
        [tB.x, tB.y],
        [oB.x, oB.y],
        [oA.x, oA.y],
      ],
      Math.floor(to) + (side > 0 ? 3 : 0),
      low ? P.ruinSandLight : P.ruinStoneLight,
      low ? P.ruinSandMid : P.ruinStoneMid,
      low ? P.ruinSandHi : P.ruinStoneHi,
    );
    rect(
      ctx,
      Math.round(Math.min(oA.x, oB.x)),
      Math.round(Math.min(oA.y, oB.y)),
      Math.max(1, Math.abs(Math.round(oB.x - oA.x))),
      2,
      P.ruinStoneShade,
    );
  }
}
