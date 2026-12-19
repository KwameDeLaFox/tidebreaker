import { getRuinAssets, type RuinAsset } from '../art/ruinScenes';
import { rect } from '../art/pixel';
import { FONT_STYLES, drawText } from '../render/font';
import type { Screen } from '../render/screen';

/** Development-only board for inspecting each scene card at 1x and a 2x detail crop. */
export function runArtBoard(screen: Screen): void {
  const assets = Object.values(getRuinAssets()) as RuinAsset[];
  let page = 0;
  let dirty = true;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'ArrowRight' || event.code === 'Space' || event.code === 'Enter') {
      page = (page + 1) % assets.length;
      dirty = true;
    } else if (event.code === 'ArrowLeft') {
      page = (page - 1 + assets.length) % assets.length;
      dirty = true;
    }
  });

  const draw = (): void => {
    const view = screen.viewport;
    const ctx = screen.ctx;
    const W = view.width;
    const H = view.height;

    // Neutral grid
    rect(ctx, 0, 0, W, H, '#192427');
    ctx.fillStyle = '#223235';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 16) ctx.fillRect(0, y, W, 1);

    const asset = assets[page];
    drawText(ctx, 'TIDEBREAKER ART BOARD', 12, 10, FONT_STYLES.white, 2, 'left');
    drawText(
      ctx,
      `${page + 1}/${assets.length}  ${asset.id.toUpperCase()}  ${asset.w}X${asset.h}`,
      12,
      34,
      FONT_STYLES.yellow,
      1,
      'left',
    );
    drawText(ctx, 'LEFT / RIGHT: PREV NEXT', W - 12, 34, FONT_STYLES.dim, 1, 'right');

    const splitX = Math.round(W * 0.56);
    // 1x native view on the left
    const pad = 16;
    const scale1 = Math.min(1, (splitX - pad * 2) / asset.w, (H - 104) / asset.h);
    const dw1 = Math.round(asset.w * scale1);
    const dh1 = Math.round(asset.h * scale1);
    rect(ctx, pad - 2, 62, dw1 + 4, Math.ceil(H - 74), '#0d1416');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(asset.canvas, pad, 68, asset.w, asset.h, pad, 68, dw1, dh1);
    drawText(ctx, scale1 === 1 ? '1X NATIVE' : `FIT ${scale1.toFixed(2)}X`, pad, 52, FONT_STYLES.dim, 1, 'left');

    // 2x detail crop on the right
    const clipX = splitX;
    const clipW = W - splitX - 8;
    const clipY = 62;
    const clipH = H - clipY - 10;
    rect(ctx, clipX - 2, clipY - 2, clipW + 4, clipH + 4, '#0d1416');
    ctx.save();
    ctx.beginPath();
    ctx.rect(clipX, clipY, clipW, clipH);
    ctx.clip();
    const zoom = 2;
    const srcW = Math.min(asset.w, Math.floor(clipW / zoom));
    const srcH = Math.min(asset.h, Math.floor(clipH / zoom));
    ctx.drawImage(asset.canvas, 0, 0, srcW, srcH, clipX, clipY, srcW * zoom, srcH * zoom);
    ctx.restore();
    drawText(ctx, '2X DETAIL (TOP LEFT)', clipX, 52, FONT_STYLES.dim, 1, 'left');
  };

  const loop = (): void => {
    const changed = screen.sync();
    if (changed) dirty = true;
    if (dirty) {
      dirty = false;
      draw();
      screen.present();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
