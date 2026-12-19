import { describe, expect, it } from 'vitest';
import { TRACK_LENGTH } from '../src/game/constants';
import { createTrack } from '../src/game/track';
import { getSceneryPlan } from '../src/render/sceneryPlan';

describe('scenery plan', () => {
  const plan = getSceneryPlan();
  const track = createTrack();

  it('has a sorted plan with both banks in use', () => {
    expect(plan.length).toBeGreaterThan(30);
    for (let i = 1; i < plan.length; i++) {
      expect(plan[i].s).toBeGreaterThanOrEqual(plan[i - 1].s);
    }
    expect(plan.some((card) => card.lat > 0)).toBe(true);
    expect(plan.some((card) => card.lat < 0)).toBe(true);
  });

  it('keeps every card outside the channel and gate openings', () => {
    const gateReach = Math.max(
      ...track.gates.map((gate) => Math.abs(gate.lat) + gate.span),
    );
    for (const card of plan) {
      expect(Math.abs(card.lat)).toBeGreaterThanOrEqual(1.25);
      expect(Math.abs(card.lat)).toBeGreaterThan(gateReach);
      expect(card.s).toBeGreaterThan(0);
      expect(card.s).toBeLessThanOrEqual(TRACK_LENGTH);
    }
  });

  it('places the main pilot landmarks in the first zone', () => {
    const pilotEnd = TRACK_LENGTH * 0.27;
    const pilot = plan.filter((card) => card.s <= pilotEnd);
    const kinds = new Set(pilot.map((card) => card.kind));
    expect(kinds.has('templeWall')).toBe(true);
    expect(kinds.has('steppedTower')).toBe(true);
    expect(kinds.has('brokenArch')).toBe(true);
    expect(kinds.has('canopyTreeA')).toBe(true);
    expect(kinds.has('canopyTreeB')).toBe(true);
    expect(kinds.has('waterfallRuin')).toBe(true);
    expect(kinds.has('palmCluster')).toBe(true);
    expect(pilot.length).toBeGreaterThanOrEqual(25);
  });
});
