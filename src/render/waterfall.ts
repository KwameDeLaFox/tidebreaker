import { PALETTE as P, hash2 } from '../art/palette';
import { px, rect, type Ctx } from '../art/pixel';
import { bankWallLatAt } from './depthConfig';
import type { RenderView } from './depth';
import { project, type Camera } from './projection';
import type { WaterfallSpec } from './sceneryBeats';
import type { Track } from '../game/track';

/**
 * Draws a world-anchored waterfall: a stone lip and dark outlet at the top,
 * an animated falling curtain, a foam ring on the water, and rising mist.
 */
export function drawWaterfall(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  spec: WaterfallSpec,
  time: number,
): void {
  if (!view.depth) return;
  if (spec.s <= cam.s + 0.9) return;
  const lat = spec.lat ?? spec.side * (bankWallLatAt(spec.s, spec.side) - 0.015);
  const pBase = project(view, cam, track, bend, spec.s, lat, 0);
  const pTop = project(view, cam, track, bend, spec.s, lat, spec.topH);
  if (!pBase || !pTop) return;
  const scale = pBase.scale;
  const cx = pBase.x;
  const widthPx = Math.max(3, Math.round(spec.widthM * scale));
  if (cx + widthPx < -10 || cx - widthPx > view.width + 10) return;
  const topY = Math.round(pTop.y);
  const baseY = Math.round(pBase.y);
  if (baseY <= topY) return;
  const x0 = Math.round(cx - widthPx / 2);
  const x1 = x0 + widthPx;
  const hpx = Math.max(1, Math.min(baseY - topY, Math.round(scale * 3)));

  // Stone lip and dark outlet at the top of the fall.
  rect(ctx, x0 - 3, topY - 3, widthPx + 6, 3, P.ruinStoneLight);
  rect(ctx, x0 - 3, topY - 3, widthPx + 6, 1, P.ruinStoneHi);
  rect(ctx, x0 - 3, topY, 2, Math.min(hpx, 5), P.ruinStoneShade);
  rect(ctx, x1 + 1, topY, 2, Math.min(hpx, 5), P.ruinStoneShade);
  rect(ctx, x0, topY, widthPx, Math.min(hpx, 3), '#101b1a');

  const runH = Math.max(3, Math.min(8, Math.round(scale * 0.45)));
  for (let x = x0; x <= x1; x++) {
    const f = (x - x0) / Math.max(1, x1 - x0);
    const edge = Math.sin(f * Math.PI);
    const colSeed = x - x0 + Math.round(spec.seed * 53);
    const colW = edge > 0.36 ? 2 : 1;
    for (let y = topY; y < baseY; y += runH) {
      const yMid = y + runH * 0.5;
      const t = (yMid - topY) / Math.max(1, baseY - topY);
      const wave = Math.round(
        Math.sin(yMid * 0.19 + time * 4.2 + colSeed * 0.7) * (0.5 + t * 1.9) +
          Math.sin(yMid * 0.07 - time * 2.1 + spec.seed) * t * 1.4,
      );
      const sx = x + wave;
      const flow = Math.floor((yMid - time * 95 + colSeed * 7) / 6);
      const h = hash2(colSeed, flow);
      if (edge < 0.24 && h > 0.42) continue;
      let color: string = P.ruinWaterfallShade;
      if (edge > 0.22) {
        if (h > 0.4) color = P.ruinWaterfallMid;
        if (h > 0.64) color = P.ruinWaterfall;
        if (h > 0.86) color = P.ruinWaterFoam;
      }
      const hh = Math.min(runH + 1, baseY - y);
      if (sx < view.width && sx + colW > 0 && y + hh > 0 && y < view.height) {
        rect(ctx, sx, y, colW, hh, color);
      }
    }
  }

  // Foam ring and churned water at the base.
  const foamHalf = Math.round(widthPx * 0.76 + 3);
  for (let j = 0; j < 4; j++) {
    const yy = baseY + j;
    if (yy >= view.height) break;
    const half = Math.round(foamHalf * (1 - j * 0.16) + j * 2);
    const xa = Math.max(0, Math.round(cx - half));
    const xb = Math.min(view.width - 1, Math.round(cx + half));
    if (xb < xa) continue;
    rect(ctx, xa, yy, xb - xa + 1, 1, j === 0 ? P.ruinWaterFoam : j === 1 ? P.ruinWaterFoamShade : P.ruinWaterShadow);
    for (let x = xa; x <= xb; x += 2) {
      const g = hash2(Math.floor(x / 4) + j * 13, spec.seed + Math.floor(time * 6));
      if (g > 0.64) {
        rect(ctx, x, yy, 2, 1, j === 0 ? P.ruinWaterFoamShade : P.ruinWaterFoam);
      }
    }
  }

  // Rising mist flecks and wide spray at the base.
  const mistCount = Math.max(4, Math.min(12, Math.round(widthPx * 0.16)));
  for (let k = 0; k < mistCount; k++) {
    const r1 = hash2(k + spec.seed * 3, Math.floor(time * 7));
    const r2 = hash2(k + spec.seed * 5, Math.floor(time * 5) + 11);
    const mx = Math.round(cx + (r1 - 0.5) * (widthPx * 1.5 + 8));
    const my = baseY - Math.round(r2 * Math.min(18, 4 + scale * 0.7)) - 1;
    if (mx >= 0 && mx < view.width && my >= 0 && my < view.height) {
      px(ctx, mx, my, r2 > 0.5 ? P.sprayWhite : P.sprayLight);
      if (k % 3 === 0) px(ctx, mx + 1, my - 1, P.sprayMid);
    }
  }
}
