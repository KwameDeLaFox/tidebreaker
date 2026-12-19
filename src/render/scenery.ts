import {
  CANOPY_H,
  CLOUD_TILE_H,
  MOUNTAIN_FAR_H,
  MOUNTAIN_NEAR_H,
  getRuinBackdrop,
  getRuinSky,
} from '../art/backdrop';
import { mod, px, type Ctx } from '../art/pixel';
import { getRuinAssets } from '../art/ruinScenes';
import { FOREGROUND_OVERHANGS } from './sceneryBeats';
import { project, type Camera } from './projection';
import type { RenderView } from './depth';
import type { RenderModel } from './model';
import type { Viewport } from './viewport';

function drawTiledX(ctx: Ctx, img: HTMLCanvasElement, offset: number, y: number, width: number): void {
  const tileW = img.width;
  const start = -mod(offset, tileW);
  for (let x = start; x < width; x += tileW) {
    ctx.drawImage(img, Math.round(x), Math.round(y));
  }
}

function drawBirds(ctx: Ctx, view: Viewport, time: number): void {
  for (let i = 0; i < 4; i++) {
    const speed = 5 + i * 1.4;
    const x = mod(time * speed + i * 173, view.width + 60) - 30;
    const baseY = Math.round(view.horizonY * (0.22 + i * 0.09)) + Math.round(Math.sin(time * 0.5 + i) * 5);
    const flap = Math.sin(time * 5.5 + i * 1.7) > 0 ? 1 : 0;
    const c = i % 2 === 0 ? '#3f6879' : '#5f8592';
    // Tiny pixel birds
    px(ctx, x - 2, baseY - flap, c);
    px(ctx, x - 1, baseY, c);
    px(ctx, x, baseY + 1, c);
    px(ctx, x + 1, baseY, c);
    px(ctx, x + 2, baseY - flap, c);
    if (i === 0) {
      px(ctx, x - 1, baseY - 1, '#8fb2bc');
      px(ctx, x + 1, baseY - 1, '#8fb2bc');
    }
  }
}

export function drawBackdrop(ctx: Ctx, view: RenderView, model: RenderModel): void {
  const backdrop = getRuinBackdrop();
  const track = model.session.track;
  const s = model.session.player.s;
  const progress = s / track.length;
  const curve = track.curveAt(Math.min(track.length, s + 50));
  const curveShift = -curve * 70;

  // Sky anchored to the view edges so any window shape stays covered.
  const sky = getRuinSky(view.width, view.baseHorizonY);
  ctx.drawImage(sky, 0, 0);

  // Drifting cloud strip.
  const cloudY = view.horizonY - CLOUD_TILE_H + 10;
  const cloudOffset = progress * 560 + model.visualTime * 2.8;
  drawTiledX(ctx, backdrop.clouds, cloudOffset, cloudY, view.width);

  drawBirds(ctx, view, model.visualTime);

  // Mountain ridges in pale haze.
  const farY = view.horizonY + 8 - MOUNTAIN_FAR_H;
  drawTiledX(
    ctx,
    backdrop.mountainFar,
    progress * 900 + curveShift * 0.35,
    farY,
    view.width,
  );
  // Near ridge in deeper green.
  const nearY = view.horizonY + 8 - MOUNTAIN_NEAR_H;
  drawTiledX(
    ctx,
    backdrop.mountainNear,
    progress * 1300 + curveShift * 0.65,
    nearY,
    view.width,
  );
  // Dense jungle tree line with palms and distant temple tops.
  const canopyY = view.horizonY + 10 - CANOPY_H;
  drawTiledX(
    ctx,
    backdrop.canopy,
    progress * 1900 + curveShift,
    canopyY,
    view.width,
  );

}


/** World-anchored canopy boughs that sweep over the boat from the top corners. */
export function drawOverhangs(
  ctx: Ctx,
  view: RenderView,
  model: RenderModel,
  cam: Camera,
  bend: Float32Array,
): void {
  if (!view.depth) return;
  const asset = getRuinAssets().hangingCanopy;
  const playerS = model.session.player.s;
  for (const spec of FOREGROUND_OVERHANGS) {
    const dz = spec.s - playerS;
    if (dz < 1.4 || dz > 82) continue;
    const p = project(view, cam, model.session.track, bend, spec.s, spec.side * 0.84, 7.4);
    if (!p) continue;
    const width = spec.width * p.scale;
    if (width < 10) continue;
    const height = width * (asset.h / asset.w);
    const x = Math.round(p.x - width * 0.5);
    const y = Math.round(p.y - height * 0.08);
    if (x + width < -20 || x > view.width + 20) continue;
    if (spec.side < 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(p.x), 0);
      ctx.scale(-1, 1);
      ctx.drawImage(asset.canvas, 0, 0, asset.w, asset.h, -Math.round(width * 0.5), y, Math.round(width), Math.round(height));
      ctx.restore();
    } else {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(asset.canvas, 0, 0, asset.w, asset.h, x, y, Math.round(width), Math.round(height));
    }
  }
}
