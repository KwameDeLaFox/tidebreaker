import { PALETTE as P } from '../art/palette';
import { BASE_HALF_WIDTH } from '../game/constants';
import { fillPoly, px, type Ctx, type Point } from '../art/pixel';
import {
  BRIDGE_ARCH_RISE,
  BRIDGE_ARCH_SPRING,
  BRIDGE_ARCH_THICKNESS,
  BRIDGE_CENTER_S,
  BRIDGE_DECK_BOTTOM,
  BRIDGE_DECK_TOP,
  BRIDGE_HALF_LEN,
  BRIDGE_LEFT_LAT,
  BRIDGE_PARAPET_TOP,
  BRIDGE_PIER_INNER_LAT,
  BRIDGE_RIGHT_LAT,
} from './depthConfig';
import type { RenderView } from './depth';
import { project, type Camera } from './projection';
import { paintStoneColumn, type StoneStyle } from './terrainTex';
import type { Track } from '../game/track';

const BRIDGE_SEED = 71;
const INNER_LAT = BRIDGE_PIER_INNER_LAT;

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

/** Opening curve of the surviving arch at a lateral position. */
function archOpeningHeight(lat: number): number {
  const a = Math.min(1, Math.abs(lat) / INNER_LAT);
  const rise = Math.max(0.2, BRIDGE_ARCH_RISE - BRIDGE_ARCH_THICKNESS);
  return BRIDGE_ARCH_SPRING + rise * Math.sqrt(Math.max(0, 1 - a * a));
}

/** Broken parapet sections across the span. */
function parapetAt(lat: number): boolean {
  if (lat >= BRIDGE_LEFT_LAT && lat < -1.32) return true;
  if (lat >= -1.12 && lat < -0.1) return true;
  if (lat >= 0.24 && lat < 1.02) return true;
  if (lat >= 1.38 && lat < 1.62) return true;
  return false;
}

interface FacePoints {
  xL: number;
  xR: number;
  yBase: number;
  scale: number;
  xPerLat: number;
}

function faceGeometry(
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  s: number,
): FacePoints | null {
  const pL = project(view, cam, track, bend, s, BRIDGE_LEFT_LAT, 0);
  const pR = project(view, cam, track, bend, s, BRIDGE_RIGHT_LAT, 0);
  if (!pL || !pR) return null;
  return {
    xL: pL.x,
    xR: pR.x,
    yBase: pL.y,
    scale: pL.scale,
    xPerLat: (pR.x - pL.x) / (BRIDGE_RIGHT_LAT - BRIDGE_LEFT_LAT),
  };
}

/**
 * Draws one full bridge face at constant track position s. The arch opening,
 * spandrels, piers, deck, and broken parapet are resolved per pixel column, so
 * the water and gate beyond show through the open arch.
 */
function drawBridgeFace(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  s: number,
  style: StoneStyle,
  seed: number,
): void {
  const fg = faceGeometry(view, cam, track, bend, s);
  if (!fg) return;
  const xL = Math.min(fg.xL, fg.xR);
  const xR = Math.max(fg.xL, fg.xR);
  if (xR < -8 || xL > view.width + 8) return;
  const x0 = Math.max(-2, Math.floor(xL));
  const x1 = Math.min(view.width + 2, Math.ceil(xR));
  const yOf = (h: number): number => fg.yBase - h * fg.scale;

  for (let x = x0; x <= x1; x++) {
    const t = clamp((x - fg.xL) / (fg.xR - fg.xL), 0, 1);
    const lat = BRIDGE_LEFT_LAT + (BRIDGE_RIGHT_LAT - BRIDGE_LEFT_LAT) * t;
    const insideSpan = Math.abs(lat) < INNER_LAT;
    const openH = insideSpan ? archOpeningHeight(lat) : 0;

    // Opening: leave transparent below the arch curve inside the span.
    if (insideSpan) {
      const top = yOf(BRIDGE_DECK_TOP);
      const bottom = yOf(openH);
      if (bottom - top >= 0.6) {
        paintStoneColumn(ctx, x, top, bottom, {
          coord: lat * BASE_HALF_WIDTH,
          hBottom: openH,
          hTop: BRIDGE_DECK_TOP,
          style,
          seed,
          wetBase: false,
          frieze: false,
          mossTop: 0.18,
        });
      }
      // arch ring soffit edge
      const edgeY = Math.round(bottom);
      if (edgeY >= 0 && edgeY < view.height) {
        px(ctx, x, edgeY, P.ruinStoneDeep);
        px(ctx, x, edgeY - 1, P.ruinStoneLight);
        px(ctx, x, edgeY - 2, P.ruinStoneHi);
      }
    } else {
      // Solid pier from the waterline up to the deck top.
      const top = yOf(BRIDGE_DECK_TOP);
      const bottom = yOf(0);
      if (bottom - top >= 0.6) {
        paintStoneColumn(ctx, x, top, bottom, {
          coord: lat * BASE_HALF_WIDTH,
          hBottom: 0,
          hTop: BRIDGE_DECK_TOP,
          style,
          seed: seed + 5,
          wetBase: true,
          frieze: true,
          mossTop: 0.3,
        });
      }
    }

    // Parapet blocks above the deck on both piers and arch.
    if (parapetAt(lat)) {
      const pTop = yOf(BRIDGE_PARAPET_TOP);
      const pBottom = yOf(BRIDGE_DECK_TOP);
      if (pBottom - pTop >= 0.6) {
        paintStoneColumn(ctx, x, pTop, pBottom, {
          coord: lat * BASE_HALF_WIDTH,
          hBottom: BRIDGE_DECK_TOP,
          hTop: BRIDGE_PARAPET_TOP,
          style,
          seed: seed + 11,
          wetBase: false,
          frieze: false,
          mossTop: 0.35,
        });
        // top highlight and broken edge
        if (pBottom - pTop > 2) px(ctx, x, Math.round(pTop), P.ruinStoneHi);
      }
    }
  }
}

/** Far face, near face, contact shadows, and pier reflections. */
export function drawBridgeWorld(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
): void {
  if (!view.depth) return;
  const s0 = BRIDGE_CENTER_S - BRIDGE_HALF_LEN;
  const s1 = BRIDGE_CENTER_S + BRIDGE_HALF_LEN;

  // Far face (seen through the arch, and as the exit face when under the deck).
  if (s1 > cam.s + 0.9) {
    drawBridgeFace(ctx, view, cam, track, bend, s1, 'bridgeSide', BRIDGE_SEED + 31);
  }
  // Near face.
  if (s0 > cam.s + 0.9) {
    drawBridgeFace(ctx, view, cam, track, bend, s0, 'bridge', BRIDGE_SEED);
    // Cast shadow and broken reflections under the near piers.
    const fg = faceGeometry(view, cam, track, bend, s0);
    if (fg && fg.yBase < view.height) {
      const x0 = Math.max(0, Math.floor(Math.min(fg.xL, fg.xR)));
      const x1 = Math.min(view.width - 1, Math.ceil(Math.max(fg.xL, fg.xR)));
      const baseRow = Math.round(fg.yBase);
      for (let x = x0; x <= x1; x++) {
        const t = clamp((x - fg.xL) / (fg.xR - fg.xL), 0, 1);
        const lat = BRIDGE_LEFT_LAT + (BRIDGE_RIGHT_LAT - BRIDGE_LEFT_LAT) * t;
        const inPier = Math.abs(lat) >= INNER_LAT;
        const rows = Math.min(view.height - baseRow - 1, inPier ? 26 : 7);
        const grp = Math.floor(x / 3);
        if (!inPier) {
          for (let j = 1; j <= rows; j++) {
            const yy = baseRow + j;
            px(ctx, x, yy, P.ruinWaterShadow);
          }
        } else {
          const reflect = h01(grp + 9, 71) > 0.42;
          for (let j = 1; j <= rows; j++) {
            const yy = baseRow + j;
            if (j <= 4) {
              px(ctx, x, yy, P.ruinWaterDeep);
            } else if (reflect && h01(grp + 5, Math.floor(j / 4) + 13) > 0.34) {
              px(ctx, x, yy, j % 5 < 2 ? P.ruinStoneShade : P.ruinWaterDeep);
            }
          }
          if (h01(grp, 47) > 0.7) {
            px(ctx, x, baseRow + 1, P.ruinWaterFoam);
            if (h01(grp, 53) > 0.5) px(ctx, x, baseRow + 2, P.ruinWaterFoamShade);
          }
        }
      }
    }
  }
}

function h01(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Draws the deck underside and pier inner faces after the boat. */
export function drawBridgeOverhead(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
): void {
  if (!view.depth) return;
  const s0 = BRIDGE_CENTER_S - BRIDGE_HALF_LEN;
  const s1 = BRIDGE_CENTER_S + BRIDGE_HALF_LEN;
  if (cam.s < s0 - 34 || cam.s > s1 - 0.25) return;

  const start = Math.max(s0, cam.s + 0.8);
  if (s1 - start < 0.35) return;

  const FL = project(view, cam, track, bend, start, BRIDGE_LEFT_LAT, BRIDGE_DECK_BOTTOM);
  const FR = project(view, cam, track, bend, start, BRIDGE_RIGHT_LAT, BRIDGE_DECK_BOTTOM);
  const BL = project(view, cam, track, bend, s1, BRIDGE_LEFT_LAT, BRIDGE_DECK_BOTTOM);
  const BR = project(view, cam, track, bend, s1, BRIDGE_RIGHT_LAT, BRIDGE_DECK_BOTTOM);
  if (!FL || !FR || !BL || !BR) return;

  // Underside ceiling
  const ceiling: Point[] = [
    [FL.x, FL.y],
    [FR.x, FR.y],
    [BR.x, BR.y],
    [BL.x, BL.y],
  ];
  fillPoly(ctx, ceiling, '#1f2e2c');
  // Longitudinal stone beams on the underside.
  const beams = 5;
  for (let b = 0; b < beams; b++) {
    const t0 = (b + 0.15) / beams;
    const t1 = (b + 0.85) / beams;
    const lerpP = (a: Point, c: Point, t: number): Point => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
    const a0 = lerpP([FL.x, FL.y], [FR.x, FR.y], t0);
    const a1 = lerpP([FL.x, FL.y], [FR.x, FR.y], t1);
    const c0 = lerpP([BL.x, BL.y], [BR.x, BR.y], t0);
    const c1 = lerpP([BL.x, BL.y], [BR.x, BR.y], t1);
    fillPoly(ctx, [a0, a1, c1, c0], b % 2 === 0 ? P.ruinStoneDark : P.ruinStoneDeep);
  }
  // Bright far edge catches light from beyond the bridge.
  const edgeSteps = 28;
  for (let i = 0; i < edgeSteps; i++) {
    const t = i / (edgeSteps - 1);
    const ex = Math.round(BL.x + (BR.x - BL.x) * t);
    const ey = Math.round(BL.y + (BR.y - BL.y) * t);
    if (h01(ex, ey) > 0.25) px(ctx, ex, ey - 1, P.ruinStoneMid);
    if (h01(ex + 3, ey) > 0.55) px(ctx, ex, ey, P.ruinStoneShade);
  }

  // Inner faces of the two piers when the camera is beside them.
  const pierInner: Array<{ lat: number; side: -1 | 1 }> = [
    { lat: -INNER_LAT, side: -1 },
    { lat: INNER_LAT, side: 1 },
  ];
  for (const p of pierInner) {
    const a = project(view, cam, track, bend, Math.max(s0, cam.s + 0.8), p.lat, 0);
    const b = project(view, cam, track, bend, s1, p.lat, 0);
    const aT = project(view, cam, track, bend, Math.max(s0, cam.s + 0.8), p.lat, BRIDGE_DECK_BOTTOM);
    const bT = project(view, cam, track, bend, s1, p.lat, BRIDGE_DECK_BOTTOM);
    if (!a || !b || !aT || !bT) continue;
    const x0 = Math.max(-2, Math.floor(Math.min(a.x, b.x)));
    const x1 = Math.min(view.width + 2, Math.ceil(Math.max(a.x, b.x)));
    for (let x = x0; x <= x1; x++) {
      const t = clamp((x - a.x) / (b.x - a.x), 0, 1);
      const yB = a.y + (b.y - a.y) * t;
      const yT = aT.y + (bT.y - aT.y) * t;
      if (yB - yT < 0.6) continue;
      paintStoneColumn(ctx, x, yT, yB, {
        coord: t * (s1 - s0) + s0,
        hBottom: 0,
        hTop: BRIDGE_DECK_BOTTOM,
        style: 'bridgeSide',
        seed: BRIDGE_SEED + (p.side < 0 ? 41 : 47),
        wetBase: true,
        frieze: false,
        mossTop: 0.25,
      });
    }
  }
}
