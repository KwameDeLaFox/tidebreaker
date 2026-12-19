import { PALETTE as P, hash2 } from '../art/palette';
import { BASE_HALF_WIDTH } from '../game/constants';
import { px, rect, type Ctx } from '../art/pixel';
import {
  TEMPLE_BACK_LAT,
  TEMPLE_CENTER_S,
  TEMPLE_TIERS,
} from './depthConfig';
import type { RenderView } from './depth';
import { project, type Camera } from './projection';
import { paintStoneColumn, paintTopSurface, type StoneStyle } from './terrainTex';
import type { Track } from '../game/track';

const TEMPLE_SEED = 23;
const FACE_STRIP = 10; // metres along s per projection strip

interface LatFaceOptions {
  door?: { center: number; halfW: number; topH: number };
  vines?: boolean;
  seed?: number;
  frieze?: boolean;
  mossTop?: number;
  pilaster?: number;
}

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

/** Vertical face that runs along the track at a fixed lateral position. */
function drawLatFace(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  s0: number,
  s1: number,
  lat: number,
  hBottom: number,
  hTop: number,
  style: StoneStyle,
  opts: LatFaceOptions = {},
): void {
  const seed = opts.seed ?? TEMPLE_SEED;
  const strips = Math.max(1, Math.ceil((s1 - s0) / FACE_STRIP));
  for (let k = 0; k < strips; k++) {
    const a = s0 + ((s1 - s0) * k) / strips;
    const b = s0 + ((s1 - s0) * (k + 1)) / strips;
    const pBL = project(view, cam, track, bend, a, lat, hBottom);
    const pTL = project(view, cam, track, bend, a, lat, hTop);
    const pBR = project(view, cam, track, bend, b, lat, hBottom);
    const pTR = project(view, cam, track, bend, b, lat, hTop);
    if (!pBL || !pTL || !pBR || !pTR) continue;
    const xL = pBL.x;
    const xR = pBR.x;
    if (xR - xL < 0.3) continue;
    if (xR < -8 || xL > view.width + 8) continue;
    const x0 = Math.max(-2, Math.floor(xL));
    const x1 = Math.min(view.width + 2, Math.ceil(xR));
    for (let x = x0; x <= x1; x++) {
      const t = clamp((x - xL) / (xR - xL), 0, 1);
      const yB = pBL.y + (pBR.y - pBL.y) * t;
      const yT = pTL.y + (pTR.y - pTL.y) * t;
      if (yB - yT < 0.6) continue;
      const sWorld = a + (b - a) * t;
      paintStoneColumn(ctx, x, yT, yB, {
        coord: sWorld,
        hBottom,
        hTop,
        style,
        seed,
        wetBase: false,
        frieze: opts.frieze ?? true,
        mossTop: opts.mossTop ?? 0.24,
        door: opts.door,
        pilaster: opts.pilaster,
      });
      if (opts.vines && hash2(Math.floor(sWorld * 2.2) + seed, 3) > 0.74) {
        const len = 6 + Math.floor(hash2(Math.floor(sWorld * 2.2), seed + 5) * 22);
        const topY = Math.round(yT) + 1;
        for (let j = 0; j < len; j++) {
          const yy = topY + j;
          if ((x + j) % 3 === 0) continue;
          px(ctx, x, yy, j % 4 === 0 ? P.ruinVineLight : P.ruinLeafMid);
          if (j % 6 === 0) px(ctx, x + (j % 12 === 0 ? 1 : -1), yy, P.ruinVine);
        }
      }
    }
  }
}

/** Vertical face at a fixed track position that runs across lateral space. */
function drawSFace(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  s: number,
  latA: number,
  latB: number,
  hBottom: number,
  hTop: number,
  style: StoneStyle,
  seed = TEMPLE_SEED,
): void {
  const pBL = project(view, cam, track, bend, s, latA, hBottom);
  const pTL = project(view, cam, track, bend, s, latA, hTop);
  const pBR = project(view, cam, track, bend, s, latB, hBottom);
  const pTR = project(view, cam, track, bend, s, latB, hTop);
  if (!pBL || !pTL || !pBR || !pTR) return;
  const xL = pBL.x;
  const xR = pBR.x;
  if (Math.abs(xR - xL) < 0.4) return;
  if (Math.max(xL, xR) < -8 || Math.min(xL, xR) > view.width + 8) return;
  const x0 = Math.max(-2, Math.floor(Math.min(xL, xR)));
  const x1 = Math.min(view.width + 2, Math.ceil(Math.max(xL, xR)));
  for (let x = x0; x <= x1; x++) {
    const t = clamp((x - xL) / (xR - xL), 0, 1);
    const yB = pBL.y + (pBR.y - pBL.y) * t;
    const yT = pTL.y + (pTR.y - pTL.y) * t;
    if (yB - yT < 0.6) continue;
    const lat = latA + (latB - latA) * t;
    paintStoneColumn(ctx, x, yT, yB, {
      coord: lat * BASE_HALF_WIDTH,
      hBottom,
      hTop,
      style,
      seed: seed + 3,
      wetBase: false,
      frieze: false,
      mossTop: 0.2,
    });
  }
}

export function drawTemple(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
): void {
  if (!view.depth) return;
  const sC = TEMPLE_CENTER_S;

  // Draw from the top/back tier forward. The nearest tier covers the lower
  // parts of the recessed tiers behind it.
  for (let i = TEMPLE_TIERS.length - 1; i >= 0; i--) {
    const tier = TEMPLE_TIERS[i];
    const sMin = sC - tier.halfLen;
    const sMax = sC + tier.halfLen;
    const hBottom = tier.bottom;
    const hTop = tier.height;

    // Side face facing the camera: the near side while approaching, the far
    // side once the camera has passed it.
    if (cam.s < sMin - 0.4) {
      drawSFace(
        ctx,
        view,
        cam,
        track,
        bend,
        sMin,
        tier.frontLat,
        TEMPLE_BACK_LAT,
        hBottom,
        hTop,
        'side',
        TEMPLE_SEED + i * 7,
      );
    } else if (cam.s > sMax + 0.4) {
      drawSFace(
        ctx,
        view,
        cam,
        track,
        bend,
        sMax,
        tier.frontLat,
        TEMPLE_BACK_LAT,
        hBottom,
        hTop,
        'side',
        TEMPLE_SEED + i * 7,
      );
    }

    // Canal-facing front face
    const door =
      i === 0
        ? { center: sC, halfW: 4.9, topH: hBottom + 3.5 }
        : undefined;
    drawLatFace(
      ctx,
      view,
      cam,
      track,
      bend,
      sMin,
      sMax,
      tier.frontLat,
      hBottom,
      hTop,
      'front',
      {
        seed: TEMPLE_SEED + i * 3,
        door,
        frieze: true,
        vines: i !== 1,
        mossTop: 0.34,
        pilaster: i === 0 ? 11 : 9,
      },
    );
  }

  // Roof comb: stepped merlons on the summit tier give the temple a clear silhouette.
  const combTier = TEMPLE_TIERS[TEMPLE_TIERS.length - 1];
  const combBlocks: Array<{ offset: number; halfLen: number; height: number }> = [
    { offset: -10, halfLen: 3.4, height: 1.1 },
    { offset: -4, halfLen: 2.6, height: 1.7 },
    { offset: 2, halfLen: 3.0, height: 2.3 },
    { offset: 8, halfLen: 2.2, height: 1.4 },
  ];
  for (const b of combBlocks) {
    const cs = sC + b.offset;
    drawLatFace(
      ctx,
      view,
      cam,
      track,
      bend,
      cs - b.halfLen,
      cs + b.halfLen,
      combTier.frontLat + 0.06,
      combTier.height,
      combTier.height + b.height,
      'front',
      { seed: TEMPLE_SEED + 90 + Math.round(b.offset), frieze: false, mossTop: 0.45 },
    );
    if (cam.s < cs - b.halfLen) {
      drawSFace(
        ctx,
        view,
        cam,
        track,
        bend,
        cs - b.halfLen,
        combTier.frontLat + 0.06,
        combTier.frontLat + 0.06 - 0.28,
        combTier.height,
        combTier.height + b.height,
        'side',
        TEMPLE_SEED + 95,
      );
    }
  }

  // Low doorway steps with visible top faces (their tops sit below the eye).
  const steps: Array<{ halfLen: number; frontLat: number; top: number; backLat: number }> = [
    { halfLen: 10, frontLat: -1.31, top: 2.48, backLat: -1.46 },
    { halfLen: 8.6, frontLat: -1.36, top: 2.76, backLat: -1.46 },
  ];
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const sa = sC - st.halfLen;
    const sb = sC + st.halfLen;
    const seed = TEMPLE_SEED + 50 + i;
    // front face (towards the canal)
    const pL = project(view, cam, track, bend, sa, st.frontLat, 2.2);
    const pR = project(view, cam, track, bend, sb, st.frontLat, 2.2);
    if (pL && pR) {
      const x0 = Math.max(-2, Math.floor(Math.min(pL.x, pR.x)));
      const x1 = Math.min(view.width + 2, Math.ceil(Math.max(pL.x, pR.x)));
      const yB = pL.y;
      const yT = yB - (st.top - 2.2) * pL.scale;
      for (let x = x0; x <= x1; x++) {
        const h = hash2(Math.floor(x / 2) + seed, 3);
        rect(ctx, x, Math.round(yT), 1, Math.max(1, Math.round(yB - yT)), h > 0.5 ? P.ruinStoneLight : P.ruinStoneMid);
        px(ctx, x, Math.round(yT), P.ruinStoneHi);
      }
    }
    // top face
    const tFL = project(view, cam, track, bend, sa, st.frontLat, st.top);
    const tFR = project(view, cam, track, bend, sb, st.frontLat, st.top);
    const tBL = project(view, cam, track, bend, sa, st.backLat, st.top);
    const tBR = project(view, cam, track, bend, sb, st.backLat, st.top);
    if (tFL && tFR && tBL && tBR) {
      const quad: Array<[number, number]> = [
        [tFL.x, tFL.y],
        [tFR.x, tFR.y],
        [tBR.x, tBR.y],
        [tBL.x, tBL.y],
      ];
      paintTopSurface(ctx, quad, seed, P.ruinStoneLight, P.ruinStoneMid, P.ruinStoneHi);
      // dark front lip
      rect(
        ctx,
        Math.round(Math.min(tFL.x, tFR.x)),
        Math.round(tFL.y),
        Math.max(1, Math.abs(Math.round(tFR.x - tFL.x))),
        1,
        P.ruinStoneShade,
      );
    }
  }
}
