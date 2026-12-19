export const VIEW_W = 480;
export const VIEW_H = 270;

export class Screen {
  readonly scene: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private readonly display: HTMLCanvasElement;
  private readonly displayCtx: CanvasRenderingContext2D;
  private scale = 1;

  constructor(display: HTMLCanvasElement) {
    this.display = display;
    const displayCtx = display.getContext('2d');
    if (!displayCtx) throw new Error('Canvas 2D is not available');
    this.displayCtx = displayCtx;

    this.scene = document.createElement('canvas');
    this.scene.width = VIEW_W;
    this.scene.height = VIEW_H;
    const ctx = this.scene.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const scale = Math.max(
      1,
      Math.floor(Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H)),
    );
    this.scale = scale;
    const w = VIEW_W * scale;
    const h = VIEW_H * scale;
    this.display.width = w;
    this.display.height = h;
    this.display.style.width = `${w}px`;
    this.display.style.height = `${h}px`;
    this.displayCtx.imageSmoothingEnabled = false;
  }

  get displayScale(): number {
    return this.scale;
  }

  present(): void {
    this.displayCtx.imageSmoothingEnabled = false;
    this.displayCtx.drawImage(this.scene, 0, 0, this.display.width, this.display.height);
  }
}
