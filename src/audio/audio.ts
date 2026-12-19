import type { GamePhase } from '../game/flow';

const MUSIC_BPM = 138;
const STEP_DUR = 60 / MUSIC_BPM / 4; // sixteenth notes
const MUSIC_STEPS = 128; // eight bars

const midi = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

// Chord roots and arpeggio tones for an eight-bar loop in A minor: Am, F, C, G, Am, F, C, G.
const BARS: Array<{ root: number; arp: [number, number, number, number] }> = [
  { root: 45, arp: [69, 72, 76, 72] },
  { root: 41, arp: [65, 69, 72, 69] },
  { root: 48, arp: [72, 76, 79, 76] },
  { root: 43, arp: [67, 71, 74, 71] },
  { root: 45, arp: [69, 72, 76, 81] },
  { root: 41, arp: [65, 69, 72, 77] },
  { root: 48, arp: [72, 76, 79, 84] },
  { root: 43, arp: [67, 71, 74, 79] },
];

const BASS_STEPS = new Set([0, 2, 3, 6, 8, 10, 11, 14]);
const BASS_OCTAVE_STEPS = new Set([6, 14]);
const ARP_STEPS = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private waterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private nextNoteTime = 0;
  private musicStep = 0;

  get isReady(): boolean {
    return this.ctx !== null;
  }

  unlock(): void {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private init(): void {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.55;
    master.connect(ctx.destination);
    this.master = master;

    // Engine: a detuned saw and square through a low-pass filter.
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.0001;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 520;
    engineFilter.Q.value = 1.4;
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 52;
    const oscB = ctx.createOscillator();
    oscB.type = 'square';
    oscB.frequency.value = 26;
    oscA.connect(engineFilter);
    oscB.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    oscA.start();
    oscB.start();
    this.engineGain = engineGain;
    this.engineOscA = oscA;
    this.engineOscB = oscB;
    this.engineFilter = engineFilter;

    // Noise buffer for water, hats, and effects.
    const noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }
    this.noiseBuffer = noiseBuffer;

    // Water rush loop.
    const water = ctx.createBufferSource();
    water.buffer = noiseBuffer;
    water.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 720;
    waterFilter.Q.value = 0.55;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.0001;
    water.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(master);
    water.start();
    this.waterGain = waterGain;

    const musicGain = ctx.createGain();
    musicGain.gain.value = 0.2;
    musicGain.connect(master);
    this.musicGain = musicGain;

    this.nextNoteTime = ctx.currentTime + 0.12;
    this.musicStep = 0;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
    }
  }

  update(dt: number, speedMph: number, boosting: boolean, phase: GamePhase): void {
    void dt;
    const ctx = this.ctx;
    if (!ctx || !this.engineGain || !this.engineOscA || !this.engineOscB || !this.waterGain || !this.engineFilter) {
      return;
    }
    const now = ctx.currentTime;
    const sf = clamp(speedMph / 165, 0, 1.15);
    const active = phase === 'racing';
    const idle = phase === 'title' || phase === 'countdown';
    const baseFreq = 48 + sf * 70 + (boosting ? 16 : 0);
    this.engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.07);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 0.502, now, 0.07);
    this.engineFilter.frequency.setTargetAtTime(360 + sf * 560 + (boosting ? 220 : 0), now, 0.08);
    const engineLevel = active ? 0.035 + sf * 0.055 + (boosting ? 0.018 : 0) : idle ? 0.02 : 0.012;
    this.engineGain.gain.setTargetAtTime(engineLevel, now, 0.12);
    const waterLevel = active ? 0.012 + sf * 0.065 : idle ? 0.025 : 0.008;
    this.waterGain.gain.setTargetAtTime(waterLevel, now, 0.16);

    // Schedule the chiptune loop a little ahead of the audio clock.
    if (this.nextNoteTime < now - 0.4) this.nextNoteTime = now + 0.08;
    const horizon = now + 0.22;
    let guard = 0;
    while (this.nextNoteTime < horizon && guard < 12) {
      this.scheduleStep(this.musicStep, this.nextNoteTime, phase === 'paused' || phase === 'finished');
      this.nextNoteTime += STEP_DUR;
      this.musicStep = (this.musicStep + 1) % MUSIC_STEPS;
      guard += 1;
    }
    if (this.musicGain) {
      const target = phase === 'paused' || phase === 'finished' ? 0.11 : 0.2;
      this.musicGain.gain.setTargetAtTime(target, now, 0.15);
    }
  }

  private scheduleStep(step: number, time: number, quiet: boolean): void {
    const ctx = this.ctx;
    const bus = this.musicGain;
    if (!ctx || !bus || !this.noiseBuffer) return;
    const barIndex = Math.floor(step / 16) % BARS.length;
    const bar = BARS[barIndex];
    const s = step % 16;
    const level = quiet ? 0.65 : 1;

    if (BASS_STEPS.has(s)) {
      const octave = BASS_OCTAVE_STEPS.has(s) ? 12 : 0;
      this.tone(midi(bar.root + octave), time, STEP_DUR * 1.65, 'triangle', 0.34 * level, bus);
      this.tone(midi(bar.root + octave - 12 > 20 ? bar.root + octave - 12 : bar.root + octave), time, STEP_DUR * 1.6, 'sawtooth', 0.07 * level, bus);
    }

    const arpIndex = ARP_STEPS.indexOf(s);
    if (arpIndex >= 0) {
      const note = bar.arp[arpIndex % 4];
      const accent = s === 0 || s === 8 ? 1.15 : 0.86;
      this.tone(midi(note), time, STEP_DUR * 1.4, 'square', 0.105 * accent * level, bus);
      if (s % 4 === 0) {
        this.tone(midi(note + 12), time, STEP_DUR * 0.95, 'square', 0.04 * level, bus);
      }
    } else if (s === 7 || s === 15) {
      this.tone(midi(bar.arp[3] + 12), time, STEP_DUR * 0.8, 'triangle', 0.06 * level, bus);
    }

    // Percussion
    if (s === 0 || s === 8) {
      this.kick(time, 0.55 * level, bus);
    }
    if (s === 4 || s === 12) {
      this.noiseHit(time, 0.09, 0.11 * level, 1600, 'bandpass', bus);
      this.tone(190, time, 0.06, 'triangle', 0.1 * level, bus, 120);
    }
    if (s % 2 === 0) {
      this.noiseHit(time, 0.035, (s % 4 === 2 ? 0.055 : 0.032) * level, 7200, 'highpass', bus);
    }
    if (s === 10 && barIndex % 2 === 1) {
      this.noiseHit(time, 0.09, 0.07 * level, 5200, 'highpass', bus);
    }
  }

  private tone(
    freq: number,
    start: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    destination: AudioNode,
    slideTo?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  private kick(time: number, volume: number, destination: AudioNode): void {
    this.tone(130, time, 0.14, 'sine', volume, destination, 42);
  }

  private noiseHit(
    start: number,
    duration: number,
    volume: number,
    freq: number,
    filterType: BiquadFilterType,
    destination: AudioNode,
    q = 0.9,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    const offset = (start * 7.31) % 1.5;
    src.start(start, offset, duration + 0.04);
  }

  private sfxBus(): AudioNode | null {
    return this.master;
  }

  gate(): void {
    const ctx = this.ctx;
    const bus = this.sfxBus();
    if (!ctx || !bus) return;
    const t = ctx.currentTime + 0.005;
    this.tone(midi(81), t, 0.09, 'square', 0.16, bus);
    this.tone(midi(85), t + 0.07, 0.1, 'square', 0.16, bus);
    this.tone(midi(88), t + 0.14, 0.16, 'square', 0.15, bus);
    this.tone(midi(93), t + 0.14, 0.18, 'triangle', 0.12, bus);
  }

  miss(): void {
    const ctx = this.ctx;
    const bus = this.sfxBus();
    if (!ctx || !bus) return;
    const t = ctx.currentTime + 0.005;
    this.tone(midi(57), t, 0.12, 'square', 0.14, bus, midi(55));
    this.tone(midi(52), t + 0.11, 0.18, 'square', 0.13, bus, midi(49));
  }

  barrel(): void {
    const ctx = this.ctx;
    const bus = this.sfxBus();
    if (!ctx || !bus) return;
    const t = ctx.currentTime + 0.005;
    this.noiseHit(t, 0.38, 0.5, 420, 'lowpass', bus, 0.7);
    this.noiseHit(t, 0.16, 0.24, 2400, 'bandpass', bus, 0.6);
    this.tone(95, t, 0.28, 'sine', 0.45, bus, 38);
  }

  bank(): void {
    const ctx = this.ctx;
    const bus = this.sfxBus();
    if (!ctx || !bus) return;
    const t = ctx.currentTime + 0.004;
    this.noiseHit(t, 0.16, 0.18, 900, 'lowpass', bus);
    this.tone(110, t, 0.12, 'triangle', 0.14, bus, 70);
  }

  countdown(go: boolean): void {
    const ctx = this.ctx;
    const bus = this.sfxBus();
    if (!ctx || !bus) return;
    const t = ctx.currentTime + 0.005;
    if (go) {
      this.tone(midi(84), t, 0.28, 'square', 0.17, bus);
      this.tone(midi(88), t + 0.02, 0.3, 'square', 0.11, bus);
    } else {
      this.tone(midi(72), t, 0.14, 'square', 0.16, bus);
    }
  }

  finish(win: boolean): void {
    const ctx = this.ctx;
    const bus = this.sfxBus();
    if (!ctx || !bus) return;
    const t = ctx.currentTime + 0.01;
    const notes = win ? [72, 76, 79, 84, 88] : [69, 65, 62, 57];
    notes.forEach((note, i) => {
      this.tone(midi(note), t + i * 0.11, 0.22, 'square', 0.15, bus);
      this.tone(midi(note + 12), t + i * 0.11, 0.18, 'triangle', 0.07, bus);
    });
    if (win) {
      this.tone(midi(96), t + notes.length * 0.11, 0.4, 'square', 0.11, bus);
    }
  }

  uiStart(): void {
    const ctx = this.ctx;
    const bus = this.sfxBus();
    if (!ctx || !bus) return;
    const t = ctx.currentTime + 0.005;
    this.tone(midi(76), t, 0.08, 'square', 0.12, bus);
    this.tone(midi(83), t + 0.06, 0.12, 'square', 0.12, bus);
  }
}
