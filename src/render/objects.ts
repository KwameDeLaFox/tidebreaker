import { PALETTE as P, hash2 } from '../art/palette';
import { rect, type Ctx } from '../art/pixel';
import { getRuinAssets, type RuinAsset, type RuinAssetId } from '../art/ruinScenes';
import type { Sprites } from '../art/sprites';
import type { Track } from '../game/track';
import { drawTemple } from './architecture';
import { drawGhostBoat } from './boat';
import { crestClipY, crestMinR, type RenderView } from './depth';
import {
  TEMPLE_CENTER_S,
  TEMPLE_HALF_LEN,
  TERRACE_SLICE_S,
  bankWallLatAt,
  inPilotBankZone,
  terrainHeightAt,
} from './depthConfig';
import type { RenderModel } from './model';
import {
  BOAT_DZ,
  CAM_HEIGHT,
  FAR_DIST,
  buildBendProfile,
  createCamera,
  project,
  solveRowGeometry,
  type Camera,
} from './projection';
import { getSceneryPlan } from './sceneryPlan';
import { drawGalleryFrame, galleryFrameItems } from './gallery';
import { drawSpanWorld } from './spans';
import { drawWaterfall } from './waterfall';
import {
  LIP_PROPS,
  OVERHEAD_SPANS,
  WATERFALLS,
  WALL_PROPS,
  WATERLINE_PROPS,
  propLat,
  type PropSpec,
} from './sceneryBeats';
import type { OverheadSpanSpec } from './sceneryBeats';
import {
  bankSliceItems,
  drawBankSlice,
  drawTerraceSlice,
  terraceSliceItems,
} from './terrain';
import { shoreLat } from './water';

const GATE_EXTRA = 0.1;
const FINISH_SPAN = 0.58;
const FINISH_EXTRA = 0.14;
const GHOST_MIN_DZ = 5.2;

type DrawItem =
  | { kind: 'card'; s: number; lat: number; flip: boolean; asset: RuinAssetId; baseHeight: number; scale?: number }
  | { kind: 'barrel'; s: number; lat: number; index: number }
  | { kind: 'gate'; s: number; lat: number; index: number; span: number }
  | { kind: 'ghost'; s: number; lat: number }
  | { kind: 'finish'; s: number; lat: number }
  | { kind: 'terrace'; s: number; s0: number; s1: number }
  | { kind: 'bank'; s: number; s0: number; s1: number; side: -1 | 1 }
  | { kind: 'span'; s: number; spec: OverheadSpanSpec }
  | { kind: 'galleryFrame'; s: number; frameS: number }
  | { kind: 'waterfall'; s: number; index: number }
  | { kind: 'temple'; s: number };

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
  view: RenderView,
  cx: number,
  baseY: number,
  outerR: number,
  innerR: number,
  time: number,
  seed: number,
  flash: number,
  finish: boolean,
): void {
  if (baseY < -outerR || cx + outerR < 0 || cx - outerR > view.width) return;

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
  const y1 = Math.min(view.height - 1, Math.floor(baseY + 0.5));

  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const q = dy / Math.max(1, outerR);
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
    if (q < -0.78) {
      drawBand(
        ctx,
        cx,
        y,
        dy,
        bodyOuter - hl,
        Math.max(bodyInner + 1, bodyOuter - hl * 2.8),
        P.gateWhite,
        P.gateHighlight,
      );
    }
  }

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
    for (const side of [-1, 1]) {
      const pennantX = side < 0 ? bx - 6 : bx + bw + 3;
      rect(ctx, pennantX, by + 2, 3, Math.max(3, bh - 3), P.awningRed);
      rect(ctx, pennantX, by + 2, 3, 1, P.awningRedLight);
    }
  }

  // Gold reflection broken up by ripples.
  if (baseY > view.horizonY && outerR > 6) {
    const rows = Math.min(18, Math.max(3, Math.floor(outerR * 0.2)));
    for (let j = 0; j < rows; j++) {
      const y = Math.round(baseY) + 2 + j;
      if (y >= view.height) break;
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
  view: RenderView,
  cam: Camera,
  track: Track,
  bendProfile: Float32Array,
): void {
  const dist = track.length - cam.s;
  if (dist < 0.6 || dist > FAR_DIST) return;
  const yFar = view.horizonY + (CAM_HEIGHT * view.focal) / Math.max(0.5, dist);
  const nearDist = Math.max(0.5, dist - 5.0);
  const yNear = view.horizonY + (CAM_HEIGHT * view.focal) / nearDist;
  const y0 = Math.max(view.waterTop, Math.floor(yFar));
  const y1 = Math.min(view.height - 1, Math.floor(yNear));
  for (let y = y0; y <= y1; y++) {
    const row = solveRowGeometry(view, cam, track, bendProfile, y);
    if (!row) continue;
    if (row.s < track.length - 5.1 || row.s > track.length) continue;
    const wl = row.centerX - row.halfWidth * row.scale;
    const wr = row.centerX + row.halfWidth * row.scale;
    const xa = Math.max(0, Math.ceil(wl));
    const xb = Math.min(view.width - 1, Math.floor(wr));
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
  view: RenderView,
  item: Extract<DrawItem, { kind: 'gate' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
): void {
  const track = model.session.track;
  const gate = track.gates[item.index];
  const p = project(view, cam, track, bendProfile, gate.s, gate.lat);
  if (!p || p.dz < 1.6) return;
  const halfW = track.halfWidthAt(gate.s);
  const outerR = (gate.span + GATE_EXTRA) * halfW * p.scale;
  const innerR = gate.span * halfW * p.scale;
  let flash = 0;
  if (model.passedGateIndex === gate.index && model.gateFlash > 0) flash = model.gateFlash;
  drawArch(ctx, view, p.x, p.y, outerR, innerR, model.visualTime, gate.index + 1, flash, false);
}

function drawFinishItem(
  ctx: Ctx,
  view: RenderView,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
): void {
  const track = model.session.track;
  const p = project(view, cam, track, bendProfile, track.length, 0);
  if (!p || p.dz < 0.7) return;
  const halfW = track.halfWidthAt(track.length);
  const outerR = (FINISH_SPAN + FINISH_EXTRA) * halfW * p.scale;
  const innerR = FINISH_SPAN * halfW * p.scale;
  drawArch(ctx, view, p.x, p.y, outerR, innerR, model.visualTime, 77, 0, true);
}

function drawBarrelItem(
  ctx: Ctx,
  view: RenderView,
  item: Extract<DrawItem, { kind: 'barrel' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  sprites: Sprites,
): void {
  const track = model.session.track;
  const barrel = track.barrels[item.index];
  const p = project(view, cam, track, bendProfile, barrel.s, barrel.lat);
  if (!p || p.dz < 1.15) return;
  const width = 1.55 * p.scale;
  const height = width * (sprites.barrel.h / sprites.barrel.w);
  const bob = Math.sin(model.visualTime * 3.1 + item.index * 1.7) * 0.12 * p.scale;
  const baseY = Math.round(p.y + width * 0.14 + bob);
  if (p.x + width < 0 || p.x - width > view.width) return;

  if (width < 3) {
    const x = Math.round(p.x);
    rect(ctx, x - 1, Math.round(p.y) - 3, 2, 3, P.barrelRed);
    rect(ctx, x - 1, Math.round(p.y) - 3, 1, 1, P.barrelHi);
    return;
  }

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

function drawCardItem(
  ctx: Ctx,
  view: RenderView,
  item: Extract<DrawItem, { kind: 'card' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  asset: RuinAsset,
): void {
  const p = project(view, cam, model.session.track, bendProfile, item.s, item.lat, item.baseHeight);
  if (!p) return;
  const width = asset.worldWidth * (item.scale ?? 1) * p.scale;
  if (width < 3) return;
  const height = width * (asset.h / asset.w);
  const baseY = Math.round(p.y + Math.min(10, width * 0.025));
  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));
  const left = Math.round(p.x - w / 2);
  if (left + w < -20 || left > view.width + 20) return;
  if (baseY - h > view.height + 10) return;
  if (item.flip) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(p.x), 0);
    ctx.scale(-1, 1);
    ctx.drawImage(asset.canvas, 0, 0, asset.w, asset.h, -Math.round(w / 2), baseY - h, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(asset.canvas, 0, 0, asset.w, asset.h, left, baseY - h, w, h);
  }
}

function drawGhostItem(
  ctx: Ctx,
  view: RenderView,
  item: Extract<DrawItem, { kind: 'ghost' }>,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  sprites: Sprites,
): void {
  const p = project(view, cam, model.session.track, bendProfile, item.s, item.lat);
  if (!p || p.dz < GHOST_MIN_DZ || p.dz > 150) return;
  const scaleRatio = BOAT_DZ / p.dz;
  drawGhostBoat(ctx, sprites, p.x, p.y + 2 * scaleRatio, scaleRatio, model.visualTime, 3.1);
}

export function drawObjects(
  ctx: Ctx,
  view: RenderView,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
  sprites: Sprites,
): void {
  const { session } = model;
  const { track } = session;
  const camS = cam.s;
  const items: DrawItem[] = [];
  const assets = getRuinAssets();

  for (const card of getSceneryPlan()) {
    if (card.s <= camS + 0.8 || card.s > camS + FAR_DIST) continue;
    // Keep the projected temple footprint clear of flat cards.
    if (
      view.depth &&
      card.lat < 0 &&
      Math.abs(card.s - TEMPLE_CENTER_S) <= TEMPLE_HALF_LEN + 5 &&
      Math.abs(card.lat) <= 2.5
    ) {
      continue;
    }
    let lift = card.baseHeight ?? 0;
    const cardSide: -1 | 1 = card.lat < 0 ? -1 : 1;
    if (
      view.depth &&
      inPilotBankZone(card.s) &&
      Math.abs(card.lat) >= bankWallLatAt(card.s, cardSide) - 0.02
    ) {
      lift += terrainHeightAt(card.s, cardSide);
    }
    items.push({
      kind: 'card',
      s: card.s,
      lat: card.lat,
      flip: card.flip,
      asset: card.kind,
      baseHeight: lift,
    });
  }

  // Small shoreline details line both water edges continuously.
  const edgeStep = 4.2;
  const edgeStart = Math.floor((camS + 0.5) / edgeStep);
  const edgeEnd = Math.ceil((camS + FAR_DIST) / edgeStep);
  for (let n = edgeStart; n <= edgeEnd; n++) {
    const s = n * edgeStep + 0.7;
    if (s <= camS + 1.2 || s > camS + FAR_DIST) continue;
    for (const side of [-1, 1] as const) {
      if (hash2(n * 13 + (side > 0 ? 7 : 3), 29) > 0.9) continue;
      const pick = hash2(n * 7 + (side > 0 ? 5 : 11), 17);
      let kind: RuinAssetId;
      if (pick < 0.22) kind = 'edgeRock';
      else if (pick < 0.47) kind = 'edgeFern';
      else if (pick < 0.64) kind = 'edgeBush';
      else if (pick < 0.83) kind = 'edgeGrass';
      else if (pick < 0.92) kind = 'edgePalm';
      else kind = 'edgeLog';
      const shore = shoreLat(s, side);
      const rLat = hash2(n * 5 + (side > 0 ? 3 : 9), 41);
      const onWallBank = view.depth && inPilotBankZone(s);
      let latAbs: number;
      if (onWallBank) {
        const wallLat = bankWallLatAt(s, side);
        const shelf = wallLat - shore;
        if (shelf < 0.02) continue;
        const baseOff = Math.min(0.02, shelf * 0.4);
        latAbs = shore + baseOff + rLat * Math.max(0.01, shelf - baseOff - 0.015);
      } else {
        latAbs = shore + 0.07 + rLat * 0.19;
      }
      items.push({
        kind: 'card',
        s,
        lat: side * latAbs,
        flip: hash2(n * 3 + (side > 0 ? 1 : 2), 53) > 0.5,
        asset: kind,
        baseHeight: 0,
      });
    }
  }

  // Projected depth-pilot geometry (bank terrain, terrace wall, temple, and bridge).
  if (view.depth) {
    for (const sl of bankSliceItems(camS, FAR_DIST)) {
      items.push({ kind: 'bank', s: sl.s, s0: sl.s0, s1: sl.s1, side: sl.side });
    }
    for (const slice of terraceSliceItems(camS, TERRACE_SLICE_S)) {
      items.push({ kind: 'terrace', s: slice.s, s0: slice.s0, s1: slice.s1 });
    }
    for (const spec of OVERHEAD_SPANS) {
      const s0 = spec.centerS - spec.halfLen;
      const s1 = spec.centerS + spec.halfLen;
      if (s1 > camS + 0.9 && s0 < camS + FAR_DIST) {
        items.push({ kind: 'span', s: s1, spec });
      }
    }
    for (const frame of galleryFrameItems(camS, FAR_DIST)) {
      items.push({ kind: 'galleryFrame', s: frame.s, frameS: frame.frameS });
    }
    for (let i = 0; i < WATERFALLS.length; i++) {
      const wf = WATERFALLS[i];
      if (wf.s > camS + 0.9 && wf.s <= camS + FAR_DIST) {
        items.push({ kind: 'waterfall', s: wf.s, index: i });
      }
    }
    const pushProp = (spec: PropSpec): void => {
      if (spec.s <= camS + 0.8 || spec.s > camS + FAR_DIST) return;
      const asset = assets[spec.kind];
      const scale = spec.scale;
      const worldH = asset.worldWidth * (asset.h / asset.w) * scale;
      const H = terrainHeightAt(spec.s, spec.side);
      let baseHeight: number;
      if (spec.anchor === 'waterline') {
        baseHeight = 0;
      } else if (spec.anchor === 'lip') {
        baseHeight = Math.max(0.1, H - 0.25);
      } else if (spec.anchor === 'top') {
        baseHeight = H + 0.1 - worldH;
      } else {
        if (H < worldH + 0.4) return;
        baseHeight = Math.max(0.25, Math.min(H * spec.frac, H - worldH + 0.2));
      }
      items.push({
        kind: 'card',
        s: spec.s,
        lat: propLat(spec),
        flip: spec.flip,
        asset: spec.kind,
        baseHeight,
        scale,
      });
    };
    for (const spec of WALL_PROPS) pushProp(spec);
    for (const spec of LIP_PROPS) pushProp(spec);
    for (const spec of WATERLINE_PROPS) pushProp(spec);
    const tS0 = TEMPLE_CENTER_S - TEMPLE_HALF_LEN;
    const tS1 = TEMPLE_CENTER_S + TEMPLE_HALF_LEN;
    if (tS1 > camS + 1.0 && tS0 < camS + FAR_DIST) {
      items.push({ kind: 'temple', s: tS1 });
    }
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
  drawFinishLine(ctx, view, cam, track, bendProfile);

  for (const item of items) {
    const baseHeight =
      item.kind === 'temple' ? 2.2 : item.kind === 'card' ? item.baseHeight : 0;
    const drawItem = (): void => {
      switch (item.kind) {
        case 'gate':
          drawGateItem(ctx, view, item, model, cam, bendProfile);
          break;
        case 'barrel':
          drawBarrelItem(ctx, view, item, model, cam, bendProfile, sprites);
          break;
        case 'card':
          drawCardItem(ctx, view, item, model, cam, bendProfile, assets[item.asset]);
          break;
        case 'ghost':
          drawGhostItem(ctx, view, item, model, cam, bendProfile, sprites);
          break;
        case 'finish':
          drawFinishItem(ctx, view, model, cam, bendProfile);
          break;
        case 'terrace':
          drawTerraceSlice(ctx, view, cam, track, bendProfile, item.s0, item.s1);
          break;
        case 'bank':
          drawBankSlice(
            ctx,
            view,
            cam,
            track,
            bendProfile,
            item.s0,
            item.s1,
            item.side,
            model.visualTime,
          );
          break;
        case 'span':
          drawSpanWorld(ctx, view, cam, track, bendProfile, item.spec);
          break;
        case 'galleryFrame':
          drawGalleryFrame(ctx, view, cam, track, bendProfile, item.frameS);
          break;
        case 'waterfall':
          drawWaterfall(ctx, view, cam, track, bendProfile, WATERFALLS[item.index], model.visualTime);
          break;
        case 'temple':
          drawTemple(ctx, view, cam, track, bendProfile);
          break;
      }
    };

    if (!view.depth) {
      drawItem();
      continue;
    }
    // Crest occlusion: clip the lower part of anything whose base sits behind
    // the visible crest line.
    const p = project(view, cam, track, bendProfile, item.s, 0, baseHeight);
    if (p) {
      const rBase = (p.y - view.horizonY) / view.focal;
      const minR = crestMinR(view.crest, p.dz);
      if (rBase > minR + 0.0004) {
        const clipY = Math.ceil(crestClipY(view, p.dz));
        if (clipY <= 0) continue;
        if (clipY < view.height) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(-4, -4, view.width + 8, clipY + 4);
          ctx.clip();
          drawItem();
          ctx.restore();
          continue;
        }
      }
    }
    drawItem();
  }
}

/** Foreground leaf clusters at the lower corners. Drawn before the HUD. */
export function drawForeground(ctx: Ctx, view: RenderView, model: RenderModel): void {
  const fronds = getRuinAssets().foreground.canvas;
  const t = model.visualTime;
  const swayL = Math.round(Math.sin(t * 1.15) * 2);
  const swayR = Math.round(Math.sin(t * 1.35 + 1.4) * 2);
  const y = view.height - fronds.height + 6 + Math.round(Math.sin(t * 0.9) * 1);
  ctx.imageSmoothingEnabled = false;
  // Left corner
  ctx.drawImage(fronds, -8 + swayL, y);
  // Right corner (mirrored)
  ctx.save();
  ctx.translate(view.width + 8 - swayR, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(fronds, 0, y);
  ctx.restore();
}

/** Screen position of a track point, used by effect spawners in main. */
export function trackPointOnScreen(
  view: RenderView,
  session: RenderModel['session'],
  s: number,
  lat: number,
): { x: number; y: number; scale: number; dz: number } | null {
  const cam = createCamera(session.player.s, session.player.lat, session.track);
  const bend = buildBendProfile(cam.s, session.track);
  const p = project(view, cam, session.track, bend, s, lat);
  return p ? { x: p.x, y: p.y, scale: p.scale, dz: p.dz } : null;
}
