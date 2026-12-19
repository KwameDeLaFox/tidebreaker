import { GameAudio } from './audio/audio';
import { PALETTE as P, hash2 } from './art/palette';
import { rect } from './art/pixel';
import { getSprites } from './art/sprites';
import { Input } from './core/input';
import { FIXED_DT, startLoop } from './core/loop';
import { loadBestTime, saveBestTime } from './core/storage';
import { GamePhase, transitionPhase } from './game/flow';
import { GHOST_TIME } from './game/constants';
import { debugJumpTo, createRace, stepRace, type RaceEvent, type RaceSession } from './game/race';
import { createTrack } from './game/track';
import { drawPlayerBoat } from './render/boat';
import { Effects } from './render/effects';
import { drawHud } from './render/hud';
import type { RenderModel } from './render/model';
import { createRenderView } from './render/depth';
import { drawForeground, drawObjects } from './render/objects';
import { BOAT_DZ, buildBendProfile, createCamera } from './render/projection';
import { drawBackdrop, drawOverhangs } from './render/scenery';
import { Screen } from './render/screen';
import { drawGalleryOverhead } from './render/gallery';
import { drawSpanOverhead } from './render/spans';
import { drawWater } from './render/water';
import { WakeTrail, drawWakeTrail } from './render/wake';

const COUNTDOWN_TIME = 2.4;
const COUNTDOWN_BEAT = 0.8;
const GATE_FLASH_DURATION = 0.85;

class Game {
  private readonly screen: Screen;
  private readonly input: Input;
  private readonly audio = new GameAudio();
  private readonly sprites = getSprites();
  private readonly effects = new Effects();
  private readonly track = createTrack();
  private session: RaceSession;
  private phase: GamePhase = 'title';
  private countdown = COUNTDOWN_TIME;
  private visualTime = 0;
  private bestTime: number | null;
  private newBest = false;
  private muted = false;
  private gateFlash = 0;
  private penaltyFlash = 0;
  private passedGateIndex: number | null = null;
  private shake = 0;
  private lastCountdownBeat = 4;
  private frozen = false;
  private depthEnabled = true;
  private readonly wake = new WakeTrail();
  private profiling = false;
  private profFrames = 0;
  private profTotals: Record<string, number> = {};

  constructor(canvas: HTMLCanvasElement) {
    this.screen = new Screen(canvas);
    this.input = new Input();
    this.session = createRace(this.track);
    this.bestTime = loadBestTime();
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(window.location.search);
      this.depthEnabled = params.get('depth') !== '0';
    }
    this.input.attach(window, () => this.audio.unlock());
  }

  start(): void {
    startLoop(
      (dt) => this.update(dt),
      () => this.render(),
    );
  }

  private resetFlags(): void {
    this.wake.reset();
    this.gateFlash = 0;
    this.penaltyFlash = 0;
    this.passedGateIndex = null;
    this.newBest = false;
    this.shake = 0;
    this.lastCountdownBeat = 4;
    this.effects.clear();
  }

  private beginCountdown(): void {
    this.session = createRace(this.track);
    this.resetFlags();
    this.countdown = COUNTDOWN_TIME;
    this.phase = 'countdown';
    this.audio.unlock();
    this.audio.uiStart();
  }

  private beginRaceNow(): void {
    this.session = createRace(this.track);
    this.resetFlags();
    this.countdown = 0;
    this.phase = 'racing';
  }

  private finishRun(): void {
    if (this.phase !== 'racing' || !this.session.finished) return;
    this.phase = transitionPhase(this.phase, 'finish');
    const time = this.session.finishTime ?? 0;
    const isNewBest = this.bestTime === null || time < this.bestTime;
    this.newBest = isNewBest;
    if (isNewBest) {
      this.bestTime = time;
      saveBestTime(time);
    }
    this.shake = Math.max(this.shake, 2.5);
    this.effects.spawnFinish();
    this.audio.finish(this.session.win === true);
  }

  private handleEvents(events: RaceEvent[]): void {
    const view = this.screen.viewport;
    for (const event of events) {
      if (event.type === 'gatePass') {
        this.gateFlash = 1;
        this.penaltyFlash = 0;
        this.passedGateIndex = event.gateIndex;
        this.audio.gate();
        this.effects.spawnBoost(view.centerX, view.height - 105);
      } else if (event.type === 'gateMiss') {
        this.gateFlash = 0;
        this.penaltyFlash = 1.15;
        this.passedGateIndex = null;
        this.audio.miss();
        this.effects.spawnMiss(view.centerX, Math.round(view.height * 0.23));
        this.shake = Math.max(this.shake, 2);
      } else if (event.type === 'barrelHit') {
        const barrel = this.session.track.barrels[event.barrelIndex];
        const halfW = this.session.track.halfWidthAt(this.session.player.s);
        const boatScale = view.focal / BOAT_DZ;
        const bx = Math.max(
          80,
          Math.min(
            view.width - 80,
            view.centerX +
              (barrel.lat - this.session.player.lat) * halfW * boatScale,
          ),
        );
        this.audio.barrel();
        this.shake = Math.max(this.shake, 7);
        this.effects.spawnExplosion(bx, Math.round(view.height * 0.63), 1.2);
        this.gateFlash = 0;
      } else if (event.type === 'bankHit') {
        this.audio.bank();
        this.shake = Math.max(this.shake, 3);
        const dir = this.session.player.lat > 0 ? 1 : -1;
        this.effects.spawnBank(view.centerX + dir * 84, view.height - 125, dir);
      }
    }
  }

  private update(dt: number): void {
    const input = this.input;
    if (this.frozen) {
      input.endTick();
      return;
    }

    if (input.consume('mute')) {
      this.muted = !this.muted;
      this.audio.setMuted(this.muted);
    }

    switch (this.phase) {
      case 'title': {
        if (input.consume('start') || input.consume('restart')) {
          this.beginCountdown();
        }
        break;
      }
      case 'countdown': {
        input.consume('start');
        if (input.consume('restart') || input.consume('pause')) {
          this.beginCountdown();
          break;
        }
        this.countdown -= dt;
        if (this.countdown <= 0) {
          this.countdown = 0;
          this.phase = transitionPhase(this.phase, 'ready');
          this.audio.countdown(true);
          break;
        }
        const beat = Math.max(1, Math.min(3, Math.ceil(this.countdown / COUNTDOWN_BEAT)));
        if (beat !== this.lastCountdownBeat) {
          this.lastCountdownBeat = beat;
          this.audio.countdown(false);
        }
        break;
      }
      case 'racing': {
        if (input.consume('restart')) {
          this.beginCountdown();
          break;
        }
        if (input.consume('pause')) {
          this.phase = transitionPhase(this.phase, 'pause');
          break;
        }
        input.consume('start');
        const events = stepRace(this.session, input.controls(), dt);
        this.handleEvents(events);
        this.gateFlash = Math.max(0, this.gateFlash - dt / GATE_FLASH_DURATION);
        this.penaltyFlash = Math.max(0, this.penaltyFlash - dt);
        if (this.session.finished) this.finishRun();
        break;
      }
      case 'paused': {
        if (input.consume('pause') || input.consume('start')) {
          this.phase = transitionPhase(this.phase, 'pause');
        } else if (input.consume('restart')) {
          this.beginCountdown();
        }
        break;
      }
      case 'finished': {
        if (input.consume('start') || input.consume('restart')) {
          this.beginCountdown();
        }
        input.consume('pause');
        break;
      }
    }

    const moving = this.phase !== 'paused';
    if (moving) {
      this.visualTime += dt;
      this.wake.update(
        this.session.player.s,
        this.session.player.lat,
        dt,
        this.phase === 'racing' && !this.session.finished,
      );
      this.effects.update(dt);
      this.shake = Math.max(0, this.shake - dt * 26);
    }
    this.audio.update(dt, this.session.player.speed, this.session.player.boostTimer > 0, this.phase);
    input.endTick();
  }

  private buildModel(): RenderModel {
    const step = Math.floor(this.visualTime * 60);
    const shot = Math.max(0, this.shake);
    return {
      phase: this.phase,
      session: this.session,
      countdown: this.countdown,
      visualTime: this.visualTime,
      bestTime: this.bestTime,
      newBest: this.newBest,
      muted: this.muted,
      gateFlash: this.gateFlash,
      penaltyFlash: this.penaltyFlash,
      passedGateIndex: this.passedGateIndex,
      shakeX: Math.round((hash2(step, 5) * 2 - 1) * shot),
      shakeY: Math.round((hash2(step, 9) * 2 - 1) * shot),
    };
  }

  private render(): void {
    const prof = this.profiling;
    let t0 = prof ? performance.now() : 0;
    const mark = (name: string): void => {
      if (!prof) return;
      const now = performance.now();
      this.profTotals[name] = (this.profTotals[name] ?? 0) + (now - t0);
      t0 = now;
    };

    this.screen.sync();
    const baseView = this.screen.viewport;
    const ctx = this.screen.ctx;
    const model = this.buildModel();
    const { session } = model;
    const view = createRenderView(baseView, session, this.depthEnabled);
    const cam = createCamera(session.player.s, session.player.lat, session.track);
    const bendProfile = buildBendProfile(cam.s, session.track);
    mark('setup');

    // Fill first so screen shake never shows empty canvas at the edges.
    rect(ctx, 0, 0, view.width, view.height, P.ruinSkyMid);
    rect(
      ctx,
      0,
      Math.max(0, view.horizonY - 2),
      view.width,
      view.height - Math.max(0, view.horizonY - 2),
      P.ruinWaterBase,
    );

    ctx.save();
    ctx.translate(model.shakeX, model.shakeY);
    drawBackdrop(ctx, view, model);
    mark('backdrop');
    drawWater(ctx, view, model, cam, bendProfile);
    mark('water');
    drawObjects(ctx, view, model, cam, bendProfile, this.sprites);
    mark('objects');
    if (view.depth) {
      drawWakeTrail(ctx, view, cam, session.track, bendProfile, this.wake);
    }
    drawPlayerBoat(ctx, view, model, cam, this.sprites);
    mark('boat');
    this.effects.draw(ctx);
    if (view.depth) {
      drawSpanOverhead(ctx, view, cam, session.track, bendProfile);
      drawGalleryOverhead(ctx, view, cam, session.track, bendProfile);
    }
    ctx.restore();

    drawForeground(ctx, view, model);
    drawOverhangs(ctx, view, model, cam, bendProfile);
    mark('foreground');
    drawHud(ctx, view, model);
    mark('hud');
    this.screen.present();
    mark('present');
    if (prof) this.profFrames += 1;
  }

  // ---- Development and browser-test hooks ----

  snapshot(): Record<string, unknown> {
    const s = this.session;
    return {
      phase: this.phase,
      countdown: this.countdown,
      s: s.player.s,
      lat: s.player.lat,
      speed: s.player.speed,
      lean: s.player.lean,
      boostTimer: s.player.boostTimer,
      elapsed: s.elapsed,
      penalties: s.penalties,
      totalTime: s.elapsed + s.penalties,
      gatesPassed: s.gatesPassed,
      nextGate: s.nextGate,
      barrelHits: s.barrelHit.filter(Boolean).length,
      ghostS: s.ghost.s,
      ghostTime: GHOST_TIME,
      finished: s.finished,
      finishTime: s.finishTime,
      win: s.win,
      bestTime: this.bestTime,
      muted: this.muted,
      trackLength: s.track.length,
      particles: this.effects.count,
      displayScale: this.screen.displayScale,
      logicalW: this.screen.metrics.logicalW,
      logicalH: this.screen.metrics.logicalH,
      deviceW: this.screen.metrics.deviceW,
      deviceH: this.screen.metrics.deviceH,
      depth: this.depthEnabled,
    };
  }

  debugStart(): void {
    this.beginCountdown();
  }

  debugSkipCountdown(): void {
    if (this.phase === 'title' || this.phase === 'finished') {
      this.beginRaceNow();
    } else if (this.phase === 'countdown') {
      this.countdown = 0;
      this.phase = 'racing';
    } else if (this.phase === 'paused') {
      this.phase = 'racing';
    }
  }

  debugJumpTo(s: number, elapsed?: number): void {
    if (this.phase !== 'racing') {
      this.beginRaceNow();
    }
    debugJumpTo(this.session, s, elapsed);
    this.gateFlash = 0;
    this.penaltyFlash = 0;
    this.passedGateIndex = null;
  }

  debugSetSpeed(speedMph: number, boost = false): void {
    this.session.player.speed = speedMph;
    if (boost) this.session.player.boostTimer = 2.5;
  }

  debugSetLateral(lat: number): void {
    this.session.player.lat = lat;
    this.session.player.latVel = 0;
  }

  debugFinish(win = true): void {
    if (this.phase !== 'racing') this.beginRaceNow();
    const target = this.session.track.length - 90;
    const jumpElapsed = win ? GHOST_TIME - 2.2 : GHOST_TIME + 0.4;
    debugJumpTo(this.session, target, jumpElapsed);
    this.session.player.lat = 0;
    this.session.player.latVel = 0;
    this.session.player.speed = 150;
    this.session.player.boostTimer = 0;
    for (let i = 0; i < 600 && !this.session.finished; i++) {
      stepRace(
        this.session,
        { throttle: true, brake: false, left: false, right: false },
        FIXED_DT,
      );
    }
    this.finishRun();
  }

  debugPause(): void {
    if (this.phase === 'racing') this.phase = 'paused';
  }

  debugResume(): void {
    if (this.phase === 'paused') this.phase = 'racing';
  }

  debugRestart(): void {
    this.beginCountdown();
  }

  debugSetMuted(muted: boolean): void {
    this.muted = muted;
    this.audio.setMuted(muted);
  }

  debugUnlockAudio(): void {
    this.audio.unlock();
  }

  debugSetFrozen(frozen: boolean): void {
    this.frozen = frozen;
  }

  debugSetDepth(enabled: boolean): void {
    this.depthEnabled = enabled;
    this.wake.reset();
  }

  debugSetProfiling(on: boolean): void {
    this.profiling = on;
    this.profFrames = 0;
    this.profTotals = {};
  }

  debugProfile(): Record<string, number> {
    const out: Record<string, number> = { frames: this.profFrames };
    for (const [k, v] of Object.entries(this.profTotals)) {
      out[k] = Number((v / Math.max(1, this.profFrames)).toFixed(2));
    }
    return out;
  }

  /** Advances update and render without waiting for animation frames. */
  debugTick(frames = 1): void {
    const n = Math.max(1, Math.min(600, Math.floor(frames)));
    for (let i = 0; i < n; i++) {
      this.update(1 / 60);
      this.render();
    }
  }

  getPhase(): GamePhase {
    return this.phase;
  }
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas element #game was not found');
  }

  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('art') === '1') {
    const { runArtBoard } = await import('./dev/artBoard');
    runArtBoard(new Screen(canvas));
    return;
  }

  const game = new Game(canvas);
  game.start();

  if (import.meta.env.DEV) {
    const api = {
      snapshot: () => game.snapshot(),
      start: () => game.debugStart(),
      skipCountdown: () => game.debugSkipCountdown(),
      jumpTo: (s: number, elapsed?: number) => game.debugJumpTo(s, elapsed),
      setSpeed: (mph: number, boost = false) => game.debugSetSpeed(mph, boost),
      setLateral: (lat: number) => game.debugSetLateral(lat),
      finish: (win = true) => game.debugFinish(win),
      pause: () => game.debugPause(),
      resume: () => game.debugResume(),
      restart: () => game.debugRestart(),
      setMuted: (muted: boolean) => game.debugSetMuted(muted),
      unlockAudio: () => game.debugUnlockAudio(),
      freeze: (frozen = true) => game.debugSetFrozen(frozen),
      setDepth: (enabled: boolean) => game.debugSetDepth(enabled),
      setProfiling: (on: boolean) => game.debugSetProfiling(on),
      profile: () => game.debugProfile(),
      tick: (frames = 1) => game.debugTick(frames),
      phase: () => game.getPhase(),
    };
    (window as unknown as { __game?: typeof api }).__game = api;
  }
}

void boot();
