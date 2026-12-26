/**
 * Monotone cubic interpolation (Fritsch & Carlson, 1980).
 *
 * It passes through every data point, is smooth, and never overshoots: between
 * two points the curve stays between their values. That matters for friction
 * data, where an ordinary spline could invent a dip below the measured minimum.
 */
export interface MonotoneCurve {
  (x: number): number;
  readonly xs: readonly number[];
  readonly ys: readonly number[];
}

export function monotoneCubic(points: readonly (readonly [number, number])[]): MonotoneCurve {
  if (points.length < 2) throw new Error('Need at least two points');
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const n = xs.length;
  for (let i = 1; i < n; i++) {
    if (!(xs[i]! > xs[i - 1]!)) throw new Error('x values must increase');
  }
  const h: number[] = [];
  const delta: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(xs[i + 1]! - xs[i]!);
    delta.push((ys[i + 1]! - ys[i]!) / h[i]!);
  }
  const m: number[] = new Array<number>(n).fill(0);
  m[0] = delta[0]!;
  m[n - 1] = delta[n - 2]!;
  for (let i = 1; i < n - 1; i++) {
    const d0 = delta[i - 1]!;
    const d1 = delta[i]!;
    m[i] = d0 * d1 <= 0 ? 0 : (d0 + d1) / 2;
  }
  // Fritsch–Carlson limiter keeps each piece monotone.
  for (let i = 0; i < n - 1; i++) {
    const d = delta[i]!;
    if (d === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i]! / d;
    const b = m[i + 1]! / d;
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d;
      m[i + 1] = t * b * d;
    }
  }
  const f = ((x: number): number => {
    if (x <= xs[0]!) return ys[0]!;
    if (x >= xs[n - 1]!) return ys[n - 1]!;
    let i = 0;
    while (x > xs[i + 1]!) i++;
    const t = (x - xs[i]!) / h[i]!;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i]! +
      (t3 - 2 * t2 + t) * h[i]! * m[i]! +
      (-2 * t3 + 3 * t2) * ys[i + 1]! +
      (t3 - t2) * h[i]! * m[i + 1]!
    );
  }) as MonotoneCurve;
  return Object.assign(f, { xs, ys });
}
