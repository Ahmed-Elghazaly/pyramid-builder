import { minimumCrew } from '../physics';
import {
  evaluateHaul,
  evaluateLever,
  HAUL_DT,
  buildPath,
  designCrewMode,
  haulMassKg,
  haulProblems,
  targetDistance,
} from './evaluate';
import type { HaulDesign, HaulLevel, LeverDesign, LeverLevel } from './levels';

/** Every value a stepped control can take. */
export function steps(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  const n = Math.round((max - min) / step);
  for (let i = 0; i <= n; i++) out.push(Math.round((min + i * step) * 1e6) / 1e6);
  return out;
}

/** All designs a haul level allows, except crew size. */
export function haulVariants(level: HaulLevel): HaulDesign[] {
  const surfaces = level.controls.surfaces ?? [level.defaults.surface];
  const modes = level.controls.crewModes ?? [level.defaults.crewMode];
  const runs = level.controls.run
    ? steps(level.controls.run.min, level.controls.run.max, level.controls.run.step)
    : [level.defaults.run];
  const out: HaulDesign[] = [];
  for (const surface of surfaces) {
    const waters = level.controls.water && surface === 'wetSand' ? steps(0, 12, 0.5) : [level.defaults.waterPct];
    for (const waterPct of waters) {
      for (const run of runs) {
        for (const crewMode of modes) out.push({ crew: level.controls.crew.max, surface, waterPct, run, crewMode });
      }
    }
  }
  return out;
}

export interface Best<D> {
  readonly design: D;
  readonly score: number;
}

/** The smallest crew any allowed design needs. */
export function bestCrew(level: HaulLevel): Best<HaulDesign> | null {
  let best: Best<HaulDesign> | null = null;
  for (const v of haulVariants(level)) {
    if (haulProblems(level, v).length > 0) continue;
    const n = minimumCrew(
      {
        path: buildPath(level, v),
        massKg: haulMassKg(level),
        targetS: targetDistance(level, v),
        crew: { footing: level.footing, mode: designCrewMode(level, v) },
        dt: HAUL_DT,
      },
      level.controls.crew.max,
    );
    if (n !== null && n >= level.controls.crew.min && (!best || n < best.score))
      best = { design: { ...v, crew: n }, score: n };
  }
  return best;
}

/** The least haulers × minutes over every allowed design and crew size. */
export function bestPersonMinutes(level: HaulLevel): Best<HaulDesign> | null {
  let best: Best<HaulDesign> | null = null;
  for (const v of haulVariants(level)) {
    for (let crew = level.controls.crew.min; crew <= level.controls.crew.max; crew++) {
      const e = evaluateHaul(level, { ...v, crew }, { sampleEveryS: 0 });
      if (e.success && (!best || e.score < best.score)) best = { design: { ...v, crew }, score: e.score };
    }
  }
  return best;
}

export function bestLever(level: LeverLevel): Best<LeverDesign> | null {
  const c = level.controls;
  let best: Best<LeverDesign> | null = null;
  for (let levers = c.levers.min; levers <= c.levers.max; levers++) {
    for (const leverLengthM of steps(c.leverLengthM.min, c.leverLengthM.max, c.leverLengthM.step)) {
      for (const loadArmM of steps(c.loadArmM.min, c.loadArmM.max, c.loadArmM.step)) {
        for (let men = c.men.min; men <= c.men.max; men++) {
          for (const shimCm of steps(c.shimCm.min, c.shimCm.max, c.shimCm.step)) {
            const d = { levers, leverLengthM, loadArmM, men, shimCm };
            const e = evaluateLever(level, d);
            if (e.success && (!best || e.score < best.score - 1e-9)) best = { design: d, score: e.score };
          }
        }
      }
    }
  }
  return best;
}
