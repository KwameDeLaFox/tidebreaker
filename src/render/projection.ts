import type { Track } from '../game/track';
import {
  BEND_K,
  BOAT_CAM_LAT,
  BOAT_DZ,
  CAM_HEIGHT,
  FAR_DIST,
  type Viewport,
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
  view: Viewport,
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
  const x = view.centerX + (bend + lat * halfWidth - cam.worldLat) * scale;
  const y = view.horizonY + (CAM_HEIGHT - heightM) * scale;
  return { x, y, scale, dz };
}

export function rowGeometry(
  view: Viewport,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
  y: number,
): RowGeometry {
  const dz = Math.max(
    2.6,
    Math.min(
      FAR_DIST,
      (CAM_HEIGHT * view.focal) / Math.max(0.25, y - view.horizonY),
    ),
  );
  const s = cam.s + dz;
  const scale = view.focal / dz;
  const bend = bendAt(bendProfile, dz);
  return {
    y,
    dz,
    s,
    halfWidth: track.halfWidthAt(s),
    scale,
    bend,
    centerX: view.centerX + (bend - cam.worldLat) * scale,
  };
}
