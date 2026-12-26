import { describe, expect, it } from 'vitest';
import {
  crewTension,
  FOOTING_MU,
  forceToKeepMoving,
  forceToStart,
  G,
  HAULER,
  haulerTension,
  minimumCrew,
  Path,
  rampPath,
  ROPE_ON_POST_MU,
  simulateHaul,
  surfaceFriction,
} from '../src/physics';

const flat = (surface: 'drySand' | 'timberWet' | 'wetSand', length = 20, waterPct = 0): Path =>
  new Path([{ length, angle: 0, surface, waterPct }]);

describe('starting and sliding', () => {
  const m = 2750;
  const path = flat('drySand');
  const mu = surfaceFriction('drySand');
  const perHauler = FOOTING_MU.sand * HAULER.massKg * G;

  it('needs the static coefficient to start and the kinetic one to keep going', () => {
    expect(forceToStart(m, 0, mu.static)).toBeCloseTo(m * G * 0.85, 6);
    expect(forceToKeepMoving(m, 0.1, 0.2)).toBeCloseTo(m * G * (Math.sin(0.1) + 0.2 * Math.cos(0.1)), 6);
  });

  it('finds the smallest crew exactly at the static threshold', () => {
    const exact = Math.ceil(forceToStart(m, 0, mu.static) / perHauler);
    const n = minimumCrew({ path, massKg: m, targetS: 12, crew: { footing: 'sand', mode: 'ahead' } });
    expect(n).toBe(exact);
    const below = simulateHaul({
      path,
      massKg: m,
      targetS: 12,
      crew: { count: exact - 1, footing: 'sand', mode: 'ahead' },
    });
    expect(below.outcome).toBe('cannotStart');
    expect(below.distanceM).toBe(0);
  });

  it('a crew strong enough to keep it sliding still cannot start it', () => {
    const keep = Math.ceil(forceToKeepMoving(m, 0, mu.kinetic) / perHauler);
    const r = simulateHaul({ path, massKg: m, targetS: 12, crew: { count: keep + 2, footing: 'sand', mode: 'ahead' } });
    expect(r.outcome).toBe('cannotStart');
  });

  it('returns null when even the largest crew allowed fails', () => {
    expect(minimumCrew({ path, massKg: 1e7, crew: { footing: 'sand', mode: 'ahead' } }, 50)).toBeNull();
  });
});

describe('steady hauling speed', () => {
  it('settles where the crew’s pull equals sliding friction', () => {
    // Wetted timber, haulers on stairs (no grip limit) so the force–velocity line rules:
    // n F0 (1 − v / vmax) = μk m g  →  v = vmax (1 − μk m g / (n F0)).
    const m = 3000;
    const n = 30;
    const path = flat('timberWet', 80);
    const crew = { count: n, footing: 'stairs' as const, mode: 'ahead' as const };
    const r = simulateHaul({ path, massKg: m, crew, dt: 1 / 200, sampleEveryS: 0.5 });
    expect(r.outcome).toBe('arrived');
    const expected = HAULER.maxSpeedMs * (1 - (0.2 * m * G) / (n * HAULER.stallForceN));
    const late = r.samples.filter((p) => p.s > 40 && p.s < 75);
    for (const p of late) expect(p.v).toBeCloseTo(expected, 3);
  });

  it('a bigger crew walks faster', () => {
    const path = flat('timberWet', 30);
    const t = (count: number): number =>
      simulateHaul({ path, massKg: 3000, crew: { count, footing: 'packed', mode: 'ahead' }, sampleEveryS: 0 }).timeS;
    expect(t(40)).toBeLessThan(t(25));
  });
});

describe('energy', () => {
  it('rope work equals potential energy gained + heat from friction + kinetic energy', () => {
    const path = rampPath({ approach: 5, rise: 3, run: 20, top: 10, surface: 'timberWet' });
    const m = 2750;
    const r = simulateHaul({
      path,
      massKg: m,
      targetS: path.length - 2,
      crew: { count: 45, footing: 'packed', mode: 'ahead' },
      dt: 1 / 400,
      sampleEveryS: 0.05,
    });
    expect(r.outcome).toBe('arrived');
    const last = r.samples[r.samples.length - 1]!;
    const pe = m * G * path.heightAt(r.distanceM);
    const ke = 0.5 * m * last.v ** 2;
    expect((pe + r.frictionWorkJ + ke) / r.ropeWorkJ).toBeCloseTo(1, 2);
  });
});

describe('ramps', () => {
  it('stalls once the crew walks onto a slope too steep for them', () => {
    const path = rampPath({ approach: 10, rise: 4, run: 12, top: 5, surface: 'timberWet' });
    const r = simulateHaul({ path, massKg: 2750, crew: { count: 25, footing: 'packed', mode: 'ahead' } });
    expect(r.outcome).toBe('stalled');
    // The crew walks 8 m ahead, so they reach the ramp and lose pull before the sledge does.
    expect(r.distanceM).toBeGreaterThan(10 - 8);
    expect(r.distanceM).toBeLessThan(path.length);
  });

  it('a crew that cannot hold it on a steep start counts as unable to start', () => {
    const path = new Path([{ length: 10, angle: 0.5, surface: 'timberWet', waterPct: 0 }]);
    const r = simulateHaul({ path, massKg: 2000, crew: { count: 0, footing: 'sand', mode: 'ahead' } });
    expect(r.outcome).toBe('cannotStart');
  });

  it('slides back down a slick slope when the pull cannot hold it', () => {
    // On wetted timber at 0.6 rad, gravity along the slope beats static friction unless the rope holds it.
    const path = new Path([
      { length: 2, angle: 0, surface: 'timberWet', waterPct: 0 },
      { length: 4, angle: 0.6, surface: 'timberWet', waterPct: 0 },
      { length: 20, angle: 0, surface: 'timberWet', waterPct: 0 },
    ]);
    const r = simulateHaul({ path, massKg: 2000, crew: { count: 16, footing: 'packed', mode: 'ahead' }, maxTimeS: 30 });
    expect(r.outcome).not.toBe('arrived');
    expect(r.samples.some((p) => p.v < -0.01)).toBe(true);
  });

  it('times out rather than running for ever', () => {
    const path = flat('timberWet', 1000);
    const r = simulateHaul({ path, massKg: 2000, crew: { count: 30, footing: 'packed', mode: 'ahead' }, maxTimeS: 5 });
    expect(r.outcome).toBe('timeout');
  });
});

describe('crew positions', () => {
  const path = new Path([{ length: 30, angle: Math.atan(0.2), surface: 'timberWet', waterPct: 0 }]);
  const a = Math.atan(0.2);
  it('on the stairs, feet cannot slip', () => {
    expect(crewTension(path, { count: 10, footing: 'sand', mode: 'stairs' }, 0, 0)).toBeCloseTo(
      10 * haulerTension(0, 'stairs', a, 'up'),
      9,
    );
    expect(crewTension(path, { count: 10, footing: 'sand', mode: 'ahead' }, 0, 0)).toBeCloseTo(
      10 * haulerTension(0, 'sand', a, 'up'),
      9,
    );
  });
  it('round a post, the crew walks downhill but friction on the post takes its share', () => {
    const t = crewTension(path, { count: 10, footing: 'sand', mode: 'redirect' }, 0, 0);
    expect(t).toBeCloseTo((10 * haulerTension(0, 'stairs', a, 'down')) / Math.exp(ROPE_ON_POST_MU * Math.PI), 9);
  });
  it('on a 20% slope, pulling uphill on the stairs beats both the ramp and the post', () => {
    const at = (mode: 'ahead' | 'stairs' | 'redirect'): number =>
      crewTension(path, { count: 1, footing: 'sand', mode }, 0, 0);
    expect(at('stairs')).toBeGreaterThan(at('ahead'));
    expect(at('stairs')).toBeGreaterThan(at('redirect'));
    // The post loses more than half the pull (e^(0.3π) ≈ 2.57).
    expect(pullFraction()).toBeLessThan(0.5);
  });
  it('an empty crew pulls nothing', () => {
    expect(crewTension(path, { count: 0, footing: 'sand', mode: 'ahead' }, 0, 0)).toBe(0);
  });
});

function pullFraction(): number {
  return 1 / Math.exp(ROPE_ON_POST_MU * Math.PI);
}

describe('paths', () => {
  const p = rampPath({ approach: 5, rise: 3, run: 4, top: 2, surface: 'drySand' });
  it('measure along their length', () => {
    expect(p.length).toBeCloseTo(5 + 5 + 2, 12);
    expect(p.pointAt(5)).toEqual({ x: 5, y: 0 });
    expect(p.pointAt(7.5).x).toBeCloseTo(7, 12);
    expect(p.heightAt(7.5)).toBeCloseTo(1.5, 12);
    expect(p.heightAt(100)).toBeCloseTo(3, 12);
    expect(p.indexAt(5)).toBe(1);
    expect(p.indexAt(-1)).toBe(0);
    expect(p.angleAt(6)).toBeCloseTo(Math.atan2(3, 4), 12);
    expect(p.startOf(2)).toBeCloseTo(10, 12);
    expect(p.bounds()).toEqual({ width: 11, height: 3 });
  });
  it('skip empty pieces', () => {
    expect(rampPath({ approach: 0, rise: 0, run: 0, top: 5, surface: 'drySand' }).segments).toHaveLength(1);
  });
  it('refuse nonsense', () => {
    expect(() => new Path([])).toThrow();
    expect(() => new Path([{ length: 0, angle: 0, surface: 'drySand', waterPct: 0 }])).toThrow();
  });
});
