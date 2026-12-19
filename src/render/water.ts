import { PALETTE as P, hash2, mixHex } from '../art/palette';
import { rect, type Ctx } from '../art/pixel';
import type { ZoneBlend, Track } from '../game/track';
import { BRIDGE_CENTER_S, BRIDGE_HALF_LEN, bankWallLatAt } from './depthConfig';
import { inGallery } from './sceneryBeats';
import type { RenderView } from './depth';
import type { RenderModel } from './model';
import { buildWaterProfile, solveRowFromProfile, type Camera } from './projection';
import type { Viewport } from './viewport';

const BANK_OUTER = 1.85;

interface ZonePalette {
  deep: string;
  base: string;
  mid: string;
  light: string;
  bright: string;
  sparkle: string;
  foam: string;
  foamShade: string;
  sandLight: string;
  sandMid: string;
  sandShade: string;
  sandWet: string;
  moss: string;
  mossLight: string;
  floorDark: string;
  floorLight: string;
  landHaze: string;
  waterHaze: string;
}

const ZONE_PALETTES: ZonePalette[] = [
  {
    // Temple Landing
    deep: P.ruinWaterDeep,
    base: P.ruinWaterBase,
    mid: P.ruinWaterMid,
    light: P.ruinWaterLight,
    bright: P.ruinWaterBright,
    sparkle: P.ruinWaterSparkle,
    foam: P.ruinWaterFoam,
    foamShade: P.ruinWaterFoamShade,
    sandLight: P.ruinSandLight,
    sandMid: P.ruinSandMid,
    sandShade: P.ruinSandShade,
    sandWet: P.ruinSandWet,
    moss: '#5f8548',
    mossLight: '#87a35e',
    floorDark: P.ruinLeafDeep,
    floorLight: P.ruinLeafDark,
    landHaze: P.ruinMist,
    waterHaze: P.ruinWaterHaze,
  },
  {
    // Sunken Causeway
    deep: '#164b62',
    base: '#1d6d84',
    mid: '#27899b',
    light: '#3ea6b5',
    bright: '#68cbd2',
    sparkle: P.ruinWaterSparkle,
    foam: P.ruinWaterFoam,
    foamShade: P.ruinWaterFoamShade,
    sandLight: '#b7aa85',
    sandMid: '#968c71',
    sandShade: '#736d5d',
    sandWet: '#5c6058',
    moss: '#4c7348',
    mossLight: '#789659',
    floorDark: '#12342c',
    floorLight: '#1e4635',
    landHaze: '#b7d0c6',
    waterHaze: '#8bb9ba',
  },
  {
    // High Temple
    deep: '#1a627c',
    base: '#278da4',
    mid: '#37aabe',
    light: '#58c5d2',
    bright: '#8be1e6',
    sparkle: '#e6fcfb',
    foam: P.ruinWaterFoam,
    foamShade: P.ruinWaterFoamShade,
    sandLight: P.ruinSandHi,
    sandMid: P.ruinSandLight,
    sandShade: P.ruinSandMid,
    sandWet: '#7e7a64',
    moss: '#66884c',
    mossLight: '#93ac66',
    floorDark: P.ruinLeafDeep,
    floorLight: P.ruinLeafDark,
    landHaze: '#cfe0ce',
    waterHaze: '#a8d2cf',
  },
];

const mixCache = new Map<string, string>();
function mix(a: string, b: string, t: number): string {
  const q = Math.max(0, Math.min(16, Math.round(t * 16)));
  if (q === 0) return a;
  if (q === 16) return b;
  const key = `${a}|${b}|${q}`;
  const cached = mixCache.get(key);
  if (cached) return cached;
  const value = mixHex(a, b, q / 16);
  mixCache.set(key, value);
  return value;
}

const resolveCache = new Map<string, ZonePalette>();
function resolvePalette(blend: ZoneBlend): ZonePalette {
  if (blend.from === blend.to || blend.t <= 0.001) return ZONE_PALETTES[blend.from];
  if (blend.t >= 0.999) return ZONE_PALETTES[blend.to];
  const q = Math.max(1, Math.min(15, Math.round(blend.t * 16)));
  const key = `${blend.from}-${blend.to}-${q}`;
  const cached = resolveCache.get(key);
  if (cached) return cached;
  const a = ZONE_PALETTES[blend.from];
  const b = ZONE_PALETTES[blend.to];
  const t = q / 16;
  const resolved: ZonePalette = {
    deep: mixHex(a.deep, b.deep, t),
    base: mixHex(a.base, b.base, t),
    mid: mixHex(a.mid, b.mid, t),
    light: mixHex(a.light, b.light, t),
    bright: mixHex(a.bright, b.bright, t),
    sparkle: mixHex(a.sparkle, b.sparkle, t),
    foam: mixHex(a.foam, b.foam, t),
    foamShade: mixHex(a.foamShade, b.foamShade, t),
    sandLight: mixHex(a.sandLight, b.sandLight, t),
    sandMid: mixHex(a.sandMid, b.sandMid, t),
    sandShade: mixHex(a.sandShade, b.sandShade, t),
    sandWet: mixHex(a.sandWet, b.sandWet, t),
    moss: mixHex(a.moss, b.moss, t),
    mossLight: mixHex(a.mossLight, b.mossLight, t),
    floorDark: mixHex(a.floorDark, b.floorDark, t),
    floorLight: mixHex(a.floorLight, b.floorLight, t),
    landHaze: mixHex(a.landHaze, b.landHaze, t),
    waterHaze: mixHex(a.waterHaze, b.waterHaze, t),
  };
  resolveCache.set(key, resolved);
  return resolved;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Curved visual water edge in lateral units. Always at or outside the gameplay bank (1.0). */
export function shoreLat(s: number, side: number): number {
  const raw =
    1.045 +
    0.065 * (0.5 + 0.5 * Math.sin(s * 0.034 + side * 1.3)) +
    0.035 * Math.sin(s * 0.089 + side * 2.1 + 0.7);
  const wall = bankWallLatAt(s, side < 0 ? -1 : 1);
  return Math.min(raw, wall - 0.03);
}

function bandRect(
  ctx: Ctx,
  view: Viewport,
  y: number,
  xa: number,
  xb: number,
  color: string,
): void {
  const x0 = Math.max(0, Math.floor(Math.min(xa, xb)));
  const x1 = Math.min(view.width, Math.ceil(Math.max(xa, xb)));
  if (x1 > x0) rect(ctx, x0, y, x1 - x0, 1, color);
}

function drawBank(
  ctx: Ctx,
  view: Viewport,
  y: number,
  s: number,
  side: -1 | 1,
  outerX: number,
  waterX: number,
  pal: ZonePalette,
  hazeT: number,
  dz: number,
  time: number,
): void {
  const bankW = waterX - outerX; // signed
  if (Math.abs(bankW) < 0.5) return;
  const outerClip = Math.max(0, Math.min(view.width, Math.min(outerX, waterX)));
  const waterClip = Math.max(0, Math.min(view.width, Math.max(outerX, waterX)));
  if (waterClip <= outerClip) return;
  const span = Math.abs(bankW);
  const pt = (f: number) => outerX + bankW * f;
  const j =
    (hash2(Math.floor(s * 1.55) + side * 11, y * 3 + 5) - 0.5) * 0.07;
  const fFloor = clamp(0.24 + j, 0.1, 0.4);
  const fMoss = clamp(0.54 + j * 0.7, 0.35, 0.7);
  const fSand = clamp(0.84 + j * 0.5, 0.72, 0.93);

  const haze = hazeT * 0.82;
  const outerFloor = mix(mix(pal.floorDark, pal.floorLight, 0.35), pal.landHaze, haze);
  const moss = mix(pal.moss, pal.landHaze, haze);
  const mossLight = mix(pal.mossLight, pal.landHaze, haze);
  const sandLight = mix(pal.sandLight, pal.landHaze, haze);
  const sandMid = mix(pal.sandMid, pal.landHaze, haze);
  const sandShade = mix(pal.sandShade, pal.landHaze, haze);
  const sandWet = mix(pal.sandWet, pal.landHaze, haze * 0.8);
  const floorLight = mix(pal.floorLight, pal.landHaze, haze);

  // Jungle floor (darkest, farthest from water)
  bandRect(ctx, view, y, pt(0), pt(fFloor), outerFloor);
  // Moss and grass shelf
  bandRect(ctx, view, y, pt(fFloor), pt(fMoss), moss);
  // Sand shelf
  bandRect(ctx, view, y, pt(fMoss), pt(fSand), sandMid);
  // Bright upper sand strip and wet shoreline band
  bandRect(ctx, view, y, pt(fMoss + (fSand - fMoss) * 0.18), pt(fMoss + (fSand - fMoss) * 0.5), sandLight);
  bandRect(ctx, view, y, pt(fSand), pt(1), sandWet);

  // Texture dashes, scaled by bank width so far rows stay clean.
  if (span > 6 && dz < 150) {
    const count = dz < 35 ? 6 : 3;
    for (let k = 0; k < count; k++) {
      const h = hash2(Math.floor(s * 2.2) + k * 37 + side * 101, y * 7 + k * 5 + 3);
      const frac = 0.02 + hash2(k * 13 + side, y * 3 + Math.floor(s * 1.8)) * 0.95;
      const bx = pt(frac);
      const len = Math.max(1, Math.round((1 + hash2(k, y + side) * 6) * clamp(span / 50, 0.4, 2.2)));
      if (frac < fFloor) {
        if (h > 0.55) bandRect(ctx, view, y, bx, bx + len, h > 0.8 ? floorLight : pal.floorDark);
      } else if (frac < fMoss) {
        const c = h > 0.62 ? mossLight : h > 0.3 ? pal.moss : pal.floorDark;
        bandRect(ctx, view, y, bx, bx + len, c);
        if (h > 0.86) rect(ctx, Math.round(bx), y - 1, 1, 2, mix(pal.mossLight, pal.landHaze, haze));
      } else if (frac < fSand) {
        const c = h > 0.66 ? sandShade : h > 0.3 ? sandLight : sandMid;
        bandRect(ctx, view, y, bx, bx + len * 0.7, c);
      } else {
        // Pebbles and wet glints at the waterline
        if (h > 0.78) {
          const c = hash2(k + 5, y * 2) > 0.5 ? P.ruinRockMid : P.ruinRockShade;
          bandRect(ctx, view, y, bx, bx + Math.max(2, len * 0.4), mix(c, pal.landHaze, haze * 0.6));
        } else if (h > 0.55) {
          bandRect(ctx, view, y, bx, bx + Math.max(2, len * 0.5), mix(pal.sandWet, P.ruinWaterFoamShade, 0.4));
        }
      }
    }
  }

  // Soft dark lip where the bank meets the water.
  const lipX = pt(0.985);
  bandRect(ctx, view, y, lipX, pt(1), mix(P.ruinRockDark, pal.landHaze, haze * 0.55));

  // Occasional grass tufts on the moss edge (short blades pointing up).
  if (span > 16 && dz < 85) {
    const clumpSeed = Math.floor(s / 3.2) * 17 + side * 5;
    if (hash2(clumpSeed, 9) > 0.72) {
      const bx = Math.round(pt(fMoss + 0.02));
      const bh = 2 + Math.floor(hash2(clumpSeed, 13) * 4);
      for (let k = 0; k < 3; k++) {
        const gx = bx + k * 2 - 1;
        if (gx >= 0 && gx < view.width) {
          rect(ctx, gx, y - bh + (k % 2), 1, bh, k === 1 ? pal.mossLight : mossLight);
        }
      }
    }
  }
  void time;
}

export function drawWater(
  ctx: Ctx,
  view: RenderView,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
): void {
  const track: Track = model.session.track;
  const time = model.visualTime;
  const W = view.width;

  const profile = buildWaterProfile(view, cam, track);
  const startRow = Math.max(1, Math.floor(view.horizonY - 22));
  for (let y = startRow; y < view.height; y++) {
    const row = solveRowFromProfile(view, cam, track, bendProfile, profile, y);
    if (!row) continue;
    const s = row.s;
    const dz = row.dz;
    const scale = row.scale;
    const halfW = row.halfWidth;
    const centerX = row.centerX;
    const zone = resolvePalette(track.zoneBlendAt(s));
    const hazeT = clamp((dz - 26) / 150, 0, 0.85);
    const tunnelTint = view.depth && inGallery(s) ? 0.42 : 0;
    const tint = (c: string): string => (tunnelTint > 0 ? mix(c, '#0e3344', tunnelTint) : c);

    const sLatL = shoreLat(s, -1);
    const sLatR = shoreLat(s, 1);
    const wl = centerX - halfW * sLatL * scale;
    const wr = centerX + halfW * sLatR * scale;
    const bl = centerX - halfW * BANK_OUTER * scale;
    const br = centerX + halfW * BANK_OUTER * scale;

    // Distant land beyond the bank shelf.
    const ground = mix(mix(zone.floorDark, zone.floorLight, 0.3), zone.landHaze, clamp(hazeT * 0.45 + 0.04, 0, 0.5));
    rect(ctx, 0, y, W, 1, ground);

    // Left and right banks with layered shelves
    drawBank(ctx, view, y, s, -1, bl, wl, zone, hazeT, dz, time);
    drawBank(ctx, view, y, s, 1, br, wr, zone, hazeT, dz, time);

    const xa = Math.max(0, Math.ceil(wl));
    const xb = Math.min(W - 1, Math.floor(wr));
    if (xb < xa) continue;
    const span = xb - xa + 1;

    // Base water tone moves in world bands.
    const wave =
      Math.sin(s * 0.105 + time * 1.25) +
      0.55 * Math.sin(s * 0.25 - time * 0.8 + 1.7) +
      0.28 * Math.sin(s * 0.58 + time * 2.0 + y * 0.19);
    const tone = wave > 0.82 ? zone.bright : wave > 0.1 ? zone.light : wave > -0.68 ? zone.mid : zone.base;
    rect(ctx, xa, y, span, 1, tint(mix(tone, zone.waterHaze, hazeT)));

    // Darker water near the banks and a brighter center lane for depth.
    const sideW = Math.max(2, Math.round(span * 0.17));
    if (span > 14) {
      const sideCol = mix(mix(zone.deep, zone.base, 0.42), zone.waterHaze, hazeT);
      const edgeCol = mix(mix(zone.deep, zone.base, 0.12), zone.waterHaze, hazeT);
      rect(ctx, xa, y, sideW, 1, tint(sideCol));
      rect(ctx, xa, y, Math.max(1, Math.round(sideW * 0.42)), 1, tint(edgeCol));
      rect(ctx, xb - sideW + 1, y, sideW, 1, tint(sideCol));
      rect(ctx, xb - Math.round(sideW * 0.42) + 1, y, Math.round(sideW * 0.42), 1, tint(edgeCol));
      // Clean two pixel transition strips into the center lane.
      const transition = mix(zone.mid, zone.deep, 0.38);
      if (xa + sideW + 2 < xb - sideW) {
        rect(ctx, xa + sideW, y, 2, 1, tint(mix(transition, zone.waterHaze, hazeT)));
        rect(ctx, xb - sideW - 1, y, 2, 1, tint(mix(transition, zone.waterHaze, hazeT)));
      }
    }

    // Clean dark cast shadow band from the bridge deck.
    if (view.depth && Math.abs(s - BRIDGE_CENTER_S) <= BRIDGE_HALF_LEN + 0.5) {
      const shadowCol = mix(mix(zone.deep, zone.base, 0.18), zone.waterHaze, hazeT);
      rect(ctx, xa, y, span, 1, shadowCol);
    }

    // Broad ripple glints: few per row and longer than before.
    const rippleSeed = Math.floor(s * 4.2 + time * 1.6);
    const rippleCount = dz < 24 ? 2 + Math.floor(hash2(rippleSeed, y) * 2) : 1 + Math.floor(hash2(rippleSeed, y) * 1.6);
    if (span > 8) {
      for (let k = 0; k < rippleCount; k++) {
        const h1 = hash2(rippleSeed + k * 131, y * 17 + k * 7 + 1);
        const h2 = hash2(y * 13 + k * 31 + 5, rippleSeed + k * 53);
        const lat = -0.82 + h1 * 1.64;
        const cxr = Math.round(centerX + ((lat * halfW * scale) * 1.0));
        if (cxr <= xa + sideW * 0.5 || cxr >= xb - sideW * 0.5) continue;
        const len = Math.max(2, Math.round((3.2 + h2 * 6.5) * clamp(scale * 0.34, 0.4, 2.1)));
        const start = clamp(cxr - Math.floor(len / 2), xa + 1, xb - len);
        if (start + len > xb) continue;
        const color = h2 > 0.72 ? zone.sparkle : h2 > 0.42 ? zone.bright : zone.light;
        rect(ctx, start, y, len, 1, tint(mix(color, zone.waterHaze, hazeT * 0.85)));
        if (h2 > 0.84 && len > 5) rect(ctx, start + 2, y, Math.max(1, len - 6), 1, tint(mix(zone.sparkle, zone.waterHaze, hazeT * 0.7)));
      }
    }

    // Foam curls along both shores.
    const foamBand = Math.floor(s * 0.6 + time * 1.8);
    const jitterL = hash2(foamBand * 13 + 1, y * 3 + 11);
    const jitterR = hash2(foamBand * 13 + 7, y * 3 + 17);
    const leftEdge = Math.round(wl);
    const rightEdge = Math.round(wr);
    const foamScale = clamp(scale * 0.3, 0.5, 2.2);
    if (leftEdge >= -5 && leftEdge < W + 5) {
      const foamW = clamp(Math.round((1.5 + jitterL * 3.2 * foamScale) * 1.2), 1, 8);
      const fx0 = Math.max(xa, leftEdge);
      const fx1 = Math.min(xb + 1, leftEdge + foamW);
      if (fx1 > fx0) {
        rect(ctx, fx0, y, fx1 - fx0, 1, mix(jitterL > 0.25 ? zone.foam : zone.foamShade, zone.waterHaze, hazeT * 0.7));
        if (fx1 < xb && jitterL > 0.5) rect(ctx, fx1, y, 2, 1, mix(zone.foam, zone.waterHaze, hazeT * 0.6));
      }
      // Shadow line just inside the foam
      if (leftEdge + foamW + 1 < xb && leftEdge + foamW + 1 >= xa) {
        rect(ctx, leftEdge + foamW + 1, y, Math.min(3, xb - leftEdge - foamW), 1, mix(zone.deep, zone.waterHaze, hazeT * 0.7));
      }
    }
    if (rightEdge > -5 && rightEdge <= W + 5) {
      const foamW = clamp(Math.round((1.5 + jitterR * 3.2 * foamScale) * 1.2), 1, 8);
      const fx1 = Math.min(xb + 1, rightEdge);
      const fx0 = Math.max(xa, rightEdge - foamW);
      if (fx1 > fx0) {
        rect(ctx, fx0, y, fx1 - fx0, 1, mix(jitterR > 0.25 ? zone.foam : zone.foamShade, zone.waterHaze, hazeT * 0.7));
        if (fx0 > xa && jitterR > 0.5) rect(ctx, fx0 - 2, y, 2, 1, mix(zone.foam, zone.waterHaze, hazeT * 0.6));
      }
      if (rightEdge - foamW - 2 > xa && rightEdge - foamW - 2 <= xb) {
        rect(ctx, Math.max(xa, rightEdge - foamW - 3), y, Math.min(3, rightEdge - foamW - 2 - xa), 1, mix(zone.deep, zone.waterHaze, hazeT * 0.7));
      }
    }
  }
}
