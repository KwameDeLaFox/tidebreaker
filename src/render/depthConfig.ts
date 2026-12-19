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
export const BANK_LEFT_WALL_LAT = 1.3;
export const BANK_CLIFF_WALL_LAT = 1.1;
export const BANK_OUTER_LAT = 2.28;
export const START_CLIFF_HEIGHT = 14.0;
export const BRIDGE_ABUTMENT_HEIGHT = 10.5;
export const BANK_SLICE_S = 4;
export const BANK_STAIRS_RIGHT_START_S = 1020;
export const BANK_STAIRS_RIGHT_END_S = 1046;
export const BANK_OUTLET_RIGHT_S = 1168;

type Side = -1 | 1;

// [u, left height, right height] in metres above the local water.
const BANK_PROFILE: Array<[number, number, number]> = [
  [0.0, 0.9, 1.0],
  [0.02, 1.2, 1.4],
  [0.04, 1.6, 1.25],
  [0.06, 1.4, 1.8],
  [0.073, 2.2, 1.7],
  [0.092, 2.2, 2.0],
  [0.116, 2.2, 2.3],
  [0.138, 2.2, 2.6],
  [0.16, 2.0, 2.2],
  [0.185, 2.6, 1.9],
  [0.21, 2.1, 2.5],
  [0.238, 2.6, 2.2],
  [0.258, 2.0, 2.05],
  [0.27, 0.0, 0.0],
];

export function inPilotBankZone(s: number): boolean {
  return s >= 0 && s <= PILOT_END_S;
}

interface CliffBeat {
  side: Side;
  s0: number;
  sPeak0: number;
  sPeak1: number;
  s1: number;
  height: number;
  wallLat?: number;
}

// Tall bank beats that rise above the camera eye line: one cliff near the start
// on the right bank and one abutment cliff at each end of the bridge on both banks.
const CLIFF_BEATS: CliffBeat[] = [
  // River Gateway right cliff.
  {
    side: 1,
    s0: 96,
    sPeak0: 128,
    sPeak1: 256,
    s1: 292,
    height: START_CLIFF_HEIGHT,
    wallLat: BANK_CLIFF_WALL_LAT,
  },
  // River Gateway left ruin cliff.
  {
    side: -1,
    s0: 138,
    sPeak0: 170,
    sPeak1: 300,
    s1: 336,
    height: 11.0,
    wallLat: BANK_CLIFF_WALL_LAT,
  },
  // Temple Precinct right facade wall.
  {
    side: 1,
    s0: 532,
    sPeak0: 556,
    sPeak1: 676,
    s1: 700,
    height: 7.5,
    wallLat: 1.16,
  },
  // Bridge abutments.
  {
    side: -1,
    s0: 724,
    sPeak0: 750,
    sPeak1: 794,
    s1: 820,
    height: BRIDGE_ABUTMENT_HEIGHT,
    wallLat: BANK_LEFT_WALL_LAT,
  },
  {
    side: 1,
    s0: 724,
    sPeak0: 750,
    sPeak1: 794,
    s1: 820,
    height: BRIDGE_ABUTMENT_HEIGHT,
    wallLat: BANK_WALL_LAT,
  },
  // Quay and Cascades left rock terrace.
  {
    side: -1,
    s0: 876,
    sPeak0: 900,
    sPeak1: 1150,
    s1: 1184,
    height: 7.0,
    wallLat: 1.15,
  },
  // Cave Gallery canyon walls.
  {
    side: -1,
    s0: 1252,
    sPeak0: 1274,
    sPeak1: 1410,
    s1: 1432,
    height: 8.6,
    wallLat: 1.09,
  },
  {
    side: 1,
    s0: 1252,
    sPeak0: 1274,
    sPeak1: 1410,
    s1: 1432,
    height: 8.6,
    wallLat: 1.09,
  },
  // Aqueduct Run canyons.
  {
    side: -1,
    s0: 1460,
    sPeak0: 1486,
    sPeak1: 1720,
    s1: 1748,
    height: 8.0,
    wallLat: 1.14,
  },
  {
    side: 1,
    s0: 1490,
    sPeak0: 1516,
    sPeak1: 1700,
    s1: 1728,
    height: 9.0,
    wallLat: 1.14,
  },
  // Jungle Gate cliffs.
  {
    side: -1,
    s0: 1800,
    sPeak0: 1826,
    sPeak1: 1878,
    s1: 1910,
    height: 9.5,
    wallLat: 1.13,
  },
  {
    side: 1,
    s0: 1804,
    sPeak0: 1830,
    sPeak1: 1884,
    s1: 1912,
    height: 11.0,
    wallLat: 1.12,
  },
];

function beatBlend(beat: CliffBeat, s: number): number {
  if (s <= beat.s0 || s >= beat.s1) return 0;
  if (s < beat.sPeak0) {
    const t = (s - beat.s0) / (beat.sPeak0 - beat.s0);
    return t * t * (3 - 2 * t);
  }
  if (s <= beat.sPeak1) return 1;
  const t = (s - beat.sPeak1) / (beat.s1 - beat.sPeak1);
  return 1 - t * t * (3 - 2 * t);
}

function beatRise(beat: CliffBeat, s: number): number {
  if (s <= beat.s0 || s >= beat.s1) return 0;
  if (s < beat.sPeak0) {
    const t = (s - beat.s0) / (beat.sPeak0 - beat.s0);
    return beat.height * t * t * (3 - 2 * t);
  }
  if (s <= beat.sPeak1) return beat.height;
  const t = (s - beat.sPeak1) / (beat.s1 - beat.sPeak1);
  return beat.height * (1 - t * t * (3 - 2 * t));
}

/** Extra cliff height above water for tall beats in zone 0. */
export function cliffHeightAt(s: number, side: Side): number {
  let best = 0;
  for (const beat of CLIFF_BEATS) {
    if (beat.side !== side) continue;
    const h = beatRise(beat, s);
    if (h > best) best = h;
  }
  return best;
}

/** Full visual bank height including tall cliffs and bridge abutments. */
export function terrainHeightAt(s: number, side: Side): number {
  if (s <= 0 || s >= PILOT_END_S) return 0;
  return Math.max(bankHeightAt(s, side), cliffHeightAt(s, side));
}

/** Lateral position of the bank wall face. Tall cliffs pinch closer to the waterline. */
export function bankWallLatAt(s: number, side: Side): number {
  const baseLat = side === 1 ? BANK_WALL_LAT : BANK_LEFT_WALL_LAT;
  let best = 0;
  let lat = baseLat;
  for (const beat of CLIFF_BEATS) {
    if (beat.side !== side || beat.wallLat === undefined) continue;
    const w = beatBlend(beat, s);
    if (w > best) {
      best = w;
      lat = baseLat + (beat.wallLat - baseLat) * w;
    }
  }
  return lat;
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
