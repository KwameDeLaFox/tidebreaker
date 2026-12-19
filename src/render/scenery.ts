import { FAR_TILE_W, MID_TILE_W, getBackdrop } from '../art/backdrop';
import { mod, type Ctx } from '../art/pixel';
import type { RenderModel } from './model';

export function drawBackdrop(ctx: Ctx, model: RenderModel): void {
  const backdrop = getBackdrop();
  const track = model.session.track;
  const s = model.session.player.s;
  const progress = s / track.length;
  const curve = track.curveAt(Math.min(track.length, s + 45));
  const curveShift = -curve * 44;

  ctx.drawImage(backdrop.sky, 0, 0);

  const cloudOffset = Math.round(mod(progress * 220 + model.visualTime * 2.4, 480));
  ctx.drawImage(backdrop.clouds, -cloudOffset, 0);
  ctx.drawImage(backdrop.clouds, 480 - cloudOffset, 0);

  const farOffset = Math.round(mod(progress * 1300 + curveShift * 0.45, FAR_TILE_W));
  ctx.drawImage(backdrop.far, -farOffset, 0);
  ctx.drawImage(backdrop.far, FAR_TILE_W - farOffset, 0);

  const midOffset = Math.round(mod(progress * 2400 + curveShift, MID_TILE_W));
  ctx.drawImage(backdrop.mid, -midOffset, 0);
  ctx.drawImage(backdrop.mid, MID_TILE_W - midOffset, 0);
}
