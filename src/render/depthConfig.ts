import { TRACK_LENGTH } from '../game/constants';

const toS = (u: number): number => Math.round(u * TRACK_LENGTH);

// ---- Left-bank terrace (pilot geometry) ----
export const TERRACE_START_U = 0.073;
export const TERRACE_END_U = 0.116;
export const TERRACE_START_S = toS(TERRACE_START_U);
export const TERRACE_END_S = toS(TERRACE_END_U);
export const TERRACE_WALL_LAT = -1.3;
export const TERRACE_OUTER_LAT = -2.28;
export const TERRACE_HEIGHT = 2.2; // metres above local water
export const TERRACE_SLICE_S = 3; // column width along the track
export const STAIRS_START_S = 552;
export const STAIRS_END_S = 578;

// ---- Projected temple on the terrace ----
export const TEMPLE_CENTER_U = 0.09;
export const TEMPLE_CENTER_S = toS(TEMPLE_CENTER_U);
export const TEMPLE_HALF_LEN = 30;
export const TEMPLE_FRONT_LAT = -1.42;
export const TEMPLE_BACK_LAT = -2.38;
export const TEMPLE_TIERS: Array<{ halfLen: number; frontLat: number; height: number; bottom: number }> = [
  { halfLen: 30, frontLat: -1.42, height: 5.2, bottom: 2.2 },
  { halfLen: 22, frontLat: -1.58, height: 8.8, bottom: 2.2 },
  { halfLen: 14, frontLat: -1.74, height: 12.5, bottom: 2.2 },
];
export const TEMPLE_BOTTOM = 2.2;

// ---- Broken bridge across the canal ----
export const BRIDGE_CENTER_U = 0.108;
export const BRIDGE_CENTER_S = toS(BRIDGE_CENTER_U);
export const BRIDGE_HALF_LEN = 3.5;
export const BRIDGE_LEFT_LAT = -2.05;
export const BRIDGE_RIGHT_LAT = 2.0;
export const BRIDGE_PIER_INNER_LAT = 1.16;
export const BRIDGE_DECK_BOTTOM = 5.3;
export const BRIDGE_DECK_TOP = 6.8;
export const BRIDGE_PARAPET_TOP = 7.55;
export const BRIDGE_ARCH_SPRING = 2.5;
export const BRIDGE_ARCH_RISE = 2.8;
export const BRIDGE_ARCH_THICKNESS = 0.55;

export function inTerraceRange(s: number): boolean {
  return s >= TERRACE_START_S && s <= TERRACE_END_S;
}

// ---- Universal bank terrain for Temple Landing (zone 0) ----
export const PILOT_END_U = 0.27;
export const PILOT_END_S = toS(PILOT_END_U);
export const BANK_WALL_LAT = 1.26;
export const BANK_OUTER_LAT = 2.28;
export const BANK_SLICE_S = 4;
export const BANK_STAIRS_RIGHT_START_S = 1020;
export const BANK_STAIRS_RIGHT_END_S = 1046;
export const BANK_OUTLET_RIGHT_S = 1168;

type Side = -1 | 1;

// [u, left height, right height] in metres above the local water.
const BANK_PROFILE: Array<[number, number, number]> = [
  [0.0, 0.55, 0.7],
  [0.02, 0.75, 1.05],
  [0.04, 1.2, 0.85],
  [0.06, 0.95, 1.35],
  [0.073, 2.2, 1.15],
  [0.092, 2.2, 1.45],
  [0.116, 2.2, 1.7],
  [0.138, 1.45, 1.95],
  [0.16, 1.25, 1.55],
  [0.185, 1.85, 1.3],
  [0.21, 1.4, 1.8],
  [0.238, 1.85, 1.55],
  [0.258, 1.4, 1.45],
  [0.27, 0.0, 0.0],
];

export function inPilotBankZone(s: number): boolean {
  return s >= 0 && s <= PILOT_END_S;
}

/** Visual bank height in metres above local water for zone 0. */
export function bankHeightAt(s: number, side: Side): number {
  if (s <= 0 || s >= PILOT_END_S) return 0;
  const u = s / TRACK_LENGTH;
  for (let i = 0; i < BANK_PROFILE.length - 1; i++) {
    const a = BANK_PROFILE[i];
    const b = BANK_PROFILE[i + 1];
    if (u <= b[0]) {
      const t = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
      const k = t * t * (3 - 2 * t);
      const va = side < 0 ? a[1] : a[2];
      const vb = side < 0 ? b[1] : b[2];
      return va + (vb - va) * k;
    }
  }
  return 0;
}

export { PILOT_END_U as BANK_ZONE_END_U };
