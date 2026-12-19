import {
  ACCEL,
  BANK_COOLDOWN,
  BANK_LIMIT,
  BANK_SPEED_LOSS,
  BOOST_ACCEL,
  BOOST_DURATION,
  BOOST_KICK,
  BOOST_SPEED,
  BRAKE,
  COAST_DRAG,
  CURVE_PUSH,
  LAT_RESPONSE,
  MAX_SPEED,
  MPH_TO_MPS,
  OVERSPEED_DRAG,
  STEER_RATE,
} from './constants';
import type { Track } from './track';

export interface Controls {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
}

export interface PlayerState {
  s: number;
  lat: number;
  latVel: number;
  speed: number;
  boostTimer: number;
  bankCooldown: number;
  lean: number;
}

export interface PlayerStepResult {
  bankHit: boolean;
  boosting: boolean;
}

export function createPlayer(): PlayerState {
  return {
    s: 0,
    lat: 0,
    latVel: 0,
    speed: 0,
    boostTimer: 0,
    bankCooldown: 0,
    lean: 0,
  };
}

export function applyGateBoost(player: PlayerState): void {
  player.boostTimer = BOOST_DURATION;
  player.speed = Math.min(BOOST_SPEED, player.speed + BOOST_KICK);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function stepPlayer(
  player: PlayerState,
  controls: Controls,
  track: Track,
  dt: number,
): PlayerStepResult {
  let bankHit = false;
  const wasBoosting = player.boostTimer > 0;

  if (wasBoosting) {
    player.boostTimer = Math.max(0, player.boostTimer - dt);
    player.speed = Math.min(BOOST_SPEED, player.speed + BOOST_ACCEL * dt);
  } else if (controls.throttle) {
    if (player.speed < MAX_SPEED) {
      player.speed = Math.min(MAX_SPEED, player.speed + ACCEL * dt);
    } else {
      player.speed = Math.max(MAX_SPEED, player.speed - OVERSPEED_DRAG * dt);
    }
  } else {
    player.speed = Math.max(0, player.speed - COAST_DRAG * dt);
    if (player.speed > MAX_SPEED) {
      player.speed = Math.max(MAX_SPEED, player.speed - OVERSPEED_DRAG * dt);
    }
  }

  if (controls.brake) {
    player.speed = Math.max(0, player.speed - BRAKE * dt);
  }

  const speedFactor = clamp(player.speed / 70, 0.25, 1);
  const steer = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
  const curve = track.curveAt(player.s);
  const targetLatVel = (steer * STEER_RATE - curve * CURVE_PUSH) * speedFactor;
  const blend = 1 - Math.exp(-LAT_RESPONSE * dt);
  player.latVel += (targetLatVel - player.latVel) * blend;
  player.lat += player.latVel * dt;

  player.bankCooldown = Math.max(0, player.bankCooldown - dt);

  const hitEdge = (sign: 1 | -1): boolean => {
    const beyond = (player.lat - sign) * sign;
    if (beyond <= 0) return false;
    player.lat = sign * BANK_LIMIT;
    const impact = player.latVel * sign;
    player.latVel = -sign * 0.5;
    if (impact > 0.1 && player.bankCooldown <= 0) {
      player.bankCooldown = BANK_COOLDOWN;
      player.speed *= BANK_SPEED_LOSS;
      return true;
    }
    return false;
  };

  if (player.lat > BANK_LIMIT) bankHit = hitEdge(1);
  else if (player.lat < -BANK_LIMIT) bankHit = hitEdge(-1);

  player.s += player.speed * MPH_TO_MPS * dt;
  player.lean = clamp(player.latVel / STEER_RATE, -1, 1);

  return { bankHit, boosting: wasBoosting };
}
