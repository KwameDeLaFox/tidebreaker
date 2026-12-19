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
  PILOT_END_S,
  TEMPLE_CENTER_S,
  TEMPLE_HALF_LEN,
  TERRACE_END_S,
  TERRACE_START_S,
  bankWallLatAt,
  terrainHeightAt,
} from './depthConfig';
import type { RuinAssetId } from '../art/ruinScenes';
import type { StoneStyle } from './terrainTex';

export interface OverheadSpanSpec {
  id: string;
  centerS: number;
  halfLen: number;
  leftLat: number;
  rightLat: number;
  pierInnerLat: number;
  deckBottom: number;
  deckTop: number;
  parapetTop: number;
  archSpring: number;
  archRise: number;
  thickness: number;
  seed: number;
  kind: 'bridge' | 'arch' | 'aqueduct' | 'guardian';
  nearStyle: StoneStyle;
  farStyle: StoneStyle;
  /** Lateral intervals that carry parapet blocks. */
  parapet: Array<[number, number]>;
  /** Height of the carved head ornament above the deck. */
  headHeight?: number;
}

export const OVERHEAD_SPANS: OverheadSpanSpec[] = [
  {
    id: 'bridge',
    centerS: BRIDGE_CENTER_S,
    halfLen: BRIDGE_HALF_LEN,
    leftLat: BRIDGE_LEFT_LAT,
    rightLat: BRIDGE_RIGHT_LAT,
    pierInnerLat: BRIDGE_PIER_INNER_LAT,
    deckBottom: BRIDGE_DECK_BOTTOM,
    deckTop: BRIDGE_DECK_TOP,
    parapetTop: BRIDGE_PARAPET_TOP,
    archSpring: BRIDGE_ARCH_SPRING,
    archRise: BRIDGE_ARCH_RISE,
    thickness: BRIDGE_ARCH_THICKNESS,
    seed: 71,
    kind: 'bridge',
    nearStyle: 'bridge',
    farStyle: 'bridgeSide',
    parapet: [
      [-2.05, -1.32],
      [-1.12, -0.1],
      [0.24, 1.02],
      [1.38, 1.62],
    ],
  },
  {
    id: 'gatewayArch',
    centerS: 320,
    halfLen: 2.4,
    leftLat: -1.7,
    rightLat: 1.7,
    pierInnerLat: 1.06,
    deckBottom: 5.0,
    deckTop: 6.2,
    parapetTop: 6.95,
    archSpring: 2.2,
    archRise: 2.8,
    thickness: 0.55,
    seed: 83,
    kind: 'arch',
    nearStyle: 'bridge',
    farStyle: 'bridgeSide',
    parapet: [
      [-1.7, -1.15],
      [-0.55, 0.35],
      [0.85, 1.45],
    ],
  },
  {
    id: 'aqueductA',
    centerS: 1540,
    halfLen: 2.0,
    leftLat: -1.72,
    rightLat: 1.72,
    pierInnerLat: 1.06,
    deckBottom: 5.6,
    deckTop: 6.9,
    parapetTop: 7.65,
    archSpring: 2.3,
    archRise: 3.0,
    thickness: 0.55,
    seed: 97,
    kind: 'aqueduct',
    nearStyle: 'bridge',
    farStyle: 'bridgeSide',
    parapet: [
      [-1.72, -0.85],
      [-0.55, 0.7],
      [1.05, 1.5],
    ],
  },
  {
    id: 'aqueductB',
    centerS: 1660,
    halfLen: 1.8,
    leftLat: -1.68,
    rightLat: 1.68,
    pierInnerLat: 1.08,
    deckBottom: 5.8,
    deckTop: 7.2,
    parapetTop: 7.95,
    archSpring: 2.4,
    archRise: 3.1,
    thickness: 0.55,
    seed: 101,
    kind: 'aqueduct',
    nearStyle: 'bridge',
    farStyle: 'bridgeSide',
    parapet: [
      [-1.68, -1.1],
      [-0.75, 0.25],
      [0.55, 1.3],
    ],
  },
  {
    id: 'guardianGate',
    centerS: 1845,
    halfLen: 2.6,
    leftLat: -1.8,
    rightLat: 1.8,
    pierInnerLat: 1.05,
    deckBottom: 5.9,
    deckTop: 7.4,
    parapetTop: 8.2,
    archSpring: 2.4,
    archRise: 3.4,
    thickness: 0.6,
    seed: 113,
    kind: 'guardian',
    nearStyle: 'bridge',
    farStyle: 'bridgeSide',
    parapet: [
      [-1.8, -1.25],
      [1.25, 1.8],
    ],
    headHeight: 2.8,
  },
];

export interface GallerySpec {
  startS: number;
  endS: number;
  frameSpacing: number;
  outerLat: number;
  innerLat: number;
  springH: number;
  riseH: number;
  topH: number;
  ceilH: number;
  /** Track ranges where the roof opens to the sky. */
  gaps: Array<[number, number]>;
}

export const GALLERY: GallerySpec = {
  startS: 1270,
  endS: 1410,
  frameSpacing: 7,
  outerLat: 1.62,
  innerLat: 1.05,
  springH: 2.7,
  riseH: 2.9,
  topH: 7.9,
  ceilH: 6.4,
  gaps: [
    [1312, 1320],
    [1362, 1368],
  ],
};

export interface WaterfallSpec {
  s: number;
  side: -1 | 1;
  topH: number;
  widthM: number;
  seed: number;
  /** Optional lateral override in channel units. Uses the wall line when omitted. */
  lat?: number;
}

export const WATERFALLS: WaterfallSpec[] = [
  { s: 214, side: 1, topH: 10.5, widthM: 5.0, seed: 5 },
  { s: 598, side: -1, topH: 2.15, widthM: 2.6, seed: 6 },
  { s: 781, side: 1, topH: 5.2, widthM: 3.2, seed: 7 },
  { s: 1180, side: 1, topH: 2.3, widthM: 3.8, seed: 8 },
  { s: 1316, side: 1, topH: 6.2, widthM: 2.6, seed: 9, lat: 0.72 },
  { s: 1365, side: -1, topH: 6.2, widthM: 2.2, seed: 10, lat: -0.78 },
  { s: 1600, side: -1, topH: 7.2, widthM: 4.0, seed: 11 },
];

export function galleryFrames(): number[] {
  const frames: number[] = [];
  for (let s = GALLERY.startS + 0.5; s < GALLERY.endS; s += GALLERY.frameSpacing) {
    frames.push(s);
  }
  frames.push(GALLERY.endS);
  return frames;
}

export function inGallery(s: number): boolean {
  return s >= GALLERY.startS && s <= GALLERY.endS;
}

export function inGalleryGap(s: number): boolean {
  return GALLERY.gaps.some(([a, b]) => s >= a && s <= b);
}

/** True when a track position lies in zone 0 and clear of all gate rings. */
export function setPieceZoneOk(centerS: number, halfSpanM: number): boolean {
  return centerS - halfSpanM >= 0 && centerS + halfSpanM <= PILOT_END_S;
}


// ---- Layered props for Temple Landing ----

export const GATE_CLEAR_S = [500, 1144, 1788];

export interface PropSpec {
  kind: RuinAssetId;
  s: number;
  side: -1 | 1;
  anchor: 'wall' | 'lip' | 'top' | 'waterline';
  frac: number;
  scale: number;
  flip: boolean;
}

function unit(n: number): number {
  const v = Math.sin(n * 73.31 + 11.7) * 43758.5453;
  return v - Math.floor(v);
}

function nearGate(s: number, radius: number): boolean {
  return GATE_CLEAR_S.some((g) => Math.abs(s - g) < radius);
}

function buildWallProps(): PropSpec[] {
  const out: PropSpec[] = [];
  let n = 0;
  for (const side of [-1, 1] as const) {
    for (let s = 66 + (side > 0 ? 8 : 0); s < PILOT_END_S - 12; s += 17) {
      n += 1;
      const H = terrainHeightAt(s, side);
      if (H < 5.2) continue;
      if (s >= GALLERY.startS - 12 && s <= GALLERY.endS + 12) continue;
      if (side < 0 && Math.abs(s - TEMPLE_CENTER_S) <= TEMPLE_HALF_LEN + 6) continue;
      if (nearGate(s, 9)) continue;
      const r = unit(n * 3.7 + (side > 0 ? 2 : 9));
      if (r > 0.78) continue;
      const kind: RuinAssetId = r < 0.42 ? 'wallRelief' : 'ruinNiche';
      const scale = 0.72 + unit(n * 5.3) * 0.22;
      out.push({
        kind,
        s,
        side,
        anchor: 'wall',
        frac: 0.16 + unit(n * 7.1) * 0.18,
        scale,
        flip: unit(n * 11.3) > 0.5,
      });
    }
  }
  return out;
}

function buildLipProps(): PropSpec[] {
  const out: PropSpec[] = [];
  let n = 0;
  for (const side of [-1, 1] as const) {
    for (let s = 54 + (side > 0 ? 6 : 0); s < PILOT_END_S - 8; s += 13) {
      n += 1;
      if (s >= GALLERY.startS - 6 && s <= GALLERY.endS + 4) continue;
      if (side < 0 && Math.abs(s - TEMPLE_CENTER_S) <= TEMPLE_HALF_LEN + 4) continue;
      const H = terrainHeightAt(s, side);
      const r = unit(n * 4.1 + (side > 0 ? 1 : 7));
      const r2 = unit(n * 8.9 + 3);
      if (H >= 6 && r < 0.28) {
        out.push({ kind: r2 < 0.5 ? 'rootTangle' : 'hangingCanopy', s, side, anchor: 'top', frac: 0, scale: 0.72 + r2 * 0.3, flip: r2 > 0.5 });
      } else if (r < 0.68) {
        out.push({ kind: 'fernShelf', s, side, anchor: 'lip', frac: 0, scale: 0.58 + r2 * 0.32, flip: r2 > 0.5 });
      }
    }
  }
  // Carved guardian heads stand on high cliff lips as skyline pieces.
  const guardians: Array<[number, -1 | 1]> = [
    [158, 1],
    [262, -1],
    [604, 1],
    [666, 1],
    [930, -1],
    [1082, -1],
    [1508, 1],
    [1640, -1],
    [1868, 1],
  ];
  for (const [s, side] of guardians) {
    if (terrainHeightAt(s, side) < 6.4) continue;
    out.push({ kind: 'guardianHead', s, side, anchor: 'lip', frac: 0, scale: 0.88, flip: side < 0 });
  }
  return out;
}

function buildWaterlineProps(): PropSpec[] {
  const out: PropSpec[] = [];
  let n = 0;
  for (let s = 86; s < PILOT_END_S - 24; s += 43) {
    const side: -1 | 1 = n % 2 === 0 ? 1 : -1;
    n += 1;
    if (s >= GALLERY.startS - 8 && s <= GALLERY.endS + 8) continue;
    if (nearGate(s, 20)) continue;
    if (s > 752 && s < 804) continue;
    if (side > 0 && ((s > 1006 && s < 1060) || (s > 1154 && s < 1196))) continue;
    if (side < 0 && s > TERRACE_START_S - 6 && s < TERRACE_END_S + 6) continue;
    const r = unit(n * 6.3 + 4);
    const kind: RuinAssetId = r < 0.58 ? 'rockSpire' : 'brokenColumn';
    out.push({
      kind,
      s,
      side,
      anchor: 'waterline',
      frac: 0,
      scale: kind === 'rockSpire' ? 0.78 + unit(n * 2.7) * 0.3 : 0.72 + unit(n * 2.7) * 0.26,
      flip: unit(n * 9.1) > 0.5,
    });
  }
  return out;
}

export const WALL_PROPS: PropSpec[] = buildWallProps();
export const LIP_PROPS: PropSpec[] = buildLipProps();
export const WATERLINE_PROPS: PropSpec[] = buildWaterlineProps();

export interface OverhangSpec {
  s: number;
  side: -1 | 1;
  width: number;
}

/** World-anchored canopy boughs that pass overhead during the run. */
export const FOREGROUND_OVERHANGS: OverhangSpec[] = [
  { s: 246, side: 1, width: 11.5 },
  { s: 424, side: -1, width: 10.5 },
  { s: 700, side: 1, width: 11 },
  { s: 922, side: -1, width: 10 },
  { s: 1226, side: 1, width: 11.5 },
  { s: 1468, side: -1, width: 11 },
  { s: 1708, side: 1, width: 10.5 },
  { s: 1806, side: -1, width: 11 },
];

/** Lateral position of a layered prop, just in front of or on the bank wall line. */
export function propLat(spec: PropSpec): number {
  const wall = bankWallLatAt(spec.s, spec.side);
  const inset = spec.anchor === 'waterline' ? 0.035 : spec.anchor === 'top' ? 0.03 : 0.02;
  const lat = Math.max(1.03, wall - inset);
  return spec.side * lat;
}
