import { PALETTE as P, hash2 } from '../art/palette';
import { fillPoly, px, rect, type Ctx, type Point } from '../art/pixel';
import type { Track } from '../game/track';
import type { RenderView } from './depth';
import { bendAt, type Camera } from './projection';
import { BOAT_DZ, CAM_HEIGHT } from './viewport';

const MAX_AGE = 2.5;
const MAX_BEHIND = 24;
const SAMPLE_SPACING = 0.8;
const NEAR_DZ_WAKE = 2.48;

export interface WakeSample {
  s: number;
  lat: number;
  age: number;
}

export class WakeTrail {
  private samples: WakeSample[] = [];
  private lastS = -Infinity;

  reset(): void {
    this.samples = [];
    this.lastS = -Infinity;
  }

  update(playerS: number, lat: number, dt: number, active: boolean): void {
    for (const sample of this.samples) sample.age += dt;
    while (this.samples.length > 0) {
      const first = this.samples[0];
      if (first.age > MAX_AGE || playerS - first.s > MAX_BEHIND) this.samples.shift();
      else break;
    }
    if (!active) return;
    if (this.samples.length === 0 || playerS - this.lastS >= SAMPLE_SPACING) {
      this.samples.push({ s: playerS, lat, age: 0 });
      this.lastS = playerS;
      if (this.samples.length > 44) this.samples.shift();
    }
  }

  get count(): number {
    return this.samples.length;
  }

  get list(): readonly WakeSample[] {
    return this.samples;
  }
}

interface WakePoint {
  x: number;
  y: number;
  latPx: number; // pixels per lateral unit at this depth
  life: number;
}

function projectWakeSample(
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  playerS: number,
  sample: WakeSample,
): WakePoint | null {
  const behind = playerS - sample.s;
  if (behind <= 0.02) return null;
  const life = Math.max(0, 1 - behind / MAX_BEHIND) * Math.max(0, 1 - sample.age / MAX_AGE);
  if (life <= 0.02) return null;
  const dz = Math.max(
    NEAR_DZ_WAKE,
    BOAT_DZ - (behind / MAX_BEHIND) * (BOAT_DZ - NEAR_DZ_WAKE),
  );
  const scale = view.focal / dz;
  const elev = view.depth ? track.elevationAt(sample.s) : 0;
  const y = view.horizonY + (CAM_HEIGHT + view.camElevation - elev) * scale;
  if (y > view.height + 14) return null;
  const halfW = track.halfWidthAt(sample.s);
  const bendOff = bendAt(bend, dz);
  const x =
    view.centerX +
    (bendOff + (sample.lat * halfW - cam.worldLat) * 0.42) * scale +
    view.rollK * (y - view.horizonY);
  return { x, y, latPx: halfW * scale, life };
}

function ribbonQuad(
  ctx: Ctx,
  a: WakePoint,
  b: WakePoint,
  latFracA: number,
  latFracB: number,
  color: string,
): void {
  const quad: Point[] = [
    [a.x + latFracA * a.latPx, a.y],
    [a.x + latFracB * a.latPx, a.y],
    [b.x + latFracB * b.latPx, b.y],
    [b.x + latFracA * b.latPx, b.y],
  ];
  fillPoly(ctx, quad, color);
}

/**
 * Draws a perspective wake trail from samples left behind the boat. The trail
 * bends with steering, fades with age, and follows the track elevation.
 */
export function drawWakeTrail(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  trail: WakeTrail,
): void {
  if (!view.depth) return;
  const samples = trail.list;
  if (samples.length < 2) return;
  const playerS = cam.s;

  const pts: Array<WakePoint | null> = samples.map((sample) =>
    projectWakeSample(view, cam, track, bend, playerS, sample),
  );

  // Draw oldest first so the newest foam sits on top.
  for (let i = pts.length - 1; i >= 1; i--) {
    const near = pts[i];
    const far = pts[i - 1];
    if (!near || !far) continue;
    const life = Math.min(near.life, far.life);
    if (life < 0.08) continue;
    // Old or weak sections break into dashes instead of a solid sheet.
    if (life < 0.34 && (i + Math.floor(near.y / 7)) % 2 === 0) continue;

    const spread = 0.042 + (1 - life) * 0.034;
    const spreadNear = 0.04 + (1 - near.life) * 0.036;
    // Dark churned water rim first
    ribbonQuad(ctx, far, near, -spread * 1.18, spread * 1.18, P.ruinWaterShadow);
    // Soft foam base
    ribbonQuad(ctx, far, near, -spread, spread, P.ruinWaterFoamShade);
    // Two narrow bright foam rails with darker water between them
    const inner = 0.52;
    const outerA = 1.0;
    ribbonQuad(ctx, far, near, -outerA, -inner, life > 0.5 ? P.sprayWhite : P.sprayLight);
    ribbonQuad(
      ctx,
      far,
      near,
      inner * (0.9 + (1 - life) * 0.4),
      outerA * 0.9,
      life > 0.5 ? P.sprayWhite : P.sprayLight,
    );
    // Thin center jet highlights
    if (life > 0.25) {
      ribbonQuad(
        ctx,
        far,
        near,
        -spreadNear * 0.28,
        spreadNear * 0.28,
        P.jetLight,
      );
      px(ctx, far.x - 1, far.y, P.jetWhite);
      px(ctx, near.x - 1, near.y, P.jetWhite);
    }

    // Spray flecks along the outer edge of the trail.
    for (const side of [-1, 1]) {
      const edgeFar = far.x + side * far.latPx * (outerA + 0.1);
      const edgeNear = near.x + side * near.latPx * (outerA + 0.1);
      const steps = 3;
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        const fx = Math.round(edgeFar + (edgeNear - edgeFar) * t);
        const fy = Math.round(far.y + (near.y - far.y) * t);
        const h = hash2(fx + side * 17, fy * 3 + i);
        if (h > 0.55 - life * 0.25) {
          const size = life > 0.55 ? 2 : 1;
          rect(ctx, fx, fy, size, size, h > 0.8 ? P.sprayMid : P.sprayLight);
        }
      }
    }
  }

  // Nearest sample gets a compact foam bulge under the hull.
  const newest = pts[pts.length - 1];
  if (newest && newest.life > 0.2) {
    const w = newest.latPx * (0.06 + (1 - newest.life) * 0.035);
    const h = 4 + (1 - newest.life) * 5;
    for (let k = 0; k < h; k += 2) {
      const t = k / h;
      const half = w * (0.75 + t * 0.5);
      const yy = Math.round(newest.y + k);
      if (yy < 0 || yy >= view.height) continue;
      const sx = Math.round(newest.x - half);
      const ex = Math.round(newest.x + half);
      rect(ctx, sx, yy, Math.max(1, ex - sx), 1, k < 2 ? P.sprayWhite : P.sprayLight);
      if (k % 4 === 2) {
        rect(ctx, sx + 3, yy, Math.max(1, Math.round((ex - sx) * 0.3)), 1, P.ruinWaterFoamShade);
        rect(ctx, ex - Math.max(1, Math.round((ex - sx) * 0.3)) - 3, yy, Math.max(1, Math.round((ex - sx) * 0.3)), 1, P.ruinWaterFoamShade);
      }
    }
  }
}

