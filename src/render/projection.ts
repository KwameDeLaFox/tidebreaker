import type { Track } from '../game/track';
import { crestMinR, NEAR_DZ, type RenderView } from './depth';
import {
  BEND_K,
  BOAT_CAM_LAT,
  BOAT_DZ,
  CAM_HEIGHT,
  FAR_DIST,
} from './viewport';

export { BOAT_CAM_LAT, BOAT_DZ, CAM_HEIGHT, FAR_DIST };

const BEND_STEP = 1;
const BEND_STEPS = Math.ceil(FAR_DIST / BEND_STEP) + 2;

export interface Camera {
  s: number;
  lat: number;
  halfWidth: number;
  worldLat: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  dz: number;
}

export interface RowGeometry {
  y: number;
  dz: number;
  s: number;
  halfWidth: number;
  scale: number;
  bend: number;
  centerX: number;
}

export function createCamera(s: number, lat: number, track: Track): Camera {
  const halfWidth = track.halfWidthAt(s);
  return {
    s,
    lat,
    halfWidth,
    worldLat: lat * halfWidth * BOAT_CAM_LAT,
  };
}

export function buildBendProfile(camS: number, track: Track): Float32Array {
  const offsets = new Float32Array(BEND_STEPS);
  let angle = 0;
  let offset = 0;
  for (let i = 1; i < BEND_STEPS; i++) {
    const midS = camS + (i - 0.5) * BEND_STEP;
    const k = track.curveAt(midS) * BEND_K;
    angle += k * BEND_STEP;
    offset += angle * BEND_STEP;
    offsets[i] = offset;
  }
  return offsets;
}

export function bendAt(profile: Float32Array, dz: number): number {
  const d = Math.max(0, Math.min(FAR_DIST, dz));
  const index = d / BEND_STEP;
  const i0 = Math.floor(index);
  const i1 = Math.min(profile.length - 1, i0 + 1);
  const t = index - i0;
  return profile[i0] + (profile[i1] - profile[i0]) * t;
}

export function project(
  view: RenderView,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
  s: number,
  lat: number,
  heightM = 0,
  maxDist = FAR_DIST,
): ProjectedPoint | null {
  const dz = s - cam.s;
  if (dz <= 0.35 || dz > maxDist) return null;
  const scale = view.focal / dz;
  const bend = bendAt(bendProfile, dz);
  const halfWidth = track.halfWidthAt(s);
  const elev = view.depth ? track.elevationAt(s) : 0;
  const y = view.horizonY + (CAM_HEIGHT + view.camElevation - elev - heightM) * scale;
  const x =
    view.centerX +
    (bend + lat * halfWidth - cam.worldLat) * scale +
    view.rollK * (y - view.horizonY);
  return { x, y, scale, dz };
}

export interface WaterProfile {
  dzs: Float32Array;
  rs: Float32Array;
}

/** Precomputes the depth/dz ratio for each sampled distance once per frame. */
export function buildWaterProfile(
  view: RenderView,
  cam: Camera,
  track: Track,
): WaterProfile {
  const step = 2;
  const n = Math.ceil((FAR_DIST - NEAR_DZ) / step) + 1;
  const dzs = new Float32Array(n);
  const rs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const dz = Math.min(FAR_DIST, NEAR_DZ + i * step);
    const elev = view.depth ? track.elevationAt(cam.s + dz) : 0;
    dzs[i] = dz;
    rs[i] = (CAM_HEIGHT + view.camElevation - elev) / dz;
  }
  return { dzs, rs };
}

/**
 * Find the nearest visible water surface point for each screen row using a
 * prebuilt profile. The first crossing from the camera is the visible surface,
 * so a crest naturally hides water behind it.
 */
export function solveRowFromProfile(
  view: RenderView,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
  profile: WaterProfile,
  y: number,
): RowGeometry | null {
  const dy = y - view.horizonY;
  if (dy <= 0.05) return null;
  const R = dy / view.focal;
  if (R < crestMinR(view.crest, FAR_DIST) - 1e-6) return null;

  const { dzs, rs } = profile;
  const n = dzs.length;
  let dz = -1;
  if (rs[0] <= R) {
    dz = dzs[0];
  } else {
    for (let i = 1; i < n; i++) {
      if (rs[i] <= R) {
        const r0 = rs[i - 1];
        const r1 = rs[i];
        const t = r0 > r1 + 1e-9 ? (r0 - R) / (r0 - r1) : 1;
        dz = dzs[i - 1] + (dzs[i] - dzs[i - 1]) * Math.max(0, Math.min(1, t));
        break;
      }
    }
  }
  if (dz < 0) return null;

  const scale = view.focal / dz;
  const bend = bendAt(bendProfile, dz);
  return {
    y,
    dz,
    s: cam.s + dz,
    halfWidth: track.halfWidthAt(cam.s + dz),
    scale,
    bend,
    centerX: view.centerX + (bend - cam.worldLat) * scale + view.rollK * dy,
  };
}

/** Convenience wrapper for single-row callers and tests. */
export function solveRowGeometry(
  view: RenderView,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
  y: number,
): RowGeometry | null {
  return solveRowFromProfile(
    view,
    cam,
    track,
    bendProfile,
    buildWaterProfile(view, cam, track),
    y,
  );
}
