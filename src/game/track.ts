import {
  BASE_HALF_WIDTH,
  CREST_END_U,
  CREST_HEIGHT,
  CREST_PEAK_U,
  CREST_START_U,
  GATE_SPAN,
  TRACK_LENGTH,
} from './constants';

export type ZoneId = 'city' | 'dock' | 'plaza';

export interface Zone {
  id: ZoneId;
  name: string;
  from: number;
  to: number;
}

export interface Gate {
  index: number;
  s: number;
  lat: number;
  span: number;
}

export interface Barrel {
  index: number;
  s: number;
  lat: number;
  radius: number;
}

export interface ZoneBlend {
  from: number;
  to: number;
  t: number;
}

export interface Track {
  length: number;
  baseHalfWidth: number;
  zones: Zone[];
  gates: Gate[];
  barrels: Barrel[];
  curveAt(s: number): number;
  widthAt(s: number): number;
  halfWidthAt(s: number): number;
  zoneAt(s: number): Zone;
  zoneIndexAt(s: number): number;
  zoneBlendAt(s: number): ZoneBlend;
  elevationAt(s: number): number;
}

interface Sample {
  u: number;
  v: number;
}

const ZONES: Zone[] = [
  { id: 'city', name: 'TEMPLE LANDING', from: 0, to: 0.27 },
  { id: 'dock', name: 'SUNKEN CAUSEWAY', from: 0.27, to: 0.69 },
  { id: 'plaza', name: 'HIGH TEMPLE', from: 0.69, to: 1 },
];

const CURVE_POINTS: Sample[] = [
  { u: 0.0, v: 0 },
  { u: 0.055, v: 0 },
  { u: 0.1, v: -0.3 },
  { u: 0.16, v: -0.56 },
  { u: 0.215, v: -0.18 },
  { u: 0.265, v: 0.32 },
  { u: 0.33, v: 0.7 },
  { u: 0.39, v: 0.58 },
  { u: 0.445, v: 0.06 },
  { u: 0.505, v: -0.6 },
  { u: 0.565, v: -0.52 },
  { u: 0.625, v: 0.08 },
  { u: 0.685, v: 0.5 },
  { u: 0.745, v: 0.36 },
  { u: 0.805, v: -0.44 },
  { u: 0.865, v: -0.34 },
  { u: 0.925, v: 0.18 },
  { u: 0.975, v: 0.1 },
  { u: 1.0, v: 0 },
];

const WIDTH_POINTS: Sample[] = [
  { u: 0.0, v: 1.0 },
  { u: 0.07, v: 1.06 },
  { u: 0.17, v: 0.98 },
  { u: 0.27, v: 0.92 },
  { u: 0.35, v: 0.84 },
  { u: 0.44, v: 0.86 },
  { u: 0.53, v: 0.82 },
  { u: 0.62, v: 0.88 },
  { u: 0.7, v: 0.84 },
  { u: 0.79, v: 0.8 },
  { u: 0.88, v: 0.84 },
  { u: 1.0, v: 0.92 },
];

const GATE_DEFS: Array<{ u: number; lat: number }> = [
  { u: 0.07, lat: 0.32 },
  { u: 0.16, lat: -0.36 },
  { u: 0.25, lat: 0.3 },
  { u: 0.34, lat: 0.44 },
  { u: 0.43, lat: -0.38 },
  { u: 0.52, lat: -0.48 },
  { u: 0.61, lat: 0.34 },
  { u: 0.7, lat: 0.46 },
  { u: 0.79, lat: 0.32 },
  { u: 0.9, lat: -0.4 },
];

const BARREL_DEFS: Array<{ u: number; lat: number }> = [
  // Cluster A: dock entry
  { u: 0.292, lat: -0.6 },
  { u: 0.303, lat: 0.64 },
  { u: 0.315, lat: 0.72 },
  { u: 0.326, lat: -0.56 },
  // Cluster B: S-curve
  { u: 0.468, lat: 0.46 },
  { u: 0.483, lat: 0.62 },
  { u: 0.498, lat: 0.3 },
  { u: 0.512, lat: -0.8 },
  // Cluster C: plaza sprint
  { u: 0.724, lat: -0.46 },
  { u: 0.74, lat: -0.62 },
  { u: 0.756, lat: -0.72 },
  { u: 0.772, lat: 0.78 },
];

function sample(points: Sample[], u: number): number {
  const x = Math.max(0, Math.min(1, u));
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (x <= b.u) {
      const t = (x - a.u) / Math.max(1e-6, b.u - a.u);
      const smooth = t * t * (3 - 2 * t);
      return a.v + (b.v - a.v) * smooth;
    }
  }
  return points[points.length - 1].v;
}

export function createTrack(): Track {
  const gates: Gate[] = GATE_DEFS.map((g, index) => ({
    index,
    s: Math.round(g.u * TRACK_LENGTH),
    lat: g.lat,
    span: GATE_SPAN,
  }));
  const barrels: Barrel[] = BARREL_DEFS.map((b, index) => ({
    index,
    s: Math.round(b.u * TRACK_LENGTH),
    lat: b.lat,
    radius: 0.085,
  }));

  const curveAt = (s: number) => sample(CURVE_POINTS, s / TRACK_LENGTH);
  const elevationAt = (s: number): number => {
    const u = Math.max(0, Math.min(1, s / TRACK_LENGTH));
    if (u <= CREST_START_U || u >= CREST_END_U) return 0;
    if (u < CREST_PEAK_U) {
      const t = (u - CREST_START_U) / (CREST_PEAK_U - CREST_START_U);
      return CREST_HEIGHT * t * t * (3 - 2 * t);
    }
    const t = (u - CREST_PEAK_U) / (CREST_END_U - CREST_PEAK_U);
    return CREST_HEIGHT * (1 - t * t * (3 - 2 * t));
  };
  const widthAt = (s: number) => sample(WIDTH_POINTS, s / TRACK_LENGTH);
  const zoneIndexAt = (s: number) => {
    const u = Math.max(0, Math.min(1, s / TRACK_LENGTH));
    if (u < ZONES[1].from) return 0;
    if (u < ZONES[2].from) return 1;
    return 2;
  };
  const zoneBlendAt = (s: number): ZoneBlend => {
    const u = Math.max(0, Math.min(1, s / TRACK_LENGTH));
    const margin = 0.022;
    for (let i = 1; i < ZONES.length; i++) {
      const boundary = ZONES[i].from;
      if (u > boundary - margin && u < boundary + margin) {
        return { from: i - 1, to: i, t: (u - (boundary - margin)) / (margin * 2) };
      }
    }
    const idx = zoneIndexAt(s);
    return { from: idx, to: idx, t: 0 };
  };

  return {
    length: TRACK_LENGTH,
    baseHalfWidth: BASE_HALF_WIDTH,
    zones: ZONES,
    gates,
    barrels,
    curveAt,
    widthAt,
    halfWidthAt: (s: number) => BASE_HALF_WIDTH * widthAt(s),
    zoneAt: (s: number) => ZONES[zoneIndexAt(s)],
    zoneIndexAt,
    zoneBlendAt,
    elevationAt,
  };
}
