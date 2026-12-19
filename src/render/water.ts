import { PALETTE as P, hash2, mixHex } from '../art/palette';
import { rect, type Ctx } from '../art/pixel';
import type { ZoneBlend, Track } from '../game/track';
import type { RenderModel } from './model';
import { WATER_TOP, VIEW_H, VIEW_W, rowGeometry, type Camera } from './projection';

type BankKind = 'stone' | 'dock' | 'plaza';

interface ZonePalette {
  deep: string;
  base: string;
  mid: string;
  light: string;
  ripple: string;
  rippleHi: string;
  foam: string;
  foamShade: string;
  land: string;
  landFar: string;
  bankLight: string;
  bankMid: string;
  bankDark: string;
  bankMortar: string;
  bankCap: string;
  bankEdge: string;
  waterHaze: string;
  landHaze: string;
  bankKind: BankKind;
}

const BANK_W = 1.44;
const BANK_FADE_START = 28;
const BANK_FADE_RANGE = 150;

const ZONE_PALETTES: ZonePalette[] = [
  {
    deep: P.cityDeep,
    base: P.cityBase,
    mid: P.cityMid,
    light: P.cityLight,
    ripple: P.cityRipple,
    rippleHi: P.cityRippleHi,
    foam: P.cityFoam,
    foamShade: P.cityFoamShade,
    land: P.landSand,
    landFar: P.landFar,
    bankLight: P.stoneLight,
    bankMid: P.stoneMid,
    bankDark: P.stoneDark,
    bankMortar: P.stoneMortar,
    bankCap: P.stoneLight,
    bankEdge: P.stoneEdge,
    waterHaze: '#9bb6a2',
    landHaze: '#cdbf9e',
    bankKind: 'stone',
  },
  {
    deep: P.dockDeep,
    base: P.dockBase,
    mid: P.dockMid,
    light: P.dockLight,
    ripple: P.dockRipple,
    rippleHi: P.dockRippleHi,
    foam: P.dockFoam,
    foamShade: P.dockFoamShade,
    land: '#95866a',
    landFar: '#b3a487',
    bankLight: P.woodLight,
    bankMid: P.woodMid,
    bankDark: P.woodDark,
    bankMortar: P.woodEdge,
    bankCap: P.woodLight,
    bankEdge: P.woodEdge,
    waterHaze: '#b5b89c',
    landHaze: '#c9bb9c',
    bankKind: 'dock',
  },
  {
    deep: P.plazaDeep,
    base: P.plazaBase,
    mid: P.plazaMid,
    light: P.plazaLight,
    ripple: P.plazaRipple,
    rippleHi: P.plazaRippleHi,
    foam: P.plazaFoam,
    foamShade: P.plazaFoamShade,
    land: P.landSandLight,
    landFar: '#c9b994',
    bankLight: P.stoneLight,
    bankMid: '#b6a17a',
    bankDark: P.stoneDark,
    bankMortar: P.stoneMortar,
    bankCap: P.landSandLight,
    bankEdge: P.stoneEdge,
    waterHaze: '#a5cdcd',
    landHaze: '#d4c6a2',
    bankKind: 'plaza',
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
    ripple: mixHex(a.ripple, b.ripple, t),
    rippleHi: mixHex(a.rippleHi, b.rippleHi, t),
    foam: mixHex(a.foam, b.foam, t),
    foamShade: mixHex(a.foamShade, b.foamShade, t),
    land: mixHex(a.land, b.land, t),
    landFar: mixHex(a.landFar, b.landFar, t),
    bankLight: mixHex(a.bankLight, b.bankLight, t),
    bankMid: mixHex(a.bankMid, b.bankMid, t),
    bankDark: mixHex(a.bankDark, b.bankDark, t),
    bankMortar: mixHex(a.bankMortar, b.bankMortar, t),
    bankCap: mixHex(a.bankCap, b.bankCap, t),
    bankEdge: mixHex(a.bankEdge, b.bankEdge, t),
    waterHaze: mixHex(a.waterHaze, b.waterHaze, t),
    landHaze: mixHex(a.landHaze, b.landHaze, t),
    bankKind: t < 0.5 ? a.bankKind : b.bankKind,
  };
  resolveCache.set(key, resolved);
  return resolved;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function drawWater(
  ctx: Ctx,
  model: RenderModel,
  cam: Camera,
  bendProfile: Float32Array,
): void {
  const track: Track = model.session.track;
  const time = model.visualTime;

  let prevLeftWoodBand = -9999;
  let prevRightWoodBand = -9999;
  let prevStoneBand = -9999;

  for (let y = WATER_TOP; y < VIEW_H; y++) {
    const row = rowGeometry(cam, track, bendProfile, y);
    const s = row.s;
    const dz = row.dz;
    const scale = row.scale;
    const halfW = row.halfWidth;
    const centerX = row.centerX;
    const zone = resolvePalette(track.zoneBlendAt(s));

    const hazeT = clamp((dz - BANK_FADE_START) / BANK_FADE_RANGE, 0, 0.82);

    // Land on both sides of the canal
    const landTone = mix(zone.land, zone.landHaze, hazeT * 0.95);
    rect(ctx, 0, y, VIEW_W, 1, landTone);

    // Optional land texture on the visible apron
    if (dz < 85) {
      const texCount = dz < 24 ? 4 : 2;
      for (let k = 0; k < texCount; k++) {
        const h = hash2(Math.floor(s * 1.7) + k * 53, y * 11 + k * 5 + 3);
        const side = h > 0.5 ? 1 : -1;
        const outer = centerX + side * halfW * BANK_W * scale;
        const dist = 6 + hash2(k * 41 + Math.floor(s * 2.2), y * 3 + 7) * 90 * clamp(scale * 0.5, 0.4, 2.4);
        const tx = Math.round(outer + side * dist);
        const tw = 2 + Math.floor(hash2(y * 9 + k, Math.floor(s * 1.3)) * 8);
        if (tx > -tw && tx < VIEW_W) {
          rect(ctx, tx, y, tw, 1, h > 0.72 ? zone.landFar : mix(zone.land, zone.landFar, 0.5 + hazeT * 0.4));
        }
      }
    }

    const waterHalf = halfW * scale;
    const bankHalf = halfW * BANK_W * scale;
    const wl = centerX - waterHalf;
    const wr = centerX + waterHalf;
    const bl = centerX - bankHalf;
    const br = centerX + bankHalf;

    // Bank strip geometry
    const leftX0 = Math.max(0, Math.floor(bl));
    const leftX1 = Math.min(VIEW_W, Math.ceil(wl));
    const rightX0 = Math.max(0, Math.floor(wr));
    const rightX1 = Math.min(VIEW_W, Math.ceil(br));

    const stoneBand = Math.floor(s / 5.5);
    const stoneSeam = stoneBand !== prevStoneBand;
    prevStoneBand = stoneBand;

    // Left bank
    if (leftX1 > leftX0) {
      const bw = leftX1 - leftX0;
      const baseTone = mix(zone.bankMid, zone.landHaze, hazeT * 0.8);
      rect(ctx, leftX0, y, bw, 1, baseTone);
      if (zone.bankKind === 'dock') {
        const band = Math.floor(s / 3.4);
        if (band !== prevLeftWoodBand) {
          rect(ctx, leftX0, y, bw, 1, mix(zone.bankMortar, zone.landHaze, hazeT * 0.8));
          if (bw > 10) rect(ctx, leftX0 + 2, y, Math.max(0, bw - 12), 1, mix(zone.bankLight, zone.landHaze, hazeT * 0.8));
          prevLeftWoodBand = band;
        } else if (dz < 70) {
          const r = hash2(Math.floor(s * 6.2), y * 7 + 2);
          const dx = leftX0 + 2 + Math.floor(r * Math.max(1, bw - 6));
          if (dx + 4 < leftX1) {
            rect(ctx, dx, y, 3 + Math.floor(hash2(y, Math.floor(s * 3)) * 8), 1, mix(zone.bankDark, zone.landHaze, hazeT * 0.8));
          }
        }
      } else {
        if (stoneSeam) {
          rect(ctx, leftX0, y, bw, 1, mix(zone.bankMortar, zone.landHaze, hazeT * 0.8));
        } else if (dz < 90) {
          const r = hash2(Math.floor(s * 4.1) + 7, y * 5 + 1);
          const dx = leftX0 + 1 + Math.floor(r * Math.max(1, bw - 8));
          const len = 2 + Math.floor(hash2(Math.floor(s * 2.3), y * 9 + 4) * 7) * clamp(scale * 0.35, 0.5, 1.8);
          if (dx + len < leftX1) {
            rect(ctx, dx, y, Math.min(len, leftX1 - dx), 1, mix(r > 0.5 ? zone.bankLight : zone.bankDark, zone.landHaze, hazeT * 0.75));
          }
        }
        if (zone.bankKind === 'plaza' && bw > 14) {
          const sp = hash2(Math.floor(s * 3.3) + 19, y * 3 + 2);
          if (sp > 0.72) {
            const dx = leftX0 + 3 + Math.floor(hash2(y, Math.floor(s * 3.3)) * Math.max(1, bw - 12));
            rect(ctx, dx, y, 4, 1, mix(P.bushMid, zone.landHaze, hazeT * 0.7));
            px2(ctx, dx + 1, y - 1, mix(P.bushLight, zone.landHaze, hazeT * 0.7));
          }
        }
      }
      // Land cap on outer edge
      if (bl >= -1 && bl < VIEW_W) {
        const capX = Math.max(0, Math.round(bl));
        const capW = Math.min(3, leftX1 - capX);
        if (capW > 0) rect(ctx, capX, y, capW, 1, mix(zone.bankCap, zone.landHaze, hazeT * 0.8));
        if (capX + 3 < leftX1) rect(ctx, capX + 3, y, 1, 1, mix(zone.bankDark, zone.landHaze, hazeT * 0.8));
      }
      // Water-side shadow lip
      const edgeX = Math.round(wl) - 2;
      if (edgeX > leftX0 && edgeX < leftX1 && edgeX >= 0 && edgeX < VIEW_W) {
        rect(ctx, edgeX, y, Math.min(2, leftX1 - edgeX), 1, mix(zone.bankEdge, zone.waterHaze, hazeT * 0.65));
      }
    }

    // Right bank
    if (rightX1 > rightX0) {
      const bw = rightX1 - rightX0;
      const baseTone = mix(zone.bankMid, zone.landHaze, hazeT * 0.8);
      rect(ctx, rightX0, y, bw, 1, baseTone);
      if (zone.bankKind === 'dock') {
        const band = Math.floor(s / 3.4);
        if (band !== prevRightWoodBand) {
          rect(ctx, rightX0, y, bw, 1, mix(zone.bankMortar, zone.landHaze, hazeT * 0.8));
          if (bw > 10) rect(ctx, rightX0 + 10, y, Math.max(0, bw - 12), 1, mix(zone.bankLight, zone.landHaze, hazeT * 0.8));
          prevRightWoodBand = band;
        } else if (dz < 70) {
          const r = hash2(Math.floor(s * 6.2) + 31, y * 7 + 2);
          const dx = rightX0 + 10 + Math.floor(r * Math.max(1, bw - 14));
          if (dx + 4 < rightX1) {
            rect(ctx, dx, y, 3 + Math.floor(hash2(y, Math.floor(s * 3)) * 8), 1, mix(zone.bankDark, zone.landHaze, hazeT * 0.8));
          }
        }
      } else {
        if (stoneSeam) {
          rect(ctx, rightX0, y, bw, 1, mix(zone.bankMortar, zone.landHaze, hazeT * 0.8));
        } else if (dz < 90) {
          const r = hash2(Math.floor(s * 4.1) + 17, y * 5 + 1);
          const dx = rightX0 + 10 + Math.floor(r * Math.max(1, bw - 16));
          const len = 2 + Math.floor(hash2(Math.floor(s * 2.3) + 9, y * 9 + 4) * 7) * clamp(scale * 0.35, 0.5, 1.8);
          if (dx + len < rightX1) {
            rect(ctx, dx, y, Math.min(len, rightX1 - dx), 1, mix(r > 0.5 ? zone.bankLight : zone.bankDark, zone.landHaze, hazeT * 0.75));
          }
        }
        if (zone.bankKind === 'plaza' && bw > 14) {
          const sp = hash2(Math.floor(s * 3.3) + 29, y * 3 + 2);
          if (sp > 0.72) {
            const dx = rightX0 + 10 + Math.floor(hash2(y, Math.floor(s * 3.3)) * Math.max(1, bw - 16));
            if (dx + 4 < rightX1) {
              rect(ctx, dx, y, 4, 1, mix(P.bushMid, zone.landHaze, hazeT * 0.7));
              px2(ctx, dx + 1, y - 1, mix(P.bushLight, zone.landHaze, hazeT * 0.7));
            }
          }
        }
      }
      // Land cap on outer edge
      if (br >= 0 && br < VIEW_W + 1) {
        const capX = Math.round(br) - 3;
        const from = Math.max(rightX0, capX);
        const capW = Math.min(3, rightX1 - from);
        if (capW > 0) rect(ctx, from, y, capW, 1, mix(zone.bankCap, zone.landHaze, hazeT * 0.8));
        if (from - 1 >= rightX0) rect(ctx, from - 1, y, 1, 1, mix(zone.bankDark, zone.landHaze, hazeT * 0.8));
      }
      // Water-side shadow lip
      const edgeX = Math.round(wr);
      if (edgeX >= rightX0 && edgeX + 2 <= rightX1 && edgeX >= 0 && edgeX < VIEW_W) {
        rect(ctx, edgeX, y, Math.min(2, rightX1 - edgeX), 1, mix(zone.bankEdge, zone.waterHaze, hazeT * 0.65));
      }
    }

    // Water body
    const xa = Math.max(0, Math.ceil(wl));
    const xb = Math.min(VIEW_W - 1, Math.floor(wr));
    if (xb >= xa) {
      const wave =
        Math.sin(s * 0.11 + time * 1.2) +
        0.55 * Math.sin(s * 0.27 - time * 0.75 + 1.7) +
        0.25 * Math.sin(s * 0.61 + time * 2.1 + y * 0.21);
      const tone = wave > 0.72 ? zone.light : wave > 0.05 ? zone.mid : wave > -0.68 ? zone.base : zone.deep;
      const waterColor = mix(tone, zone.waterHaze, hazeT);
      rect(ctx, xa, y, xb - xa + 1, 1, waterColor);

      // Fine horizontal variation band (adds pixel-art texture)
      if (dz < 120) {
        const bandId = Math.floor(s / 1.15);
        const bandTone = hash2(bandId, 3);
        if (bandTone > 0.76) {
          const bandColor = mix(mix(tone === zone.deep ? zone.base : zone.light, zone.base, 0.35), zone.waterHaze, hazeT);
          const x0 = xa + Math.floor(hash2(bandId, 7) * Math.max(1, xb - xa));
          const x1 = Math.min(xb, x0 + Math.floor(8 + hash2(bandId, 9) * 18 * clamp(scale * 0.6, 0.5, 1.9)));
          if (x1 > x0) rect(ctx, x0, y, x1 - x0, 1, bandColor);
        } else if (bandTone < 0.18) {
          const bandColor = mix(mix(zone.deep, zone.base, 0.45), zone.waterHaze, hazeT);
          const x0 = xa + Math.floor(hash2(bandId, 8) * Math.max(1, xb - xa));
          const x1 = Math.min(xb, x0 + Math.floor(5 + hash2(bandId, 10) * 11 * clamp(scale * 0.6, 0.5, 1.8)));
          if (x1 > x0) rect(ctx, x0, y, x1 - x0, 1, bandColor);
        }
      }

      // Ripple glints
      const rippleSeed = Math.floor(s * 4.4 + time * 2.0);
      const rippleCount = dz < 22 ? 4 + Math.floor(hash2(rippleSeed, y) * 4) : 1 + Math.floor(hash2(rippleSeed, y) * 3);
      const widthSpan = xb - xa;
      if (widthSpan > 6) {
        for (let k = 0; k < rippleCount; k++) {
          const h1 = hash2(rippleSeed + k * 131, y * 17 + k * 7 + 1);
          const h2 = hash2(y * 13 + k * 31 + 5, rippleSeed + k * 53);
          const lat = -0.92 + h1 * 1.84;
          const cxr = Math.round(centerX + lat * waterHalf);
          if (cxr <= xa + 1 || cxr >= xb - 1) continue;
          const len = Math.max(1, Math.round((1.4 + h2 * 4.4) * clamp(scale * 0.38, 0.35, 2.4)));
          const start = clamp(cxr - Math.floor(len / 2), xa, xb - len + 1);
          const realLen = Math.min(len, xb - start + 1);
          if (realLen <= 0) continue;
          const color = h2 > 0.64 ? zone.rippleHi : zone.ripple;
          rect(ctx, start, y, realLen, 1, mix(color, zone.waterHaze, hazeT * 0.9));
        }
      }

      // Bank foam and near-edge water shadow
      const foamJitterL = hash2(Math.floor(s * 3.6 + time * 3.8), y * 3 + 11);
      const foamJitterR = hash2(Math.floor(s * 3.6 + time * 3.8) + 47, y * 3 + 17);
      const leftEdge = Math.round(wl);
      const rightEdge = Math.round(wr);
      if (leftEdge >= -4 && leftEdge < VIEW_W + 4) {
        const foamW = clamp(Math.round(1 + foamJitterL * 3 * clamp(scale * 0.35, 0.5, 1.8)), 1, 5);
        const fx0 = Math.max(xa, leftEdge);
        const fx1 = Math.min(xb + 1, leftEdge + foamW);
        if (fx1 > fx0 && s > 2) {
          rect(ctx, fx0, y, fx1 - fx0, 1, mix(foamJitterL > 0.28 ? zone.foam : zone.foamShade, zone.waterHaze, hazeT * 0.8));
          if (fx1 < xb) rect(ctx, fx1, y, 1, 1, mix(zone.foamShade, zone.waterHaze, hazeT * 0.8));
        }
        if (foamJitterL > 0.55 && dz < 60) {
          rect(ctx, Math.min(xb, leftEdge + foamW + 1), y, 1, 1, mix(zone.foam, zone.waterHaze, hazeT * 0.8));
        }
        if (leftEdge - 1 >= xa && leftEdge - 1 < VIEW_W) {
          rect(ctx, leftEdge - 1, y, 1, 1, mix(zone.deep, zone.waterHaze, hazeT * 0.7));
        }
      }
      if (rightEdge >= -3 && rightEdge < VIEW_W + 3) {
        const foamW = clamp(Math.round(1 + foamJitterR * 3 * clamp(scale * 0.35, 0.5, 1.8)), 1, 5);
        const fx1 = Math.min(xb + 1, rightEdge);
        const fx0 = Math.max(xa, rightEdge - foamW);
        if (fx1 > fx0 && s > 2) {
          rect(ctx, fx0, y, fx1 - fx0, 1, mix(foamJitterR > 0.28 ? zone.foam : zone.foamShade, zone.waterHaze, hazeT * 0.8));
          if (fx0 - 1 >= xa) rect(ctx, fx0 - 1, y, 1, 1, mix(zone.foamShade, zone.waterHaze, hazeT * 0.8));
        }
        if (foamJitterR > 0.55 && dz < 60) {
          const ex = Math.max(xa, rightEdge - foamW - 2);
          if (ex < xb) rect(ctx, ex, y, 1, 1, mix(zone.foam, zone.waterHaze, hazeT * 0.8));
        }
        if (rightEdge + 1 > xa && rightEdge + 1 <= xb) {
          rect(ctx, rightEdge + 1, y, 1, 1, mix(zone.deep, zone.waterHaze, hazeT * 0.7));
        }
      }
    }
  }
}

function px2(ctx: Ctx, x: number, y: number, color: string): void {
  rect(ctx, x, y, 1, 1, color);
}
