import {
  BARREL_HIT_LATERAL,
  BARREL_SPEED_MULT,
  GATE_PENALTY,
  GHOST_TIME,
} from './constants';
import { createGhost, ghostTimeAtDistance, updateGhost, type GhostState } from './ghost';
import { applyGateBoost, createPlayer, stepPlayer, type Controls, type PlayerState } from './player';
import { createTrack, type Track } from './track';

export type GateResult = 'pending' | 'passed' | 'missed';

export type RaceEvent =
  | { type: 'gatePass'; gateIndex: number; gatesPassed: number }
  | { type: 'gateMiss'; gateIndex: number; penalty: number }
  | { type: 'barrelHit'; barrelIndex: number }
  | { type: 'bankHit' }
  | { type: 'finish'; time: number; win: boolean };

export interface RaceSession {
  track: Track;
  player: PlayerState;
  ghost: GhostState;
  elapsed: number;
  penalties: number;
  gateResults: GateResult[];
  barrelHit: boolean[];
  gatesPassed: number;
  nextGate: number;
  finished: boolean;
  finishTime: number | null;
  win: boolean | null;
}

export function createRace(track: Track = createTrack()): RaceSession {
  return {
    track,
    player: createPlayer(),
    ghost: createGhost(),
    elapsed: 0,
    penalties: 0,
    gateResults: track.gates.map(() => 'pending'),
    barrelHit: track.barrels.map(() => false),
    gatesPassed: 0,
    nextGate: 0,
    finished: false,
    finishTime: null,
    win: null,
  };
}

export function stepRace(session: RaceSession, controls: Controls, dt: number): RaceEvent[] {
  const events: RaceEvent[] = [];
  if (session.finished) return events;

  const { player, track } = session;
  const prevS = player.s;

  const step = stepPlayer(player, controls, track, dt);
  if (step.bankHit) events.push({ type: 'bankHit' });

  while (session.nextGate < track.gates.length && track.gates[session.nextGate].s <= player.s) {
    const gate = track.gates[session.nextGate];
    const index = gate.index;
    if (Math.abs(player.lat - gate.lat) <= gate.span) {
      session.gateResults[index] = 'passed';
      session.gatesPassed += 1;
      applyGateBoost(player);
      events.push({ type: 'gatePass', gateIndex: index, gatesPassed: session.gatesPassed });
    } else {
      session.gateResults[index] = 'missed';
      session.penalties += GATE_PENALTY;
      events.push({ type: 'gateMiss', gateIndex: index, penalty: GATE_PENALTY });
    }
    session.nextGate += 1;
  }

  for (let i = 0; i < track.barrels.length; i++) {
    const barrel = track.barrels[i];
    if (session.barrelHit[i]) continue;
    if (!(prevS < barrel.s && player.s >= barrel.s)) continue;
    if (Math.abs(player.lat - barrel.lat) > BARREL_HIT_LATERAL) continue;
    session.barrelHit[i] = true;
    player.speed *= BARREL_SPEED_MULT;
    events.push({ type: 'barrelHit', barrelIndex: i });
  }

  if (player.s >= track.length) {
    const span = player.s - prevS;
    const fraction = span > 1e-6 ? Math.max(0, Math.min(1, (track.length - prevS) / span)) : 1;
    session.elapsed += dt * fraction;
    player.s = track.length;
    session.finished = true;
    session.finishTime = session.elapsed + session.penalties;
    session.win = session.finishTime < GHOST_TIME;
    events.push({ type: 'finish', time: session.finishTime, win: session.win });
  } else {
    session.elapsed += dt;
  }

  updateGhost(session.ghost, session.elapsed, track);
  return events;
}

export function liveTime(session: RaceSession): number {
  return session.elapsed + session.penalties;
}

/** Time gap to the ghost at the player's current track position. Negative means the player is ahead. */
export function gapToGhost(session: RaceSession): number {
  return liveTime(session) - ghostTimeAtDistance(session.player.s, session.track.length);
}

export function debugJumpTo(session: RaceSession, s: number, elapsedOverride?: number): void {
  const { track, player } = session;
  const target = Math.max(0, Math.min(track.length, s));
  player.s = target;
  player.lat = 0;
  player.latVel = 0;
  player.lean = 0;
  player.boostTimer = 0;
  player.bankCooldown = 0;
  player.speed = 150;

  for (let i = 0; i < track.gates.length; i++) {
    if (track.gates[i].s <= target) {
      if (session.gateResults[i] === 'pending') {
        session.gateResults[i] = 'passed';
        session.gatesPassed += 1;
      }
      session.nextGate = Math.max(session.nextGate, i + 1);
    }
  }
  for (let i = 0; i < track.barrels.length; i++) {
    if (track.barrels[i].s <= target) session.barrelHit[i] = true;
  }

  session.elapsed = elapsedOverride ?? ghostTimeAtDistance(target, track.length);
  session.finished = false;
  session.finishTime = null;
  session.win = null;
  updateGhost(session.ghost, session.elapsed, track);
}

export function formatTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const total = Math.round(clamped * 100);
  const minutes = Math.floor(total / 6000);
  const rem = total - minutes * 6000;
  const secs = Math.floor(rem / 100);
  const cents = rem % 100;
  return `${minutes}:${String(secs).padStart(2, '0')}.${String(cents).padStart(2, '0')}`;
}

export function formatGap(seconds: number): string {
  const sign = seconds > 0 ? '+' : seconds < 0 ? '-' : ' ';
  return `${sign}${formatTime(Math.abs(seconds))}`;
}
