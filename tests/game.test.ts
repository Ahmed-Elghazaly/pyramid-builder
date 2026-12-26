import { describe, expect, it } from 'vitest';
import { describeHaul, describeLever } from '../src/game/describe';
import {
  blockMassKg,
  designCrewMode,
  designRun,
  designSurface,
  designWater,
  evaluateHaul,
  evaluateLever,
  fillM3,
  haulMassKg,
  starsFor,
  targetDistance,
  weightKn,
} from '../src/game/evaluate';
import { cubits, duration, kN, metres, plural, sekedText, slopeText, tonnes } from '../src/game/format';
import { levelById, type HaulLevel, type LeverLevel } from '../src/game/levels';
import { playbackRate, sampleAt } from '../src/game/playback';
import {
  browserStore,
  EMPTY_PROGRESS,
  loadProgress,
  recordResult,
  saveProgress,
  totalStars,
  type KeyValueStore,
} from '../src/game/progress';
import { G, type HaulSample } from '../src/physics';
import { restoreDesign, sanitizeDesign } from '../src/game/saved';

const ground = levelById('breaking-ground') as HaulLevel;
const ramp = levelById('up-the-ramp') as HaulLevel;
const levers = levelById('herodotus-levers') as LeverLevel;

describe('evaluating a haul', () => {
  it('weighs the block from its size and stone', () => {
    expect(blockMassKg(ground)).toBeCloseTo(1.3 * 1 * 0.8 * 2400, 9);
    expect(haulMassKg(ground)).toBeCloseTo(2496 + 250, 9);
    expect(weightKn(1000)).toBeCloseTo(G, 9);
  });

  it('uses fixed values for controls a level does not offer', () => {
    const d = { ...ground.defaults, surface: 'timberWet' as const, waterPct: 9, run: 99, crewMode: 'stairs' as const };
    expect(designSurface(ground, d)).toBe('drySand');
    expect(designWater(ground, d)).toBe(0);
    expect(designRun(ground, d)).toBe(0);
    expect(designCrewMode(ground, d)).toBe('ahead');
    expect(designRun(ramp, { ...ramp.defaults, run: 17 })).toBe(17);
  });

  it('finishes on top of the ramp and counts the fill', () => {
    const d = { ...ramp.defaults, run: 20 };
    expect(targetDistance(ramp, d)).toBeCloseTo(6 + Math.hypot(4, 20) + 2, 9);
    expect(fillM3(ramp, d)).toBe(120);
    expect(fillM3(ground, ground.defaults)).toBe(0);
  });

  it('refuses a ramp over the fill budget, even if the haul would work', () => {
    const e = evaluateHaul(ramp, { ...ramp.defaults, run: 30, crew: 40 });
    expect(e.result.outcome).toBe('arrived');
    expect(e.problems[0]).toMatch(/180 m³/);
    expect(e.success).toBe(false);
    expect(describeHaul(ramp, ramp.defaults, e).title).toBe('Not allowed');
  });

  it('explains a block that will not start, with the numbers', () => {
    const e = evaluateHaul(ground, { ...ground.defaults, crew: 40 });
    expect(e.result.outcome).toBe('cannotStart');
    expect(e.diagnosis!.needN).toBeCloseTo(haulMassKg(ground) * G * 0.85, 6);
    expect(e.diagnosis!.haveN).toBeCloseTo(40 * 0.6 * 60 * G, 6);
    expect(e.diagnosis!.keepN).toBeLessThan(e.diagnosis!.haveN);
    const text = describeHaul(ground, ground.defaults, e);
    expect(text.title).toBe('It won’t budge');
    expect(text.lines.join(' ')).toMatch(/starting is the hard part/);
  });

  it('explains a stall on the ramp', () => {
    const e = evaluateHaul(ramp, { ...ramp.defaults, run: 20, crew: 30 });
    expect(e.result.outcome).toBe('stalled');
    expect(describeHaul(ramp, ramp.defaults, e).lines[0]).toMatch(/stopped/);
  });

  it('scores and stars a success', () => {
    const e = evaluateHaul(ground, { ...ground.defaults, crew: 65 });
    expect(e.success).toBe(true);
    expect(e.score).toBe(65);
    expect(e.stars).toBe(3);
    expect(evaluateHaul(ground, { ...ground.defaults, crew: 69 }).stars).toBe(2);
    expect(evaluateHaul(ground, { ...ground.defaults, crew: 75 }).stars).toBe(1);
    expect(describeHaul(ground, ground.defaults, e).title).toBe('It’s there');
    const harbour = levelById('from-the-harbour') as HaulLevel;
    const h = evaluateHaul(harbour, { ...harbour.defaults, surface: 'timberWet', crew: 53 }, { sampleEveryS: 0 });
    expect(describeHaul(harbour, harbour.defaults, h).lines.join(' ')).toMatch(/hauler-minutes/);
  });

  it('gives stars only for success', () => {
    expect(starsFor({ three: 5, two: 6 }, false, 1)).toBe(0);
    expect(starsFor(undefined, true, 99)).toBe(1);
  });
});

describe('evaluating levers', () => {
  it('fails with every reason that applies', () => {
    const e = evaluateLever(levers, levers.defaults);
    expect(e.success).toBe(false);
    expect(e.problems.length).toBeGreaterThan(1);
    expect(describeLever(e, levers.riseM).title).toBe('The lever snaps');
  });
  it('limits the number of strokes', () => {
    const e = evaluateLever(levers, { levers: 1, leverLengthM: 4, loadArmM: 0.2, men: 2, shimCm: 4 });
    expect(e.problems.some((p) => p.includes('limit is 30'))).toBe(true);
  });
  it('reports a success with its work', () => {
    const e = evaluateLever(levers, { levers: 3, leverLengthM: 3.5, loadArmM: 0.45, men: 1, shimCm: 13 });
    expect(e.success).toBe(true);
    expect(e.score).toBeCloseTo(16, 9);
    const text = describeLever(e, levers.riseM);
    expect(text.title).toBe('Up a course');
    expect(text.lines[0]).toMatch(/16 strokes/);
  });
  it('says when men cannot press it down', () => {
    const e = evaluateLever(levers, { levers: 1, leverLengthM: 2, loadArmM: 0.3, men: 1, shimCm: 5 });
    expect(describeLever(e, 1).title).toBe('It won’t lift');
  });
});

describe('formatting', () => {
  it('writes forces, masses and lengths', () => {
    expect(kN(22917)).toBe('22.9 kN');
    expect(kN(4070)).toBe('4.07 kN');
    expect(kN(405800)).toBe('406 kN');
    expect(tonnes(2750)).toBe('2.75 t');
    expect(tonnes(41400)).toBe('41.4 t');
    expect(metres(4)).toBe('4.0 m');
    expect(cubits(0.5236 * 2)).toBe('2.0 cubits');
    expect(plural(1, 'hauler')).toBe('1 hauler');
    expect(plural(3, 'man', 'men')).toBe('3 men');
  });
  it('writes durations', () => {
    expect(duration(9.6)).toBe('0:10');
    expect(duration(125)).toBe('2:05');
    expect(duration(3725)).toBe('1:02:05');
  });
  it('writes sekeds with Egyptian-style fractions', () => {
    expect(sekedText(5.5)).toBe('5½ palms');
    expect(sekedText(7)).toBe('7 palms');
    expect(sekedText(1)).toBe('1 palm');
    expect(sekedText(0.5)).toBe('½ palm');
    expect(sekedText(5.99)).toBe('6 palms');
    expect(sekedText(2.4)).toBe('2.4 palms');
    expect(sekedText(116 + 2 / 3)).toBe('116⅔ palms');
    expect(slopeText(6, 30)).toEqual({ percent: '20.0%', degrees: '11.3°', seked: '35 palms' });
  });
});

describe('playback', () => {
  const s = (t: number, x: number, stuck = false): HaulSample => ({
    t,
    s: x,
    v: x,
    tension: x,
    friction: 0,
    gravityAlong: 0,
    normal: 0,
    stuck,
  });
  const samples = [s(0, 0, true), s(1, 2), s(2, 6)];
  it('interpolates between samples and clamps at the ends', () => {
    expect(sampleAt([], 1)).toBeUndefined();
    expect(sampleAt(samples, -1)!.s).toBe(0);
    expect(sampleAt(samples, 9)!.s).toBe(6);
    expect(sampleAt(samples, 1.5)!.s).toBeCloseTo(4, 12);
    expect(sampleAt(samples, 0.25)!.stuck).toBe(true);
    expect(sampleAt(samples, 0.75)!.stuck).toBe(false);
  });
  it('speeds up long hauls to fit about 12 seconds', () => {
    expect(playbackRate(5)).toBe(1);
    expect(playbackRate(120)).toBe(10);
  });
});

describe('progress', () => {
  const memory = (): KeyValueStore & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  };
  it('keeps the better result', () => {
    let p = recordResult(EMPTY_PROGRESS, 'a', 2, 30);
    p = recordResult(p, 'a', 1, 40);
    expect(p.stars.a).toBe(2);
    expect(p.best.a).toBe(30);
    p = recordResult(p, 'a', 3, 26);
    expect(p).toEqual({ stars: { a: 3 }, best: { a: 26 } });
    expect(recordResult(p, 'a', 0, Number.NaN).best.a).toBe(26);
    expect(totalStars(recordResult(p, 'b', 2, 1))).toBe(5);
  });
  it('saves, loads and ignores rubbish', () => {
    const store = memory();
    saveProgress(store, { stars: { a: 3 }, best: { a: 26 } });
    expect(loadProgress(store)).toEqual({ stars: { a: 3 }, best: { a: 26 } });
    store.data.set('seked.progress.v1', '{"stars":{"a":7,"b":"x","c":2},"best":null}');
    expect(loadProgress(store)).toEqual({ stars: { c: 2 }, best: {} });
    store.data.set('seked.progress.v1', 'not json');
    expect(loadProgress(store)).toEqual(EMPTY_PROGRESS);
    expect(loadProgress(memory())).toEqual(EMPTY_PROGRESS);
    expect(loadProgress(null)).toEqual(EMPTY_PROGRESS);
    saveProgress(null, EMPTY_PROGRESS);
  });
  it('survives storage that throws', () => {
    const bad: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(loadProgress(bad)).toEqual(EMPTY_PROGRESS);
    expect(() => {
      saveProgress(bad, EMPTY_PROGRESS);
    }).not.toThrow();
    expect(browserStore()).toBeNull();
  });
});

describe('saved settings', () => {
  it('restore only values that match the defaults in key and type', () => {
    const d = ground.defaults;
    expect(restoreDesign(d, undefined)).toEqual(d);
    expect(restoreDesign(d, { crew: 70, surface: 'wetSand', waterPct: 'x', run: Number.NaN, extra: 1 })).toEqual({
      ...d,
      crew: 70,
      surface: 'wetSand',
    });
  });
});

describe('sanitizing restored settings', () => {
  it('clamps numbers and rejects unknown choices', () => {
    const l = levelById('granite-beam') as HaulLevel;
    const bad = {
      crew: 9999,
      surface: 'lava',
      waterPct: 40,
      run: 3,
      crewMode: 'fly',
    } as unknown as HaulLevel['defaults'];
    expect(sanitizeDesign(l, bad)).toEqual({
      crew: 260,
      surface: l.defaults.surface,
      waterPct: 12,
      run: 30,
      crewMode: l.defaults.crewMode,
    });
    expect(sanitizeDesign(ground, { ...ground.defaults, run: 50 })).toMatchObject({ run: 0 });
  });
  it('clamps lever settings', () => {
    expect(sanitizeDesign(levers, { levers: 9, leverLengthM: 1, loadArmM: 5, men: 0, shimCm: 99 })).toEqual({
      levers: 3,
      leverLengthM: 2,
      loadArmM: 1,
      men: 1,
      shimCm: 30,
    });
  });
});
