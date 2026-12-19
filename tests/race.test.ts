import { describe, expect, it } from 'vitest';
import {
  CURVE_PUSH,
  GHOST_TIME,
  GATE_PENALTY,
  MAX_SPEED,
  STEER_RATE,
  TRACK_LENGTH,
} from '../src/game/constants';
import { transitionPhase } from '../src/game/flow';
import {
  createGhost,
  ghostDistanceAt,
  ghostLateralAt,
  ghostTimeAtDistance,
  updateGhost,
} from '../src/game/ghost';
import { applyGateBoost, createPlayer, stepPlayer } from '../src/game/player';
import {
  createRace,
  debugJumpTo,
  formatGap,
  formatTime,
  gapToGhost,
  stepRace,
  type RaceEvent,
  type RaceSession,
} from '../src/game/race';
import { createTrack } from '../src/game/track';
import {
  BEST_TIME_KEY,
  loadBestTime,
  saveBestTime,
  type StorageLike,
} from '../src/core/storage';

const track = createTrack();
const DT = 1 / 60;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function runBot(collectGates: boolean): { session: RaceSession; events: RaceEvent[]; steps: number } {
  const session = createRace(track);
  const events: RaceEvent[] = [];
  let steps = 0;
  while (!session.finished && steps < 60 * 240) {
    const p = session.player;
    const lookaheadS = Math.min(track.length, p.s + Math.max(8, p.speed * 0.44704 * 0.35));
    const targetLat = collectGates ? ghostLateralAt(lookaheadS, track) : 0;
    const error = targetLat - p.lat;
    const speedFactor = clamp(p.speed / 70, 0.25, 1);
    const desiredVel = clamp(error * 2.4, -0.8, 0.8);
    const steerCmd =
      (desiredVel / speedFactor + track.curveAt(p.s) * CURVE_PUSH) / STEER_RATE;
    events.push(
      ...stepRace(
        session,
        {
          throttle: true,
          brake: false,
          left: steerCmd < -0.05,
          right: steerCmd > 0.05,
        },
        DT,
      ),
    );
    steps += 1;
  }
  return { session, events, steps };
}

describe('track', () => {
  it('has 10 sorted gates, 12 barrels, and 3 zones', () => {
    expect(track.gates).toHaveLength(10);
    expect(track.barrels).toHaveLength(12);
    expect(track.zones).toHaveLength(3);
    for (let i = 1; i < track.gates.length; i++) {
      expect(track.gates[i].s).toBeGreaterThan(track.gates[i - 1].s);
    }
    for (const gate of track.gates) {
      expect(Math.abs(gate.lat) + gate.span).toBeLessThanOrEqual(0.76);
      expect(Math.abs(gate.lat) - gate.span).toBeGreaterThan(-1);
    }
  });

  it('keeps curves and widths in range', () => {
    for (let s = 0; s <= track.length; s += 25) {
      expect(Math.abs(track.curveAt(s))).toBeLessThanOrEqual(0.71);
      expect(track.widthAt(s)).toBeGreaterThanOrEqual(0.8);
      expect(track.widthAt(s)).toBeLessThanOrEqual(1.06);
      expect(track.halfWidthAt(s)).toBeGreaterThan(11.5);
    }
  });

  it('finds zones along the course', () => {
    expect(track.zoneAt(100).id).toBe('city');
    expect(track.zoneAt(TRACK_LENGTH * 0.45).id).toBe('dock');
    expect(track.zoneAt(TRACK_LENGTH * 0.85).id).toBe('plaza');
  });
});

describe('ghost pacer', () => {
  it('reaches the finish at exactly 1:41.86', () => {
    expect(ghostDistanceAt(GHOST_TIME, TRACK_LENGTH)).toBeCloseTo(TRACK_LENGTH, 4);
    expect(ghostTimeAtDistance(TRACK_LENGTH, TRACK_LENGTH)).toBeCloseTo(GHOST_TIME, 6);
    const ghost = createGhost();
    updateGhost(ghost, GHOST_TIME, track);
    expect(ghost.finished).toBe(true);
    expect(ghost.s).toBeCloseTo(TRACK_LENGTH, 4);
  });

  it('moves forward without jumps', () => {
    let prevS = -1;
    let prevT = 0;
    for (let t = 0; t <= GHOST_TIME + 2; t += 0.25) {
      const s = ghostDistanceAt(t, TRACK_LENGTH);
      expect(s).toBeGreaterThanOrEqual(prevS);
      expect(ghostTimeAtDistance(s, TRACK_LENGTH)).toBeGreaterThanOrEqual(prevT - 1e-6);
      prevS = s;
      prevT = ghostTimeAtDistance(s, TRACK_LENGTH);
    }
  });

  it('passes through every gate centre', () => {
    for (const gate of track.gates) {
      expect(ghostLateralAt(gate.s, track)).toBeCloseTo(gate.lat, 5);
    }
  });
});

describe('race simulation', () => {
  it('counts a clean gate, boosts the boat, and updates the gate count', () => {
    const session = createRace(track);
    const gate = track.gates[0];
    debugJumpTo(session, gate.s - 1.2, 5);
    session.player.lat = gate.lat;
    session.player.latVel = 0;
    session.player.speed = 100;

    const events: RaceEvent[] = [];
    for (let i = 0; i < 20 && session.gateResults[0] === 'pending'; i++) {
      events.push(
        ...stepRace(session, { throttle: true, brake: false, left: false, right: false }, DT),
      );
    }

    expect(session.gateResults[0]).toBe('passed');
    expect(session.gatesPassed).toBe(1);
    expect(session.penalties).toBe(0);
    expect(session.player.boostTimer).toBeGreaterThan(0);
    expect(events.some((e) => e.type === 'gatePass')).toBe(true);
  });

  it('adds one second for a missed gate', () => {
    const session = createRace(track);
    const gate = track.gates[0];
    debugJumpTo(session, gate.s - 1.2, 5);
    session.player.lat = gate.lat - 0.65;
    session.player.latVel = 0;
    session.player.speed = 100;

    let missed = false;
    for (let i = 0; i < 20 && !missed; i++) {
      const events = stepRace(
        session,
        { throttle: true, brake: false, left: false, right: false },
        DT,
      );
      missed = events.some((e) => e.type === 'gateMiss');
    }

    expect(missed).toBe(true);
    expect(session.gateResults[0]).toBe('missed');
    expect(session.penalties).toBeCloseTo(GATE_PENALTY, 6);
    expect(session.player.boostTimer).toBe(0);
  });

  it('slows the boat and marks a barrel after a hit', () => {
    const session = createRace(track);
    const barrel = track.barrels[0];
    debugJumpTo(session, barrel.s - 2, 20);
    session.player.lat = barrel.lat;
    session.player.latVel = 0;
    session.player.speed = 120;

    let speedBefore = session.player.speed;
    let hit = false;
    for (let i = 0; i < 30 && !hit; i++) {
      speedBefore = session.player.speed;
      const events = stepRace(
        session,
        { throttle: true, brake: false, left: false, right: false },
        DT,
      );
      hit = events.some((e) => e.type === 'barrelHit');
    }

    expect(hit).toBe(true);
    expect(session.barrelHit[barrel.index]).toBe(true);
    expect(session.player.speed).toBeLessThan(speedBefore * 0.7);
  });

  it('clamps the boat at the bank and reports one hit', () => {
    const session = createRace(track);
    debugJumpTo(session, 1200, 10);
    session.player.lat = 0.9;
    session.player.latVel = 1.6;
    session.player.speed = 150;

    let bankHits = 0;
    let maxLat = -1;
    for (let i = 0; i < 60; i++) {
      const events = stepRace(
        session,
        { throttle: true, brake: false, left: false, right: true },
        DT,
      );
      bankHits += events.filter((e) => e.type === 'bankHit').length;
      maxLat = Math.max(maxLat, session.player.lat);
    }

    expect(maxLat).toBeLessThanOrEqual(1 + 1e-9);
    expect(bankHits).toBeGreaterThanOrEqual(1);
    expect(session.player.speed).toBeLessThan(MAX_SPEED);
  });

  it('ends the boost after two seconds and returns to base top speed', () => {
    const player = createPlayer();
    player.speed = MAX_SPEED;
    applyGateBoost(player);
    expect(player.boostTimer).toBeGreaterThan(1.9);

    const straight = createTrack();
    const coast = { throttle: false, brake: false, left: false, right: false };
    for (let i = 0; i < 150; i++) stepPlayer(player, coast, straight, DT);
    expect(player.boostTimer).toBe(0);

    for (let i = 0; i < 400; i++) {
      stepPlayer(player, { ...coast, throttle: true }, straight, DT);
    }
    expect(player.speed).toBeLessThanOrEqual(MAX_SPEED + 1e-6);
    expect(player.speed).toBeGreaterThan(MAX_SPEED - 2);
  });

  it('computes the live gap from ghost time at the current distance', () => {
    const session = createRace(track);
    debugJumpTo(session, 1000, 12);
    expect(gapToGhost(session)).toBeLessThan(0);

    session.elapsed += 5;
    expect(gapToGhost(session)).toBeGreaterThan(0);
  });

  it('sets the finish result against 1:41.86', () => {
    const finishRun = (elapsedAtJump: number): RaceSession => {
      const session = createRace(track);
      debugJumpTo(session, track.length - 180, elapsedAtJump);
      session.player.lat = 0;
      session.player.latVel = 0;
      session.player.speed = 150;
      for (let i = 0; i < 60 * 30 && !session.finished; i++) {
        stepRace(session, { throttle: true, brake: false, left: false, right: false }, DT);
      }
      return session;
    };

    const winSession = finishRun(99);
    expect(winSession.finished).toBe(true);
    expect(winSession.finishTime).not.toBeNull();
    expect(winSession.finishTime!).toBeLessThan(GHOST_TIME);
    expect(winSession.win).toBe(true);

    const loseSession = finishRun(101);
    expect(loseSession.finished).toBe(true);
    expect(loseSession.finishTime!).toBeGreaterThan(GHOST_TIME);
    expect(loseSession.win).toBe(false);
  });
});

describe('pace tuning', () => {
  it('lets a clean bot beat 1:41.86', () => {
    const { session, events } = runBot(true);
    expect(session.finished).toBe(true);
    expect(session.gatesPassed).toBe(10);
    expect(events.some((e) => e.type === 'barrelHit')).toBe(false);
    expect(session.finishTime!).toBeLessThan(GHOST_TIME);
  });

  it('makes a gate-less full-throttle run slower than the rival', () => {
    const { session } = runBot(false);
    expect(session.finished).toBe(true);
    expect(session.gatesPassed).toBe(0);
    expect(session.penalties).toBe(10);
    expect(session.elapsed).toBeGreaterThan(103);
    expect(session.elapsed).toBeLessThan(109);
    expect(session.finishTime!).toBeGreaterThan(GHOST_TIME);
  });
});

describe('formatting and flow', () => {
  it('formats race times', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(61.86)).toBe('1:01.86');
    expect(formatTime(101.86)).toBe('1:41.86');
    expect(formatTime(65.999)).toBe('1:06.00');
    expect(formatGap(-3.2)).toBe('-0:03.20');
    expect(formatGap(1.2)).toBe('+0:01.20');
  });

  it('moves through game phases', () => {
    expect(transitionPhase('title', 'start')).toBe('countdown');
    expect(transitionPhase('title', 'pause')).toBe('title');
    expect(transitionPhase('countdown', 'ready')).toBe('racing');
    expect(transitionPhase('countdown', 'start')).toBe('countdown');
    expect(transitionPhase('racing', 'pause')).toBe('paused');
    expect(transitionPhase('paused', 'pause')).toBe('racing');
    expect(transitionPhase('racing', 'finish')).toBe('finished');
    expect(transitionPhase('finished', 'start')).toBe('countdown');
    expect(transitionPhase('finished', 'restart')).toBe('countdown');
    expect(transitionPhase('paused', 'restart')).toBe('countdown');
  });
});

describe('best time storage', () => {
  class MemoryStorage implements StorageLike {
    map = new Map<string, string>();
    getItem(key: string): string | null {
      return this.map.get(key) ?? null;
    }
    setItem(key: string, value: string): void {
      this.map.set(key, value);
    }
  }

  it('saves only faster times and survives bad values', () => {
    const storage = new MemoryStorage();
    expect(loadBestTime(storage)).toBeNull();
    saveBestTime(105.5, storage);
    expect(loadBestTime(storage)).toBeCloseTo(105.5, 6);
    saveBestTime(110, storage);
    expect(loadBestTime(storage)).toBeCloseTo(105.5, 6);
    saveBestTime(98.2, storage);
    expect(Number(storage.getItem(BEST_TIME_KEY))).toBeCloseTo(98.2, 6);
    storage.setItem(BEST_TIME_KEY, 'oops');
    expect(loadBestTime(storage)).toBeNull();
    expect(loadBestTime(null)).toBeNull();
  });
});
