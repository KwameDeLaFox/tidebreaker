import { BASE_HALF_WIDTH, GATE_SPAN, TRACK_LENGTH } from './constants';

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

export type PropKind = 'palm' | 'pier' | 'crane' | 'lamp' | 'crate' | 'flag' | 'bollard';

export interface PropSpec {
  kind: PropKind;
  s: number;
  lat: number;
  flip: boolean;
  variant: number;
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
  props: PropSpec[];
  curveAt(s: number): number;
  widthAt(s: number): number;
  halfWidthAt(s: number): number;
  zoneAt(s: number): Zone;
  zoneIndexAt(s: number): number;
  zoneBlendAt(s: number): ZoneBlend;
}

interface Sample {
  u: number;
  v: number;
}

const ZONES: Zone[] = [
  { id: 'city', name: 'OLD HARBOR', from: 0, to: 0.27 },
  { id: 'dock', name: 'DOCK LANE', from: 0.27, to: 0.69 },
  { id: 'plaza', name: 'DOME SPRINT', from: 0.69, to: 1 },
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

function hashUnit(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function buildProps(): PropSpec[] {
  const props: PropSpec[] = [];
  const add = (kind: PropKind, u: number, lat: number, variant = 0) => {
    const towardWaterOnRight = lat > 0;
    const flip =
      kind === 'flag' || kind === 'crane' || kind === 'pier' ? towardWaterOnRight : false;
    props.push({ kind, s: u * TRACK_LENGTH, lat, flip, variant });
  };

  // Wooden piers march down both banks so one is usually in view.
  let pierSide = 1;
  for (let u = 0.03; u < 0.985; u += 0.022) {
    const jitter = (hashUnit(u * 991 + 5) - 0.5) * 0.006;
    add('pier', u + jitter, pierSide * (1.14 + hashUnit(u * 313) * 0.04), Math.floor(u * 100) % 2);
    pierSide = -pierSide;
  }

  // Dock cranes and their cargo clusters.
  const cranes: Array<[number, number, number]> = [
    [0.105, -1.27, 0],
    [0.185, 1.28, 1],
    [0.31, -1.27, 0],
    [0.385, 1.27, 0],
    [0.486, 1.28, 1],
    [0.56, -1.27, 1],
    [0.642, -1.27, 1],
    [0.72, 1.28, 0],
    [0.835, 1.28, 0],
    [0.915, -1.27, 1],
  ];
  for (const [u, lat, variant] of cranes) add('crane', u, lat, variant);

  for (let i = 0; i < 14; i++) {
    const u = 0.058 + i * 0.066 + (hashUnit(i * 13 + 3) - 0.5) * 0.012;
    const side = i % 2 === 0 ? 1 : -1;
    const baseLat = 1.11 + hashUnit(i * 5 + 2) * 0.05;
    add('crate', u, side * baseLat, i % 2);
    add('crate', u + 0.0045, side * (baseLat + 0.07), (i + 1) % 2);
    if (i % 3 === 0) add('bollard', u - 0.006, side * 1.09, 0);
  }

  // Welcome palms and lamps near the start line, visible on the title screen.
  add('palm', 0.0022, 1.2, 0);
  add('palm', 0.0028, -1.2, 1);
  add('lamp', 0.0042, 1.1, 0);
  add('lamp', 0.0048, -1.1, 0);
  add('palm', 0.006, 1.22, 0);
  add('lamp', 0.011, -1.13, 0);
  add('bollard', 0.017, 1.11, 0);
  add('palm', 0.022, -1.24, 1);
  add('lamp', 0.056, 1.14, 0);
  add('palm', 0.072, 1.26, 1);
  add('palm', 0.043, -1.25, 0);
  add('flag', 0.036, 1.18, 0);

  // Finish-line gateway palms and pennants.
  add('palm', 0.991, 1.22, 0);
  add('palm', 0.992, -1.22, 1);
  add('flag', 0.995, 1.17, 0);
  add('flag', 0.996, -1.17, 1);

  // Waving flags along the plaza promenade.
  const flags: Array<[number, number, number]> = [
    [0.695, 1.18, 0],
    [0.728, -1.19, 1],
    [0.762, 1.18, 1],
    [0.795, -1.19, 1],
    [0.848, 1.19, 0],
    [0.884, -1.19, 1],
    [0.905, 1.18, 1],
    [0.944, -1.19, 0],
  ];
  for (const [u, lat, variant] of flags) add('flag', u, lat, variant);

  // Promenade filler so every camera view has scenery along both banks.
  const count = 118;
  for (let i = 0; i < count; i++) {
    const u = 0.008 + i * 0.0083 + hashUnit(i + 3) * 0.0028;
    if (u > 0.988) break;
    const side = i % 2 === 0 ? 1 : -1;
    const zone = u < 0.27 ? 0 : u < 0.69 ? 1 : 2;
    const lat = side * (1.14 + hashUnit(i * 3.1 + 7) * 0.17);
    const r = hashUnit(i * 7.3 + 11);
    let kind: PropKind;
    if (zone === 2) {
      kind = r < 0.46 ? 'palm' : r < 0.7 ? 'flag' : r < 0.88 ? 'lamp' : 'bollard';
    } else if (zone === 1) {
      kind = r < 0.44 ? 'palm' : r < 0.66 ? 'lamp' : r < 0.82 ? 'crate' : 'bollard';
    } else {
      kind = r < 0.48 ? 'palm' : r < 0.7 ? 'lamp' : r < 0.87 ? 'bollard' : 'flag';
    }
    add(kind, u, lat, i % 2);
  }

  props.sort((a, b) => a.s - b.s);
  return props;
}

const PROPS = buildProps();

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
    props: PROPS,
    curveAt,
    widthAt,
    halfWidthAt: (s: number) => BASE_HALF_WIDTH * widthAt(s),
    zoneAt: (s: number) => ZONES[zoneIndexAt(s)],
    zoneIndexAt,
    zoneBlendAt,
  };
}
