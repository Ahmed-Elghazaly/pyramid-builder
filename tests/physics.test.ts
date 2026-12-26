import { describe, expect, it } from 'vitest';
import {
  capstanFactor,
  FOOTING_MU,
  G,
  groundPush,
  HAULER,
  haulerTension,
  holdWithPost,
  normalGravity,
  pullThroughPost,
  ROYAL_CUBIT_M,
  rampVolume,
  runForAngle,
  seked,
  sekedToDegrees,
  slopeDegrees,
  slopePercent,
  surfaceFriction,
  waterLitresPerMetre,
  wetSandKinetic,
  wetSandStatic,
} from '../src/physics';
import { monotoneCubic } from '../src/physics/interp';

describe('gravity', () => {
  it('matches the WGS 84 normal gravity at the equator and the poles', () => {
    expect(normalGravity(0)).toBeCloseTo(9.7803253, 6);
    expect(normalGravity(90)).toBeCloseTo(9.8321849, 6);
  });
  it('is about 9.793 m/s² at Giza', () => {
    expect(G).toBeGreaterThan(9.792);
    expect(G).toBeLessThan(9.794);
  });
});

describe('monotone cubic interpolation', () => {
  const pts = [
    [0, 0.5],
    [2, 0.37],
    [5, 0.3],
    [8, 0.35],
    [12, 0.45],
  ] as const;
  const f = monotoneCubic(pts);
  it('passes through every point and clamps outside', () => {
    for (const [x, y] of pts) expect(f(x)).toBeCloseTo(y, 12);
    expect(f(-1)).toBe(0.5);
    expect(f(99)).toBe(0.45);
  });
  it('never overshoots between points', () => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[i + 1]!;
      for (let k = 1; k < 50; k++) {
        const y = f(x0 + ((x1 - x0) * k) / 50);
        expect(y).toBeGreaterThanOrEqual(Math.min(y0, y1) - 1e-12);
        expect(y).toBeLessThanOrEqual(Math.max(y0, y1) + 1e-12);
      }
    }
  });
  it('keeps a monotone run monotone, even with sharp changes', () => {
    const g = monotoneCubic([
      [0, 0],
      [1, 0.01],
      [2, 1],
      [3, 1.01],
    ]);
    let prev = -Infinity;
    for (let x = 0; x <= 3; x += 0.01) {
      const y = g(x);
      expect(y).toBeGreaterThanOrEqual(prev - 1e-12);
      prev = y;
    }
  });
  it('handles flat stretches', () => {
    const g = monotoneCubic([
      [0, 1],
      [1, 1],
      [2, 2],
    ]);
    expect(g(0.5)).toBe(1);
  });
  it('rejects bad input', () => {
    expect(() => monotoneCubic([[0, 1]])).toThrow();
    expect(() =>
      monotoneCubic([
        [1, 1],
        [1, 2],
      ]),
    ).toThrow();
  });
});

describe('friction on sand (after Fall et al. 2014)', () => {
  it('has its minimum, 0.30, at 5% water', () => {
    expect(wetSandKinetic(5)).toBeCloseTo(0.3, 12);
    for (let w = 0; w <= 12; w += 0.25) expect(wetSandKinetic(w)).toBeGreaterThanOrEqual(0.3 - 1e-12);
  });
  it('drops sliding friction by 40% from dry to the optimum, as measured on standard sand', () => {
    expect(1 - wetSandKinetic(5) / wetSandKinetic(0)).toBeCloseTo(0.4, 6);
  });
  it('drops the force to start by more than half but no more than 70%', () => {
    const drop = 1 - wetSandStatic(5) / wetSandStatic(0);
    expect(drop).toBeGreaterThan(0.5);
    expect(drop).toBeLessThanOrEqual(0.7);
  });
  it('falls up to 5% and rises again after', () => {
    for (let w = 0; w < 5; w += 0.5) expect(wetSandKinetic(w + 0.5)).toBeLessThan(wetSandKinetic(w));
    for (let w = 5; w < 12; w += 0.5) expect(wetSandKinetic(w + 0.5)).toBeGreaterThan(wetSandKinetic(w));
  });
  it('always needs at least as much to start as to keep sliding', () => {
    for (let w = 0; w <= 12; w += 0.5) expect(wetSandStatic(w)).toBeGreaterThanOrEqual(wetSandKinetic(w));
    for (const s of ['drySand', 'wetSand', 'timberDry', 'timberWet'] as const) {
      const f = surfaceFriction(s, 5);
      expect(f.static).toBeGreaterThanOrEqual(f.kinetic);
    }
  });
  it('gives handbook values for timber', () => {
    expect(surfaceFriction('timberWet')).toEqual({ static: 0.25, kinetic: 0.2 });
    expect(surfaceFriction('timberDry')).toEqual({ static: 0.45, kinetic: 0.35 });
    expect(surfaceFriction('drySand')).toEqual(surfaceFriction('wetSand', 0));
  });
  it('clamps water outside 0–12%', () => {
    expect(surfaceFriction('wetSand', 50)).toEqual(surfaceFriction('wetSand', 12));
    expect(surfaceFriction('wetSand', -3)).toEqual(surfaceFriction('wetSand', 0));
  });
  it('works out the water needed', () => {
    // 5% of a 1.2 m × 0.05 m strip is 3 litres per metre.
    expect(waterLitresPerMetre(5)).toBeCloseTo(3, 10);
  });
});

describe('haulers', () => {
  const weight = HAULER.massKg * G;
  it('are limited by grip on sand at a standstill', () => {
    expect(groundPush(0, 'sand')).toBeCloseTo(FOOTING_MU.sand * weight, 9);
    expect(groundPush(0, 'stairs')).toBe(HAULER.stallForceN);
  });
  it('pull less the faster they walk, and nothing at top speed', () => {
    expect(groundPush(1, 'stairs')).toBeCloseTo(HAULER.stallForceN / 2, 9);
    expect(groundPush(HAULER.maxSpeedMs, 'stairs')).toBe(0);
    expect(groundPush(-1, 'stairs')).toBe(HAULER.stallForceN);
  });
  it('spend part of their push lifting themselves uphill and gain it downhill', () => {
    const a = Math.atan(0.2);
    const own = weight * Math.sin(a);
    expect(haulerTension(0, 'stairs', a, 'up')).toBeCloseTo(HAULER.stallForceN - own, 9);
    expect(haulerTension(0, 'stairs', a, 'down')).toBeCloseTo(HAULER.stallForceN + own, 9);
    expect(haulerTension(0, 'sand', a, 'up')).toBeCloseTo(FOOTING_MU.sand * weight * Math.cos(a) - own, 9);
  });
  it('never pull a negative tension', () => {
    expect(haulerTension(0, 'sand', 1.2, 'up')).toBe(0);
  });
});

describe('capstan equation', () => {
  it('is e^(μφ)', () => {
    expect(capstanFactor(0.3, Math.PI)).toBeCloseTo(Math.exp(0.3 * Math.PI), 12);
    expect(capstanFactor(0, 5)).toBe(1);
  });
  it('loses pull through a post and multiplies holding force', () => {
    expect(pullThroughPost(1000, 0.3, Math.PI)).toBeCloseTo(1000 / Math.exp(0.3 * Math.PI), 9);
    expect(holdWithPost(1000, 0.3, Math.PI)).toBeCloseTo(1000 * Math.exp(0.3 * Math.PI), 9);
    expect(pullThroughPost(holdWithPost(123, 0.4, 2), 0.4, 2)).toBeCloseTo(123, 9);
  });
  it('refuses negative input', () => {
    expect(() => capstanFactor(-0.1, 1)).toThrow(RangeError);
  });
});

describe('ramps and the seked', () => {
  it('finds the Great Pyramid’s slope from its seked of 5½ palms', () => {
    expect(sekedToDegrees(5.5)).toBeCloseTo(51.843, 3);
    // 280 cubits high, 440 cubits square: half-base 220 cubits.
    expect(seked(280, 220)).toBeCloseTo(5.5, 12);
    expect(280 * ROYAL_CUBIT_M).toBeCloseTo(146.6, 1);
  });
  it('converts between percent, degrees and run', () => {
    expect(slopePercent(6, 30)).toBeCloseTo(20, 12);
    expect(slopeDegrees(1, 1)).toBeCloseTo(45, 12);
    expect(runForAngle(4, 45)).toBeCloseTo(4, 12);
  });
  it('works out fill as a triangular prism', () => {
    expect(rampVolume(4, 20, 3)).toBe(120);
  });
});
