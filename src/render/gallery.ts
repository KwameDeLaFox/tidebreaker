import { PALETTE as P, hash2 } from '../art/palette';
import { BASE_HALF_WIDTH } from '../game/constants';
import { fillPoly, px, rect, type Ctx, type Point } from '../art/pixel';
import { GALLERY, inGalleryGap } from './sceneryBeats';
import type { RenderView } from './depth';
import { project, type Camera } from './projection';
import type { Track } from '../game/track';

const GALLERY_SEED = 211;

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

/** Height of the vault and frame opening at a lateral position. */
export function galleryOpeningAt(lat: number): number {
  const a = Math.min(1, Math.abs(lat) / GALLERY.innerLat);
  return GALLERY.springH + GALLERY.riseH * Math.sqrt(Math.max(0, 1 - a * a));
}

export interface GalleryFrameItem {
  s: number;
  frameS: number;
}

/** Frames sorted for the world pass; each is sorted by its own track position. */
export function galleryFrameItems(camS: number, farDist: number): GalleryFrameItem[] {
  const out: GalleryFrameItem[] = [];
  for (let s = GALLERY.startS + 0.5; s <= GALLERY.endS; s += GALLERY.frameSpacing) {
    if (s > camS + 0.9 && s <= camS + farDist) out.push({ s, frameS: s });
  }
  if (
    GALLERY.endS > camS + 0.9 &&
    GALLERY.endS <= camS + farDist &&
    out[out.length - 1]?.frameS !== GALLERY.endS
  ) {
    out.push({ s: GALLERY.endS, frameS: GALLERY.endS });
  }
  return out;
}

function paintGalleryStone(
  ctx: Ctx,
  view: RenderView,
  x: number,
  yTop: number,
  yBottom: number,
  coord: number,
  bottomH: number,
  topH: number,
  seed: number,
  pillar: boolean,
  colW = 1,
): void {
  const top = Math.max(-2, Math.round(yTop));
  const bot = Math.min(view.height + 2, Math.round(yBottom));
  if (bot - top < 1) return;
  const spanM = Math.max(0.05, topH - bottomH);
  const bands = Math.max(2, Math.min(4, Math.round(spanM / 1.5)));
  const bucket = Math.floor(coord / 2.7);
  const hpx = bot - top;
  for (let i = 0; i < bands; i++) {
    const y0 = Math.round(top + (hpx * i) / bands);
    const y1 = Math.round(top + (hpx * (i + 1)) / bands);
    if (y1 <= y0) continue;
    const r = hash2(bucket * 3 + seed + (pillar ? 7 : 0), i * 11 + 3);
    const col =
      r < 0.24 ? P.ruinCliffShade : r < 0.68 ? P.ruinCliffLight : r < 0.9 ? P.ruinCliffMid : P.ruinCliffHi;
    rect(ctx, x, y0, colW, y1 - y0, col);
    if (y1 - y0 >= 3) {
      px(ctx, x, y0, r > 0.4 ? P.ruinCliffHi : P.ruinCliffLight);
      px(ctx, x, y1 - 1, P.ruinCliffDeep);
    }
  }
  const cp = ((coord % 6.4) + 6.4) % 6.4;
  if (cp < 0.1) {
    rect(ctx, x, Math.max(0, top), colW, Math.max(1, bot - Math.max(0, top)), P.ruinCliffDeep);
  } else if (cp > 6.12) {
    px(ctx, x, Math.max(0, top), P.ruinCliffShade);
  }
  const cl = Math.floor((coord + seed * 0.37) / 2.4);
  if (hash2(cl + seed, 9) < 0.52) {
    const cap = Math.min(hpx, 2 + Math.floor(hash2(cl + seed, 13) * 4));
    if (top >= 0) {
      rect(ctx, x, top, colW, cap, P.ruinCliffMoss);
      if (hash2(cl + seed, 17) > 0.55) px(ctx, x, top, P.ruinCliffMossLight);
    }
  }
}

/** One stone rib frame of the covered gallery. */
export function drawGalleryFrame(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
  s: number,
): void {
  if (!view.depth || s <= cam.s + 9.5) return;
  const pL = project(view, cam, track, bend, s, -GALLERY.outerLat, 0);
  const pR = project(view, cam, track, bend, s, GALLERY.outerLat, 0);
  if (!pL || !pR) return;
  const xL = pL.x;
  const xR = pR.x;
  if (Math.abs(xR - xL) < 0.5) return;
  if (Math.max(xL, xR) < -6 || Math.min(xL, xR) > view.width + 6) return;
  const x0 = Math.max(-2, Math.floor(Math.min(xL, xR)));
  const x1 = Math.min(view.width + 2, Math.ceil(Math.max(xL, xR)));
  const localE = track.elevationAt(s);
  const pxPerM = (pL.scale + pR.scale) * 0.5;
  const faceW = x1 - x0;
  const colW = faceW > 520 ? 4 : faceW > 260 ? 3 : faceW > 120 ? 2 : 1;

  for (let x = x0; x <= x1; x += colW) {
    const t = clamp((x + colW * 0.5 - xL) / (xR - xL), 0, 1);
    const lat = -GALLERY.outerLat + GALLERY.outerLat * 2 * t;
    const absLat = Math.abs(lat);
    const yBase = pL.y + (pR.y - pL.y) * t;
    const scale = pL.scale + (pR.scale - pL.scale) * t;
    const coord = lat * BASE_HALF_WIDTH;

    if (absLat >= GALLERY.innerLat) {
      const yTop = yBase - GALLERY.topH * scale;
      paintGalleryStone(ctx, view, x, yTop, yBase, coord, localE, localE + GALLERY.topH, GALLERY_SEED, true, colW);
      continue;
    }

    const openH = galleryOpeningAt(lat);
    const yArch = yBase - openH * scale;
    const yTop = yBase - GALLERY.topH * scale;
    paintGalleryStone(
      ctx,
      view,
      x,
      yTop,
      yArch,
      coord,
      localE + openH,
      localE + GALLERY.topH,
      GALLERY_SEED + 3,
      false,
      colW,
    );
    const ay = Math.round(yArch);
    if (ay >= 0 && ay < view.height) {
      rect(ctx, x, ay + 1, colW, 1, P.ruinCliffDeep);
      rect(ctx, x, ay, colW, 1, P.ruinStoneHi);
    }
  }

  // Sparse hanging roots and moss along the arch soffit, grouped by column.
  const step = 0.42;
  for (let lat = -GALLERY.innerLat + 0.2; lat < GALLERY.innerLat - 0.15; lat += step) {
    const la = lat + (hash2(Math.floor(lat * 11) + GALLERY_SEED, 83) - 0.5) * 0.2;
    const t = (la + GALLERY.outerLat) / (GALLERY.outerLat * 2);
    const x = Math.round(xL + (xR - xL) * t);
    if (x < 0 || x >= view.width) continue;
    const yArch = pL.y - galleryOpeningAt(la) * pxPerM;
    const ay = Math.round(yArch);
    if (ay < -10 || ay > view.height + 2) continue;
    const rootSeed = Math.floor(la * 12) + GALLERY_SEED;
    if (hash2(rootSeed, 61) > 0.58) {
      const len = 3 + Math.floor(hash2(rootSeed, 67) * 10);
      for (let j = 0; j < len; j++) {
        if (j > 3 && j % 5 === 0) continue;
        px(
          ctx,
          x + (j > 3 && hash2(rootSeed, 71) > 0.5 ? 1 : 0),
          ay + 2 + j,
          j < 2 ? P.ruinLeafDark : j % 3 === 0 ? P.ruinVine : P.ruinTrunkDark,
        );
      }
    }
    if (hash2(rootSeed, 73) > 0.6) {
      rect(ctx, x - 1, ay, 3 + Math.floor(hash2(rootSeed, 79) * 3), 2, P.ruinCliffMoss);
      px(ctx, x, ay, P.ruinCliffMossLight);
    }
    // Small bright rock glints on the arch rim.
    if (hash2(rootSeed, 89) > 0.68) px(ctx, x, ay - 1, P.ruinStoneHi);
  }
}

/** Curved vault, rib shading, skylight gaps, and roots drawn after the boat. */
export function drawGalleryOverhead(
  ctx: Ctx,
  view: RenderView,
  cam: Camera,
  track: Track,
  bend: Float32Array,
): void {
  if (!view.depth) return;
  if (cam.s < GALLERY.startS - 26 || cam.s > GALLERY.endS - 0.2) return;
  const near = Math.max(GALLERY.startS + 0.2, cam.s + 1.0);
  const far = Math.min(GALLERY.endS - 0.1, cam.s + 95);
  if (far - near < 0.4) return;

  const LAT_STEPS = 8;
  const colors = ['#16211f', '#1b2926', '#22332f', '#273b36', '#22332f', '#1b2926', '#16211f', '#0f1716'];

  // Vault surface from far to near, broken by open skylight gaps.
  const step = 4;
  for (let sb = far; sb > near + 0.01; sb -= step) {
    const sa = Math.max(near, sb - step);
    if (inGalleryGap((sa + sb) * 0.5)) continue;
    for (let i = 0; i < LAT_STEPS; i++) {
      const latA = -GALLERY.innerLat + (i / LAT_STEPS) * GALLERY.innerLat * 2;
      const latB = -GALLERY.innerLat + ((i + 1) / LAT_STEPS) * GALLERY.innerLat * 2;
      const hA = galleryOpeningAt(latA) + 0.04;
      const hB = galleryOpeningAt(latB) + 0.04;
      const aA = project(view, cam, track, bend, sa, latA, hA);
      const aB = project(view, cam, track, bend, sa, latB, hB);
      const bB = project(view, cam, track, bend, sb, latB, hB);
      const bA = project(view, cam, track, bend, sb, latA, hA);
      if (!aA || !aB || !bB || !bA) continue;
      const quad: Point[] = [
        [aA.x, aA.y],
        [aB.x, aB.y],
        [bB.x, bB.y],
        [bA.x, bA.y],
      ];
      fillPoly(ctx, quad, colors[Math.min(colors.length - 1, i)]);
    }
  }

  // Rib bands at the frame positions under the vault.
  for (let fs = GALLERY.startS + 0.5; fs <= GALLERY.endS; fs += GALLERY.frameSpacing) {
    if (fs < near - 0.4 || fs > far + 0.4) continue;
    const sa = Math.max(near, fs - 0.28);
    const sb = Math.min(far, fs + 0.28);
    if (sb - sa < 0.05 || inGalleryGap(fs)) continue;
    for (let i = 0; i < LAT_STEPS; i++) {
      const latA = -GALLERY.innerLat + (i / LAT_STEPS) * GALLERY.innerLat * 2;
      const latB = -GALLERY.innerLat + ((i + 1) / LAT_STEPS) * GALLERY.innerLat * 2;
      const hA = galleryOpeningAt(latA) - 0.02;
      const hB = galleryOpeningAt(latB) - 0.02;
      const aA = project(view, cam, track, bend, sa, latA, hA);
      const aB = project(view, cam, track, bend, sa, latB, hB);
      const bB = project(view, cam, track, bend, sb, latB, hB);
      const bA = project(view, cam, track, bend, sb, latA, hA);
      if (!aA || !aB || !bB || !bA) continue;
      fillPoly(
        ctx,
        [
          [aA.x, aA.y],
          [aB.x, aB.y],
          [bB.x, bB.y],
          [bA.x, bA.y],
        ],
        i % 3 === 0 ? P.ruinStoneDark : '#1a2523',
      );
    }
  }

  // Hanging roots from the vault, only outside skylight gaps.
  for (let k = 0; k < 12; k++) {
    const sPos = cam.s + 4.5 + k * 3.4 + hash2(k, 91) * 2.2;
    if (sPos > GALLERY.endS - 1 || sPos < GALLERY.startS || inGalleryGap(sPos)) continue;
    const lat = -0.78 + hash2(k, 97) * 1.56;
    const h = galleryOpeningAt(lat) - 0.18;
    const p = project(view, cam, track, bend, sPos, lat, h);
    if (!p) continue;
    const len = 5 + Math.floor(hash2(k, 101) * 13);
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    for (let j = 0; j < len; j++) {
      if (j > 4 && j % 6 === 0) continue;
      px(ctx, x + (j > 4 && hash2(k, 107) > 0.6 ? 1 : 0), y + j, j < 3 ? P.ruinLeafDark : j % 4 === 0 ? P.ruinVine : P.ruinTrunkDark);
    }
    px(ctx, x - 1, y + Math.floor(len * 0.5), P.ruinLeafMid);
    px(ctx, x + 1, y + Math.floor(len * 0.7), P.ruinLeafDark);
  }
}
