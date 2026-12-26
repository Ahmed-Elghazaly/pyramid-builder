import { ROYAL_CUBIT_M, seked, slopeDegrees, slopePercent } from '../physics';

/** Force in kilonewtons, to a sensible precision. */
export function kN(newtons: number): string {
  const k = newtons / 1000;
  if (Math.abs(k) >= 100) return `${Math.round(k)} kN`;
  if (Math.abs(k) >= 10) return `${k.toFixed(1)} kN`;
  return `${k.toFixed(2)} kN`;
}

export function tonnes(kg: number): string {
  const t = kg / 1000;
  return t >= 10 ? `${t.toFixed(1)} t` : `${t.toFixed(2)} t`;
}

export function metres(m: number, digits = 1): string {
  return `${m.toFixed(digits)} m`;
}

export function cubits(m: number): string {
  return `${(m / ROYAL_CUBIT_M).toFixed(1)} cubits`;
}

/** Duration as m:ss or h:mm:ss. */
export function duration(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

/** A seked in palms, written the Egyptian way with fractions where it is close to one. */
export function sekedText(palms: number): string {
  const whole = Math.floor(palms);
  const frac = palms - whole;
  const fractions: readonly [number, string][] = [
    [0, ''],
    [0.25, '¼'],
    [1 / 3, '⅓'],
    [0.5, '½'],
    [2 / 3, '⅔'],
    [0.75, '¾'],
    [1, ''],
  ];
  for (const [value, glyph] of fractions) {
    if (Math.abs(frac - value) < 0.02) {
      const w = value === 1 ? whole + 1 : whole;
      if (w === 0 && glyph) return `${glyph} palm`;
      const text = `${w}${glyph}`;
      return `${text} ${w === 1 && !glyph ? 'palm' : 'palms'}`;
    }
  }
  return `${palms.toFixed(1)} palms`;
}

export interface SlopeText {
  readonly percent: string;
  readonly degrees: string;
  readonly seked: string;
}

export function slopeText(rise: number, run: number): SlopeText {
  return {
    percent: `${slopePercent(rise, run).toFixed(1)}%`,
    degrees: `${slopeDegrees(rise, run).toFixed(1)}°`,
    seked: sekedText(seked(rise, run)),
  };
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
