import { PALETTE as P, hash2 } from '../art/palette';
import { rect, type Ctx } from '../art/pixel';
import type { PropKind, Track } from '../game/track';
import type { RaceSession } from '../game/race';
import type { PropSprite, Sprites } from '../art/sprites';
import { drawGhostBoat } from './boat';
import type { RenderModel } from './model';
import {
  BOAT_DZ,
  CAM_HEIGHT,
  FAR_DIST,
  FOCAL,
  HORIZON_Y,
  VIEW_H,
  VIEW_W,
  WATER_TOP,
  buildBendProfile,
  createCamera,
  project,
  rowGeometry,
  type Camera,
} from './projection';

const GATE_EXTRA = 0.1;
const FINISH_SPAN = 0.58;
const FINISH_EXTRA = 0.14;
const GHOST_MIN_DZ = 5.2;

type DrawItem =
  | { kind: 'prop'; s: number; lat: number; flip: boolean; variant: number; propKind: PropKind }
  | { kind: 'barrel'; s: number; lat: number; index: number }
  | { kind: 'gate'; s: number; lat: number; index: number; span: number }
  | { kind: 'ghost'; s: number; lat: number }
  | { kind: 'finish'; s: number; lat: number };

function circleHalf(radius: number, dy: number): number {
  const r2 = radius * radius - dy * dy;
  return r2 > 0 ? Math.sqrt(r2) : -1;
}

function fillLeftBand(
  ctx: Ctx,
  cx: number,
  y: number,
  outHalf: number,
  inHalf: number,
  color: string,
): void {
  const outA = Math.ceil(cx - outHalf - 0.5);
  const outB = Math.floor(cx + outHalf - 0.5);
  if (outB < outA) return;
  const inA = inHalf > 0 ? Math.ceil(cx - inHalf - 0.5) : outB + 1;
  const l1 = Math.min(outB, inA - 1);
  if (l1 >= outA) rect(ctx, outA, y, l1 - outA + 1, 1, color);
}

function fillRightBand(
  ctx: Ctx,
  cx: number,
  y: number,
  outHalf: number,
  inHalf: number,
  color: string,
): void {
  const outA = Math.ceil(cx - outHalf - 0.5);
  const outB = Math.floor(cx + outHalf - 0.5);
  if (outB < outA) return;
  const inB = inHalf > 0 ? Math.floor(cx + inHalf - 0.5) : outA - 1;
  const r0 = Math.max(outA, inB + 1);
  if (outB >= r0) rect(ctx, r0, y, outB - r0 + 1, 1, color);
}

function drawBand(
  ctx: Ctx,
  cx: number,
  y: number,
  dy: number,
  outerR: number,
  innerR: number,
  leftColor: string,
  rightColor: string,
): void {
  const outHalf = circleHalf(outerR, dy);
  if (outHalf < 0) return;
  let inHalf = 0;
  if (innerR > 0 && Math.abs(dy) < innerR) {
    const v = circleHalf(innerR, dy);
    inHalf = v > 0 ? v : 0;
  }
  if (leftColor === rightColor) {
    fillLeftBand(ctx, cx, y, outHalf, inHalf, leftColor);
    fillRightBand(ctx, cx, y, outHalf, inHalf, leftColor);
  } else {
    fillLeftBand(ctx, cx, y, outHalf, inHalf, leftColor);
    fillRightBand(ctx, cx, y, outHalf, inHalf, rightColor);
  }
}

function drawArch(
  ctx: Ctx,
  cx: number,
  baseY: number,
  outerR: number,
  innerR: number,
  time: number,
  seed: number,
  flash: number,
  finish: boolean,
): void {
  if (baseY < -outerR || cx + outerR < 0 || cx - outerR > VIEW_W) return;

  if (outerR < 2.2) {
    const x = Math.round(cx);
    const y = Math.round(baseY) - 3;
    rect(ctx, x - 1, y, 2, 3, P.gateGold);
    rect(ctx, x - 1, y, 1, 2, P.gateHighlight);
    return;
  }

  const cy = baseY - innerR;
  const edge = Math.max(1, Math.min(2, Math.round(outerR * 0.035)));
  const bodyOuter = outerR - edge;
  const bodyInner = innerR + edge;
  const hl = Math.max(1, Math.round(edge * 0.7));
  const flashing = flash > 0.45;
  const y0 = Math.max(0, Math.floor(cy - outerR));
  const y1 = Math.min(VIEW_H - 1, Math.floor(baseY + 0.5));

  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const q = dy / Math.max(1, outerR);
    // Dark outline of the whole ring.
    drawBand(ctx, cx, y, dy, outerR, innerR, P.gateOutline, P.gateOutline);

    if (bodyOuter <= bodyInner) continue;
    if (flashing || finish) {
      if (q < -0.42) {
        drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateWhite, P.gateHighlight);
      } else if (q < -0.08) {
        drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateHighlight, P.gateLight);
      } else if (q < 0.34) {
        drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateLight, P.gateGold);
      } else {
        drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateShadow, P.gateDeep);
      }
    } else if (q < -0.42) {
      drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateHighlight, P.gateLight);
    } else if (q < -0.08) {
      drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateLight, P.gateGold);
    } else if (q < 0.36) {
      drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateGold, P.gateShadow);
    } else {
      drawBand(ctx, cx, y, dy, bodyOuter, bodyInner, P.gateShadow, P.gateDeep);
    }

    if (flashing) {
      drawBand(ctx, cx, y, dy, bodyInner + hl * 1.6, bodyInner, P.gateWhite, P.gateWhite);
      if (q < 0) drawBand(ctx, cx, y, dy, bodyOuter, bodyOuter - hl * 1.5, P.gateWhite, P.gateWhite);
      continue;
    }

    // Beveled inner rim catches light on the left and shade on the right.
    drawBand(
      ctx,
      cx,
      y,
      dy,
      Math.min(bodyOuter - 1, bodyInner + hl * 2.2),
      bodyInner,
      q < 0.3 ? P.gateHighlight : P.gateGold,
      q < 0.3 ? P.gateLight : P.gateShadow,
    );
    // Top-left outer highlight.
    if (q < 0.1) {
      drawBand(
        ctx,
        cx,
        y,
        dy,
        bodyOuter,
        Math.max(bodyInner + 1, bodyOuter - hl * 1.8),
        P.gateHighlight,
        P.gateGold,
      );
    }
    // Top rim glint.
    if (q < -0.78) {
      drawBand(ctx, cx, y, dy, bodyOuter - hl, Math.max(bodyInner + 1, bodyOuter - hl * 2.8), P.gateWhite, P.gateHighlight);
    }
  }

  // Animated glints on the upper-left arc.
  if (outerR > 10) {
    const gx0 = Math.round(2 + Math.max(1, outerR * 0.035));
    const glintR = (bodyOuter + bodyInner) / 2;
    for (let i = 0; i < 3; i++) {
      const angle = -2.55 + i * 0.34 + Math.sin(time * 1.5 + seed * 0.7) * 0.07;
      const gx = cx + Math.cos(angle) * glintR;
      const gy = cy + Math.sin(angle) * glintR;
      if (gy < baseY - 2 && hash2(seed + i * 7, Math.floor(time * 3.5)) > 0.28) {
        rect(ctx, gx - gx0 / 2, gy - gx0 / 2, gx0, gx0, P.gateWhite);
      }
    }
  }

  // Finish banner across the top of the arch.
  if (finish && outerR > 14) {
    const bw = Math.round(innerR * 1.08);
    const bh = Math.max(5, Math.round(outerR * 0.17));
    const bx = Math.round(cx - bw / 2);
    const by = Math.round(cy - outerR * 0.56 - bh / 2);
    rect(ctx, bx - 2, by - 2, bw + 4, bh + 4, P.gateOutline);
    const cell = Math.max(2, Math.floor(bh / 2));
    for (let yy = 0; yy < bh; yy += cell) {
      for (let xx = 0; xx < bw; xx += cell) {
        const c =
          (Math.floor(xx / cell) + Math.floor(yy / cell)) % 2 === 0
            ? P.checkerLight
            : P.checkerDark;
        rect(ctx, bx + xx, by + yy, Math.min(cell, bw - xx), Math.min(cell, bh - yy), c);
      }
    }
    rect(ctx, bx - 2, by - 2, bw + 4, 2, P.gateHighlight);
    rect(ctx, bx - 2, by - 2, 2, bh + 4, P.gateGold);
    rect(ctx, bx + bw, by - 2, 2, bh + 4, P.gateGold);
    rect(ctx, bx - 2, by + bh, bw + 4, 2, P.gateShadow);
    // Pennants on both ends
    for (const side of [-1, 1]) {
      const pennantX = side < 0 ? bx - 6 : bx + bw + 3;
      rect(ctx, pennantX, by + 2, 3, Math.max(3, bh - 3), P.awningRed);
      rect(ctx, pennantX, by + 2, 3, 1, P.awningRedLight);
    }
  }

  // Gold reflection broken up by ripples.
  if (baseY > HORIZON_Y && outerR > 6) {
    const rows = Math.min(16, Math.max(3, Math.floor(outerR * 0.2)));
    for (let j = 0; j < rows; j++) {
      const y = Math.round(baseY) + 2 + j;
      if (y >= VIEW_H) break;
      const t = j / rows;
      const halfW = outerR * (0.6 - t * 0.24) * (0.85 + 0.15 * Math.sin(time * 2.6 + j * 0.7 + seed));
      if (halfW < 1.5) continue;
      for (let k = 0; k < 4; k++) {
        const h = hash2(seed * 13 + k * 7 + 1, Math.floor(y / 2) + Math.floor(time * 4) * 19);
        if (h < 0.3) continue;
        const offset = (hash2(k + 1, Math.floor(y / 2) + seed) * 2 - 1) * halfW * 0.62;
        const len = Math.max(1, Math.round(halfW * (0.22 + h * 0.36)));
        rect(
          ctx,
          Math.round(cx + offset - len / 2),
          y,
          len,
          1,
          (k + j + Math.floor(time * 4)) % 2 === 0 ? P.gateReflectA : P.gateReflectB,
        );
      }
    }
  }
}

function drawFinishLine(
  ctx: Ctx,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
): void {
  const dist = track.length - cam.s;
  if (dist < 0.6 || dist > FAR_DIST) return;
  const yFar = HORIZON_Y + (CAM_HEIGHT * FOCAL) / Math.max(0.5, dist);
  const nearDist = Math.max(0.5, dist - 5.0);
  const yNear = HORIZON_Y + (CAM_HEIGHT * FOCAL) / nearDist;
  const y0 = Math.max(WATER_TOP, Math.floor(yFar));
  const y1 = Math.min(VIEW_H - 1, Math.floor(yNear));
  for (let y = y0; y <= y1; y++) {
    const row = rowGeometry(cam, track, bendProfile, y);
    if (row.s < track.length - 5.1 || row.s > track.length) continue;
    const wl = row.centerX - row.halfWidth * row.scale;
    const wr = row.centerX + row.halfWidth * row.scale;
    const xa = Math.max(0, Math.ceil(wl));
    const xb = Math.min(VIEW_W - 1, Math.floor(wr));
    if (xb < xa) continue;
    const cols = 10;
    const cellW = (xb - xa + 1) / cols;
    const rowBand = Math.floor((y - y0) / 2);
    for (let c = 0; c < cols; c++) {
      const cx0 = Math.max(xa, Math.floor(xa + c * cellW));
      const cx1 = Math.min(xb, Math.floor(xa + (c + 1) * cellW) - 1);
      if (cx1 < cx0) continue;
      const color = (c + rowBand) % 2 === 0 ? P.checkerLight : P.checkerDark;
      rect(ctx, cx0, y, cx1 - cx0 + 1, 1, color);
    }
  }
}

function drawGateItem(
  ctx: Ctx,
  item: Extract<DrawItem, { kind: 'gate' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
): void {
  const gate = model.session.track.gates[item.index];
  const p = project(cam, model.session.track, bendProfile, gate.s, gate.lat);
  if (!p || p.dz < 1.6) return;
  const halfW = model.session.track.halfWidthAt(gate.s);
  const outerR = (gate.span + GATE_EXTRA) * halfW * p.scale;
  const innerR = gate.span * halfW * p.scale;
  let flash = 0;
  if (model.passedGateIndex === gate.index && model.gateFlash > 0) flash = model.gateFlash;
  drawArch(ctx, p.x, p.y, outerR, innerR, model.visualTime, gate.index + 1, flash, false);
}

function drawFinishItem(
  ctx: Ctx,
  _item: Extract<DrawItem, { kind: 'finish' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
): void {
  const track = model.session.track;
  const p = project(cam, track, bendProfile, track.length, 0);
  if (!p || p.dz < 0.7) return;
  const halfW = track.halfWidthAt(track.length);
  const outerR = (FINISH_SPAN + FINISH_EXTRA) * halfW * p.scale;
  const innerR = FINISH_SPAN * halfW * p.scale;
  drawArch(ctx, p.x, p.y, outerR, innerR, model.visualTime, 77, 0, true);
}

function drawBarrelItem(
  ctx: Ctx,
  item: Extract<DrawItem, { kind: 'barrel' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  sprites: Sprites,
): void {
  const barrel = model.session.track.barrels[item.index];
  const p = project(cam, model.session.track, bendProfile, barrel.s, barrel.lat);
  if (!p || p.dz < 1.15) return;
  const width = 1.55 * p.scale;
  const height = width * (sprites.barrel.h / sprites.barrel.w);
  const bob = Math.sin(model.visualTime * 3.1 + item.index * 1.7) * 0.12 * p.scale;
  const baseY = Math.round(p.y + width * 0.14 + bob);
  if (p.x + width < 0 || p.x - width > VIEW_W) return;

  if (width < 3) {
    const x = Math.round(p.x);
    rect(ctx, x - 1, Math.round(p.y) - 3, 2, 3, P.barrelRed);
    rect(ctx, x - 1, Math.round(p.y) - 3, 1, 1, P.barrelHi);
    return;
  }

  // Water ring under the floating drum.
  const rx = Math.round(p.x);
  const ry = Math.round(p.y + bob + 1);
  rect(ctx, rx - Math.round(width * 0.62), ry, Math.round(width * 1.24), Math.max(1, Math.round(width * 0.06)), P.sprayLight);
  rect(ctx, rx - Math.round(width * 0.42), ry + Math.max(1, Math.round(width * 0.06)), Math.round(width * 0.84), 1, P.sprayWhite);
  rect(ctx, rx - Math.round(width * 0.5), ry + 2, Math.round(width * 0.3), 1, P.sprayMid);

  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));
  ctx.drawImage(
    sprites.barrel.canvas,
    0,
    0,
    sprites.barrel.w,
    sprites.barrel.h,
    Math.round(p.x - w / 2),
    baseY - h,
    w,
    h,
  );
}

function propSpriteFor(item: Extract<DrawItem, { kind: 'prop' }>, sprites: Sprites): PropSprite {
  const list = sprites.props[item.propKind];
  const index = ((item.variant % list.length) + list.length) % list.length;
  return list[index];
}

function drawPropItem(
  ctx: Ctx,
  item: Extract<DrawItem, { kind: 'prop' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  sprites: Sprites,
): void {
  const p = project(cam, model.session.track, bendProfile, item.s, item.lat);
  if (!p || p.dz < 1.1) return;
  const sprite = propSpriteFor(item, sprites);
  const width = sprite.worldWidth * p.scale;
  if (width < 3) return;
  const height = width * (sprite.h / sprite.w);
  if (p.x + width < -10 || p.x - width > VIEW_W + 10) return;
  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));
  const baseY = Math.round(p.y + Math.min(6, width * 0.04));
  if (item.flip) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(p.x), 0);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite.canvas, 0, 0, sprite.w, sprite.h, -Math.round(w / 2), baseY - h, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(
      sprite.canvas,
      0,
      0,
      sprite.w,
      sprite.h,
      Math.round(p.x - w / 2),
      baseY - h,
      w,
      h,
    );
  }
}

function drawGhostItem(
  ctx: Ctx,
  item: Extract<DrawItem, { kind: 'ghost' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  sprites: Sprites,
): void {
  const p = project(cam, model.session.track, bendProfile, item.s, item.lat);
  if (!p || p.dz < GHOST_MIN_DZ || p.dz > 150) return;
  const scaleRatio = BOAT_DZ / p.dz;
  drawGhostBoat(ctx, sprites, p.x, p.y + 2 * scaleRatio, scaleRatio, model.visualTime, 3.1);
}

export function drawObjects(
  ctx: Ctx,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  sprites: Sprites,
): void {
  const { session } = model;
  const { track } = session;
  const camS = cam.s;
  const items: DrawItem[] = [];

  for (const prop of track.props) {
    if (prop.s <= camS + 1.0 || prop.s > camS + FAR_DIST) continue;
    items.push({
      kind: 'prop',
      s: prop.s,
      lat: prop.lat,
      flip: prop.flip,
      variant: prop.variant,
      propKind: prop.kind,
    });
  }
  for (let i = 0; i < track.barrels.length; i++) {
    if (session.barrelHit[i]) continue;
    const barrel = track.barrels[i];
    if (barrel.s <= camS + 1.0 || barrel.s > camS + FAR_DIST) continue;
    items.push({ kind: 'barrel', s: barrel.s, lat: barrel.lat, index: i });
  }
  for (const gate of track.gates) {
    if (gate.s <= camS + 0.5 || gate.s > camS + FAR_DIST) continue;
    items.push({ kind: 'gate', s: gate.s, lat: gate.lat, index: gate.index, span: gate.span });
  }
  if (track.length > camS + 0.5 && track.length <= camS + FAR_DIST) {
    items.push({ kind: 'finish', s: track.length, lat: 0 });
  }
  const ghostDz = session.ghost.s - camS;
  if (ghostDz > GHOST_MIN_DZ && ghostDz < 150) {
    items.push({ kind: 'ghost', s: session.ghost.s, lat: session.ghost.lat });
  }

  items.sort((a, b) => b.s - a.s);

  drawFinishLine(ctx, cam, track, bendProfile);

  for (const item of items) {
    switch (item.kind) {
      case 'gate':
        drawGateItem(ctx, item, model, cam, bendProfile);
        break;
      case 'barrel':
        drawBarrelItem(ctx, item, model, cam, bendProfile, sprites);
        break;
      case 'prop':
        drawPropItem(ctx, item, model, cam, bendProfile, sprites);
        break;
      case 'ghost':
        drawGhostItem(ctx, item, model, cam, bendProfile, sprites);
        break;
      case 'finish':
        drawFinishItem(ctx, item, model, cam, bendProfile);
        break;
    }
  }
}

export function trackPointOnScreen(
  session: RaceSession,
  s: number,
  lat: number,
): { x: number; y: number; scale: number; dz: number } | null {
  const cam = createCamera(session.player.s, session.player.lat, session.track);
  const bend = buildBendProfile(cam.s, session.track);
  const p = project(cam, session.track, bend, s, lat);
  return p ? { x: p.x, y: p.y, scale: p.scale, dz: p.dz } : null;
}
