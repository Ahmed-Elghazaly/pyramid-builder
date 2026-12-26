import type { HaulDesign, HaulLevel } from '../game/levels';
import type { HaulSample, Path } from '../physics';
import { G } from '../physics';
import { kN } from '../game/format';
import { drawHauler, drawPourer, drawSledgeAndBlock } from './figures';
import { PALETTE } from './palette';
import { fitView, followView, toScreen, type Box, type View } from './view';

export interface HaulFrame {
  readonly level: HaulLevel;
  readonly design: HaulDesign;
  readonly path: Path;
  readonly targetM: number;
  readonly massKg: number;
  readonly sample: HaulSample | undefined;
  /** Seconds of animation, for idle motion. */
  readonly time: number;
  readonly showForces: boolean;
  /** Fraction of the pyramid in the background that is built, 0–1. */
  readonly progress: number;
  readonly running: boolean;
  /** Follow the sledge with a closer camera (during and after a haul) instead of showing the whole route. */
  readonly follow: boolean;
}

/** Widest stretch of route the follow camera shows, m. */
const FOLLOW_WIDTH_M = 34;

const ROW_GAP = 0.9;
const FIRST_GAP = 1.6;
const MAX_ROWS_PER_FILE = 45;

/** How the crew is drawn: files side by side (as in the Djehutihotep painting), rows along each rope. */
export function crewLayout(count: number): { files: number; rows: number } {
  if (count <= 0) return { files: 0, rows: 0 };
  const files = Math.max(1, Math.ceil(count / MAX_ROWS_PER_FILE));
  return { files, rows: Math.ceil(count / files) };
}

export function sceneBox(frame: Pick<HaulFrame, 'path' | 'level'>): Box {
  const b = frame.path.bounds();
  const crewRoom = frame.level.riseM > 0 ? 0 : 6;
  return { minX: -3.5, maxX: b.width + crewRoom + 1, minY: -1.2, maxY: Math.max(b.height, 0) + 2.6 };
}

export function drawHaulScene(ctx: CanvasRenderingContext2D, w: number, h: number, f: HaulFrame): View {
  const box = sceneBox(f);
  const s0 = f.sample?.s ?? 0;
  const view = f.follow ? followView(box, w, h, f.path.pointAt(s0).x, FOLLOW_WIDTH_M) : fitView(box, w, h);
  drawBackdrop(ctx, w, h, view, f);
  ctx.save();
  const dpr = ctx.getTransform().a;
  ctx.setTransform(view.scale * dpr, 0, 0, -view.scale * dpr, view.ox * dpr, view.oy * dpr);
  drawGround(ctx, view, w, f);
  drawTrack(ctx, f);
  const s = f.sample?.s ?? 0;
  const v = f.sample?.v ?? 0;
  drawTarget(ctx, f);
  drawCrew(ctx, f, s);
  drawSledge(ctx, f, s, v);
  ctx.restore();
  if (f.showForces && f.sample) drawForces(ctx, view, f, s);
  return view;
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, view: View, f: HaulFrame): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const [, groundY] = toScreen(view, 0, 0);
  // Sun
  ctx.fillStyle = PALETTE.sun;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(w * 0.12, Math.min(groundY, h) * 0.28, Math.max(14, h * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // The pyramid on the horizon, built as far as your progress: a stepped core with a flat top.
  const base = Math.min(w * 0.36, (groundY - 10) * 1.4);
  if (base > 30) {
    const cx = w * 0.78;
    const half = base / 2;
    const fullH = half * (28 / 22); // seked 5½ palms: 7 / 5.5 = rise over half-base
    const built = Math.max(0.12, Math.min(1, f.progress));
    const topY = groundY - fullH * built;
    const topHalf = half * (1 - built);
    ctx.fillStyle = PALETTE.distant;
    ctx.beginPath();
    ctx.moveTo(cx - half, groundY);
    ctx.lineTo(cx - topHalf, topY);
    ctx.lineTo(cx + topHalf, topY);
    ctx.lineTo(cx + half, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.distantShade;
    ctx.beginPath();
    ctx.moveTo(cx, groundY);
    ctx.lineTo(cx + topHalf * 0.3, topY);
    ctx.lineTo(cx + topHalf, topY);
    ctx.lineTo(cx + half, groundY);
    ctx.closePath();
    ctx.fill();
    if (built < 1) {
      ctx.strokeStyle = PALETTE.distantShade;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - topHalf, topY);
      ctx.lineTo(cx - topHalf - half * 0.4, groundY);
      ctx.stroke();
    }
  }
}

function drawGround(ctx: CanvasRenderingContext2D, view: View, w: number, f: HaulFrame): void {
  const leftX = -view.ox / view.scale - 1;
  const rightX = (w - view.ox) / view.scale + 1;
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(leftX, -60, rightX - leftX, 60);
  ctx.fillStyle = PALETTE.sandDark;
  ctx.fillRect(leftX, -0.12, rightX - leftX, 0.12);
  const lvl = f.level;
  if (lvl.riseM <= 0) return;
  const run = lvl.controls.run ? f.design.run : lvl.defaults.run;
  const x0 = lvl.approachM;
  const x1 = x0 + run;
  const top = lvl.riseM;
  // Masonry the ramp leads up to: courses of stone.
  const xEnd = x1 + lvl.topM;
  ctx.fillStyle = PALETTE.stone;
  ctx.fillRect(x1, 0, xEnd - x1 + 4, top);
  ctx.strokeStyle = PALETTE.stoneLine;
  ctx.lineWidth = 0.04;
  const course = 0.8;
  for (let y = course, row = 0; y < top; y += course, row++) {
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(xEnd + 4, y);
    ctx.stroke();
  }
  for (let y = 0, row = 0; y < top; y += course, row++) {
    for (let x = x1 + (row % 2 ? 0.7 : 0); x < xEnd + 4; x += 1.4) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, Math.min(top, y + course));
      ctx.stroke();
    }
  }
  // The ramp: rubble fill behind brick side walls.
  ctx.fillStyle = PALETTE.brick;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  ctx.lineTo(x1, top);
  ctx.lineTo(x1, 0);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = PALETTE.brickLine;
  ctx.lineWidth = 0.03;
  const bh = 0.25;
  for (let y = 0, row = 0; y < top; y += bh, row++) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    for (let x = x0 + (row % 2 ? 0.25 : 0); x < x1; x += 0.5) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + bh);
      ctx.stroke();
    }
  }
  ctx.restore();
  const mode = lvl.controls.crewModes ? f.design.crewMode : lvl.defaults.crewMode;
  if (mode === 'stairs' || mode === 'redirect') drawStairs(ctx, x0, x1, top);
  if (mode === 'redirect') {
    ctx.fillStyle = PALETTE.timber;
    ctx.fillRect(x1 + 0.6, top, 0.22, 1.3);
  }
}

/** Staircases beside the ramp: drawn as a band of steps standing just behind the ramp's surface. */
function drawStairs(ctx: CanvasRenderingContext2D, x0: number, x1: number, top: number): void {
  const step = 0.3;
  const n = Math.max(1, Math.round(top / step));
  const dx = (x1 - x0) / n;
  const dy = top / n;
  const slope = top / (x1 - x0);
  ctx.fillStyle = PALETTE.stoneLine;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  for (let i = 0; i < n; i++) {
    ctx.lineTo(x0 + i * dx, (i + 1) * dy);
    ctx.lineTo(x0 + (i + 1) * dx, (i + 1) * dy);
  }
  // Back down along a line parallel to the ramp, a band about 0.35 m deep.
  ctx.lineTo(x1, top - 0.35);
  ctx.lineTo(x0 + 0.35 / slope, 0);
  ctx.closePath();
  ctx.fill();
}

function drawTrack(ctx: CanvasRenderingContext2D, f: HaulFrame): void {
  const path = f.path;
  const surface = path.segments[0]!.surface;
  ctx.save();
  for (let s = 0; s < path.length; s += surface.startsWith('timber') ? 0.55 : 0.25) {
    const p = path.pointAt(s);
    const a = path.angleAt(s);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(a);
    if (surface.startsWith('timber')) {
      ctx.fillStyle = surface === 'timberWet' ? '#5a3820' : PALETTE.timber;
      ctx.fillRect(-0.1, -0.06, 0.2, 0.1);
    } else if (surface === 'wetSand') {
      const w = f.design.waterPct;
      ctx.fillStyle = PALETTE.wetSand;
      ctx.globalAlpha = Math.min(0.85, 0.12 + w / 10);
      ctx.fillRect(0, -0.1, 0.26, 0.1);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawTarget(ctx: CanvasRenderingContext2D, f: HaulFrame): void {
  const p = f.path.pointAt(f.targetM);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(p.x - 0.03, p.y, 0.06, 2.2);
  ctx.fillStyle = PALETTE.blue;
  ctx.beginPath();
  ctx.moveTo(p.x + 0.03, p.y + 2.2);
  ctx.lineTo(p.x + 0.75, p.y + 1.98);
  ctx.lineTo(p.x + 0.03, p.y + 1.76);
  ctx.closePath();
  ctx.fill();
}

function pointBeyond(path: Path, s: number): { x: number; y: number; a: number } {
  if (s <= path.length) {
    const p = path.pointAt(s);
    return { x: p.x, y: p.y, a: path.angleAt(s) };
  }
  const end = path.pointAt(path.length);
  return { x: end.x + (s - path.length), y: end.y, a: 0 };
}

function drawCrew(ctx: CanvasRenderingContext2D, f: HaulFrame, s: number): void {
  const { files, rows } = crewLayout(f.design.crew);
  if (rows === 0) return;
  const lvl = f.level;
  const mode = lvl.controls.crewModes ? f.design.crewMode : lvl.defaults.crewMode;
  const half = lvl.blockM[0] / 2 + 0.3;
  const effort = f.sample ? Math.min(1, f.sample.tension / Math.max(1, f.design.crew * 400)) : 0.2;
  const lean = 0.12 + 0.42 * effort;
  const walked = s;
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 0.05;

  if (mode === 'redirect' && lvl.riseM > 0) {
    const run = lvl.controls.run ? f.design.run : lvl.defaults.run;
    const post = { x: lvl.approachM + run + 0.7, y: lvl.riseM + 1.1 };
    const ang = Math.atan2(lvl.riseM, run);
    const front = f.path.pointAt(s + half);
    ctx.beginPath();
    ctx.moveTo(front.x, front.y + 0.25);
    ctx.lineTo(post.x, post.y);
    const stairStart = 1.2 + walked;
    const last = stairStart + (rows - 1) * ROW_GAP;
    const end = { x: post.x - Math.cos(ang) * last, y: lvl.riseM - Math.sin(ang) * last + 1.0 };
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    for (let i = 0; i < rows; i++) {
      const d = stairStart + i * ROW_GAP;
      const x = post.x - 0.7 - Math.cos(ang) * d;
      const y = lvl.riseM - Math.sin(ang) * d + 0.05;
      if (y < 0) continue;
      drawRow(ctx, x, y, -lean * 0.6, walked * 5 + i, -1, files);
    }
    return;
  }

  const first = s + half + FIRST_GAP;
  const lastS = first + (rows - 1) * ROW_GAP;
  const startP = f.path.pointAt(s + half);
  ctx.beginPath();
  ctx.moveTo(startP.x, startP.y + 0.3);
  for (let d = first; d <= lastS + 0.5; d += 0.5) {
    const p = pointBeyond(f.path, d);
    ctx.lineTo(p.x, p.y + 0.95);
  }
  ctx.stroke();
  for (let i = 0; i < rows; i++) {
    const p = pointBeyond(f.path, first + i * ROW_GAP);
    const phase = (walked / 0.6) * Math.PI + i * 1.7;
    drawRow(ctx, p.x, p.y + (mode === 'stairs' && p.a > 0 ? 0.08 : 0), lean, phase, 1, files);
  }
}

function drawRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  lean: number,
  phase: number,
  facing: 1 | -1,
  files: number,
): void {
  const shown = Math.min(files, 3);
  for (let k = shown - 1; k >= 0; k--) {
    ctx.save();
    ctx.translate(x + k * 0.12, y + k * 0.05);
    drawHauler(ctx, lean, phase + k, facing, 1 - k * 0.12);
    ctx.restore();
  }
}

function drawSledge(ctx: CanvasRenderingContext2D, f: HaulFrame, s: number, v: number): void {
  const p = f.path.pointAt(s);
  const a = f.path.angleAt(s);
  const lvl = f.level;
  const fill =
    lvl.stone === 'aswanGranite' ? PALETTE.granite : lvl.stone === 'travertine' ? PALETTE.travertine : PALETTE.stone;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(a);
  drawSledgeAndBlock(ctx, lvl.blockM[0], lvl.blockM[2], fill, PALETTE.stoneLine, lvl.stone === 'aswanGranite');
  const surface = lvl.controls.surfaces ? f.design.surface : lvl.defaults.surface;
  if (surface === 'wetSand' || surface === 'timberWet') {
    ctx.translate(lvl.blockM[0] / 2 + 0.05, 0.2);
    drawPourer(ctx, f.running && v > 0.005, f.time);
  }
  ctx.restore();
}

/** Free-body diagram on the block: weight, normal force, friction and rope tension, to scale. */
function drawForces(ctx: CanvasRenderingContext2D, view: View, f: HaulFrame, s: number): void {
  const smp = f.sample!;
  const lvl = f.level;
  const a = f.path.angleAt(s);
  const p = f.path.pointAt(s);
  const lift = 0.23 + lvl.blockM[2] / 2;
  const cx = p.x - Math.sin(a) * lift;
  const cy = p.y + Math.cos(a) * lift;
  const [sx, sy] = toScreen(view, cx, cy);
  const weight = f.massKg * G;
  const unit = Math.max(50, Math.min(120, view.scale * 2.6)) / weight;
  const along = [Math.cos(a), -Math.sin(a)] as const; // screen coordinates, y down
  const up = [-Math.sin(a), -Math.cos(a)] as const;
  const arrows: [string, number, readonly [number, number], string][] = [
    ['W', weight, [0, 1], PALETTE.ink],
    ['N', smp.normal, up, PALETTE.blue],
    ['T', smp.tension, along, PALETTE.green],
    ['F', smp.friction, along, PALETTE.red],
  ];
  ctx.save();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  for (const [label, value, dir, colour] of arrows) {
    const len = value * unit;
    if (Math.abs(len) < 2) continue;
    const ex = sx + dir[0] * len;
    const ey = sy + dir[1] * len;
    arrow(ctx, sx, sy, ex, ey, colour);
    const side = label === 'W' ? 1 : 0;
    const tx = ex + dir[0] * Math.sign(len) * 14 + side * 40;
    const ty = ey + dir[1] * Math.sign(len) * 14 - side * 22;
    const text = `${label} ${kN(Math.abs(value))}`;
    const width = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(255, 250, 238, 0.85)';
    ctx.fillRect(tx - width / 2 - 3, ty - 8, width + 6, 16);
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.fillText(text, tx, ty);
  }
  ctx.restore();
}

function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, colour: string): void {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - Math.cos(ang) * 6, y1 - Math.sin(ang) * 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(ang - 0.4) * 10, y1 - Math.sin(ang - 0.4) * 10);
  ctx.lineTo(x1 - Math.cos(ang + 0.4) * 10, y1 - Math.sin(ang + 0.4) * 10);
  ctx.closePath();
  ctx.fill();
}
