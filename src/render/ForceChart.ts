import {
  crewTension,
  forceToKeepMoving,
  forceToStart,
  surfaceFriction,
  type CrewSpec,
  type HaulSample,
  type Path,
} from '../physics';
import { PALETTE } from './palette';

export interface ForceProfile {
  readonly s: readonly number[];
  /** Pull needed to start the sledge at each point, N. */
  readonly start: readonly number[];
  /** Pull needed to keep it sliding, N. */
  readonly keep: readonly number[];
  /** Pull the crew can give standing still, N. */
  readonly crew: readonly number[];
}

/** Forces along the route, worked out directly from the physics (no simulation needed). */
export function forceProfile(path: Path, massKg: number, crew: CrewSpec, targetM: number, points = 160): ForceProfile {
  const s: number[] = [];
  const start: number[] = [];
  const keep: number[] = [];
  const pull: number[] = [];
  for (let i = 0; i <= points; i++) {
    const x = (targetM * i) / points;
    const seg = path.segmentAt(x);
    const mu = surfaceFriction(seg.surface, seg.waterPct);
    s.push(x);
    start.push(forceToStart(massKg, seg.angle, mu.static));
    keep.push(forceToKeepMoving(massKg, seg.angle, mu.kinetic));
    pull.push(crewTension(path, crew, x, 0));
  }
  return { s, start, keep, crew: pull };
}

export function drawForceChart(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  profile: ForceProfile,
  samples: readonly HaulSample[],
  cursorS: number | null,
): void {
  ctx.clearRect(0, 0, w, h);
  const left = 44;
  const right = 8;
  const top = 8;
  const bottom = 20;
  const maxS = profile.s[profile.s.length - 1] ?? 1;
  let maxF = 1;
  for (const arr of [profile.start, profile.keep, profile.crew]) for (const v of arr) maxF = Math.max(maxF, v);
  for (const smp of samples) maxF = Math.max(maxF, smp.tension);
  maxF *= 1.08;
  const X = (s: number): number => left + (s / Math.max(maxS, 1e-6)) * (w - left - right);
  const Y = (f: number): number => top + (1 - f / maxF) * (h - top - bottom);

  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.strokeStyle = 'rgba(43, 33, 24, 0.12)';
  ctx.lineWidth = 1;
  const step = niceStep(maxF / 1000 / 3) * 1000;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let f = 0; f <= maxF; f += step) {
    ctx.beginPath();
    ctx.moveTo(left, Y(f));
    ctx.lineTo(w - right, Y(f));
    ctx.stroke();
    ctx.fillText(`${Math.round(f / 1000)}`, left - 6, Y(f));
  }
  ctx.save();
  ctx.translate(10, (top + h - bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillText('kN', 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const sStep = niceStep(maxS / 5);
  for (let s = 0; s <= maxS + 1e-9; s += sStep) ctx.fillText(`${Math.round(s)} m`, X(s), h - 5);

  // Crew pull at a standstill: shaded area.
  ctx.fillStyle = 'rgba(47, 125, 79, 0.16)';
  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  profile.s.forEach((s, i) => {
    ctx.lineTo(X(s), Y(profile.crew[i]!));
  });
  ctx.lineTo(X(maxS), Y(0));
  ctx.closePath();
  ctx.fill();

  line(ctx, profile.s, profile.start, X, Y, PALETTE.red, [5, 4]);
  line(ctx, profile.s, profile.keep, X, Y, PALETTE.red, []);
  if (samples.length > 1) {
    line(
      ctx,
      samples.map((p) => p.s),
      samples.map((p) => p.tension),
      X,
      Y,
      PALETTE.green,
      [],
      2,
    );
  }
  if (cursorS !== null) {
    ctx.strokeStyle = PALETTE.ink;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(X(cursorS), top);
    ctx.lineTo(X(cursorS), h - bottom);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function line(
  ctx: CanvasRenderingContext2D,
  xs: readonly number[],
  ys: readonly number[],
  X: (v: number) => number,
  Y: (v: number) => number,
  colour: string,
  dash: number[],
  width = 1.6,
): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  xs.forEach((x, i) => {
    if (i === 0) ctx.moveTo(X(x), Y(ys[i]!));
    else ctx.lineTo(X(x), Y(ys[i]!));
  });
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A round step size (1, 2 or 5 times a power of ten) near the given value. */
export function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}
