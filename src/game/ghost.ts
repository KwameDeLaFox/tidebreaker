import { GHOST_TIME, MPH_TO_MPS, TRACK_LENGTH } from './constants';
import type { Track } from './track';

export interface GhostState {
  s: number;
  lat: number;
  speedMph: number;
  progress: number;
  finished: boolean;
}

const GHOST_ACCEL_TIME = 5; // seconds
const GHOST_ACCEL_MPH_PER_S = 30;
const GHOST_ACCEL_MPS2 = GHOST_ACCEL_MPH_PER_S * MPH_TO_MPS;
const GHOST_ACCEL_DISTANCE = 0.5 * GHOST_ACCEL_MPS2 * GHOST_ACCEL_TIME * GHOST_ACCEL_TIME;
const GHOST_CRUISE_MPS = (TRACK_LENGTH - GHOST_ACCEL_DISTANCE) / (GHOST_TIME - GHOST_ACCEL_TIME);

export function ghostDistanceAt(t: number, trackLength: number = TRACK_LENGTH): number {
  const time = Math.max(0, t);
  if (time <= GHOST_ACCEL_TIME) {
    return 0.5 * GHOST_ACCEL_MPS2 * time * time;
  }
  const cruise = (trackLength - GHOST_ACCEL_DISTANCE) / (GHOST_TIME - GHOST_ACCEL_TIME);
  return Math.min(trackLength, GHOST_ACCEL_DISTANCE + cruise * (time - GHOST_ACCEL_TIME));
}

export function ghostTimeAtDistance(s: number, trackLength: number = TRACK_LENGTH): number {
  const dist = Math.max(0, Math.min(trackLength, s));
  if (dist <= GHOST_ACCEL_DISTANCE) {
    return Math.sqrt((2 * dist) / GHOST_ACCEL_MPS2);
  }
  const cruise = (trackLength - GHOST_ACCEL_DISTANCE) / (GHOST_TIME - GHOST_ACCEL_TIME);
  return GHOST_ACCEL_TIME + (dist - GHOST_ACCEL_DISTANCE) / cruise;
}

export function ghostSpeedAt(t: number): number {
  if (t <= GHOST_ACCEL_TIME) return GHOST_ACCEL_MPH_PER_S * Math.max(0, t);
  return GHOST_CRUISE_MPS / MPH_TO_MPS;
}

export function ghostLateralAt(s: number, track: Track): number {
  const points: Array<{ s: number; lat: number }> = [{ s: 0, lat: 0 }];
  for (const gate of track.gates) points.push({ s: gate.s, lat: gate.lat });
  points.push({ s: track.length, lat: 0 });

  if (s <= 0) return 0;
  if (s >= track.length) return 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (s <= b.s) {
      const t = (s - a.s) / Math.max(1e-6, b.s - a.s);
      const smooth = t * t * (3 - 2 * t);
      return a.lat + (b.lat - a.lat) * smooth;
    }
  }
  return 0;
}

export function createGhost(): GhostState {
  return {
    s: 0,
    lat: 0,
    speedMph: 0,
    progress: 0,
    finished: false,
  };
}

export function updateGhost(ghost: GhostState, elapsed: number, track: Track): void {
  const s = ghostDistanceAt(elapsed, track.length);
  ghost.s = s;
  ghost.progress = s / track.length;
  ghost.lat = ghostLateralAt(s, track);
  ghost.speedMph = Math.min(ghostSpeedAt(Math.min(elapsed, GHOST_TIME)), 170);
  ghost.finished = elapsed >= GHOST_TIME;
}

export { GHOST_CRUISE_MPS };
