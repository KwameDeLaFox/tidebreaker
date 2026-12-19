import type { RuinAssetId } from '../art/ruinScenes';
import { TRACK_LENGTH } from '../game/constants';

export interface SceneryCardSpec {
  kind: RuinAssetId;
  s: number;
  lat: number;
  flip: boolean;
  /** Optional height above local water for cards placed on terraces. */
  baseHeight?: number;
}

interface CardDef {
  kind: RuinAssetId;
  u: number;
  lat: number;
  flip?: boolean;
}

/** Anchor distance from the channel center in lateral units for each card kind. */
const ANCHOR: Record<RuinAssetId, number> = {
  templeWall: 1.86,
  steppedTower: 1.64,
  brokenArch: 1.56,
  canopyTreeA: 1.6,
  canopyTreeB: 1.6,
  palmCluster: 1.38,
  boulderGrove: 1.42,
  fernBank: 1.34,
  fallenBlocks: 1.32,
  waterfallRuin: 1.5,
  simpleSpire: 1.36,
  simpleTree: 1.38,
  simpleFern: 1.28,
  edgeRock: 1.3,
  edgeFern: 1.3,
  edgeBush: 1.35,
  edgeGrass: 1.28,
  edgePalm: 1.38,
  edgeLog: 1.32,
  wallRelief: 1.4,
  guardianHead: 1.45,
  ruinNiche: 1.38,
  brokenColumn: 1.32,
  rootTangle: 1.5,
  fernShelf: 1.34,
  hangingCanopy: 1.5,
  rockSpire: 1.3,
  foreground: 2,
};

type Side = -1 | 1;

/** Hand-placed landmark cards for the Temple Landing pilot zone. */
const PILOT_LANDMARKS: Array<[RuinAssetId, number, Side]> = [
  ['templeWall', 0.0024, -1],
  ['steppedTower', 0.0034, 1],
  ['steppedTower', 0.021, 1],
  ['templeWall', 0.03, -1],
  ['waterfallRuin', 0.038, 1],
  ['brokenArch', 0.047, -1],
  ['steppedTower', 0.056, 1],
  ['templeWall', 0.063, -1],
  ['waterfallRuin', 0.074, 1],
  ['brokenArch', 0.084, 1],
  ['templeWall', 0.089, -1],
  ['waterfallRuin', 0.098, -1],
  ['brokenArch', 0.104, 1],
  ['brokenArch', 0.114, 1],
  ['brokenArch', 0.124, -1],
  ['waterfallRuin', 0.134, 1],
  ['waterfallRuin', 0.146, 1],
  ['steppedTower', 0.154, 1],
  ['waterfallRuin', 0.158, -1],
  ['brokenArch', 0.168, 1],
  ['brokenArch', 0.176, -1],
  ['waterfallRuin', 0.183, -1],
  ['waterfallRuin', 0.203, 1],
  ['templeWall', 0.205, -1],
  ['brokenArch', 0.216, 1],
  ['brokenArch', 0.228, -1],
  ['waterfallRuin', 0.238, -1],
  ['steppedTower', 0.254, 1],
];

const FILLER_CYCLE: RuinAssetId[] = [
  'fernBank',
  'palmCluster',
  'canopyTreeA',
  'boulderGrove',
  'brokenArch',
  'palmCluster',
  'canopyTreeB',
  'fernBank',
  'steppedTower',
  'fallenBlocks',
  'palmCluster',
  'canopyTreeA',
];

function hashUnit(n: number): number {
  const v = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return v - Math.floor(v);
}

function buildPilotDefs(): CardDef[] {
  const defs: CardDef[] = [];
  for (const [kind, u, side] of PILOT_LANDMARKS) {
    defs.push({ kind, u, lat: side * ANCHOR[kind], flip: false });
  }
  // Dense banks: one supporting card every ~13 metres, alternating sides.
  // Each side gets a card roughly every 26 metres at varied depths.
  let side: Side = -1;
  let index = 0;
  for (let u = 0.0065; u < 0.269; u += 0.0019) {
    const jitter = (hashUnit(index * 5.1 + 2) - 0.5) * 0.0008;
    const cu = u + jitter;
    const blocked = PILOT_LANDMARKS.some(
      ([, lu, lside]) => lside === side && Math.abs(lu - cu) < 0.0014,
    );
    if (!blocked) {
      const kind = FILLER_CYCLE[index % FILLER_CYCLE.length];
      const latMag = ANCHOR[kind] + 0.03 + hashUnit(index * 3.7 + 9) * 0.16;
      defs.push({
        kind,
        u: cu,
        lat: side * latMag,
        flip: (kind === 'boulderGrove' || kind === 'fernBank') && index % 3 === 0,
      });
    }
    side = side === 1 ? -1 : 1;
    index += 1;
  }
  return defs;
}

function buildZoneFiller(): CardDef[] {
  const defs: CardDef[] = [];
  // Sunken Causeway and High Temple share the new base scenery with simpler
  // ruin filler until their full landmark passes.
  let side: Side = 1;
  let index = 0;
  for (let u = 0.279; u < 0.992; u += 0.0115) {
    const jitter = (hashUnit(index * 3 + 1) - 0.5) * 0.003;
    const kind = FILLER_CYCLE[(index * 5 + 3) % FILLER_CYCLE.length];
    const latMag = ANCHOR[kind] + 0.02 + hashUnit(index * 7 + 3) * 0.08;
    defs.push({
      kind,
      u: u + jitter,
      lat: side * latMag,
      flip: (kind === 'boulderGrove' || kind === 'fernBank') && index % 2 === 1,
    });
    side = side === 1 ? -1 : 1;
    index += 1;
  }
  // A few landmarks in the later zones hint at the next passes.
  const later: Array<[RuinAssetId, number, Side]> = [
    ['waterfallRuin', 0.312, -1],
    ['brokenArch', 0.405, 1],
    ['steppedTower', 0.512, -1],
    ['templeWall', 0.61, 1],
    ['waterfallRuin', 0.712, -1],
    ['steppedTower', 0.842, 1],
    ['templeWall', 0.936, -1],
  ];
  for (const [kind, u, s] of later) {
    defs.push({ kind, u, lat: s * ANCHOR[kind], flip: false });
  }
  return defs;
}

let planCache: SceneryCardSpec[] | null = null;

export function getSceneryPlan(): SceneryCardSpec[] {
  if (planCache) return planCache;
  const defs = [...buildPilotDefs(), ...buildZoneFiller()];
  const specs: SceneryCardSpec[] = defs.map((d) => ({
    kind: d.kind,
    s: Math.round(Math.max(1, d.u * TRACK_LENGTH)),
    lat: d.lat,
    flip: d.flip === true,
  }));
  specs.sort((a, b) => a.s - b.s);
  planCache = specs;
  return specs;
}
