import type { LeverEvaluation } from '../game/evaluate';
import type { LeverDesign, LeverLevel } from '../game/levels';
import { LEVER_CREW } from '../physics';
import { drawHauler } from './figures';
import { PALETTE } from './palette';
import { fitView, toScreen, type View } from './view';

export interface LeverFrame {
  readonly level: LeverLevel;
  readonly design: LeverDesign;
  readonly evaluation: LeverEvaluation;
  /** Playback position in strokes (0 = before the first). Fractions animate a stroke. */
  readonly strokeT: number;
  readonly running: boolean;
}

/** Highest the fulcrum packing stands above the end it serves, m. */
const MAX_FULCRUM_RISE = 0.4;
const TIP_INSET = 0.12;

/** Heights of the block's two ends after a number of finished strokes (left end first). */
export function endHeights(strokesDone: number, shimM: number, riseM: number): [number, number] {
  const left = Math.min(riseM, Math.ceil(strokesDone / 2) * shimM);
  const right = Math.min(riseM, Math.floor(strokesDone / 2) * shimM);
  return [left, right];
}

/** Where a stroke is: which end, and how far through (press 0–0.6, shim 0.6–1). */
export function strokePhase(strokeT: number): { index: number; within: number; end: 'left' | 'right' } {
  const index = Math.floor(strokeT);
  return { index, within: strokeT - index, end: index % 2 === 0 ? 'left' : 'right' };
}

export function drawLeverScene(ctx: CanvasRenderingContext2D, w: number, h: number, f: LeverFrame): View {
  const L = f.design.leverLengthM;
  const bl = f.level.blockM[0];
  const bh = f.level.blockM[2];
  const rise = f.level.riseM;
  const reach = L - f.design.loadArmM + 0.5;
  const view = fitView({ minX: -reach - 0.6, maxX: bl + reach + 0.6, minY: -0.5, maxY: rise + bh + 1.2 }, w, h);
  const dpr = ctx.getTransform().a;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.setTransform(view.scale * dpr, 0, 0, -view.scale * dpr, view.ox * dpr, view.oy * dpr);
  // The tier the block stands on, and the next course behind it, its top the height to reach.
  ctx.fillStyle = PALETTE.stone;
  ctx.fillRect(-30, -30, 60 + bl, 30);
  ctx.fillStyle = PALETTE.stoneLine;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(-30, 0, 60 + bl, rise);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.stoneLine;
  ctx.lineWidth = 0.015;
  for (let x = -30; x < 30 + bl; x += 1.6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, rise);
    ctx.stroke();
  }
  ctx.setLineDash([0.08, 0.06]);
  ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(-30, rise);
  ctx.lineTo(30 + bl, rise);
  ctx.stroke();
  ctx.setLineDash([]);

  const a = f.evaluation.analysis;
  const shim = f.design.shimCm / 100;
  const totalStrokes = Number.isFinite(a.strokes) ? a.strokes : 0;
  const success = f.evaluation.success;
  const t = success ? Math.min(f.strokeT, totalStrokes) : Math.min(f.strokeT, 1);
  const phase = strokePhase(t);
  const done = success ? Math.min(phase.index, totalStrokes) : 0;
  let [hl, hr] = endHeights(done, shim, rise);
  // Partial stroke: the active end rises by up to one shim (plus the clearance), then settles on it.
  if (f.running && phase.index < (success ? totalStrokes : 1)) {
    const p = phase.within;
    const press = p < 0.6 ? Math.sin((p / 0.6) * (Math.PI / 2)) : 1 - (p - 0.6) / 0.4;
    const lift = success ? shim + LEVER_CREW.clearanceM : a.lifts && !a.breaks ? a.liftPerStrokeM : 0;
    const raise = Math.max(0, press) * Math.min(lift, a.liftPerStrokeM);
    if (phase.end === 'left') hl += raise;
    else hr += raise;
  }

  // Shim stacks under each end.
  const stacks: [number, number][] = [
    [0.05, Math.min(rise, Math.ceil(done / 2) * shim)],
    [bl - 0.35, Math.min(rise, Math.floor(done / 2) * shim)],
  ];
  ctx.fillStyle = PALETTE.timberLight;
  ctx.strokeStyle = PALETTE.timber;
  ctx.lineWidth = 0.01;
  for (const [x, height] of stacks) {
    for (let y = 0; y < height - 1e-6; y += shim) {
      const th = Math.min(shim, height - y);
      ctx.fillRect(x, y, 0.3, th);
      ctx.strokeRect(x, y, 0.3, th);
    }
  }

  // The block, tilted between its two end heights.
  ctx.save();
  ctx.translate(0, hl);
  ctx.rotate(Math.atan2(hr - hl, bl));
  ctx.fillStyle = PALETTE.stone;
  ctx.fillRect(0, 0, bl, bh);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.015;
  ctx.strokeRect(0, 0, bl, bh);
  ctx.restore();

  // Levers at both ends: tip under the block, fulcrum on its own packing, long arm, men pressing.
  const settled = endHeights(done, shim, rise);
  for (const end of ['left', 'right'] as const) {
    const active = f.running && phase.end === end && phase.index < (success ? totalStrokes : 1);
    const dir = end === 'left' ? -1 : 1;
    const tipX = end === 'left' ? TIP_INSET : bl - TIP_INSET;
    const tipY = end === 'left' ? hl : hr;
    const fx = tipX + dir * f.design.loadArmM;
    // Fulcrum packing set so a full stroke brings the lever down to level.
    const fy = (end === 'left' ? settled[0] : settled[1]) + Math.min(a.liftPerStrokeM, MAX_FULCRUM_RISE);
    ctx.fillStyle = PALETTE.stoneLine;
    ctx.fillRect(fx - 0.15, 0, 0.3, fy - 0.04);
    // The lever is the straight line through tip and fulcrum, extended along the effort arm.
    const ux = (fx - tipX) / f.design.loadArmM;
    const uy = (fy - tipY) / f.design.loadArmM;
    const norm = Math.hypot(ux, uy);
    const arm = L - f.design.loadArmM;
    const point = (d: number): [number, number] => [fx + (ux / norm) * d, fy + (uy / norm) * d];
    const [ex, ey] = point(arm);
    const broken = active && a.breaks && phase.within > 0.35;
    ctx.lineWidth = f.level.sectionM[1];
    ctx.lineCap = 'butt';
    // Levers side by side are drawn as copies set back, as if further from you.
    for (let k = Math.min(f.design.levers, 3) - 1; k >= 0; k--) {
      ctx.save();
      ctx.translate(k * 0.07 * -dir, k * 0.04);
      ctx.strokeStyle = k === 0 ? PALETTE.timber : PALETTE.timberLight;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(fx, fy);
      if (broken) {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(fx + dir * 0.06, fy - 0.08);
        ctx.lineTo(ex, Math.max(0.06, ey - 0.8));
      } else {
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();
      ctx.restore();
    }
    // Men on the long arm, one spacing apart from the end, facing the block.
    const shown = Math.min(f.design.men, Math.max(1, a.maxMen), 8);
    for (let i = 0; i < shown; i++) {
      const d = arm - i * LEVER_CREW.spacingM - 0.05;
      if (d <= 0.15) break;
      const [hx, hy] = point(d);
      const crouch = Math.max(0, Math.min(0.5, 1.15 - hy));
      ctx.save();
      ctx.translate(hx + dir * 0.35, 0);
      drawHauler(ctx, 0.45 + crouch, 0.6 * i, dir === -1 ? 1 : -1, 1 - i * 0.05);
      ctx.restore();
    }
  }
  ctx.restore();

  // Stroke counter.
  ctx.save();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  const [, ly] = toScreen(view, 0, rise);
  ctx.textAlign = 'left';
  ctx.fillText(`Top of the next course, ${(rise * 100).toFixed(0)} cm up`, 12, ly - 8);
  if (success) {
    ctx.textAlign = 'right';
    ctx.fillText(`Stroke ${Math.min(Math.ceil(t), totalStrokes)} of ${totalStrokes}`, w - 12, 20);
  }
  ctx.restore();
  return view;
}
