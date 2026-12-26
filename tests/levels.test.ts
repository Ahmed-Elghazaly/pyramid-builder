import { describe, expect, it } from 'vitest';
import { evaluateHaul, evaluateLever } from '../src/game/evaluate';
import { LEVELS, levelById, type HaulLevel, type LeverLevel } from '../src/game/levels';
import { bestCrew, bestLever, bestPersonMinutes, steps } from '../src/game/solver';

const scored = LEVELS.filter((l) => l.stars);

describe('levels', () => {
  it('have unique ids and full text', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    for (const l of LEVELS) {
      expect(l.title.length).toBeGreaterThan(3);
      expect(l.goal.length).toBeGreaterThan(10);
      expect(l.story.length).toBeGreaterThan(0);
      expect(l.notes.length).toBeGreaterThan(0);
      expect(l.hint.length).toBeGreaterThan(5);
      expect(levelById(l.id)).toBe(l);
    }
    expect(levelById('nope')).toBeUndefined();
  });

  it('start with settings inside their own controls', () => {
    for (const l of LEVELS) {
      if (l.kind === 'haul') {
        const c = l.controls;
        expect(l.defaults.crew).toBeGreaterThanOrEqual(c.crew.min);
        expect(l.defaults.crew).toBeLessThanOrEqual(c.crew.max);
        if (c.run) {
          expect(steps(c.run.min, c.run.max, c.run.step)).toContain(l.defaults.run);
        }
        if (c.surfaces) expect(c.surfaces).toContain(l.defaults.surface);
        if (c.crewModes) expect(c.crewModes).toContain(l.defaults.crewMode);
      } else {
        const c = l.controls;
        expect(steps(c.leverLengthM.min, c.leverLengthM.max, c.leverLengthM.step)).toContain(l.defaults.leverLengthM);
        expect(steps(c.loadArmM.min, c.loadArmM.max, c.loadArmM.step)).toContain(l.defaults.loadArmM);
      }
    }
  });

  it('do not start already solved', () => {
    for (const l of scored) {
      const e = l.kind === 'lever' ? evaluateLever(l, l.defaults) : evaluateHaul(l, l.defaults, { sampleEveryS: 0 });
      expect(e.stars, l.id).toBeLessThan(3);
    }
  });

  it('give three stars at exactly the best possible answer', () => {
    for (const l of scored) {
      const best = l.kind === 'lever' ? bestLever(l) : l.score === 'crew' ? bestCrew(l) : bestPersonMinutes(l);
      expect(best, l.id).not.toBeNull();
      const three = l.stars!.three;
      if (l.kind === 'haul' && l.score === 'crew') {
        expect(best!.score, l.id).toBe(three);
      } else {
        // Scores in minutes: three stars within 2% of the optimum, never below it.
        expect(best!.score, l.id).toBeLessThanOrEqual(three);
        expect(best!.score / three, l.id).toBeGreaterThan(0.98);
      }
      expect(l.stars!.two, l.id).toBeGreaterThan(three);
      const e =
        l.kind === 'lever'
          ? evaluateLever(l, best!.design as LeverLevel['defaults'])
          : evaluateHaul(l, best!.design as HaulLevel['defaults'], { sampleEveryS: 0 });
      expect(e.stars, l.id).toBe(3);
    }
  }, 120_000);

  it('the Hatnub level is only solvable with the crew on the stairs', () => {
    const l = levelById('hatnub') as HaulLevel;
    for (const crewMode of ['ahead', 'redirect'] as const) {
      expect(evaluateHaul(l, { ...l.defaults, crewMode, crew: l.controls.crew.max }).success).toBe(false);
    }
    expect(evaluateHaul(l, { ...l.defaults, crewMode: 'stairs', crew: 39 }).success).toBe(true);
  });

  it('the granite beam needs the stairs too, within the fill budget', () => {
    const l = levelById('granite-beam') as HaulLevel;
    const ahead = { ...l.defaults, surface: 'timberWet' as const, run: 100, crewMode: 'ahead' as const, crew: 260 };
    expect(evaluateHaul(l, ahead, { sampleEveryS: 0 }).success).toBe(false);
    expect(evaluateHaul(l, { ...ahead, crewMode: 'stairs' }, { sampleEveryS: 0 }).success).toBe(true);
    expect(evaluateHaul(l, { ...ahead, crewMode: 'stairs', run: 101 }, { sampleEveryS: 0 }).problems).toHaveLength(1);
  });

  it('water has a sweet spot: 26 haulers manage only near 5%', () => {
    const l = levelById('water-pourer') as HaulLevel;
    const ok = steps(0, 12, 0.5).filter((w) => evaluateHaul(l, { ...l.defaults, crew: 26, waterPct: w }).success);
    expect(Math.min(...ok)).toBeGreaterThanOrEqual(4);
    expect(Math.max(...ok)).toBeLessThanOrEqual(6);
  });

  it('the harbour haul’s cheapest crew is larger than its smallest', () => {
    const l = levelById('from-the-harbour') as HaulLevel;
    const cheapest = bestPersonMinutes(l)!;
    const smallest = bestCrew(l)!;
    expect(cheapest.design.crew).toBeGreaterThan(smallest.design.crew);
  }, 60_000);
});
