import { describe, expect, it } from 'vitest';
import {
  CREST_END_U,
  CREST_HEIGHT,
  CREST_PEAK_U,
  CREST_START_U,
  TRACK_LENGTH,
} from '../src/game/constants';
import { createRace } from '../src/game/race';
import { createTrack } from '../src/game/track';
import {
  BRIDGE_ABUTMENT_HEIGHT,
  BANK_CLIFF_WALL_LAT,
  BANK_LEFT_WALL_LAT,
  BANK_OUTER_LAT,
  BANK_SLICE_S,
  BANK_STAIRS_RIGHT_END_S,
  BANK_STAIRS_RIGHT_START_S,
  BANK_WALL_LAT,
  BRIDGE_CENTER_S,
  BRIDGE_HALF_LEN,
  PILOT_END_S,
  START_CLIFF_HEIGHT,
  TEMPLE_CENTER_S,
  TEMPLE_FRONT_LAT,
  TERRACE_END_S,
  TERRACE_START_S,
  bankHeightAt,
  bankWallLatAt,
  inPilotBankZone,
  inTerraceRange,
  terrainHeightAt,
} from '../src/render/depthConfig';
import {
  bankSliceItems,
  bankTopHeightAt,
  terraceTopHeightAt,
} from '../src/render/terrain';
import { shoreLat } from '../src/render/water';
import {
  crestClipY,
  crestMinR,
  createRenderView,
  NEAR_DZ,
} from '../src/render/depth';
import {
  buildBendProfile,
  createCamera,
  project,
  solveRowGeometry,
} from '../src/render/projection';
import { CAM_HEIGHT, createViewport } from '../src/render/viewport';
import {
  FOREGROUND_OVERHANGS,
  GALLERY,
  LIP_PROPS,
  OVERHEAD_SPANS,
  WATERFALLS,
  WALL_PROPS,
  WATERLINE_PROPS,
  galleryFrames,
  inGallery,
  propLat,
} from '../src/render/sceneryBeats';
import { galleryOpeningAt } from '../src/render/gallery';

const track = createTrack();
const base = createViewport(640, 360);
const peakS = CREST_PEAK_U * TRACK_LENGTH;

function viewAt(s: number, depth = true, boost = false) {
  const session = createRace(track);
  session.player.s = s;
  session.player.boostTimer = boost ? 2 : 0;
  return createRenderView(base, session, depth);
}

describe('track elevation profile', () => {
  it('is flat outside the crest and reaches the full height at the peak', () => {
    expect(track.elevationAt(0)).toBe(0);
    expect(track.elevationAt(CREST_START_U * TRACK_LENGTH - 1)).toBe(0);
    expect(track.elevationAt(peakS)).toBeCloseTo(CREST_HEIGHT, 6);
    expect(track.elevationAt(CREST_END_U * TRACK_LENGTH + 1)).toBe(0);
    expect(track.elevationAt(TRACK_LENGTH)).toBe(0);
  });

  it('is continuous and bounded along the track', () => {
    let previous = track.elevationAt(0);
    let maxSlope = 0;
    for (let s = 1; s <= TRACK_LENGTH; s += 1) {
      const e = track.elevationAt(s);
      expect(e).toBeGreaterThanOrEqual(0);
      expect(e).toBeLessThanOrEqual(CREST_HEIGHT + 1e-9);
      expect(Math.abs(e - previous)).toBeLessThan(0.12);
      maxSlope = Math.max(maxSlope, Math.abs(e - previous));
      previous = e;
    }
    expect(maxSlope).toBeGreaterThan(0.02);
    expect(maxSlope).toBeLessThan(0.08);
  });
});

describe('render view and camera depth', () => {
  it('keeps pitch, roll, and focal within safe limits', () => {
    for (let s = 0; s <= TRACK_LENGTH; s += 37) {
      const view = viewAt(s);
      expect(Math.abs(view.pitchPx)).toBeLessThanOrEqual(11 + 1e-9);
      expect(Math.abs(view.rollK)).toBeLessThanOrEqual(0.03 + 1e-9);
      expect(view.focal).toBeGreaterThanOrEqual(base.focal);
      expect(view.focal).toBeLessThanOrEqual(base.focal * 1.061);
      expect(view.horizonY).toBeCloseTo(view.baseHorizonY + view.pitchPx, 6);
    }
  });

  it('turns all depth effects off in the flat baseline', () => {
    const view = viewAt(760, false, true);
    expect(view.depth).toBe(false);
    expect(view.pitchPx).toBe(0);
    expect(view.rollK).toBe(0);
    expect(view.camElevation).toBe(0);
    expect(view.horizonY).toBe(base.horizonY);
    expect(view.focal).toBe(base.focal);
  });

  it('moves the horizon down on the climb and lifts it past the crest', () => {
    const climb = viewAt(0.108 * TRACK_LENGTH);
    const descent = viewAt(0.13 * TRACK_LENGTH);
    expect(climb.pitchPx).toBeGreaterThan(1);
    expect(climb.horizonY).toBeGreaterThan(base.horizonY);
    expect(descent.pitchPx).toBeLessThan(-1);
    expect(descent.horizonY).toBeLessThan(base.horizonY);
  });

  it('widens the focal length slightly during boost', () => {
    const normal = viewAt(300, true, false);
    const boost = viewAt(300, true, true);
    expect(boost.focal).toBeGreaterThan(normal.focal);
    expect(boost.focal / normal.focal).toBeCloseTo(1.06, 4);
  });
});

describe('crest occlusion', () => {
  it('builds a crest silhouette above the base horizon when climbing', () => {
    const view = viewAt(CREST_START_U * TRACK_LENGTH + 5);
    const minFar = crestMinR(view.crest, 220);
    const clipY = crestClipY(view, 180);
    expect(minFar).toBeLessThan(0);
    expect(clipY).toBeLessThan(view.horizonY);
    expect(Math.abs(view.camElevation)).toBeLessThan(0.6);
  });

  it('hides water rows above the crest and keeps near water visible', () => {
    const view = viewAt(CREST_START_U * TRACK_LENGTH + 5);
    const cam = createCamera(CREST_START_U * TRACK_LENGTH + 5, 0, track);
    const bend = buildBendProfile(cam.s, track);
    expect(solveRowGeometry(view, cam, track, bend, view.horizonY - 3)).toBeNull();
    const near = solveRowGeometry(view, cam, track, bend, view.height - 2);
    expect(near).not.toBeNull();
    expect(near!.dz).toBeLessThan(6);
  });

  it('keeps the flat baseline crest table monotonic and positive', () => {
    const view = viewAt(760, false);
    expect(crestMinR(view.crest, NEAR_DZ)).toBeGreaterThan(0);
    expect(crestMinR(view.crest, 230)).toBeGreaterThan(0);
    expect(crestClipY(view, 100)).toBeGreaterThan(view.horizonY);
  });
});

describe('pilot depth geometry placement', () => {
  it('puts the terrace, temple, and bridge inside the pilot crest section', () => {
    expect(inTerraceRange(TERRACE_START_S)).toBe(true);
    expect(inTerraceRange(TERRACE_END_S)).toBe(true);
    expect(inTerraceRange(TERRACE_START_S - 1)).toBe(false);
    expect(inTerraceRange(TERRACE_END_S + 1)).toBe(false);
    expect(TEMPLE_CENTER_S).toBeGreaterThan(TERRACE_START_S);
    expect(TEMPLE_CENTER_S).toBeLessThan(TERRACE_END_S);
    expect(BRIDGE_CENTER_S + BRIDGE_HALF_LEN).toBeLessThan(TERRACE_END_S);
    expect(track.elevationAt(TEMPLE_CENTER_S)).toBeLessThan(0.01);
    expect(track.elevationAt(BRIDGE_CENTER_S)).toBeGreaterThan(1);
  });

  it('projects elevated geometry above water at the same track point', () => {
    const camS = 560;
    const view = viewAt(camS);
    const cam = createCamera(camS, 0, track);
    const bend = buildBendProfile(camS, track);
    const water = project(view, cam, track, bend, TEMPLE_CENTER_S, TEMPLE_FRONT_LAT, 0);
    const terrace = project(view, cam, track, bend, TEMPLE_CENTER_S, TEMPLE_FRONT_LAT, 2.2);
    expect(water).not.toBeNull();
    expect(terrace).not.toBeNull();
    expect(terrace!.y).toBeLessThan(water!.y - 4);
    expect(Math.abs(terrace!.x - water!.x)).toBeLessThan(0.2);
  });
});

describe('universal bank terrain', () => {
  it('covers zone 0 only and stays bounded', () => {
    expect(inPilotBankZone(0)).toBe(true);
    expect(inPilotBankZone(PILOT_END_S)).toBe(true);
    expect(inPilotBankZone(PILOT_END_S + 1)).toBe(false);
    expect(bankHeightAt(-5, 1)).toBe(0);
    expect(bankHeightAt(PILOT_END_S, 1)).toBe(0);
    expect(bankHeightAt(PILOT_END_S + 40, -1)).toBe(0);
    for (let s = 1; s < PILOT_END_S; s += 2) {
      for (const side of [-1, 1] as const) {
        const h = bankHeightAt(s, side);
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(2.6 + 1e-9);
      }
    }
  });

  it('is continuous across the pilot zone', () => {
    for (const side of [-1, 1] as const) {
      let previous = bankHeightAt(1, side);
      for (let s = 2; s <= PILOT_END_S; s += 1) {
        const h = bankHeightAt(s, side);
        expect(Math.abs(h - previous)).toBeLessThan(0.05);
        previous = h;
      }
    }
  });

  it('matches the terrace height away from the bridge abutment', () => {
    expect(terraceTopHeightAt(620)).toBeCloseTo(2.2, 5);
    expect(terraceTopHeightAt(700)).toBeCloseTo(2.2, 5);
    expect(terraceTopHeightAt(BRIDGE_CENTER_S)).toBeCloseTo(BRIDGE_ABUTMENT_HEIGHT, 5);
  });

  it('raises gateway cliffs, the bridge abutments, and the gallery walls', () => {
    expect(START_CLIFF_HEIGHT).toBeGreaterThanOrEqual(12);
    expect(BRIDGE_ABUTMENT_HEIGHT).toBeGreaterThan(9);
    expect(terrainHeightAt(180, 1)).toBeCloseTo(START_CLIFF_HEIGHT, 5);
    expect(terrainHeightAt(180, -1)).toBeGreaterThan(8);
    expect(terrainHeightAt(40, 1)).toBeLessThan(2);
    expect(terrainHeightAt(40, -1)).toBeLessThan(2);
    expect(terrainHeightAt(340, 1)).toBeLessThan(2);
    for (let s = BRIDGE_CENTER_S - 12; s <= BRIDGE_CENTER_S + 12; s += 4) {
      expect(terrainHeightAt(s, 1)).toBeCloseTo(BRIDGE_ABUTMENT_HEIGHT, 5);
      expect(terrainHeightAt(s, -1)).toBeCloseTo(BRIDGE_ABUTMENT_HEIGHT, 5);
    }
    expect(terrainHeightAt(650, 1)).toBeGreaterThan(6);
    expect(terrainHeightAt(1330, 1)).toBeGreaterThan(8);
    expect(terrainHeightAt(1330, -1)).toBeGreaterThan(8);
    expect(terrainHeightAt(500, 1)).toBeLessThan(3);
    expect(terrainHeightAt(500, -1)).toBeLessThan(3);
    expect(terrainHeightAt(1788, 1)).toBeLessThan(3);
    expect(terrainHeightAt(1788, -1)).toBeLessThan(3);
  });

  it('keeps full terrain height bounded and continuous', () => {
    for (const side of [-1, 1] as const) {
      let previous = terrainHeightAt(1, side);
      for (let s = 2; s <= PILOT_END_S; s += 1) {
        const h = terrainHeightAt(s, side);
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(START_CLIFF_HEIGHT + 1e-9);
        expect(Math.abs(h - previous)).toBeLessThan(0.8);
        previous = h;
      }
    }
  });

  it('pinches the cliff wall near the waterline without touching it', () => {
    expect(bankWallLatAt(180, 1)).toBeCloseTo(BANK_CLIFF_WALL_LAT, 5);
    expect(BANK_CLIFF_WALL_LAT).toBeLessThan(BANK_WALL_LAT);
    expect(bankWallLatAt(400, 1)).toBeCloseTo(BANK_WALL_LAT, 6);
    expect(bankWallLatAt(400, -1)).toBeCloseTo(BANK_LEFT_WALL_LAT, 6);
    expect(bankWallLatAt(BRIDGE_CENTER_S, -1)).toBeCloseTo(BANK_LEFT_WALL_LAT, 6);
    for (let s = 1; s < PILOT_END_S; s += 7) {
      for (const side of [-1, 1] as const) {
        expect(bankWallLatAt(s, side)).toBeGreaterThan(shoreLat(s, side) + 0.02);
      }
    }
  });

  it('keeps the right-bank stair bay at bank height', () => {
    for (const s of [
      BANK_STAIRS_RIGHT_START_S,
      (BANK_STAIRS_RIGHT_START_S + BANK_STAIRS_RIGHT_END_S) / 2,
      BANK_STAIRS_RIGHT_END_S,
    ]) {
      expect(bankTopHeightAt(s, 1)).toBeCloseTo(bankHeightAt(s, 1), 6);
    }
    expect(bankHeightAt(BANK_STAIRS_RIGHT_START_S, 1)).toBeGreaterThan(1);
  });

  it('keeps the wall outside the shoreline and the top edge behind it', () => {
    expect(BANK_WALL_LAT).toBeGreaterThan(1.15);
    expect(BANK_OUTER_LAT).toBeGreaterThan(BANK_WALL_LAT);
  });

  it('slices both banks in order and skips the terrace range on the left', () => {
    const camS = TERRACE_START_S - 30;
    const far = 400;
    const slices = bankSliceItems(camS, far);
    expect(slices.length).toBeGreaterThan(10);
    let rightCovered = 0;
    let leftCovered = 0;
    for (const sl of slices) {
      expect(sl.s1).toBeGreaterThan(sl.s0);
      expect(sl.s1 - sl.s0).toBeLessThanOrEqual(BANK_SLICE_S + 1e-9);
      expect(sl.s0).toBeGreaterThanOrEqual(camS + 1.15 - 1e-9);
      expect(sl.s1).toBeLessThanOrEqual(Math.min(PILOT_END_S, camS + far) + 1e-9);
      if (sl.side > 0) {
        rightCovered += sl.s1 - sl.s0;
      } else {
        expect(inTerraceRange(sl.s0) && inTerraceRange(sl.s1)).toBe(false);
        expect(sl.s0 < TERRACE_START_S || sl.s1 > TERRACE_END_S).toBe(true);
        leftCovered += sl.s1 - sl.s0;
      }
    }
    expect(rightCovered).toBeGreaterThan(300);
    const terraceGap = TERRACE_END_S - TERRACE_START_S;
    expect(leftCovered).toBeLessThan(rightCovered - terraceGap + 6);
    expect(leftCovered).toBeGreaterThan(0);
  });
});


describe('Hydro Thunder set pieces', () => {
  const zoneGates = track.gates.filter((g) => g.s <= PILOT_END_S);
  const gateReach = Math.max(...track.gates.map((g) => Math.abs(g.lat) + g.span));

  it('keeps spans and the gallery inside zone 0 and clear of gates', () => {
    expect(OVERHEAD_SPANS.length).toBeGreaterThanOrEqual(5);
    expect(zoneGates.length).toBe(3);
    for (const spec of OVERHEAD_SPANS) {
      expect(spec.centerS - spec.halfLen).toBeGreaterThan(0);
      expect(spec.centerS + spec.halfLen).toBeLessThan(PILOT_END_S);
      for (const gate of zoneGates) {
        expect(Math.abs(gate.s - spec.centerS)).toBeGreaterThan(spec.halfLen + 25);
      }
    }
    expect(GALLERY.startS).toBeGreaterThan(0);
    expect(GALLERY.endS).toBeLessThan(PILOT_END_S);
    for (const gate of zoneGates) {
      expect(gate.s < GALLERY.startS - 15 || gate.s > GALLERY.endS + 15).toBe(true);
    }
    const frames = galleryFrames();
    expect(frames.length).toBeGreaterThan(10);
    for (const f of frames) {
      expect(inGallery(f)).toBe(true);
      expect(f).toBeGreaterThan(GALLERY.startS);
      expect(f).toBeLessThanOrEqual(GALLERY.endS);
    }
  });

  it('keeps every arch and gallery rib above camera and boat height', () => {
    for (const spec of OVERHEAD_SPANS) {
      const centerOpen = spec.archSpring + (spec.archRise - spec.thickness);
      expect(centerOpen).toBeGreaterThan(CAM_HEIGHT + 1.5);
      expect(spec.pierInnerLat).toBeGreaterThan(1.0);
      expect(spec.deckBottom).toBeGreaterThan(centerOpen);
      expect(spec.parapetTop).toBeGreaterThan(spec.deckTop);
    }
    expect(galleryOpeningAt(0)).toBeGreaterThan(CAM_HEIGHT + 2.5);
    expect(galleryOpeningAt(GALLERY.innerLat)).toBeGreaterThan(CAM_HEIGHT + 0.05);
    expect(GALLERY.innerLat).toBeGreaterThan(1.0);
    expect(GALLERY.topH).toBeGreaterThan(GALLERY.ceilH);
    expect(GALLERY.ceilH).toBeGreaterThan(CAM_HEIGHT + 2);
  });

  it('places layered props outside the channel and inside zone 0', () => {
    const all = [...WALL_PROPS, ...LIP_PROPS, ...WATERLINE_PROPS];
    expect(WALL_PROPS.length).toBeGreaterThan(20);
    expect(LIP_PROPS.length).toBeGreaterThan(80);
    expect(WATERLINE_PROPS.length).toBeGreaterThan(20);
    for (const prop of all) {
      expect(prop.s).toBeGreaterThan(0);
      expect(prop.s).toBeLessThan(PILOT_END_S);
      expect(Math.abs(propLat(prop))).toBeGreaterThan(Math.max(1.02, gateReach));
      expect(prop.scale).toBeGreaterThan(0.4);
      expect(prop.scale).toBeLessThanOrEqual(1.3);
    }
    for (const spec of FOREGROUND_OVERHANGS) {
      expect(spec.s).toBeGreaterThan(0);
      expect(spec.s).toBeLessThan(PILOT_END_S);
      for (const gate of zoneGates) {
        expect(Math.abs(gate.s - spec.s)).toBeGreaterThan(12);
      }
    }
  });

  it('keeps waterfalls in zone 0 and clear of gates', () => {
    expect(WATERFALLS.length).toBeGreaterThanOrEqual(5);
    for (const wf of WATERFALLS) {
      expect(wf.s).toBeGreaterThan(0);
      expect(wf.s).toBeLessThan(PILOT_END_S);
      expect(wf.topH).toBeGreaterThan(1.5);
      for (const gate of zoneGates) {
        expect(Math.abs(wf.s - gate.s)).toBeGreaterThan(10);
      }
      if (wf.s >= GALLERY.startS && wf.s <= GALLERY.endS) {
        expect(GALLERY.gaps.some(([a, b]) => wf.s >= a && wf.s <= b)).toBe(true);
      }
    }
  });
});
