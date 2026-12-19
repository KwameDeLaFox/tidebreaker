import { PALETTE as P, hash2 } from '../art/palette';
import { BOAT_H, BOAT_W, type Sprite, type Sprites } from '../art/sprites';
import { rect, type Ctx } from '../art/pixel';
import { MAX_SPEED } from '../game/constants';
import type { RenderView } from './depth';
import type { RenderModel } from './model';
import type { Camera } from './projection';
import type { Viewport } from './viewport';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function fract(value: number): number {
  return value - Math.floor(value);
}

function drawSpriteSheared(
  ctx: Ctx,
  sprite: Sprite,
  dx: number,
  dy: number,
  lean: number,
): void {
  const shear = lean * 0.085;
  const pivot = sprite.h * 0.62;
  for (let row = 0; row < sprite.h; row++) {
    const shift = Math.round((row - pivot) * shear);
    ctx.drawImage(sprite.canvas, 0, row, sprite.w, 1, dx + shift, dy + row, sprite.w, 1);
  }
}

function drawWake(
  ctx: Ctx,
  view: Viewport,
  cx: number,
  topY: number,
  bottomY: number,
  time: number,
  speedFactor: number,
  boost: boolean,
  depthOn: boolean,
): void {
  const H = view.height;
  const energy = 0.38 + 0.62 * clamp(speedFactor, 0, 1.2);
  const local = depthOn ? 0.52 : 1;
  const startY = Math.round(topY + (depthOn ? 68 : 58));
  const flick = Math.floor(time * 15) * 0.173;

  for (let y = startY; y < H; y++) {
    const t = clamp((y - startY) / Math.max(1, H - startY), 0, 1.15);
    const rowSeed = y * 7 + Math.floor(flick * 37);

    // Dark churned-water shadow under and beside the foam.
    for (const side of [-1, 1]) {
      const inner = 26 + t * 58 * energy;
      const span = ((40 + t * 138) * energy + (boost ? 24 : 0)) * local;
      for (let off = Math.max(4, inner - 10); off < inner + span + 10; off += 3) {
        const h = hash2(Math.round(off / 3) + side * 173, rowSeed + 3);
        if (h < 0.42) continue;
        const x = Math.round(cx + side * off);
        if (x < -2 || x > view.width) continue;
        rect(ctx, x, y, 3, 1, h > 0.78 ? P.ruinWaterShadow : P.ruinWaterDeep);
      }
    }

    // White foam wings.
    for (const side of [-1, 1]) {
      const inner = 30 + t * 62 * energy;
      const span = ((36 + t * 146) * energy + (boost ? 26 : 0)) * local;
      for (let off = inner; off < inner + span; off += 2) {
        const edge = (off - inner) / span;
        const h = hash2(Math.round(off / 2) + side * 131 + Math.floor(flick * 23), rowSeed);
        const threshold = 0.52 - edge * 0.28 + (1 - energy) * 0.18;
        if (h < threshold) continue;
        const x = Math.round(cx + side * off);
        if (x < -2 || x > view.width) continue;
        const color = h > 0.9 ? P.jetLight : h > 0.74 ? P.sprayLight : h > 0.55 ? P.ruinWaterFoam : P.sprayWhite;
        rect(ctx, x, y, 2, 1, color);
        if (h > 0.8 && edge > 0.12) {
          rect(ctx, x, y - 1, 2, 2, h > 0.9 ? P.sprayMid : P.sprayWhite);
          if (h > 0.9 && y > startY + 6) rect(ctx, x + side, y - 3, 1, 2, P.sprayLight);
        }
      }
    }

    // Bright central chute under the hull.
    const wave = Math.round(Math.sin(y * 0.29 + time * 9) * (1 + t * 3));
    const coreHalf = Math.round((9 + t * 30 * energy + (boost ? 4 : 0)) * (depthOn ? 0.85 : 1));
    const coreX = cx + wave;
    const jitter = hash2(rowSeed, Math.floor(flick * 41));
    rect(ctx, coreX - coreHalf - 2, y, coreHalf * 2 + 4, 1, P.jetBlue);
    rect(ctx, coreX - coreHalf, y, coreHalf * 2, 1, P.jetLight);
    rect(ctx, coreX - Math.round(coreHalf * 0.62), y, Math.round(coreHalf * 1.24), 1, P.jetWhite);
    if (jitter > 0.3) rect(ctx, coreX - coreHalf - 3, y, 2, 1, P.ruinWaterFoam);
    if (jitter < 0.4) rect(ctx, coreX + coreHalf + 1, y, 2, 1, P.ruinWaterFoam);
  }

  // Foam bloom and shoulder spray around the hull sides.
  const bloomRows = 34;
  for (let i = 0; i < bloomRows; i++) {
    const t = i / bloomRows;
    const y = Math.round(bottomY - 54 + t * 56);
    if (y < 0 || y >= H) continue;
    const flickRow = Math.floor(flick * 31);
    for (const side of [-1, 1]) {
      const spread = (48 + t * 78) * (0.55 + energy * 0.6) * local;
      const len = (16 + t * 38) * (0.5 + energy * 0.55) * local;
      const h = hash2(i * 17 + side * 61, flickRow);
      if (h < 0.22) continue;
      const xa = Math.round(cx + side * spread);
      const xb = Math.round(cx + side * (spread + len));
      const x0 = Math.max(0, Math.min(xa, xb));
      const x1 = Math.min(view.width, Math.max(xa, xb));
      if (x1 <= x0) continue;
      rect(ctx, x0, y, x1 - x0, 1, h > 0.72 ? P.sprayWhite : h > 0.48 ? P.sprayLight : P.ruinWaterFoamShade);
      if (h > 0.8 && x1 - x0 > 8) {
        rect(ctx, x0 + 2, y - 1, x1 - x0 - 4, 2, P.sprayWhite);
        rect(ctx, x0 + 4, y - 2, Math.max(1, x1 - x0 - 12), 1, P.sprayLight);
      }
      // Dark trough just outside the white bloom
      if (h > 0.62) {
        const tx = Math.round(cx + side * (spread + len + 5));
        if (tx >= 0 && tx < view.width - 2) rect(ctx, tx, y, 3, 1, P.ruinWaterShadow);
      }
    }
  }
}

function drawThrusterFlame(
  ctx: Ctx,
  x: number,
  y: number,
  time: number,
  length: number,
  width: number,
  boost: boolean,
  seed: number,
  viewHeight: number,
): void {
  const flick = Math.sin(time * 27 + seed * 2.3) * 0.5 + Math.sin(time * 19.4 + seed) * 0.5;
  const len = Math.max(6, Math.round(length * (0.88 + 0.16 * flick)));
  for (let dy = 0; dy < len; dy++) {
    const t = dy / len;
    const sway = Math.round(Math.sin(time * 21 + seed * 3.1 + dy * 0.31) * (0.5 + t * 2.6));
    const taper = 1 - t * 0.74;
    const outerHalf = Math.max(1, Math.round(width * taper * (0.92 + 0.08 * Math.sin(time * 33 + dy * 1.3 + seed))));
    const y0 = Math.round(y + dy);
    if (y0 < 0 || y0 >= viewHeight) continue;
    rect(ctx, x + sway - outerHalf, y0, outerHalf * 2, 1, P.flameOuter);
    const midHalf = Math.max(1, Math.round(outerHalf * 0.78));
    rect(ctx, x + sway - midHalf, y0, midHalf * 2, 1, P.flameMid);
    const innerHalf = Math.max(1, Math.round(outerHalf * 0.52));
    rect(ctx, x + sway - innerHalf, y0, innerHalf * 2, 1, P.flameInner);
    if (t < 0.62) {
      const coreHalf = Math.max(1, Math.round(outerHalf * 0.26));
      rect(ctx, x + sway - coreHalf, y0, coreHalf * 2, 1, P.flameCore);
    } else if (dy % 4 === 0) {
      rect(ctx, x + sway - 1 + Math.round(Math.sin(dy + time * 30)), y0, 1, 1, P.flameInner);
    }
    if (boost && dy % 7 === 0 && t > 0.35) {
      rect(ctx, x + sway - outerHalf - 2, y0, 1, 1, P.jetLight);
      rect(ctx, x + sway + outerHalf + 1, y0, 1, 1, P.jetLight);
    }
  }
}

function drawCenterJet(
  ctx: Ctx,
  x: number,
  y: number,
  time: number,
  length: number,
  width: number,
  boost: boolean,
  viewHeight: number,
): void {
  const len = Math.round(length);
  for (let dy = 0; dy < len; dy++) {
    const t = dy / len;
    const y0 = Math.round(y + dy);
    if (y0 < 0 || y0 >= viewHeight) continue;
    const sway = Math.round(Math.sin(time * 23 + dy * 0.37) * (1 + t * 3.4));
    const spread = 1 + t * 1.5;
    const outerHalf = Math.max(2, Math.round(width * spread * (1 - t * 0.2)));
    const innerHalf = Math.max(1, Math.round(outerHalf * 0.72));
    const coreHalf = Math.max(1, Math.round(outerHalf * 0.42));
    const x0 = x + sway;
    rect(ctx, x0 - outerHalf, y0, outerHalf * 2, 1, P.jetBlue);
    rect(ctx, x0 - innerHalf, y0, innerHalf * 2, 1, P.jetLight);
    if (hash2(dy, Math.floor(time * 24) + 3) > 0.16) {
      rect(ctx, x0 - coreHalf, y0, coreHalf * 2, 1, P.jetWhite);
    }
    if (boost && dy % 5 === 0) {
      rect(ctx, x0 - outerHalf - 2, y0, 2, 1, P.sprayLight);
      rect(ctx, x0 + outerHalf, y0, 2, 1, P.sprayLight);
    }
  }
}

function drawSpray(
  ctx: Ctx,
  view: Viewport,
  cx: number,
  topY: number,
  bottomY: number,
  time: number,
  speedFactor: number,
  boost: boolean,
): void {
  const energy = 0.38 + 0.62 * clamp(speedFactor, 0, 1.2);
  const count = Math.round(26 + 22 * clamp(speedFactor, 0, 1.2) + (boost ? 10 : 0));
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const seed = hash2(i + 1, 17);
    const rate = 1.6 + speedFactor * 1.9;
    const p = fract(time * rate + seed);
    if (p > 0.86) continue;
    const startX = cx + side * (52 + hash2(i, 29) * 44);
    const startY = topY + 74 + hash2(i, 31) * 40;
    const travel = (40 + hash2(i, 37) * 112) * energy + (boost ? 18 : 0);
    const x = startX + side * p * travel + Math.sin((p + seed) * 6.28) * 6;
    const y = startY - Math.sin(p * Math.PI) * (28 + hash2(i, 41) * 46) * energy + p * 32;
    if (x < -2 || x > view.width + 2 || y > bottomY + 8) continue;
    const size = p < 0.26 ? 4 : p < 0.5 ? 3 : p < 0.72 ? 2 : 1;
    const color = p < 0.34 ? P.sprayWhite : p < 0.68 ? P.sprayLight : P.sprayMid;
    rect(ctx, x, y, size, size, color);
    if (size >= 2 && hash2(i, 43) > 0.35) {
      rect(ctx, x + side * size, y + 1, Math.max(1, size - 1), Math.max(1, size - 1), P.sprayLight);
    }
    if (size >= 3 && hash2(i, 47) > 0.4) {
      rect(ctx, x - side, y - 2, 2, 2, P.sprayWhite);
    }
    if (size === 4 && hash2(i, 53) > 0.5) {
      rect(ctx, x + side * 2, y - 3, 1, 2, P.ruinWaterFoam);
    }
  }
}

export function drawPlayerBoat(
  ctx: Ctx,
  view: RenderView,
  model: RenderModel,
  cam: Camera,
  sprites: Sprites,
): void {
  const { player } = model.session;
  const sprite = sprites.boatPlayer;
  const time = model.visualTime;
  const speedFactor = clamp(player.speed / MAX_SPEED, 0, 1.3);
  const boosting = player.boostTimer > 0 && model.phase === 'racing';
  const boatScale = view.focal / 4.8;
  const lateralShift = (player.lat * cam.halfWidth - cam.worldLat) * boatScale;
  const jitter = boosting ? Math.round(Math.sin(time * 47) * 1.2) : 0;
  const cx = Math.round(view.centerX + lateralShift + jitter);
  const hillNudge = view.depth ? Math.round(clamp(view.boatSlope * 110, -4, 4)) : 0;
  const bob = Math.round(
    Math.sin(time * 7.2) * (0.5 + speedFactor * 0.8) + Math.sin(time * 13.7 + 1.2) * 0.35,
  );
  const bottomY = view.height - 4 + bob + hillNudge;
  const topY = bottomY - BOAT_H;
  const leftX = cx - BOAT_W / 2;

  if (view.depth) {
    // Soft boat shadow on the water, offset away from the upper-left sun.
    const shX = cx + 30;
    const shY = bottomY - 20;
    for (let dy = -11; dy <= 14; dy++) {
      const yy = shY + dy;
      if (yy < 0 || yy >= view.height) continue;
      const t = dy / 14;
      const halfW = Math.round(96 * Math.sqrt(Math.max(0, 1 - t * t)));
      for (let dx = -halfW; dx <= halfW; dx += 2) {
        const xx = shX + dx;
        if (xx < 0 || xx >= view.width) continue;
        if ((xx + yy) % 4 !== 0) continue;
        rect(ctx, xx, yy, 2, 1, P.ruinWaterShadow);
      }
    }
  }

  drawWake(ctx, view, cx, topY, bottomY, time, speedFactor, boosting, view.depth);

  const flameLen = (20 + speedFactor * 44 + (boosting ? 26 : 0)) * (0.9 + 0.1 * Math.sin(time * 9.1));
  const flameWidth = 9 + (boosting ? 2 : 0);
  drawThrusterFlame(ctx, cx - 39, topY + 117, time, flameLen, flameWidth, boosting, 1.3, view.height);
  drawThrusterFlame(ctx, cx + 39, topY + 117, time, flameLen, flameWidth, boosting, 4.1, view.height);
  drawCenterJet(
    ctx,
    cx,
    topY + 126,
    time,
    16 + speedFactor * 30 + (boosting ? 16 : 0),
    7 + speedFactor * 3,
    boosting,
    view.height,
  );

  drawSpriteSheared(ctx, sprite, Math.round(leftX), Math.round(topY), player.lean);

  drawSpray(ctx, view, cx, topY, bottomY, time, speedFactor, boosting);
}

export function drawGhostBoat(
  ctx: Ctx,
  sprites: Sprites,
  centerX: number,
  baseY: number,
  scaleRatio: number,
  time: number,
  seed: number,
): void {
  const sprite = sprites.boatGhost;
  const w = BOAT_W * scaleRatio;
  const h = BOAT_H * scaleRatio;
  if (w < 5) return;
  const bob = Math.sin(time * 6 + seed) * 1.2 * scaleRatio;
  const x = Math.round(centerX - w / 2);
  const y = Math.round(baseY - h + 2 * scaleRatio + bob);
  const flick = Math.floor(time * 12 + seed) % 2 === 0;

  const wakeW = Math.max(2, Math.round(w * 0.56));
  rect(
    ctx,
    Math.round(centerX - wakeW / 2),
    Math.round(baseY + 1),
    wakeW,
    Math.max(1, Math.round(2 * scaleRatio)),
    P.sprayLight,
  );
  rect(
    ctx,
    Math.round(centerX - wakeW / 3),
    Math.round(baseY + 1),
    Math.max(1, Math.round(wakeW / 1.5)),
    1,
    P.sprayWhite,
  );
  if (scaleRatio > 0.4) {
    rect(ctx, Math.round(centerX - wakeW * 1.2), Math.round(baseY), Math.max(1, Math.round(3 * scaleRatio)), 1, P.sprayMid);
    rect(ctx, Math.round(centerX + wakeW * 0.8), Math.round(baseY - 1), Math.max(1, Math.round(3 * scaleRatio)), 1, P.sprayLight);
  }

  ctx.globalAlpha = 0.72;
  ctx.drawImage(sprite.canvas, 0, 0, BOAT_W, BOAT_H, x, y, Math.round(w), Math.round(h));
  ctx.globalAlpha = 1;

  if (scaleRatio > 0.55) {
    const glintX = x + Math.round(w * (flick ? 0.34 : 0.6));
    const glintY = y + Math.round(h * 0.36);
    rect(ctx, glintX, glintY, Math.max(1, Math.round(2 * scaleRatio)), Math.max(1, Math.round(1 * scaleRatio)), P.ghostLimeHi);
  }
}
