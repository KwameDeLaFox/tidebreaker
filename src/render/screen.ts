import { BASE_H, BASE_W, createViewport, type Viewport } from './viewport';

function get2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export interface ScreenMetrics {
  logicalW: number;
  logicalH: number;
  deviceW: number;
  deviceH: number;
  pixelScale: number;
  dpr: number;
}

export class Screen {
  readonly scene: HTMLCanvasElement;
  private sceneCtx: CanvasRenderingContext2D;
  private readonly display: HTMLCanvasElement;
  private displayCtx: CanvasRenderingContext2D;
  private metric: ScreenMetrics = {
    logicalW: BASE_W,
    logicalH: BASE_H,
    deviceW: BASE_W,
    deviceH: BASE_H,
    pixelScale: 1,
    dpr: 1,
  };
  viewport: Viewport = createViewport(BASE_W, BASE_H);

  constructor(display: HTMLCanvasElement) {
    this.display = display;

    this.scene = document.createElement('canvas');
    this.scene.width = BASE_W;
    this.scene.height = BASE_H;
    this.sceneCtx = get2d(this.scene);

    this.displayCtx = get2d(display);
    this.sync(true);
  }

  get ctx(): CanvasRenderingContext2D {
    return this.sceneCtx;
  }

  get displayScale(): number {
    return this.metric.pixelScale;
  }

  get metrics(): ScreenMetrics {
    return this.metric;
  }

  /** Recompute the logical view and backing sizes when the window or DPR changes. */
  sync(force = false): boolean {
    const cssW = Math.max(1, window.innerWidth);
    const cssH = Math.max(1, window.innerHeight);
    const dpr = window.devicePixelRatio || 1;
    const deviceW = Math.max(1, Math.round(cssW * dpr));
    const deviceH = Math.max(1, Math.round(cssH * dpr));
    const pixelScale = Math.max(1, Math.floor(Math.min(deviceW / BASE_W, deviceH / BASE_H)));
    const logicalW = Math.ceil(deviceW / pixelScale);
    const logicalH = Math.ceil(deviceH / pixelScale);
    const prev = this.metric;

    if (
      !force &&
      prev.deviceW === deviceW &&
      prev.deviceH === deviceH &&
      prev.pixelScale === pixelScale &&
      prev.logicalW === logicalW &&
      prev.logicalH === logicalH
    ) {
      return false;
    }

    this.metric = { logicalW, logicalH, deviceW, deviceH, pixelScale, dpr };
    this.viewport = createViewport(logicalW, logicalH);

    if (this.scene.width !== logicalW || this.scene.height !== logicalH) {
      this.scene.width = logicalW;
      this.scene.height = logicalH;
      this.sceneCtx = get2d(this.scene);
    }

    if (this.display.width !== deviceW || this.display.height !== deviceH) {
      this.display.width = deviceW;
      this.display.height = deviceH;
      this.displayCtx = get2d(this.display);
    }

    return true;
  }

  present(): void {
    const { logicalW, logicalH, pixelScale, deviceW, deviceH } = this.metric;
    this.displayCtx.imageSmoothingEnabled = false;
    this.displayCtx.drawImage(
      this.scene,
      0,
      0,
      logicalW,
      logicalH,
      0,
      0,
      logicalW * pixelScale,
      logicalH * pixelScale,
    );
    // The canvas backing size matches the device viewport. Less than one pixel
    // block (scale - 1 px at most) can remain past the drawn edge; fill it dark.
    const drawnW = Math.min(deviceW, logicalW * pixelScale);
    const drawnH = Math.min(deviceH, logicalH * pixelScale);
    if (drawnW < deviceW) this.displayCtx.fillRect(drawnW, 0, deviceW - drawnW, deviceH);
    if (drawnH < deviceH) this.displayCtx.fillRect(0, drawnH, deviceW, deviceH - drawnH);
  }
}

export { BASE_W, BASE_H };
