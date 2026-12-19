import { PALETTE as P } from '../art/palette';
import {
  createCanvas,
  fillPoly,
  getCtx,
  line,
  pixelDisc,
  pixelRing,
  rect,
  type Ctx,
  type Point,
} from '../art/pixel';
import { GHOST_NAME, GHOST_TIME, GATE_PENALTY } from '../game/constants';
import { formatGap, formatTime, gapToGhost, liveTime } from '../game/race';
import type { Track } from '../game/track';
import { drawText, FONT_STYLES, type TextStyle } from './font';
import type { RenderModel } from './model';
import type { Viewport } from './viewport';

const EDGE = 12;
const MINIMAP_R = 34;
const GAUGE_R = 36;

interface OverlayCache {
  key: string;
  canvas: HTMLCanvasElement;
}
let ditherCache: OverlayCache | null = null;
let mapCache: { key: string; points: Array<{ x: number; y: number }> } | null = null;

function getDitherOverlay(view: Viewport): HTMLCanvasElement {
  const key = `${view.width}x${view.height}`;
  if (ditherCache && ditherCache.key === key) return ditherCache.canvas;
  const canvas = createCanvas(view.width, view.height);
  const ctx = getCtx(canvas);
  ctx.fillStyle = '#071014';
  for (let y = 0; y < view.height; y++) {
    for (let x = y % 2; x < view.width; x += 2) ctx.fillRect(x, y, 1, 1);
  }
  ditherCache = { key, canvas };
  return canvas;
}

function getMapPoints(track: Track, cx: number, cy: number): Array<{ x: number; y: number }> {
  const key = `${track.length}:${cx}:${cy}`;
  if (mapCache && mapCache.key === key) return mapCache.points;
  const samples = 150;
  const raw: Array<[number, number]> = [[0, 0]];
  let x = 0;
  let y = 0;
  for (let i = 1; i <= samples; i++) {
    const u = (i - 0.5) / samples;
    const heading = track.curveAt(u * track.length) * 3.1;
    x += Math.sin(heading);
    y -= Math.cos(heading);
    raw.push([x, y]);
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [px, py] of raw) {
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
  }
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const scale = Math.min(43 / spanX, 43 / spanY);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const points = raw.map(([px, py]) => ({
    x: cx + (px - midX) * scale,
    y: cy + (py - midY) * scale,
  }));
  mapCache = { key, points };
  return points;
}

function drawPanel(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string = P.hudPanel,
): void {
  rect(ctx, x, y, w, h, P.hudInk);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
  rect(ctx, x + 1, y + 1, w - 2, 1, P.hudPanelLight);
  rect(ctx, x + 1, y + 1, 1, h - 2, P.hudPanelLight);
  rect(ctx, x + 1, y + h - 2, w - 2, 1, P.hudInk);
  rect(ctx, x + w - 2, y + 1, 1, h - 2, P.hudInk);
  rect(ctx, x + 3, y + 3, w - 6, 1, P.hudGaugeDark);
  rect(ctx, x + 3, y + 3, 1, h - 6, P.hudGaugeDark);
  const corners: Point[] = [
    [x + 1, y + 1],
    [x + w - 2, y + 1],
    [x + 1, y + h - 2],
    [x + w - 2, y + h - 2],
  ];
  for (const [cx, cy] of corners) rect(ctx, cx, cy, 1, 1, P.hudYellow);
}

function px(ctx: Ctx, x: number, y: number, color: string): void {
  rect(ctx, Math.round(x), Math.round(y), 1, 1, color);
}

function drawMinimap(ctx: Ctx, view: Viewport, model: RenderModel): void {
  const { session } = model;
  const cx = EDGE + MINIMAP_R;
  const cy = view.height - EDGE - MINIMAP_R;
  const R = MINIMAP_R;

  pixelDisc(ctx, cx + 1, cy + 2, R + 1, P.hudInk);
  pixelDisc(ctx, cx, cy, R, P.hudInk);
  pixelDisc(ctx, cx, cy, R - 2, P.hudPanel);
  pixelRing(ctx, cx, cy, R - 2, 2, P.hudGaugeDark);
  pixelRing(ctx, cx, cy, R - 4, 1, P.hudGauge);
  pixelDisc(ctx, cx, cy, R - 6, '#173b3a');
  pixelRing(ctx, cx, cy, R - 6, 1, P.hudPanelLight);

  for (let i = -3; i <= 3; i++) {
    const d = i * 7;
    if (Math.abs(d) > R - 12) continue;
    rect(ctx, cx + d, cy, 1, 1, '#2a5552');
    rect(ctx, cx, cy + d, 1, 1, '#2a5552');
  }

  const points = getMapPoints(session.track, cx, cy);
  const n = points.length - 1;
  for (let i = 0; i <= n; i++) {
    const p = points[i];
    rect(ctx, Math.round(p.x) - 2, Math.round(p.y) - 2, 5, 5, '#21494b');
  }
  for (let i = 0; i <= n; i++) {
    const p = points[i];
    if (i === n) {
      rect(ctx, Math.round(p.x) - 2, Math.round(p.y) - 2, 2, 2, P.checkerLight);
      rect(ctx, Math.round(p.x), Math.round(p.y), 2, 2, P.checkerLight);
    } else {
      rect(ctx, Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2, i === 0 ? P.hudGreen : '#7da09a');
    }
  }
  const sp = points[0];
  rect(ctx, Math.round(sp.x) - 3, Math.round(sp.y) - 3, 6, 1, P.hudWhite);
  rect(ctx, Math.round(sp.x) - 3, Math.round(sp.y) + 2, 6, 1, P.hudWhite);

  const sampleAt = (progress: number): { x: number; y: number; dx: number; dy: number } => {
    const f = Math.max(0, Math.min(1, progress)) * n;
    const i0 = Math.max(0, Math.min(n - 1, Math.floor(f)));
    const t = f - i0;
    const a = points[i0];
    const b = points[i0 + 1];
    const back = points[Math.max(0, i0 - 3)];
    const ahead = points[Math.min(n, i0 + 4)];
    const dx = ahead.x - back.x;
    const dy = ahead.y - back.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: dx / len, dy: dy / len };
  };

  const ghostP = Math.max(0, Math.min(1, session.ghost.s / session.track.length));
  const gp = sampleAt(ghostP);
  rect(ctx, Math.round(gp.x) - 2, Math.round(gp.y) - 2, 5, 5, P.hudInk);
  rect(ctx, Math.round(gp.x) - 1, Math.round(gp.y) - 1, 3, 3, P.hudCyan);
  if (Math.floor(model.visualTime * 4) % 2 === 0) px(ctx, gp.x, gp.y, P.hudWhite);

  const playerP = Math.max(0, Math.min(1, session.player.s / session.track.length));
  const pp = sampleAt(playerP);
  const nx = -pp.dy;
  const ny = pp.dx;
  const tri = (size: number): Point[] => [
    [pp.x + pp.dx * size, pp.y + pp.dy * size],
    [pp.x - pp.dx * size * 0.8 + nx * size * 0.72, pp.y - pp.dy * size * 0.8 + ny * size * 0.72],
    [pp.x - pp.dx * size * 0.8 - nx * size * 0.72, pp.y - pp.dy * size * 0.8 - ny * size * 0.72],
  ];
  fillPoly(ctx, tri(5.2), P.hudInk);
  fillPoly(ctx, tri(3.6), P.hudYellow);
  px(ctx, pp.x + pp.dx * 1.3, pp.y + pp.dy * 1.3, P.gateWhite);
}

function drawGauge(ctx: Ctx, view: Viewport, model: RenderModel): void {
  const cx = view.width - EDGE - GAUGE_R;
  const cy = view.height - EDGE - GAUGE_R;
  const R = GAUGE_R;
  const speed = Math.max(0, Math.min(200, model.session.player.speed));
  const boosting = model.session.player.boostTimer > 0 && model.phase === 'racing';

  pixelDisc(ctx, cx + 1, cy + 2, R + 1, P.hudInk);
  pixelDisc(ctx, cx, cy, R, P.hudInk);
  pixelDisc(ctx, cx, cy, R - 2, P.hudPanel);
  pixelRing(ctx, cx, cy, R - 2, 2, P.hudGaugeDark);
  pixelRing(ctx, cx, cy, R - 4, 1, P.hudGauge);
  pixelDisc(ctx, cx, cy, R - 6, '#143239');
  pixelRing(ctx, cx, cy, R - 6, 1, P.hudPanelLight);
  pixelRing(ctx, cx, cy, R - 10, 1, '#1e474d');

  const degToRad = (d: number) => (d * Math.PI) / 180;
  const angleFor = (mph: number) => degToRad(135 + (mph / 200) * 240);

  for (let mph = 0; mph <= 200; mph += 10) {
    const a = angleFor(mph);
    const major = mph % 40 === 0;
    const mid = mph % 20 === 0;
    const rOuter = R - 4;
    const rInner = major ? R - 10 : mid ? R - 9 : R - 7;
    const color = mph >= 180 ? P.hudRed : major ? P.hudWhite : P.hudTick;
    line(
      ctx,
      cx + Math.cos(a) * rOuter,
      cy + Math.sin(a) * rOuter,
      cx + Math.cos(a) * rInner,
      cy + Math.sin(a) * rInner,
      color,
      major ? 2 : 1,
    );
  }

  const labelR = R - 14;
  for (const mph of [0, 40, 80, 120, 160, 200]) {
    const a = angleFor(mph);
    const lx = cx + Math.cos(a) * labelR;
    const ly = cy + Math.sin(a) * labelR - 3.5;
    const style: TextStyle =
      mph === 200 ? { color: P.hudYellow, outline: P.hudInk } : { color: P.hudWhite, outline: P.hudInk };
    drawText(ctx, String(mph), lx, ly, style, 1, 'center');
  }

  const a = angleFor(speed);
  const needleLen = R - 20;
  const tipX = cx + Math.cos(a) * needleLen;
  const tipY = cy + Math.sin(a) * needleLen;
  const baseX = cx - Math.cos(a) * 5;
  const baseY = cy - Math.sin(a) * 5;
  line(ctx, baseX + 1, baseY + 1, tipX + 1, tipY + 1, P.hudInk, 3);
  line(ctx, baseX, baseY, tipX, tipY, P.hudWhite, 2);
  const redBaseX = cx + Math.cos(a) * (needleLen - 6);
  const redBaseY = cy + Math.sin(a) * (needleLen - 6);
  line(ctx, redBaseX, redBaseY, tipX, tipY, P.hudRed, 2);
  px(ctx, tipX, tipY, P.hudYellow);

  pixelDisc(ctx, cx, cy, 5, P.hudInk);
  pixelDisc(ctx, cx, cy, 3, P.hudGaugeDark);
  pixelDisc(ctx, cx, cy, 2, P.hudYellow);
  px(ctx, cx - 1, cy - 1, P.gateWhite);

  const plateW = 34;
  const plateH = 12;
  const px0 = cx - Math.round(plateW / 2);
  const py0 = cy + 19;
  rect(ctx, px0, py0, plateW, plateH, P.hudInk);
  rect(ctx, px0 + 1, py0 + 1, plateW - 2, plateH - 2, '#1b3c42');
  rect(ctx, px0 + 1, py0 + 1, plateW - 2, 1, P.hudGaugeDark);
  drawText(ctx, 'MPH', cx, py0 + 2, FONT_STYLES.white, 1, 'center');

  if (boosting) {
    const pulse = Math.floor(model.visualTime * 12) % 2 === 0;
    pixelRing(ctx, cx, cy, R + 2, pulse ? 2 : 1, pulse ? P.hudYellow : P.gateLight);
    for (let mph = 0; mph <= speed; mph += 8) {
      const aa = angleFor(mph);
      const rr = R - 7.5;
      rect(ctx, cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, 1, 1, P.hudYellow);
    }
  }
}

function drawTopLeft(ctx: Ctx, model: RenderModel): void {
  const { session } = model;
  const time = model.phase === 'finished' && session.finishTime !== null ? session.finishTime : liveTime(session);
  drawText(ctx, 'TIME', EDGE + 2, 8, FONT_STYLES.white, 2, 'left');
  drawText(ctx, formatTime(time), EDGE + 56, 8, FONT_STYLES.yellow, 2, 'left');

  const gateText = `GATE ${session.gatesPassed}/${session.track.gates.length}`;
  drawText(ctx, gateText, EDGE + 3, 29, FONT_STYLES.white, 1, 'left');

  if (model.penaltyFlash > 0) {
    drawText(ctx, `MISS +${GATE_PENALTY.toFixed(2)}S`, EDGE + 76, 29, FONT_STYLES.red, 1, 'left');
  } else if (model.gateFlash > 0.25) {
    drawText(ctx, 'BOOST!', EDGE + 76, 29, FONT_STYLES.yellow, 1, 'left');
  }

  if (session.penalties > 0.001 && model.penaltyFlash <= 0) {
    drawText(ctx, `PENALTY +${session.penalties.toFixed(2)}S`, EDGE + 3, 39, FONT_STYLES.red, 1, 'left');
  } else if (session.player.boostTimer > 0 && model.phase === 'racing') {
    drawText(ctx, 'TURBO', EDGE + 3, 39, FONT_STYLES.cyan, 1, 'left');
  }
}

function drawTopRight(ctx: Ctx, view: Viewport, model: RenderModel): void {
  const { session } = model;
  const rx = view.width - EDGE;
  drawText(ctx, 'LEADERBOARD OPPONENT', rx, 6, FONT_STYLES.white, 1, 'right');
  drawText(ctx, GHOST_NAME, rx, 19, FONT_STYLES.yellow, 1, 'right');
  drawText(ctx, formatTime(GHOST_TIME), rx, 32, FONT_STYLES.yellow, 2, 'right');

  const gap = gapToGhost(session);
  const ahead = gap < -0.005;
  const behind = gap > 0.005;
  const style: TextStyle = ahead ? FONT_STYLES.green : behind ? FONT_STYLES.red : FONT_STYLES.dim;
  const label = ahead ? 'AHEAD' : behind ? 'BEHIND' : 'EVEN';
  const gapText = ahead || behind ? formatGap(gap).replace(/^[+-]/, '') : '0:00.00';
  drawText(ctx, `GAP ${label} ${gapText}`, rx, 53, style, 1, 'right');
}

function drawCountdown(ctx: Ctx, view: Viewport, model: RenderModel): void {
  const remaining = Math.max(0, model.countdown);
  const number = Math.max(1, Math.min(3, Math.ceil(remaining / 0.8)));
  const beat = 1 - (remaining % 0.8) / 0.8;
  const scale = beat < 0.25 ? 6 : 5;
  const y = Math.round(view.height * 0.25) - (scale === 6 ? 4 : 0);
  const countStyle: TextStyle = { color: P.hudYellow, outline: P.hudInk, shadow: '#8f5b12' };
  drawText(ctx, String(number), view.centerX, y, countStyle, scale, 'center');
  drawText(ctx, 'GET READY', view.centerX, y + 60, FONT_STYLES.white, 1, 'center');
}

function drawRacingMessages(ctx: Ctx, view: Viewport, model: RenderModel): void {
  const { session } = model;
  const msgY = Math.round(view.height * 0.23);
  if (session.elapsed < 0.85) {
    const bounce = session.elapsed < 0.12 ? 4 : 0;
    drawText(ctx, 'GO!', view.centerX, msgY - bounce, FONT_STYLES.green, 5, 'center');
    drawText(ctx, 'HIT THE GOLD GATES', view.centerX, msgY + 50, FONT_STYLES.white, 1, 'center');
  } else if (model.gateFlash > 0.25 && model.penaltyFlash <= 0) {
    drawText(ctx, 'GATE BOOST', view.centerX, msgY, FONT_STYLES.gold, 2, 'center');
  } else if (model.penaltyFlash > 0) {
    drawText(ctx, `+${GATE_PENALTY.toFixed(2)}S MISS`, view.centerX, msgY, FONT_STYLES.red, 2, 'center');
  } else if (session.elapsed < 6.5 && session.gatesPassed === 0 && session.nextGate === 0) {
    drawText(ctx, 'STEER THROUGH THE GOLD GATES', view.centerX, Math.round(view.height * 0.2), FONT_STYLES.white, 1, 'center');
  }
}

function drawPauseOverlay(ctx: Ctx, view: Viewport, model: RenderModel): void {
  ctx.drawImage(getDitherOverlay(view), 0, 0);
  const w = 300;
  const h = 124;
  const x = Math.round(view.centerX - w / 2);
  const y = Math.round(view.height * 0.28);
  drawPanel(ctx, x, y, w, h);
  drawText(ctx, 'PAUSED', view.centerX, y + 14, FONT_STYLES.title, 3, 'center');
  drawText(ctx, 'P / ESC   RESUME', view.centerX, y + 52, FONT_STYLES.white, 1, 'center');
  drawText(ctx, 'R   RESTART', view.centerX, y + 66, FONT_STYLES.white, 1, 'center');
  drawText(ctx, 'M   MUTE', view.centerX, y + 80, FONT_STYLES.white, 1, 'center');
  drawText(
    ctx,
    `TIME ${formatTime(liveTime(model.session))}   GOLD GATES ${model.session.gatesPassed}/10`,
    view.centerX,
    y + 99,
    FONT_STYLES.dim,
    1,
    'center',
  );
}

function drawResultOverlay(ctx: Ctx, view: Viewport, model: RenderModel): void {
  const { session } = model;
  ctx.drawImage(getDitherOverlay(view), 0, 0);
  const win = session.win === true;
  const w = 370;
  const h = 190;
  const x = Math.round(view.centerX - w / 2);
  const y = Math.round((view.height - h) / 2);
  drawPanel(ctx, x, y, w, h);
  drawText(ctx, 'RACE COMPLETE', view.centerX, y + 12, FONT_STYLES.white, 2, 'center');
  if (win) {
    const pulse = Math.floor(model.visualTime * 4) % 2 === 0;
    drawText(ctx, 'YOU WIN!', view.centerX, y + 34, pulse ? FONT_STYLES.gold : FONT_STYLES.titleWhite, 3, 'center');
  } else {
    drawText(ctx, 'RIVAL WINS', view.centerX, y + 34, FONT_STYLES.red, 3, 'center');
  }

  const left = x + 30;
  const right = x + w - 30;
  const playerTime = session.finishTime ?? liveTime(session);
  const rows: Array<{ label: string; value: string; valueStyle: TextStyle; offset: number }> = [
    { label: 'YOUR TIME', value: formatTime(playerTime), valueStyle: win ? FONT_STYLES.yellow : FONT_STYLES.white, offset: 68 },
    { label: 'RIVAL TIME', value: formatTime(GHOST_TIME), valueStyle: FONT_STYLES.white, offset: 88 },
    { label: 'BEST TIME', value: formatTime(model.bestTime ?? playerTime), valueStyle: FONT_STYLES.cyan, offset: 108 },
  ];
  for (const row of rows) {
    drawText(ctx, row.label, left, y + row.offset + 2, FONT_STYLES.dim, 1, 'left');
    drawText(ctx, row.value, right, y + row.offset, row.valueStyle, 2, 'right');
  }
  for (const dy of [85, 105, 125]) rect(ctx, left, y + dy, w - 60, 1, P.hudPanelLight);

  if (model.newBest) {
    const blink = Math.floor(model.visualTime * 5) % 2 === 0;
    drawText(ctx, 'NEW BEST!', left, y + 133, blink ? FONT_STYLES.yellow : FONT_STYLES.gold, 1, 'left');
  }
  drawText(ctx, `GOLD GATES ${session.gatesPassed}/${session.track.gates.length}`, right, y + 133, FONT_STYLES.white, 1, 'right');

  const promptBlink = Math.floor(model.visualTime * 2.5) % 2 === 0;
  drawText(ctx, 'ENTER OR R   RACE AGAIN', view.centerX, y + 154, promptBlink ? FONT_STYLES.yellow : FONT_STYLES.white, 1, 'center');
  drawText(ctx, 'M   MUTE', view.centerX, y + 170, FONT_STYLES.dim, 1, 'center');
}

function drawTitle(ctx: Ctx, view: Viewport, model: RenderModel): void {
  const cx = view.centerX;
  const logoY = Math.round(view.height * 0.025);
  const logoStyle: TextStyle = { color: P.gateLight, outline: P.gateOutline, shadow: '#4a260c' };
  drawText(ctx, 'TIDEBREAKER', cx, logoY, logoStyle, 6, 'center');
  drawText(ctx, 'LOST RIVER  -  JET BOAT TIME ATTACK', cx, logoY + 51, FONT_STYLES.white, 1, 'center');

  // Rival strip
  const stripW = 360;
  const stripH = 24;
  const stripX = Math.round(cx - stripW / 2);
  const stripY = logoY + 65;
  drawPanel(ctx, stripX, stripY, stripW, stripH, P.hudPanel);
  drawText(ctx, 'RIVAL', stripX + 9, stripY + 9, FONT_STYLES.dim, 1, 'left');
  drawText(ctx, GHOST_NAME, stripX + 46, stripY + 5, FONT_STYLES.yellow, 2, 'left');
  drawText(ctx, formatTime(GHOST_TIME), stripX + stripW - 9, stripY + 5, FONT_STYLES.yellow, 2, 'right');

  // Prompt
  const pulse = Math.floor(model.visualTime * 2.2) % 2 === 0;
  drawText(ctx, 'PRESS ENTER TO RACE', cx, stripY + stripH + 10, pulse ? FONT_STYLES.yellow : FONT_STYLES.white, 3, 'center');

  // Side panels anchored to the bottom corners
  const panelW = 146;
  const panelH = 112;
  const panelY = view.height - EDGE - panelH;
  const leftX = EDGE;
  const rightX = view.width - EDGE - panelW;

  drawPanel(ctx, leftX, panelY, panelW, panelH, P.hudPanel);
  drawText(ctx, 'CONTROLS', leftX + 8, panelY + 9, FONT_STYLES.yellow, 1, 'left');
  const lines: Array<[string, string]> = [
    ['W / UP', 'THROTTLE'],
    ['S / DOWN', 'BRAKE'],
    ['A D / ARROWS', 'STEER'],
    ['P / ESC', 'PAUSE'],
    ['R', 'RESTART'],
    ['M', 'MUTE'],
  ];
  lines.forEach(([key, desc], i) => {
    const ly = panelY + 22 + i * 12;
    drawText(ctx, key, leftX + 8, ly, FONT_STYLES.white, 1, 'left');
    drawText(ctx, desc, leftX + panelW - 8, ly, FONT_STYLES.dim, 1, 'right');
  });

  drawPanel(ctx, rightX, panelY, panelW, panelH, P.hudPanel);
  drawText(ctx, 'RACE NOTES', rightX + 8, panelY + 9, FONT_STYLES.yellow, 1, 'left');
  const bestText = model.bestTime !== null ? formatTime(model.bestTime) : '--:--.--';
  const gateStyle: TextStyle = { color: P.gateLight, outline: P.hudInk };
  const rLeft = rightX + 8;
  const rRight = rightX + panelW - 8;
  drawText(ctx, 'BEST', rLeft, panelY + 22, FONT_STYLES.dim, 1, 'left');
  drawText(ctx, bestText, rRight, panelY + 22, FONT_STYLES.cyan, 1, 'right');
  drawText(ctx, 'GOLD GATE', rLeft, panelY + 35, gateStyle, 1, 'left');
  drawText(ctx, 'TURBO', rRight, panelY + 35, gateStyle, 1, 'right');
  drawText(ctx, 'MISSED GATE', rLeft, panelY + 48, FONT_STYLES.red, 1, 'left');
  drawText(ctx, '+1.00S', rRight, panelY + 48, FONT_STYLES.red, 1, 'right');
  drawText(ctx, 'BARREL HIT', rLeft, panelY + 61, FONT_STYLES.orange, 1, 'left');
  drawText(ctx, 'SLOW', rRight, panelY + 61, FONT_STYLES.orange, 1, 'right');
  drawText(ctx, 'BEAT 1:41.86', rLeft, panelY + 78, FONT_STYLES.yellow, 1, 'left');
}

export function drawHud(ctx: Ctx, view: Viewport, model: RenderModel): void {
  if (model.phase === 'title') {
    drawTitle(ctx, view, model);
  } else {
    drawTopLeft(ctx, model);
    drawTopRight(ctx, view, model);
    drawMinimap(ctx, view, model);
    drawGauge(ctx, view, model);
    if (model.phase === 'countdown') drawCountdown(ctx, view, model);
    else if (model.phase === 'racing') drawRacingMessages(ctx, view, model);
    else if (model.phase === 'paused') drawPauseOverlay(ctx, view, model);
    else if (model.phase === 'finished') drawResultOverlay(ctx, view, model);
  }

  if (model.muted) {
    drawText(ctx, 'MUTED', view.centerX, 6, FONT_STYLES.dim, 1, 'center');
  }
}

export { getMapPoints };
