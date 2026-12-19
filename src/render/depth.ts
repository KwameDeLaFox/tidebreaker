import type { RaceSession } from '../game/race';
import { CAM_HEIGHT, FAR_DIST, type Viewport } from './viewport';

export const NEAR_DZ = 2.5;
const CREST_STEP = 1.5;

export interface CrestTable {
  /** Running minimum of depth/dz from the camera to each sampled distance. */
  minR: Float32Array;
}

export interface RenderView extends Viewport {
  baseHorizonY: number;
  baseFocal: number;
  camElevation: number;
  rollK: number;
  depth: boolean;
  slope: number;
  boatSlope: number;
  pitchPx: number;
  crest: CrestTable;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function crestMinR(crest: CrestTable, dz: number): number {
  const n = crest.minR.length;
  const f = clamp((dz - NEAR_DZ) / CREST_STEP, 0, n - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(n - 1, i0 + 1);
  const t = f - i0;
  return crest.minR[i0] + (crest.minR[i1] - crest.minR[i0]) * t;
}

function buildCrestTable(
  camS: number,
  camElevation: number,
  elevationAt: (s: number) => number,
  depthOn: boolean,
): CrestTable {
  const n = Math.ceil((FAR_DIST - NEAR_DZ) / CREST_STEP) + 1;
  const minR = new Float32Array(n);
  let running = Infinity;
  for (let i = 0; i < n; i++) {
    const dz = NEAR_DZ + i * CREST_STEP;
    const elev = depthOn ? elevationAt(camS + dz) : 0;
    const r = (CAM_HEIGHT + camElevation - elev) / dz;
    if (r < running) running = r;
    minR[i] = running;
  }
  return { minR };
}

export function createRenderView(base: Viewport, session: RaceSession, depth: boolean): RenderView {
  const track = session.track;
  const camS = session.player.s;
  const elevationAt = (s: number) => (depth ? track.elevationAt(s) : 0);
  const camElevation = elevationAt(camS);

  if (!depth) {
    return {
      ...base,
      baseHorizonY: base.horizonY,
      baseFocal: base.focal,
      camElevation: 0,
      rollK: 0,
      depth: false,
      slope: 0,
      boatSlope: 0,
      pitchPx: 0,
      crest: buildCrestTable(camS, 0, track.elevationAt, false),
    };
  }

  const slopeAhead =
    (track.elevationAt(Math.min(track.length, camS + 34)) - track.elevationAt(camS + 4)) / 30;
  const maxPitch = 11 * (base.height / 360);
  const pitchPx = clamp(slopeAhead * base.focal * 0.9, -maxPitch, maxPitch);

  const curveAhead = track.curveAt(Math.min(track.length, camS + 22));
  const rollK = clamp(-curveAhead * 0.03, -0.03, 0.03);

  const boatSlope =
    (track.elevationAt(Math.min(track.length, camS + 2.5)) -
      track.elevationAt(Math.max(0, camS - 2.5))) /
    5;

  const boosting = session.player.boostTimer > 0;
  const focal = base.focal * (boosting ? 1.045 : 1);
  const horizonY = base.horizonY + pitchPx;

  return {
    ...base,
    horizonY,
    waterTop: Math.max(0, Math.round(horizonY) - 14),
    focal,
    baseHorizonY: base.horizonY,
    baseFocal: base.focal,
    camElevation,
    rollK,
    depth: true,
    slope: slopeAhead,
    boatSlope,
    pitchPx,
    crest: buildCrestTable(camS, camElevation, track.elevationAt, true),
  };
}

/** Screen row where the nearest crest starts to hide the water at distance dz. */
export function crestClipY(view: RenderView, dz: number): number {
  return view.horizonY + crestMinR(view.crest, dz) * view.focal;
}
