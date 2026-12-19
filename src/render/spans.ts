import { PALETTE as P } from '../art/palette';
import { BASE_HALF_WIDTH } from '../game/constants';
import { fillPoly, px, rect, type Ctx, type Point } from '../art/pixel';
import { OVERHEAD_SPANS, type OverheadSpanSpec } from './sceneryBeats';
import type { RenderView } from './depth';
import { project, type Camera } from './projection';
import { paintStoneColumn, type StoneStyle } from './terrainTex';
import type { Track } from '../game/track';

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function h01(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Opening curve of the arch at a lateral position. */
function archOpeningHeight(lat: number, spec: OverheadSpanSpec): number {
  const a = Math.min(1, Math.abs(lat) / spec.pierInnerLat);
  const rise = Math.max(0.2, spec.archRise - spec.thickness);
  return spec.archSpring + rise * Math.sqrt(Math.max(0, 1 - a * a));
}

/** Broken parapet sections across the span. */
function parapetAt(lat: number, spec: OverheadSpanSpec): boolean {
  return spec.parapet.some(([a, b]) => lat >= a && lat < b);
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
  spec: OverheadSpanSpec,
  s: number,
): FacePoints | null {
  const pL = project(view, cam, track, bend, s, spec.leftLat, 0);
  const pR = project(view, cam, track, bend, s, spec.rightLat, 0);
  if (!pL || !pR) return null;
  return {
    xL: pL.x,
    xR: pR.x,
    yBase: pL.y,
    scale: pL.scale,
    xPerLat: (pR.x - pL.x) / (spec.rightLat - spec.leftLat),
  };
}

function latRect(
  ctx: Ctx,
  fg: FacePoints,
  spec: OverheadSpanSpec,
  latA: number,
  latB: number,
  hA: number,
  hB: number,
  color: string,
): void {
  const xa = fg.xL + (latA - spec.leftLat) * fg.xPerLat;
  const xb = fg.xL + (latB - spec.leftLat) * fg.xPerLat;
  const ya = fg.yBase - hB * fg.scale;
  const yb = fg.yBase - hA * fg.scale;
  rect(
    ctx,
    Math.round(Math.min(xa, xb)),
    Math.round(Math.min(ya, yb)),
    Math.max(1, Math.round(Math.abs(xb - xa))),
    Math.max(1, Math.round(Math.abs(yb - ya))),
    color,
  );
}

function drawGuardianHead(
  ctx: Ctx,
  fg: FacePoints,
  spec: OverheadSpanSpec,
  s: number,
): void {
  if (spec.kind !== 'guardian' || !spec.headHeight) return;
  const headH = spec.headHeight;
  const halfLat = 0.86;
  const baseH = spec.deckTop;
  const topH = baseH + headH;
  const cx = fg.xL + (0 - spec.leftLat) * fg.xPerLat;
  const spanPx = Math.abs(fg.xPerLat) * halfLat;
  const xStart = Math.floor(cx - spanPx - 4);
  const xEnd = Math.ceil(cx + spanPx + 4);
  const signDir = fg.xPerLat >= 0 ? 1 : -1;
  for (let x = xStart; x <= xEnd; x++) {
    const lat = ((x - cx) / Math.abs(fg.xPerLat)) * signDir;
    if (Math.abs(lat) > halfLat) continue;
    const yTop = fg.yBase - topH * fg.scale;
    const yBottom = fg.yBase - baseH * fg.scale;
    const corner = Math.max(0, Math.abs(lat) - (halfLat - 0.28));
    const cut = (corner / 0.28) * 0.55 * fg.scale;
    if (cut > 0 && yTop + cut >= yBottom) continue;
    paintStoneColumn(ctx, x, yTop + cut, yBottom, {
      coord: lat * BASE_HALF_WIDTH + s * 0.01,
      hBottom: baseH,
      hTop: topH,
      style: 'front',
      seed: spec.seed + 5,
      wetBase: false,
      frieze: false,
      mossTop: 0.32,
    });
  }
  // Headdress band
  latRect(ctx, fg, spec, -halfLat, halfLat, topH - 0.42, topH - 0.18, P.ruinStoneLight);
  latRect(ctx, fg, spec, -halfLat, halfLat, topH - 0.2, topH - 0.12, P.ruinStoneHi);
  latRect(ctx, fg, spec, -halfLat + 0.12, halfLat - 0.12, topH - 0.62, topH - 0.46, P.ruinStoneShade);
  // Brow ridge
  latRect(ctx, fg, spec, -0.72, 0.72, baseH + headH * 0.62, baseH + headH * 0.7, P.ruinStoneHi);
  latRect(ctx, fg, spec, -0.72, 0.72, baseH + headH * 0.56, baseH + headH * 0.62, P.ruinStoneShade);
  // Deep eye sockets with a sharp glint
  for (const sign of [-1, 1]) {
    const la = sign * 0.38 - 0.16;
    const lb = sign * 0.38 + 0.16;
    latRect(ctx, fg, spec, la, lb, baseH + headH * 0.42, baseH + headH * 0.57, '#111b1b');
    latRect(ctx, fg, spec, Math.min(la, lb) + 0.04, Math.max(la, lb) - 0.04, baseH + headH * 0.52, baseH + headH * 0.56, '#0b1414');
    const glintA = sign > 0 ? la + 0.03 : lb - 0.08;
    const glintB = sign > 0 ? la + 0.08 : lb - 0.03;
    latRect(ctx, fg, spec, glintA, glintB, baseH + headH * 0.47, baseH + headH * 0.5, P.ruinStoneMossLight);
  }
  // Nose bridge and nostril shadow
  latRect(ctx, fg, spec, -0.13, 0.13, baseH + headH * 0.22, baseH + headH * 0.54, P.ruinStoneLight);
  latRect(ctx, fg, spec, 0.08, 0.13, baseH + headH * 0.22, baseH + headH * 0.54, P.ruinStoneShade);
  latRect(ctx, fg, spec, -0.2, 0.2, baseH + headH * 0.2, baseH + headH * 0.26, P.ruinStoneShade);
  // Carved mouth slot
  latRect(ctx, fg, spec, -0.46, 0.46, baseH + headH * 0.08, baseH + headH * 0.18, '#111b1b');
  latRect(ctx, fg, spec, -0.5, 0.5, baseH + headH * 0.18, baseH + headH * 0.22, P.ruinStoneHi);
  // Cheek shadow lines
  for (const sign of [-1, 1]) {
    latRect(ctx, fg, spec, sign * 0.62, sign * 0.68, baseH + headH * 0.2, baseH + headH * 0.48, P.ruinStoneShade);
  }
}

/**
 * Draws one full span face at constant track position s: arch opening, piers,
 * deck, broken parapet, vines, and optional head ornament.
 */
function drawSpanFace(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  spec: OverheadSpanSpec,
  s: number,
  style: StoneStyle,
  seed: number,
): void {
  const fg = faceGeometry(view, cam, track, bend, spec, s);
  if (!fg) return;
  const xL = Math.min(fg.xL, fg.xR);
  const xR = Math.max(fg.xL, fg.xR);
  if (xR < -8 || xL > view.width + 8) return;
  const x0 = Math.max(-2, Math.floor(xL));
  const x1 = Math.min(view.width + 2, Math.ceil(xR));
  const yOf = (h: number): number => fg.yBase - h * fg.scale;
  const faceW = x1 - x0;
  const step = faceW > 620 ? 3 : faceW > 380 ? 2 : 1;

  for (let x = x0; x <= x1; x += step) {
    const t = clamp((x + step * 0.5 - fg.xL) / (fg.xR - fg.xL), 0, 1);
    const lat = spec.leftLat + (spec.rightLat - spec.leftLat) * t;
    const insideSpan = Math.abs(lat) < spec.pierInnerLat;
    const openH = insideSpan ? archOpeningHeight(lat, spec) : 0;

    if (insideSpan) {
      const top = yOf(spec.deckTop);
      const bottom = yOf(openH);
      if (bottom - top >= 0.6) {
        paintStoneColumn(ctx, x, top, bottom, {
          coord: lat * BASE_HALF_WIDTH,
          hBottom: openH,
          hTop: spec.deckTop,
          style,
          seed,
          wetBase: false,
          frieze: false,
          mossTop: 0.24,
          columnWidth: step,
        });
      }
      const edgeY = Math.round(bottom);
      if (edgeY >= 0 && edgeY < view.height) {
        rect(ctx, x, edgeY, step, 1, P.ruinStoneDeep);
        rect(ctx, x, edgeY - 1, step, 1, P.ruinStoneLight);
        rect(ctx, x, edgeY - 2, step, 1, P.ruinStoneHi);
      }
    } else {
      const top = yOf(spec.deckTop);
      const bottom = yOf(0);
      if (bottom - top >= 0.6) {
        paintStoneColumn(ctx, x, top, bottom, {
          coord: lat * BASE_HALF_WIDTH,
          hBottom: 0,
          hTop: spec.deckTop,
          style,
          seed: seed + 5,
          wetBase: true,
          frieze: true,
          mossTop: 0.34,
          columnWidth: step,
        });
      }
    }

    if (parapetAt(lat, spec)) {
      const pTop = yOf(spec.parapetTop);
      const pBottom = yOf(spec.deckTop);
      if (pBottom - pTop >= 0.6) {
        paintStoneColumn(ctx, x, pTop, pBottom, {
          coord: lat * BASE_HALF_WIDTH,
          hBottom: spec.deckTop,
          hTop: spec.parapetTop,
          style,
          seed: seed + 11,
          wetBase: false,
          frieze: false,
          mossTop: 0.45,
          columnWidth: step,
        });
        if (pBottom - pTop > 2) rect(ctx, x, Math.round(pTop), step, 1, P.ruinStoneHi);
      }
    }
  }

  drawSpanEdgeGrowth(ctx, view, fg, spec, seed);
  if (spec.kind === 'guardian') drawGuardianHead(ctx, fg, spec, s);
}

/** Sparse moss clumps, vines, and roots along a span deck edge (grouped calls). */
function drawSpanEdgeGrowth(
  ctx: Ctx,
  view: RenderView,
  fg: FacePoints,
  spec: OverheadSpanSpec,
  seed: number,
): void {
  const step = 0.34;
  const topEdge = Math.round(fg.yBase - spec.deckTop * fg.scale);
  const pTop = Math.round(fg.yBase - spec.parapetTop * fg.scale);
  for (let lat = spec.leftLat + 0.2; lat < spec.rightLat - 0.1; lat += step) {
    const jitter = (h01(Math.floor(lat * 10) + seed, 7) - 0.5) * step * 0.5;
    const la = lat + jitter;
    const x = Math.round(fg.xL + (la - spec.leftLat) * fg.xPerLat);
    if (x < -4 || x > view.width + 4) continue;
    const edgeSeed = Math.floor(la * 7) + seed * 3;
    if (parapetAt(la, spec)) {
      if (h01(edgeSeed, 23) > 0.52) {
        const w = 3 + Math.floor(h01(edgeSeed, 29) * 4);
        rect(ctx, x - 1, pTop - 1, w, 2, P.ruinStoneMoss);
        if (h01(edgeSeed, 31) > 0.45) rect(ctx, x, pTop - 2, Math.max(2, w - 2), 1, P.ruinStoneMossLight);
      }
      if (h01(edgeSeed, 37) > 0.68) {
        const len = 4 + Math.floor(h01(edgeSeed, 41) * 12);
        for (let j = 0; j < len; j++) {
          if (j > 4 && j % 6 === 0) continue;
          px(
            ctx,
            x + (j > 4 && h01(edgeSeed, 43) > 0.5 ? 1 : 0),
            pTop + 1 + j,
            j % 4 === 0 ? P.ruinStoneMossLight : j % 3 === 0 ? P.ruinStoneMoss : P.ruinLeafMid,
          );
        }
      }
    } else if (Math.abs(la) < spec.pierInnerLat) {
      if (h01(edgeSeed, 47) > 0.46) {
        const w = 3 + Math.floor(h01(edgeSeed, 53) * 4);
        rect(ctx, x - 1, topEdge - 1, w, 2, P.ruinStoneMoss);
        if (h01(edgeSeed, 59) > 0.4) rect(ctx, x, topEdge - 2, Math.max(2, w - 2), 1, P.ruinStoneMossLight);
      }
      if (h01(edgeSeed, 61) > 0.66) {
        const len = 4 + Math.floor(h01(edgeSeed, 67) * 9);
        for (let j = 0; j < len; j++) {
          px(ctx, x + (j % 5 === 4 ? 1 : 0), topEdge + 1 + j, j < 2 ? P.ruinLeafDark : P.ruinVine);
        }
      }
    }
  }
}

/** Far face, near face, contact shadows, and pier reflections. */
export function drawSpanWorld(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  spec: OverheadSpanSpec,
): void {
  if (!view.depth) return;
  const s0 = spec.centerS - spec.halfLen;
  const s1 = spec.centerS + spec.halfLen;

  if (s1 > cam.s + 0.9) {
    drawSpanFace(ctx, view, cam, track, bend, spec, s1, spec.farStyle, spec.seed + 31);
  }
  if (s0 > cam.s + 0.9) {
    drawSpanFace(ctx, view, cam, track, bend, spec, s0, spec.nearStyle, spec.seed);
    const fg = faceGeometry(view, cam, track, bend, spec, s0);
    if (fg && fg.yBase < view.height) {
      const x0 = Math.max(0, Math.floor(Math.min(fg.xL, fg.xR)));
      const x1 = Math.min(view.width - 1, Math.ceil(Math.max(fg.xL, fg.xR)));
      const baseRow = Math.round(fg.yBase);
      for (let x = x0; x <= x1; x++) {
        const t = clamp((x - fg.xL) / (fg.xR - fg.xL), 0, 1);
        const lat = spec.leftLat + (spec.rightLat - spec.leftLat) * t;
        const inPier = Math.abs(lat) >= spec.pierInnerLat;
        const rows = Math.min(view.height - baseRow - 1, inPier ? 26 : 7);
        const grp = Math.floor(x / 3);
        if (!inPier) {
          for (let j = 1; j <= rows; j++) {
            px(ctx, x, baseRow + j, P.ruinWaterShadow);
          }
        } else {
          const reflect = h01(grp + 9, spec.seed) > 0.42;
          for (let j = 1; j <= rows; j++) {
            const yy = baseRow + j;
            if (j <= 4) {
              px(ctx, x, yy, P.ruinWaterDeep);
            } else if (reflect && h01(grp + 5, Math.floor(j / 4) + 13) > 0.34) {
              px(ctx, x, yy, j % 5 < 2 ? P.ruinStoneShade : P.ruinWaterDeep);
            }
          }
          if (h01(grp, spec.seed + 47) > 0.7) {
            px(ctx, x, baseRow + 1, P.ruinWaterFoam);
            if (h01(grp, spec.seed + 53) > 0.5) px(ctx, x, baseRow + 2, P.ruinWaterFoamShade);
          }
        }
      }
    }
  }
}

function drawSpanCeiling(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  spec: OverheadSpanSpec,
): void {
  const s0 = spec.centerS - spec.halfLen;
  const s1 = spec.centerS + spec.halfLen;
  if (cam.s < s0 - 34 || cam.s > s1 - 0.25) return;

  const start = Math.max(s0, cam.s + 0.8);
  if (s1 - start < 0.35) return;

  const FL = project(view, cam, track, bend, start, spec.leftLat, spec.deckBottom);
  const FR = project(view, cam, track, bend, start, spec.rightLat, spec.deckBottom);
  const BL = project(view, cam, track, bend, s1, spec.leftLat, spec.deckBottom);
  const BR = project(view, cam, track, bend, s1, spec.rightLat, spec.deckBottom);
  if (!FL || !FR || !BL || !BR) return;

  const ceiling: Point[] = [
    [FL.x, FL.y],
    [FR.x, FR.y],
    [BR.x, BR.y],
    [BL.x, BL.y],
  ];
  fillPoly(ctx, ceiling, '#1f2e2c');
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
  const edgeSteps = 28;
  for (let i = 0; i < edgeSteps; i++) {
    const t = i / (edgeSteps - 1);
    const ex = Math.round(BL.x + (BR.x - BL.x) * t);
    const ey = Math.round(BL.y + (BR.y - BL.y) * t);
    if (h01(ex + spec.seed, ey) > 0.25) px(ctx, ex, ey - 1, P.ruinStoneMid);
    if (h01(ex + 3 + spec.seed, ey) > 0.55) px(ctx, ex, ey, P.ruinStoneShade);
  }

  const pierInner: Array<{ lat: number; side: -1 | 1 }> = [
    { lat: -spec.pierInnerLat, side: -1 },
    { lat: spec.pierInnerLat, side: 1 },
  ];
  for (const p of pierInner) {
    const a = project(view, cam, track, bend, Math.max(s0, cam.s + 0.8), p.lat, 0);
    const b = project(view, cam, track, bend, s1, p.lat, 0);
    const aT = project(view, cam, track, bend, Math.max(s0, cam.s + 0.8), p.lat, spec.deckBottom);
    const bT = project(view, cam, track, bend, s1, p.lat, spec.deckBottom);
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
        hTop: spec.deckBottom,
        style: 'bridgeSide',
        seed: spec.seed + (p.side < 0 ? 41 : 47),
        wetBase: true,
        frieze: false,
        mossTop: 0.25,
      });
    }
  }
}

/** Draws every span ceiling and pier inner face that the camera is under or near. */
export function drawSpanOverhead(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
): void {
  if (!view.depth) return;
  const sorted = OVERHEAD_SPANS.slice().sort((a, b) => b.centerS - a.centerS);
  for (const spec of sorted) {
    drawSpanCeiling(ctx, view, cam, track, bend, spec);
  }
}
