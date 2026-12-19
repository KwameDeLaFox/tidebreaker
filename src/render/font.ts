import { PALETTE as P } from '../art/palette';
import { createCanvas, getCtx, type Ctx } from '../art/pixel';

const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'],
  "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '>': ['#....', '.#...', '..#..', '...#.', '..#..', '.#...', '#....'],
  '<': ['....#', '...#.', '..#..', '.#...', '..#..', '...#.', '....#'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
};

const ORDER = Object.keys(GLYPHS);
const INDEX = new Map<string, number>(ORDER.map((ch, i) => [ch, i]));
const COLS = 12;
const CELL_W = 8;
const CELL_H = 10;
const ROWS = Math.ceil(ORDER.length / COLS);
const ATLAS_W = COLS * CELL_W;
const ATLAS_H = ROWS * CELL_H;

export interface TextStyle {
  color: string;
  outline?: string | null;
  shadow?: string | null;
}

export type TextAlign = 'left' | 'center' | 'right';

interface Atlas {
  canvas: HTMLCanvasElement;
}

const atlasCache = new Map<string, Atlas>();

function glyphPixels(ch: string): string[] {
  return GLYPHS[ch] ?? GLYPHS['?'];
}

function getAtlas(style: TextStyle): Atlas {
  const outline = style.outline === undefined ? P.hudInk : style.outline;
  const shadow = style.shadow === undefined ? null : style.shadow;
  const key = `${style.color}|${outline ?? ''}|${shadow ?? ''}`;
  const existing = atlasCache.get(key);
  if (existing) return existing;

  const canvas = createCanvas(ATLAS_W, ATLAS_H);
  const ctx = getCtx(canvas);
  for (let i = 0; i < ORDER.length; i++) {
    const ch = ORDER[i];
    const gx = (i % COLS) * CELL_W;
    const gy = Math.floor(i / COLS) * CELL_H;
    const rows = glyphPixels(ch);
    // Shadow first, offset down and right.
    if (shadow) {
      ctx.fillStyle = shadow;
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 5; x++) {
          if (rows[y][x] === '#') ctx.fillRect(gx + 1 + x + 1, gy + 1 + y + 1, 1, 1);
        }
      }
    }
    // Outline ring.
    if (outline) {
      ctx.fillStyle = outline;
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 5; x++) {
          if (rows[y][x] !== '#') continue;
          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              if (ox === 0 && oy === 0) continue;
              ctx.fillRect(gx + 1 + x + ox, gy + 1 + y + oy, 1, 1);
            }
          }
        }
      }
    }
    // Core pixels.
    ctx.fillStyle = style.color;
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        if (rows[y][x] === '#') ctx.fillRect(gx + 1 + x, gy + 1 + y, 1, 1);
      }
    }
  }

  const atlas = { canvas };
  atlasCache.set(key, atlas);
  return atlas;
}

export function measureText(text: string, scale = 1): number {
  const normalized = text.toUpperCase();
  let width = 0;
  for (const ch of normalized) {
    width += ch === ' ' ? 4 : 6;
  }
  if (width > 0) width -= 1;
  return width * scale;
}

export function drawText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  style: TextStyle,
  scale = 1,
  align: TextAlign = 'left',
): void {
  const normalized = text.toUpperCase();
  const atlas = getAtlas(style);
  const width = measureText(normalized, scale);
  let penX = Math.round(x);
  if (align === 'center') penX = Math.round(x - width / 2);
  else if (align === 'right') penX = Math.round(x - width);
  const py = Math.round(y);

  ctx.imageSmoothingEnabled = false;
  for (const ch of normalized) {
    if (ch === ' ') {
      penX += 4 * scale;
      continue;
    }
    const index = INDEX.get(ch) ?? INDEX.get('?')!;
    const sx = (index % COLS) * CELL_W;
    const sy = Math.floor(index / COLS) * CELL_H;
    ctx.drawImage(
      atlas.canvas,
      sx,
      sy,
      CELL_W,
      CELL_H,
      penX - scale,
      py - scale,
      CELL_W * scale,
      CELL_H * scale,
    );
    penX += 6 * scale;
  }
}

/** Draws text with a quick color change without changing the atlas cache size. */
export const FONT_STYLES = {
  white: { color: P.hudWhite, outline: P.hudInk } satisfies TextStyle,
  yellow: { color: P.hudYellow, outline: P.hudInk } satisfies TextStyle,
  dim: { color: P.hudDim, outline: P.hudInk } satisfies TextStyle,
  cyan: { color: P.hudCyan, outline: P.hudInk } satisfies TextStyle,
  green: { color: P.hudGreen, outline: P.hudInk } satisfies TextStyle,
  red: { color: P.hudRed, outline: P.hudInk } satisfies TextStyle,
  orange: { color: P.orangeLight, outline: P.hudInk } satisfies TextStyle,
  gold: { color: P.gateLight, outline: P.gateOutline, shadow: '#3f240b' } satisfies TextStyle,
  title: { color: P.gateLight, outline: P.gateOutline, shadow: '#5b2c0b' } satisfies TextStyle,
  titleWhite: { color: P.hudWhite, outline: P.hudInk, shadow: '#0b1a1d' } satisfies TextStyle,
  smallInk: { color: P.midWallDeep, outline: null } satisfies TextStyle,
} as const;
