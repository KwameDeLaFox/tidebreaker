import { PALETTE as P } from '../art/palette';
import { pixelDisc, pixelRing, rect, type Ctx } from '../art/pixel';

type Shape = 'square' | 'streak' | 'flash' | 'ring' | 'confetti';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  color2?: string;
  gravity: number;
  drag: number;
  shape: Shape;
  spin?: number;
}

export class Effects {
  private particles: Particle[] = [];
  private rngState = 1234567;

  private rand(): number {
    this.rngState = (Math.imul(this.rngState, 1664525) + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  clear(): void {
    this.particles = [];
  }

  get count(): number {
    return this.particles.length;
  }

  private add(p: Particle): void {
    if (this.particles.length > 420) this.particles.shift();
    this.particles.push(p);
  }

  spawnBoost(x: number, y: number): void {
    const colors = [P.gateHighlight, P.gateLight, P.hudYellow, P.hudWhite, P.hudCyan];
    for (let i = 0; i < 34; i++) {
      const angle = -Math.PI * 0.1 - this.rand() * Math.PI * 0.8;
      const speed = 60 + this.rand() * 170;
      this.add({
        x: x + (this.rand() - 0.5) * 140,
        y: y + (this.rand() - 0.5) * 22,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.32 + this.rand() * 0.5,
        maxLife: 0.82,
        size: this.rand() > 0.5 ? 3 : 2,
        color: colors[Math.floor(this.rand() * colors.length)],
        gravity: 160,
        drag: 1.2,
        shape: this.rand() > 0.55 ? 'streak' : 'square',
      });
    }
  }

  spawnMiss(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      const angle = -Math.PI * 0.5 + (this.rand() - 0.5) * Math.PI * 1.2;
      const speed = 30 + this.rand() * 70;
      this.add({
        x: x + (this.rand() - 0.5) * 40,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.3 + this.rand() * 0.3,
        maxLife: 0.6,
        size: 2,
        color: this.rand() > 0.5 ? P.hudRed : P.barrelLight,
        gravity: 150,
        drag: 1.5,
        shape: 'square',
      });
    }
  }

  spawnExplosion(x: number, y: number, scale: number): void {
    const s = Math.max(0.55, Math.min(1.7, scale));
    const fireColors = [P.flameCore, P.flameInner, P.flameMid, P.flameOuter, P.hazard];
    // Flash goes behind the fire, smoke, and debris pixels.
    this.add({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.14,
      maxLife: 0.14,
      size: 20 * s,
      color: P.flameMid,
      color2: P.flameCore,
      gravity: 0,
      drag: 0,
      shape: 'flash',
    });
    const count = 30;
    for (let i = 0; i < count; i++) {
      const angle = this.rand() * Math.PI * 2;
      const speed = (30 + this.rand() * 130) * s;
      this.add({
        x: x + (this.rand() - 0.5) * 14 * s,
        y: y + (this.rand() - 0.5) * 12 * s,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 45 * s,
        life: 0.28 + this.rand() * 0.38,
        maxLife: 0.66,
        size: Math.round((2 + this.rand() * 4) * s),
        color: fireColors[Math.floor(this.rand() * fireColors.length)],
        gravity: 90,
        drag: 1.8,
        shape: 'square',
      });
    }
    for (let i = 0; i < 10; i++) {
      const angle = this.rand() * Math.PI * 2;
      const speed = (8 + this.rand() * 34) * s;
      this.add({
        x: x + (this.rand() - 0.5) * 12 * s,
        y: y - this.rand() * 8 * s,
        vx: Math.cos(angle) * speed,
        vy: -18 * s - this.rand() * 26 * s,
        life: 0.6 + this.rand() * 0.5,
        maxLife: 1.1,
        size: Math.round((4 + this.rand() * 4) * s),
        color: this.rand() > 0.5 ? '#6f6f6a' : '#8a8b82',
        color2: '#4d5453',
        gravity: -14,
        drag: 1.2,
        shape: 'square',
      });
    }
    for (let i = 0; i < 16; i++) {
      const angle = -Math.PI * 0.5 + (this.rand() - 0.5) * Math.PI * 1.5;
      const speed = (80 + this.rand() * 170) * s;
      this.add({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: 0.45 + this.rand() * 0.45,
        maxLife: 0.9,
        size: 2 + Math.floor(this.rand() * 2),
        color: this.rand() > 0.35 ? P.barrelRed : P.barrelHi,
        gravity: 320,
        drag: 0.4,
        shape: 'square',
      });
    }
  }

  spawnBank(x: number, y: number, direction: number): void {
    for (let i = 0; i < 16; i++) {
      this.add({
        x: x + direction * (4 + this.rand() * 14),
        y: y + (this.rand() - 0.5) * 12,
        vx: direction * (30 + this.rand() * 90),
        vy: -(40 + this.rand() * 110),
        life: 0.3 + this.rand() * 0.35,
        maxLife: 0.65,
        size: 2 + Math.floor(this.rand() * 2),
        color: this.rand() > 0.4 ? P.sprayWhite : P.sprayMid,
        gravity: 280,
        drag: 0.8,
        shape: 'square',
      });
    }
  }

  spawnFinish(): void {
    const colors = [P.gateLight, P.gateHighlight, P.hudCyan, P.awningTealLight, P.hudWhite, P.orangeLight];
    const sources = [
      { x: 60, y: 150, dir: -0.8 },
      { x: 420, y: 150, dir: 0.8 },
      { x: 240, y: 90, dir: 0 },
    ];
    for (const src of sources) {
      for (let i = 0; i < 22; i++) {
        const angle = -Math.PI * 0.5 + src.dir * 0.5 + (this.rand() - 0.5) * 1.25;
        const speed = 80 + this.rand() * 190;
        this.add({
          x: src.x,
          y: src.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1.1 + this.rand() * 0.9,
          maxLife: 2.0,
          size: 2 + Math.floor(this.rand() * 2),
          color: colors[Math.floor(this.rand() * colors.length)],
          gravity: 210,
          drag: 0.9,
          shape: 'confetti',
          spin: this.rand() * Math.PI * 2,
        });
      }
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        if (p.shape === 'square' && p.drag > 1.2) p.vy += p.gravity * dt * 0.4;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin !== undefined) p.spin += dt * 9;
      if (p.x < -12 || p.x > 492 || p.y > 284) {
        if (p.shape === 'confetti') p.life = 0;
      }
    }
  }

  draw(ctx: Ctx): void {
    for (const p of this.particles) {
      const t = Math.max(0, Math.min(1, p.life / p.maxLife));
      if (p.shape === 'flash') {
        const radius = p.size * (0.45 + (1 - t) * 0.95);
        pixelDisc(ctx, p.x, p.y, radius, p.color);
        pixelDisc(ctx, p.x, p.y, radius * 0.52, p.color2 ?? P.flameCore);
        pixelDisc(ctx, p.x, p.y, Math.max(1, radius * 0.24), P.sprayWhite);
      } else if (p.shape === 'ring') {
        const radius = p.size * (0.45 + (1 - t) * 0.8);
        pixelRing(ctx, p.x, p.y, radius, 3, p.color);
        pixelRing(ctx, p.x, p.y, Math.max(2, radius - 5), 1, P.hudWhite);
      } else if (p.shape === 'streak') {
        const len = 2 + Math.min(8, Math.hypot(p.vx, p.vy) * 0.035);
        const nx = p.vx === 0 && p.vy === 0 ? 1 : p.vx / Math.hypot(p.vx, p.vy);
        const ny = p.vx === 0 && p.vy === 0 ? 0 : p.vy / Math.hypot(p.vx, p.vy);
        rect(ctx, p.x, p.y, 2, 2, p.color);
        rect(ctx, p.x - nx * len, p.y - ny * len, 1, 1, p.color);
        if (len > 4) rect(ctx, p.x - nx * len * 0.6, p.y - ny * len * 0.6, 1, 1, p.color);
      } else if (p.shape === 'confetti') {
        const w = 2 + Math.abs(Math.cos(p.spin ?? 0)) * 2;
        const color = p.spin !== undefined && Math.sin(p.spin * 1.4) > 0.55 ? P.hudWhite : p.color;
        rect(ctx, p.x, p.y, w, 2, color);
        rect(ctx, p.x + 1, p.y + 2, 1, 1, p.color);
      } else {
        const fade = p.color2 && t < 0.45 ? p.color2 : p.color;
        const shrink = p.color2 ? 1 : 0.55 + 0.45 * t;
        const size = Math.max(1, Math.round(p.size * shrink));
        rect(ctx, p.x - size / 2, p.y - size / 2, size, size, fade);
        if (size >= 4 && !p.color2) {
          rect(ctx, p.x - size / 2, p.y - size / 2, Math.max(1, Math.floor(size / 2)), 1, P.flameCore);
        }
      }
    }
  }
}
