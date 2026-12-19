import {
  createCanvas,
  fillPoly,
  fillPolySym,
  getCtx,
  line,
  mirrorPts,
  pixelDisc,
  pixelEllipse,
  px,
  rect,
  strokePoly,
  vline,
  type Ctx,
  type Point,
} from './pixel';
import { PALETTE as P } from './palette';

export interface Sprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

export interface PropSprite extends Sprite {
  worldWidth: number;
}

export const BOAT_W = 192;
export const BOAT_H = 132;
export const BOAT_CX = 96;

export interface BoatColors {
  outline: string;
  purpleDark: string;
  purpleMid: string;
  purpleLight: string;
  purpleHi: string;
  limeDark: string;
  limeMid: string;
  limeLight: string;
  limeHi: string;
  orangeDark: string;
  orange: string;
  orangeLight: string;
  orangeHi: string;
  metalDark: string;
  metalMid: string;
  metalLight: string;
  metalHi: string;
  metalEdge: string;
  redLight: string;
  redDark: string;
}

const PLAYER_BOAT: BoatColors = {
  outline: P.outline,
  purpleDark: P.purpleDark,
  purpleMid: P.purpleMid,
  purpleLight: P.purpleLight,
  purpleHi: P.purpleHi,
  limeDark: P.limeDark,
  limeMid: P.limeMid,
  limeLight: P.limeLight,
  limeHi: P.limeHi,
  orangeDark: P.orangeDark,
  orange: P.orange,
  orangeLight: P.orangeLight,
  orangeHi: P.orangeHi,
  metalDark: P.metalDark,
  metalMid: P.metalMid,
  metalLight: P.metalLight,
  metalHi: P.metalHi,
  metalEdge: P.metalEdge,
  redLight: P.redLight,
  redDark: P.redDark,
};

const GHOST_BOAT: BoatColors = {
  outline: P.ghostOutline,
  purpleDark: P.ghostDark,
  purpleMid: P.ghostMid,
  purpleLight: P.ghostLight,
  purpleHi: P.ghostHi,
  limeDark: P.ghostLimeDark,
  limeMid: P.ghostLimeMid,
  limeLight: P.ghostLimeLight,
  limeHi: P.ghostLimeHi,
  orangeDark: P.ghostOrangeDark,
  orange: P.ghostOrange,
  orangeLight: P.ghostOrangeLight,
  orangeHi: P.ghostOrangeHi,
  metalDark: P.ghostDark,
  metalMid: P.ghostMid,
  metalLight: P.ghostLight,
  metalHi: P.ghostHi,
  metalEdge: P.ghostOutline,
  redLight: P.ghostLimeLight,
  redDark: P.ghostLimeDark,
};

function buildWing(ctx: Ctx, c: BoatColors): void {
  const outer: Point[] = [
    [70, 65],
    [12, 59],
    [2, 69],
    [5, 81],
    [40, 90],
    [68, 97],
  ];
  fillPolySym(ctx, outer, c.purpleDark, BOAT_CX);
  strokePoly(ctx, outer, c.outline, 2);
  strokePoly(ctx, mirrorPts(outer, BOAT_CX), c.outline, 2);

  const inner: Point[] = [
    [68, 69],
    [14, 63],
    [6, 71],
    [9, 79],
    [41, 87],
    [66, 92],
  ];
  fillPolySym(ctx, inner, c.purpleMid, BOAT_CX);

  const lime: Point[] = [
    [67, 71],
    [13, 65],
    [7, 71],
    [15, 75],
    [45, 82],
    [66, 84],
  ];
  fillPolySym(ctx, lime, c.limeMid, BOAT_CX);

  const orange: Point[] = [
    [66, 84],
    [45, 82],
    [15, 75],
    [11, 76],
    [13, 80],
    [43, 88],
    [66, 92],
  ];
  fillPolySym(ctx, orange, c.orange, BOAT_CX);

  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    line(ctx, fx(64), 72, fx(15), 66, c.limeLight, 1);
    line(ctx, fx(62), 72, fx(18), 67, c.limeHi, 1);
    line(ctx, fx(60), 86, fx(45), 84, c.orangeLight, 1);
    line(ctx, fx(44), 89, fx(18), 82, c.orangeDark, 1);
    line(ctx, fx(28), 88, fx(12), 82, c.purpleLight, 1);
    // Wing tip glint and panel bolt
    rect(ctx, fx(5), 69, 2, 6, c.limeLight);
    px(ctx, fx(6), 70, c.limeHi);
    px(ctx, fx(40), 85, c.purpleHi);
    px(ctx, fx(42), 92, c.orangeHi);
  }
}

function buildPods(ctx: Ctx, c: BoatColors): void {
  const body: Point[] = [
    [60, 54],
    [78, 58],
    [84, 78],
    [79, 102],
    [68, 112],
    [43, 113],
    [32, 105],
    [38, 82],
    [46, 66],
  ];
  fillPolySym(ctx, body, c.metalDark, BOAT_CX);
  strokePoly(ctx, body, c.outline, 2);
  strokePoly(ctx, mirrorPts(body, BOAT_CX), c.outline, 2);

  const inner: Point[] = [
    [58, 58],
    [74, 61],
    [79, 78],
    [75, 100],
    [65, 107],
    [45, 108],
    [37, 102],
    [43, 82],
    [50, 68],
  ];
  fillPolySym(ctx, inner, c.metalMid, BOAT_CX);

  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    const poly = (pts: Point[], color: string) =>
      fillPoly(
        ctx,
        pts.map(([x, y]) => [fx(x), y] as Point),
        color,
      );
    poly(
      [
        [50, 69],
        [58, 59],
        [65, 60],
        [56, 86],
        [49, 103],
        [40, 101],
        [44, 83],
      ],
      c.metalLight,
    );
    poly(
      [
        [69, 71],
        [77, 75],
        [74, 98],
        [66, 104],
        [64, 96],
        [71, 84],
      ],
      c.metalDark,
    );
    line(ctx, fx(53), 67, fx(46), 88, c.metalHi, 1);
    line(ctx, fx(48), 74, fx(44), 88, c.metalHi, 1);
    line(ctx, fx(70), 78, fx(67), 92, c.metalHi, 1);
    line(ctx, fx(61), 60, fx(58), 72, c.metalHi, 1);
  }

  // Purple shrouds over the pods
  const shroud: Point[] = [
    [46, 64],
    [60, 54],
    [65, 61],
    [55, 80],
    [45, 93],
    [34, 103],
    [36, 89],
    [42, 74],
  ];
  fillPolySym(ctx, shroud, c.purpleMid, BOAT_CX);
  strokePoly(ctx, shroud, c.outline, 2);
  strokePoly(ctx, mirrorPts(shroud, BOAT_CX), c.outline, 2);

  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    const poly = (pts: Point[], color: string) =>
      fillPoly(
        ctx,
        pts.map(([x, y]) => [fx(x), y] as Point),
        color,
      );
    poly(
      [
        [48, 65],
        [57, 59],
        [60, 61],
        [50, 80],
        [41, 92],
        [37, 99],
        [38, 89],
        [43, 76],
      ],
      c.purpleLight,
    );
    line(ctx, fx(51), 64, fx(41), 83, c.purpleHi, 1);
    line(ctx, fx(59), 59, fx(50), 78, c.limeMid, 3);
    line(ctx, fx(58), 60, fx(48), 81, c.limeLight, 1);
    line(ctx, fx(55), 72, fx(46), 89, c.orange, 2);
    line(ctx, fx(52), 78, fx(44), 93, c.orangeDark, 1);
    px(ctx, fx(49), 84, c.limeHi);
    px(ctx, fx(47), 72, c.purpleHi);
  }

  // Thruster nozzles
  for (const dir of [1, -1]) {
    const cx = dir === 1 ? 57 : 135;
    const cy = 108;
    pixelEllipse(ctx, cx, cy, 18, 10, c.outline);
    pixelEllipse(ctx, cx, cy - 1, 16, 8, c.metalMid);
    pixelEllipse(ctx, cx, cy - 2, 14, 6, c.metalLight);
    pixelEllipse(ctx, cx, cy - 1, 11, 4, c.metalDark);
    rect(ctx, cx - 15, cy - 7, 30, 2, c.metalHi);
    px(ctx, cx - 13, cy - 7, c.metalHi);
    px(ctx, cx + 11, cy - 7, c.metalHi);
    rect(ctx, cx - 11, cy - 8, 22, 2, c.metalDark);
    // Glow inside the nozzle
    pixelEllipse(ctx, cx, cy + 1, 9, 4, c.orangeDark);
    pixelEllipse(ctx, cx, cy + 1, 7, 3, c.orange);
    pixelEllipse(ctx, cx, cy + 2, 4, 2, c.orangeLight);
    px(ctx, cx - 2, cy + 2, c.orangeHi);
    px(ctx, cx + 1, cy + 2, c.orangeHi);
    // Mount brackets
    rect(ctx, cx - 17, cy - 9, 4, 3, c.metalEdge);
    rect(ctx, cx + 14, cy - 9, 4, 3, c.metalEdge);
  }
}

function buildHull(ctx: Ctx, c: BoatColors): void {
  const outer: Point[] = [
    [96, 1],
    [107, 5],
    [112, 18],
    [114, 38],
    [127, 52],
    [142, 74],
    [148, 96],
    [140, 112],
    [126, 131],
    [66, 131],
    [52, 112],
    [44, 96],
    [50, 74],
    [65, 52],
    [78, 38],
    [80, 18],
    [85, 5],
  ];
  fillPoly(ctx, outer, c.purpleDark);
  strokePoly(ctx, outer, c.outline, 2);

  const inner: Point[] = [
    [96, 5],
    [105, 8],
    [109, 20],
    [111, 40],
    [123, 54],
    [138, 75],
    [143, 95],
    [136, 110],
    [123, 127],
    [69, 127],
    [56, 110],
    [49, 95],
    [54, 75],
    [69, 54],
    [81, 40],
    [83, 20],
    [87, 8],
  ];
  fillPoly(ctx, inner, c.purpleMid);

  const shade: Point[] = [
    [54, 94],
    [70, 86],
    [82, 106],
    [80, 123],
    [68, 125],
    [57, 110],
    [50, 96],
  ];
  fillPolySym(ctx, shade, c.purpleDark, BOAT_CX);

  const shoulder: Point[] = [
    [84, 22],
    [82, 40],
    [68, 56],
    [54, 78],
    [52, 94],
    [56, 94],
    [61, 82],
    [74, 62],
    [86, 46],
    [88, 24],
  ];
  fillPolySym(ctx, shoulder, c.purpleLight, BOAT_CX);

  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    line(ctx, fx(86), 22, fx(84), 40, c.purpleHi, 1);
    line(ctx, fx(84), 41, fx(71), 56, c.purpleHi, 1);
    line(ctx, fx(70), 58, fx(57), 79, c.purpleHi, 1);
    px(ctx, fx(83), 31, c.purpleHi);
    px(ctx, fx(78), 47, c.purpleHi);
    px(ctx, fx(66), 63, c.purpleHi);
    px(ctx, fx(61), 73, c.purpleLight);
    line(ctx, fx(70), 87, fx(62), 96, c.purpleLight, 1);
    line(ctx, fx(57), 109, fx(68), 123, c.purpleHi, 1);
    px(ctx, fx(60), 106, c.purpleLight);
  }

  // Cross seam under the gray engine bay
  line(ctx, 64, 64, 128, 64, c.purpleDark, 2);
  line(ctx, 67, 65, 125, 65, c.purpleLight, 1);
}

function buildLimeCowl(ctx: Ctx, c: BoatColors): void {
  const outer: Point[] = [
    [96, 1],
    [105, 4],
    [109, 14],
    [111, 30],
    [104, 37],
    [88, 37],
    [81, 30],
    [83, 14],
    [87, 4],
  ];
  fillPoly(ctx, outer, c.limeDark);
  strokePoly(ctx, outer, c.outline, 2);

  const inner: Point[] = [
    [96, 4],
    [102, 6],
    [105, 15],
    [107, 28],
    [102, 33],
    [90, 33],
    [85, 28],
    [87, 15],
    [90, 6],
  ];
  fillPoly(ctx, inner, c.limeMid);

  fillPoly(
    ctx,
    [
      [92, 5],
      [88, 15],
      [86, 27],
      [90, 31],
      [93, 28],
      [92, 18],
      [95, 7],
    ],
    c.limeLight,
  );
  line(ctx, 92, 7, 89, 20, c.limeHi, 1);
  line(ctx, 90, 22, 89, 28, c.limeHi, 1);
  rect(ctx, 94, 6, 4, 27, c.limeDark);
  line(ctx, 96, 5, 96, 32, c.limeDark, 2);
  rect(ctx, 97, 8, 3, 2, c.limeLight);
  rect(ctx, 98, 14, 2, 7, c.limeLight);
  rect(ctx, 98, 16, 1, 4, c.limeHi);
  line(ctx, 95, 33, 99, 33, c.limeDark, 1);
  // Rear cowl slots
  rect(ctx, 91, 29, 3, 2, c.limeDark);
  rect(ctx, 99, 29, 3, 2, c.limeDark);
  px(ctx, 100, 30, c.metalDark);
}

function buildEngineBay(ctx: Ctx, c: BoatColors): void {
  const outer: Point[] = [
    [84, 34],
    [108, 34],
    [117, 62],
    [75, 62],
  ];
  fillPoly(ctx, outer, c.metalEdge);
  const inner: Point[] = [
    [86, 37],
    [106, 37],
    [112, 59],
    [80, 59],
  ];
  fillPoly(ctx, inner, c.metalMid);

  // Lime rails beside the engine bay
  const rail: Point[] = [
    [80, 34],
    [86, 35],
    [83, 62],
    [73, 65],
    [71, 61],
  ];
  fillPolySym(ctx, rail, c.limeMid, BOAT_CX);
  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    line(ctx, fx(83), 36, fx(78), 59, c.limeLight, 2);
    line(ctx, fx(81), 37, fx(77), 54, c.limeHi, 1);
    line(ctx, fx(78), 60, fx(73), 62, c.limeDark, 2);
    px(ctx, fx(78), 64, c.orange);
  }

  // Raised gray engine block
  const block: Point[] = [
    [89, 39],
    [103, 39],
    [108, 58],
    [84, 58],
  ];
  fillPoly(ctx, block, c.metalLight);
  fillPoly(
    ctx,
    [
      [95, 39],
      [103, 39],
      [108, 58],
      [95, 58],
    ],
    c.metalMid,
  );
  line(ctx, 89, 40, 84, 57, c.metalHi, 1);
  line(ctx, 95, 40, 95, 57, c.metalDark, 1);
  rect(ctx, 92, 42, 2, 14, c.metalDark);
  rect(ctx, 101, 43, 2, 13, c.metalDark);
  for (let i = 0; i < 4; i++) {
    const y = 43 + i * 4;
    rect(ctx, 85 + i * 0.5, y, 8, 2, c.metalEdge);
    rect(ctx, 86 + i * 0.5, y, 6, 1, c.metalDark);
    rect(ctx, 96, y, 9, 2, c.metalEdge);
    rect(ctx, 97, y, 7, 1, c.metalDark);
    px(ctx, 90 + i, y - 1, c.metalHi);
    px(ctx, 103, y - 1, c.metalHi);
  }
  rect(ctx, 88, 57, 20, 3, c.metalEdge);
  px(ctx, 92, 58, c.orange);
  px(ctx, 100, 58, c.orange);
}

function buildRearBlock(ctx: Ctx, c: BoatColors): void {
  const outer: Point[] = [
    [80, 67],
    [112, 67],
    [121, 97],
    [112, 117],
    [80, 117],
    [71, 97],
  ];
  fillPoly(ctx, outer, c.metalEdge);
  const inner: Point[] = [
    [83, 70],
    [109, 70],
    [116, 96],
    [108, 113],
    [84, 113],
    [76, 96],
  ];
  fillPoly(ctx, inner, c.metalMid);
  fillPoly(
    ctx,
    [
      [96, 70],
      [109, 70],
      [116, 96],
      [108, 113],
      [96, 113],
    ],
    c.metalDark,
  );
  line(ctx, 83, 71, 77, 95, c.metalHi, 1);
  line(ctx, 85, 111, 91, 113, c.metalLight, 1);

  // Lime top cap and spine
  fillPoly(
    ctx,
    [
      [86, 68],
      [106, 68],
      [109, 77],
      [83, 77],
    ],
    c.limeMid,
  );
  line(ctx, 87, 69, 105, 69, c.limeHi, 1);
  line(ctx, 85, 76, 107, 76, c.limeDark, 1);
  rect(ctx, 94, 69, 4, 8, c.limeDark);
  line(ctx, 96, 70, 96, 76, c.metalEdge, 1);

  // Mechanical vents
  for (let i = 0; i < 3; i++) {
    const y = 83 + i * 6;
    const inset = i * 1.5;
    rect(ctx, 85 + inset, y, 22 - inset * 2, 3, c.metalEdge);
    rect(ctx, 87 + inset, y + 1, 18 - inset * 2, 1, c.metalLight);
    px(ctx, 92, y, c.metalHi);
    px(ctx, 100, y, c.metalHi);
  }
  rect(ctx, 90, 100, 12, 8, c.metalEdge);
  rect(ctx, 92, 102, 8, 4, c.metalDark);
  line(ctx, 92, 101, 100, 101, c.metalHi, 1);
  px(ctx, 93, 103, c.orange);
  px(ctx, 99, 103, c.orange);
  px(ctx, 96, 106, c.orangeLight);

  // Tail lights and trim
  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    rect(ctx, fx(80), 101, 4, 4, c.metalEdge);
    rect(ctx, fx(81), 102, 2, 2, c.redLight);
    px(ctx, fx(81), 102, c.orangeHi);
    rect(ctx, fx(84), 78, 2, 3, c.orange);
    px(ctx, fx(84), 78, c.orangeHi);
    line(ctx, fx(86), 98, fx(84), 108, c.limeMid, 2);
  }
}

function buildDeckDetails(ctx: Ctx, c: BoatColors): void {
  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    const poly = (pts: Point[], color: string) =>
      fillPoly(
        ctx,
        pts.map(([x, y]) => [fx(x), y] as Point),
        color,
      );

    // Lime chevrons on the rear deck
    poly(
      [
        [72, 66],
        [77, 67],
        [72, 84],
        [62, 98],
        [58, 95],
        [67, 82],
      ],
      c.limeMid,
    );
    line(ctx, fx(74), 68, fx(66), 83, c.limeLight, 1);
    line(ctx, fx(72), 70, fx(66), 81, c.limeHi, 1);
    poly(
      [
        [62, 96],
        [58, 95],
        [58, 101],
        [64, 102],
      ],
      c.orange,
    );
    px(ctx, fx(60), 97, c.orangeLight);

    poly(
      [
        [68, 103],
        [73, 101],
        [80, 112],
        [76, 117],
        [70, 109],
      ],
      c.limeMid,
    );
    line(ctx, fx(71), 103, fx(76), 110, c.limeLight, 1);
    poly(
      [
        [72, 113],
        [77, 112],
        [79, 116],
        [74, 118],
      ],
      c.orange,
    );
    px(ctx, fx(76), 114, c.orangeHi);

    // Panel lines and glints
    line(ctx, fx(67), 100, fx(74), 99, c.purpleDark, 2);
    line(ctx, fx(59), 86, fx(54), 96, c.purpleHi, 1);
    px(ctx, fx(63), 91, c.purpleHi);
    px(ctx, fx(70), 97, c.purpleLight);
    px(ctx, fx(58), 104, c.purpleLight);
    px(ctx, fx(67), 117, c.purpleLight);
    px(ctx, fx(78), 79, c.purpleHi);
    rect(ctx, fx(61), 78, 2, 2, c.metalLight);
  }
}

function buildRearJet(ctx: Ctx, c: BoatColors): void {
  const housing: Point[] = [
    [84, 114],
    [108, 114],
    [113, 131],
    [79, 131],
  ];
  fillPoly(ctx, housing, c.metalEdge);
  fillPoly(
    ctx,
    [
      [87, 116],
      [105, 116],
      [109, 128],
      [83, 128],
    ],
    c.metalMid,
  );
  rect(ctx, 91, 119, 10, 8, c.metalEdge);
  rect(ctx, 92, 120, 8, 2, c.metalLight);
  rect(ctx, 93, 122, 6, 4, c.metalDark);
  px(ctx, 94, 124, c.orange);
  px(ctx, 97, 124, c.orange);
  line(ctx, 86, 118, 84, 127, c.metalHi, 1);
  line(ctx, 106, 118, 108, 127, c.metalDark, 1);
  for (const dir of [1, -1]) {
    const fx = (x: number) => (dir === 1 ? x : BOAT_CX * 2 - x);
    rect(ctx, fx(70), 128, 9, 3, c.purpleDark);
    rect(ctx, fx(71), 128, 7, 1, c.purpleLight);
    px(ctx, fx(64), 124, c.orange);
  }
}

export function buildBoat(colors: BoatColors): Sprite {
  const canvas = createCanvas(BOAT_W, BOAT_H);
  const ctx = getCtx(canvas);
  buildWing(ctx, colors);
  buildPods(ctx, colors);
  buildHull(ctx, colors);
  buildDeckDetails(ctx, colors);
  buildEngineBay(ctx, colors);
  buildRearBlock(ctx, colors);
  buildLimeCowl(ctx, colors);
  buildRearJet(ctx, colors);
  return { canvas, w: BOAT_W, h: BOAT_H };
}

function buildBarrel(): Sprite {
  const w = 18;
  const h = 22;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);

  pixelEllipse(ctx, 9, 19, 8, 3, P.barrelOutline);
  rect(ctx, 1, 4, 16, 15, P.barrelOutline);
  rect(ctx, 2, 4, 14, 15, P.barrelRed);
  pixelEllipse(ctx, 9, 4, 8, 3, P.barrelOutline);
  pixelEllipse(ctx, 9, 4, 7, 2, P.barrelTop);
  pixelEllipse(ctx, 7, 3, 4, 1, P.barrelTopLight);
  pixelEllipse(ctx, 9, 19, 7, 2, P.barrelDark);

  rect(ctx, 2, 6, 14, 2, P.barrelBand);
  rect(ctx, 3, 6, 12, 1, P.barrelBandLight);
  rect(ctx, 2, 15, 14, 2, P.barrelBand);
  rect(ctx, 3, 15, 12, 1, P.barrelBandLight);

  rect(ctx, 3, 8, 2, 7, P.barrelLight);
  rect(ctx, 3, 9, 1, 5, P.barrelHi);
  rect(ctx, 14, 8, 1, 7, P.barrelDark);
  px(ctx, 5, 5, P.barrelHi);
  px(ctx, 6, 5, P.barrelHi);

  // Hazard diamond
  rect(ctx, 8, 9, 2, 5, P.hazard);
  rect(ctx, 7, 10, 4, 3, P.hazard);
  px(ctx, 9, 10, P.barrelBand);
  px(ctx, 9, 12, P.barrelBand);
  px(ctx, 8, 11, P.hazardShadow);
  px(ctx, 10, 11, P.hazardShadow);
  px(ctx, 11, 9, P.barrelHi);
  px(ctx, 2, 7, P.barrelDark);
  rect(ctx, 1, 20, 4, 1, P.waterShadow);

  return { canvas, w, h };
}

function drawFrond(
  ctx: Ctx,
  cx: number,
  cy: number,
  tipX: number,
  tipY: number,
  lift: number,
  colors: { dark: string; mid: string; light: string; hi: string },
  flipLeaf = false,
): void {
  const mx = (cx + tipX) / 2;
  const my = Math.min(cy, tipY) - lift;
  const at = (t: number): [number, number] => {
    const u = 1 - t;
    return [
      u * u * cx + 2 * u * t * mx + t * t * tipX,
      u * u * cy + 2 * u * t * my + t * t * tipY,
    ];
  };

  let prev = at(0);
  for (let i = 1; i <= 22; i++) {
    const p = at(i / 22);
    line(ctx, prev[0], prev[1], p[0], p[1], colors.dark, 4);
    prev = p;
  }
  prev = at(0);
  for (let i = 1; i <= 22; i++) {
    const p = at(i / 22);
    line(ctx, prev[0], prev[1] - 1, p[0], p[1] - 1, colors.mid, 3);
    prev = p;
  }
  prev = at(0);
  for (let i = 1; i <= 22; i++) {
    const p = at(i / 22);
    line(ctx, prev[0] + (flipLeaf ? -1 : 0), prev[1] - 1, p[0] + (flipLeaf ? -1 : 0), p[1] - 1, colors.light, 1);
    prev = p;
  }
  // Leaflets break up the smooth curve into a palm silhouette.
  for (let i = 4; i <= 21; i += 2) {
    const p = at(i / 22);
    const q = at(Math.min(1, (i + 1) / 22));
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const side = i % 4 === 0 ? 1 : -1;
    const leaf = 3 + Math.round(i / 8);
    px(ctx, p[0] + nx * side * leaf, p[1] + ny * side * leaf, colors.mid);
    px(ctx, p[0] + nx * side * (leaf - 1), p[1] + ny * side * (leaf - 1), colors.mid);
    px(ctx, p[0] - nx * side * 2, p[1] - ny * side * 2, colors.dark);
  }
  const tip = at(1);
  px(ctx, tip[0], tip[1], colors.light);
}

function buildPalm(variant: number): PropSprite {
  const w = 58;
  const h = 78;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);
  const lean = variant % 2 === 0 ? 1 : -1;
  const crownX = 29 + lean * 3;
  const crownY = 28;

  // Trunk
  const steps = 34;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const y = 75 - t * 45;
    const x = 29 + lean * Math.sin(t * Math.PI * 0.55) * 7;
    const band = Math.floor(t * 12) % 2 === 0;
    rect(ctx, x - 3, y, 6, 2, P.palmTrunkDark);
    rect(ctx, x - 2, y, 4, 2, band ? P.palmTrunk : P.palmTrunkLight);
    rect(ctx, x - 2, y, 1, 1, P.palmTrunkLight);
    if (i % 4 === 0) rect(ctx, x - 4, y + 2, 8, 1, P.palmTrunkDark);
  }
  // Trunk base flare
  rect(ctx, 22, 73, 14, 4, P.palmTrunkDark);
  rect(ctx, 24, 73, 10, 2, P.palmTrunk);
  rect(ctx, 26, 72, 2, 1, P.palmTrunkLight);

  const colors = {
    dark: P.palmDark,
    mid: P.palmMid,
    light: P.palmLight,
    hi: P.palmHighlight,
  };

  // Coconuts
  pixelDisc(ctx, crownX - 3, crownY + 4, 3, P.palmTrunkDark);
  pixelDisc(ctx, crownX + 3, crownY + 4, 3, P.palmTrunkDark);
  pixelDisc(ctx, crownX, crownY + 6, 3, P.palmTrunkDark);
  pixelDisc(ctx, crownX - 4, crownY + 3, 2, P.palmTrunk);
  pixelDisc(ctx, crownX + 2, crownY + 3, 2, P.palmTrunk);
  px(ctx, crownX - 5, crownY + 2, P.palmTrunkLight);

  // Back fronds (darker)
  drawFrond(ctx, crownX, crownY, crownX - 24, crownY - 6, 12, colors, true);
  drawFrond(ctx, crownX, crownY, crownX + 24, crownY - 5, 12, colors, false);
  drawFrond(ctx, crownX, crownY, crownX - 20, crownY + 16, 5, colors, true);
  drawFrond(ctx, crownX, crownY, crownX + 21, crownY + 15, 5, colors, false);

  // Front fronds
  drawFrond(ctx, crownX, crownY, crownX - 12, crownY - 21, 8, colors, true);
  drawFrond(ctx, crownX, crownY, crownX + 13, crownY - 20, 8, colors, false);
  drawFrond(ctx, crownX, crownY, crownX - 1, crownY - 25, 4, colors, false);
  drawFrond(ctx, crownX, crownY, crownX - 26, crownY + 6, 2, colors, true);
  drawFrond(ctx, crownX, crownY, crownX + 26, crownY + 7, 2, colors, false);
  drawFrond(ctx, crownX, crownY, crownX + 8, crownY + 21, 2, colors, false);
  drawFrond(ctx, crownX, crownY, crownX - 9, crownY + 21, 2, colors, true);

  // Crown highlight
  pixelDisc(ctx, crownX, crownY, 3, P.palmDark);
  rect(ctx, crownX - 2, crownY - 2, 3, 2, P.palmLight);
  px(ctx, crownX + 2, crownY, P.palmHighlight);

  return { canvas, w, h, worldWidth: 5.6 };
}

function drawTinyBarrel(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  rect(ctx, x, y, w, h, P.barrelOutline);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, P.barrelRed);
  rect(ctx, x + 1, y + 1, 2, h - 2, P.barrelLight);
  rect(ctx, x + 1, y + Math.round(h * 0.28), w - 2, 1, P.barrelBand);
  rect(ctx, x + 1, y + Math.round(h * 0.65), w - 2, 1, P.barrelBand);
  rect(ctx, x + Math.round(w * 0.45), y + Math.round(h * 0.4), 2, 3, P.hazard);
}

function buildPier(variant: number): PropSprite {
  const w = 116;
  const h = 56;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);

  // Support posts in the water
  const postXs = [10, 34, 58, 82, 104];
  for (const px0 of postXs) {
    rect(ctx, px0, 37, 6, 19, P.woodEdge);
    rect(ctx, px0 + 1, 37, 4, 18, P.woodDark);
    rect(ctx, px0 + 1, 38, 1, 14, P.woodLight);
    rect(ctx, px0, 53, 6, 3, P.woodEdge);
    px(ctx, px0 + 4, 54, P.woodMid);
  }
  // Cross braces
  line(ctx, 14, 44, 36, 54, P.woodEdge, 2);
  line(ctx, 38, 44, 16, 54, P.woodEdge, 2);
  line(ctx, 62, 44, 84, 54, P.woodEdge, 2);
  line(ctx, 86, 44, 64, 54, P.woodEdge, 2);

  // Deck
  rect(ctx, 2, 31, 110, 10, P.woodEdge);
  rect(ctx, 3, 32, 108, 7, P.woodMid);
  rect(ctx, 3, 32, 108, 2, P.woodLight);
  for (let x = 8; x < 110; x += 9) {
    vline(ctx, x, 32, 7, P.woodDark);
    px(ctx, x + 2, 33, P.woodLight);
  }
  // Deck shadow face
  rect(ctx, 3, 39, 108, 4, P.woodDark);
  rect(ctx, 3, 39, 108, 1, P.woodMid);
  for (let x = 10; x < 110; x += 14) px(ctx, x, 41, P.woodEdge);

  // Mooring posts above the deck
  for (const px0 of [6, 99]) {
    rect(ctx, px0, 15, 6, 22, P.woodEdge);
    rect(ctx, px0 + 1, 15, 4, 21, P.woodMid);
    rect(ctx, px0 + 1, 15, 1, 19, P.woodLight);
    rect(ctx, px0, 14, 6, 3, P.woodLight);
    rect(ctx, px0 + 1, 12, 4, 2, P.woodMid);
    line(ctx, px0 + 5, 22, px0 + 5, 33, P.signCream, 1);
    px(ctx, px0 + 5, 26, P.stoneDark);
  }

  // Cargo
  if (variant % 2 === 0) {
    rect(ctx, 34, 19, 20, 17, P.woodEdge);
    rect(ctx, 35, 20, 18, 15, P.woodLight);
    rect(ctx, 35, 20, 18, 2, P.signCream);
    rect(ctx, 35, 33, 18, 2, P.woodMid);
    line(ctx, 36, 23, 52, 34, P.woodMid, 2);
    line(ctx, 52, 23, 36, 34, P.woodDark, 1);
    rect(ctx, 58, 23, 14, 13, P.woodEdge);
    rect(ctx, 59, 24, 12, 11, P.woodMid);
    rect(ctx, 59, 24, 12, 2, P.woodLight);
    line(ctx, 60, 27, 70, 34, P.woodDark, 1);
    line(ctx, 70, 27, 60, 34, P.woodLight, 1);
    drawTinyBarrel(ctx, 77, 16, 11, 15);
    drawTinyBarrel(ctx, 86, 18, 10, 13);
  } else {
    drawTinyBarrel(ctx, 30, 15, 12, 17);
    drawTinyBarrel(ctx, 42, 19, 11, 13);
    drawTinyBarrel(ctx, 62, 16, 12, 16);
    rect(ctx, 80, 19, 15, 14, P.woodEdge);
    rect(ctx, 81, 20, 13, 12, P.awningTeal);
    rect(ctx, 81, 20, 13, 2, P.awningTealLight);
    rect(ctx, 85, 24, 5, 4, P.signCream);
    px(ctx, 87, 26, P.awningRed);
  }
  // Rope coil
  pixelEllipse(ctx, 22, 35, 6, 2, P.signCream);
  pixelEllipse(ctx, 22, 34, 4, 1, P.stoneMid);
  px(ctx, 18, 34, P.woodEdge);

  return { canvas, w, h, worldWidth: 13.2 };
}

function buildCrane(variant: number): PropSprite {
  const w = 96;
  const h = 122;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);
  const boomLen = variant % 2 === 0 ? 1 : 0.86;

  // Base block and tracks
  rect(ctx, 10, 104, 50, 16, P.craneDark);
  rect(ctx, 12, 106, 46, 12, P.craneShadow);
  rect(ctx, 14, 107, 42, 4, P.craneGold);
  rect(ctx, 14, 107, 42, 1, P.craneLight);
  rect(ctx, 16, 114, 8, 4, P.craneDark);
  rect(ctx, 44, 114, 8, 4, P.craneDark);
  px(ctx, 18, 115, P.craneLight);
  px(ctx, 46, 115, P.craneLight);

  // Mast
  rect(ctx, 27, 28, 13, 78, P.craneDark);
  rect(ctx, 29, 29, 9, 76, P.craneGold);
  rect(ctx, 29, 29, 2, 70, P.craneLight);
  rect(ctx, 36, 34, 2, 68, P.craneShadow);
  for (let y = 34; y < 100; y += 13) {
    line(ctx, 30, y, 37, y + 10, P.craneShadow, 1);
    line(ctx, 37, y, 30, y + 10, P.craneDark, 1);
    rect(ctx, 28, y + 11, 11, 2, P.craneShadow);
  }

  // Cab
  rect(ctx, 14, 82, 34, 24, P.craneDark);
  rect(ctx, 16, 83, 30, 21, P.craneGold);
  rect(ctx, 16, 83, 30, 2, P.craneLight);
  rect(ctx, 18, 87, 15, 10, P.craneDark);
  rect(ctx, 19, 88, 13, 8, P.midWindow);
  rect(ctx, 20, 89, 5, 3, P.midWindowHi);
  rect(ctx, 28, 91, 3, 3, P.midWindowHi);
  rect(ctx, 35, 87, 9, 4, P.craneShadow);
  rect(ctx, 35, 93, 9, 6, P.craneLight);
  px(ctx, 37, 95, P.craneDark);
  px(ctx, 41, 95, P.craneDark);
  rect(ctx, 14, 104, 36, 3, P.craneShadow);

  // Counterweight
  rect(ctx, 4, 84, 12, 16, P.craneDark);
  rect(ctx, 5, 85, 10, 14, P.metalMid);
  rect(ctx, 5, 85, 10, 2, P.metalLight);
  rect(ctx, 7, 90, 6, 3, P.craneShadow);

  // Boom
  const bx0 = 34;
  const by0 = 52;
  const bx1 = 34 + Math.round(56 * boomLen);
  const by1 = 12;
  line(ctx, bx0, by0, bx1, by1, P.craneDark, 8);
  line(ctx, bx0, by0 - 1, bx1, by1 - 1, P.craneGold, 5);
  line(ctx, bx0, by0 - 2, bx1, by1 - 2, P.craneLight, 1);
  // Lattice
  const boomSteps = 7;
  for (let i = 1; i < boomSteps; i++) {
    const t = i / boomSteps;
    const x = bx0 + (bx1 - bx0) * t;
    const y = by0 + (by1 - by0) * t;
    line(ctx, x, y - 3, x + 4, y + 3, P.craneShadow, 1);
    line(ctx, x + 4, y - 3, x, y + 3, P.craneDark, 1);
  }
  // Tip pulley and cable
  rect(ctx, bx1 - 4, by1 - 5, 8, 8, P.craneDark);
  pixelDisc(ctx, bx1, by1 - 1, 3, P.metalMid);
  pixelDisc(ctx, bx1, by1 - 1, 1, P.craneDark);
  const cableY = variant % 2 === 0 ? 66 : 52;
  line(ctx, bx1, by1 + 3, bx1, cableY, P.metalDark, 1);
  line(ctx, bx1 + 1, by1 + 4, bx1 + 1, cableY, P.metalLight, 1);
  // Hook block
  rect(ctx, bx1 - 4, cableY, 9, 8, P.craneDark);
  rect(ctx, bx1 - 3, cableY + 1, 7, 4, P.craneGold);
  rect(ctx, bx1 - 2, cableY + 1, 2, 2, P.craneLight);
  line(ctx, bx1, cableY + 8, bx1, cableY + 13, P.craneDark, 2);
  line(ctx, bx1, cableY + 13, bx1 + 4, cableY + 15, P.craneDark, 2);
  line(ctx, bx1 + 4, cableY + 15, bx1 + 3, cableY + 19, P.craneShadow, 2);

  // Roof beacon
  rect(ctx, 27, 24, 13, 4, P.craneDark);
  rect(ctx, 30, 21, 7, 3, P.craneLight);
  px(ctx, 33, 20, P.hazard);

  return { canvas, w, h, worldWidth: 8.8 };
}

function buildLamp(): PropSprite {
  const w = 16;
  const h = 50;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);

  rect(ctx, 5, 46, 6, 3, P.metalEdge);
  rect(ctx, 6, 44, 4, 3, P.metalDark);
  rect(ctx, 7, 14, 2, 31, P.metalEdge);
  rect(ctx, 7, 15, 1, 29, P.metalLight);
  rect(ctx, 8, 16, 1, 27, P.metalDark);
  rect(ctx, 4, 13, 8, 2, P.metalEdge);
  rect(ctx, 5, 13, 6, 1, P.metalLight);

  rect(ctx, 3, 5, 10, 9, P.metalEdge);
  rect(ctx, 4, 6, 8, 7, P.orangeDark);
  rect(ctx, 5, 7, 6, 5, P.hazard);
  rect(ctx, 5, 7, 2, 3, P.orangeHi);
  rect(ctx, 3, 4, 10, 2, P.metalDark);
  rect(ctx, 4, 3, 8, 1, P.metalMid);
  px(ctx, 8, 2, P.metalLight);
  px(ctx, 7, 6, P.orangeHi);

  return { canvas, w, h, worldWidth: 1.3 };
}

function buildCrate(variant: number): PropSprite {
  const w = 22;
  const h = 22;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);

  rect(ctx, 2, 3, 18, 18, P.woodEdge);
  rect(ctx, 3, 4, 16, 16, P.woodLight);
  rect(ctx, 3, 4, 16, 3, P.signCream);
  rect(ctx, 3, 17, 16, 3, P.woodMid);
  line(ctx, 4, 7, 18, 20, P.woodMid, 3);
  line(ctx, 18, 7, 4, 20, P.woodDark, 2);
  rect(ctx, 2, 4, 2, 16, P.woodMid);
  rect(ctx, 18, 4, 2, 16, P.woodDark);
  px(ctx, 5, 5, P.signCream);
  px(ctx, 15, 5, P.signCream);
  if (variant % 2 === 1) {
    rect(ctx, 4, 2, 14, 3, P.awningTeal);
    rect(ctx, 4, 2, 14, 1, P.awningTealLight);
  } else {
    rect(ctx, 8, 9, 6, 5, P.hazard);
    rect(ctx, 9, 10, 4, 3, P.woodEdge);
    px(ctx, 11, 11, P.signCream);
  }
  return { canvas, w, h, worldWidth: 2.1 };
}

function buildFlag(variant: number): PropSprite {
  const w = 26;
  const h = 52;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);
  const main = variant % 2 === 0 ? P.awningTeal : P.awningRed;
  const light = variant % 2 === 0 ? P.awningTealLight : P.awningRedLight;
  const dark = variant % 2 === 0 ? '#1b5c63' : '#71261f';

  rect(ctx, 4, 4, 3, 47, P.metalEdge);
  rect(ctx, 4, 5, 1, 44, P.metalLight);
  rect(ctx, 6, 5, 1, 44, P.metalDark);
  pixelDisc(ctx, 5, 4, 2, P.hazard);
  px(ctx, 5, 3, P.orangeHi);

  // Pennant banner with two tails
  const top = 6;
  rect(ctx, 7, top, 17, 12, dark);
  rect(ctx, 8, top + 1, 15, 10, main);
  rect(ctx, 8, top + 1, 15, 2, light);
  rect(ctx, 8, top + 3, 15, 1, light);
  line(ctx, 12, top + 5, 16, top + 8, P.signCream, 2);
  line(ctx, 19, top + 5, 15, top + 8, P.signCream, 2);
  px(ctx, 15, top + 5, P.hazard);
  // Wavy tails
  rect(ctx, 23, top + 1, 2, 5, dark);
  rect(ctx, 23, top + 4, 1, 5, main);
  rect(ctx, 21, top + 8, 2, 4, dark);
  px(ctx, 20, top + 10, light);
  // Lower cloth strip
  rect(ctx, 7, top + 14, 14, 5, dark);
  rect(ctx, 8, top + 14, 12, 3, variant % 2 === 0 ? P.hazard : P.awningTealLight);
  rect(ctx, 17, top + 17, 5, 3, dark);
  rect(ctx, 16, top + 17, 5, 2, main);

  return { canvas, w, h, worldWidth: 2.3 };
}

function buildBollard(): PropSprite {
  const w = 16;
  const h = 18;
  const canvas = createCanvas(w, h);
  const ctx = getCtx(canvas);
  rect(ctx, 3, 17, 10, 1, P.waterShadow);
  rect(ctx, 3, 6, 9, 11, P.metalEdge);
  rect(ctx, 4, 6, 7, 10, P.metalDark);
  pixelEllipse(ctx, 7.5, 5, 5, 3, P.metalEdge);
  pixelEllipse(ctx, 7.5, 4, 4, 2, P.metalMid);
  rect(ctx, 5, 8, 2, 6, P.metalLight);
  rect(ctx, 4, 10, 7, 2, P.signCream);
  rect(ctx, 4, 11, 7, 1, P.woodMid);
  px(ctx, 10, 11, P.woodMid);
  px(ctx, 9, 12, P.signCream);
  return { canvas, w, h, worldWidth: 1.3 };
}

export interface Sprites {
  boatPlayer: Sprite;
  boatGhost: Sprite;
  barrel: Sprite;
  props: Record<
    'palm' | 'pier' | 'crane' | 'lamp' | 'crate' | 'flag' | 'bollard',
    PropSprite[]
  >;
}

let cachedSprites: Sprites | null = null;

export function getSprites(): Sprites {
  if (cachedSprites) return cachedSprites;
  cachedSprites = {
    boatPlayer: buildBoat(PLAYER_BOAT),
    boatGhost: buildBoat(GHOST_BOAT),
    barrel: buildBarrel(),
    props: {
      palm: [buildPalm(0), buildPalm(1)],
      pier: [buildPier(0), buildPier(1)],
      crane: [buildCrane(0), buildCrane(1)],
      lamp: [buildLamp()],
      crate: [buildCrate(0), buildCrate(1)],
      flag: [buildFlag(0), buildFlag(1)],
      bollard: [buildBollard()],
    },
  };
  return cachedSprites;
}

/** Exposed for tests and art variants. */
export { PLAYER_BOAT, GHOST_BOAT };
