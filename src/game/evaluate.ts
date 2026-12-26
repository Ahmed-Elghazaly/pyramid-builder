import {
  analyzeLever,
  crewTension,
  forceToKeepMoving,
  forceToStart,
  G,
  rampPath,
  rampVolume,
  simulateHaul,
  STONES,
  surfaceFriction,
  type HaulResult,
  type LeverAnalysis,
  type Path,
} from '../physics';
import type { HaulDesign, HaulLevel, LeverDesign, LeverLevel, Stars } from './levels';

/** One fixed time step for play and for the solver, so both always agree. */
export const HAUL_DT = 1 / 60;

export function blockVolume(dims: readonly [number, number, number]): number {
  return dims[0] * dims[1] * dims[2];
}

export function blockMassKg(level: { stone: keyof typeof STONES; blockM: readonly [number, number, number] }): number {
  return blockVolume(level.blockM) * STONES[level.stone].densityKgM3;
}

export function haulMassKg(level: HaulLevel): number {
  return blockMassKg(level) + level.sledgeKg;
}

/** The ramp's horizontal length the design actually uses. */
export function designRun(level: HaulLevel, design: HaulDesign): number {
  if (level.riseM <= 0) return 0;
  return level.controls.run ? design.run : level.defaults.run;
}

export function designSurface(level: HaulLevel, design: HaulDesign): HaulDesign['surface'] {
  if (level.controls.surfaces) return design.surface;
  return level.defaults.surface;
}

export function designWater(level: HaulLevel, design: HaulDesign): number {
  return level.controls.water ? design.waterPct : level.defaults.waterPct;
}

export function designCrewMode(level: HaulLevel, design: HaulDesign): HaulDesign['crewMode'] {
  return level.controls.crewModes ? design.crewMode : level.defaults.crewMode;
}

export function buildPath(level: HaulLevel, design: HaulDesign): Path {
  return rampPath({
    approach: level.approachM,
    rise: level.riseM,
    run: designRun(level, design),
    top: level.topM,
    surface: designSurface(level, design),
    waterPct: designWater(level, design),
  });
}

/** Distance along the path where the haul is finished. */
export function targetDistance(level: HaulLevel, design: HaulDesign): number {
  const run = designRun(level, design);
  const ramp = level.riseM > 0 ? Math.hypot(level.riseM, run) : 0;
  return level.approachM + ramp + level.finishOnTopM;
}

export function fillM3(level: HaulLevel, design: HaulDesign): number {
  return level.riseM > 0 ? rampVolume(level.riseM, designRun(level, design), level.rampWidthM) : 0;
}

/** Problems that stop the design being tried at all. */
export function haulProblems(level: HaulLevel, design: HaulDesign): string[] {
  const problems: string[] = [];
  const fill = fillM3(level, design);
  const max = level.limits.maxFillM3;
  if (max !== undefined && fill > max + 1e-9) {
    problems.push(`This ramp needs ${Math.round(fill)} m³ of fill, more than the ${max} m³ you have.`);
  }
  if (design.crew > level.controls.crew.max) problems.push(`You have at most ${level.controls.crew.max} haulers.`);
  return problems;
}

export interface Diagnosis {
  /** Where along the path it stopped, m. */
  readonly atM: number;
  readonly onSlope: boolean;
  /** Pull needed there to start it, N. */
  readonly needN: number;
  /** Pull the crew can give there standing still, N. */
  readonly haveN: number;
  /** Pull needed to keep it sliding there, N. */
  readonly keepN: number;
}

export interface HaulEvaluation {
  readonly kind: 'haul';
  readonly result: HaulResult;
  readonly path: Path;
  readonly targetM: number;
  readonly massKg: number;
  readonly fillM3: number;
  readonly problems: readonly string[];
  readonly success: boolean;
  /** Lower is better; NaN when the haul failed. */
  readonly score: number;
  readonly stars: number;
  readonly diagnosis: Diagnosis | null;
}

export function scoreOf(level: HaulLevel, result: HaulResult): number {
  if (result.outcome !== 'arrived') return Number.NaN;
  return level.score === 'crew' ? Math.round(result.personSeconds / result.timeS) : result.personSeconds / 60;
}

export function starsFor(stars: Stars | undefined, success: boolean, score: number): number {
  if (!success) return 0;
  if (!stars) return 1;
  if (score <= stars.three + 1e-9) return 3;
  if (score <= stars.two + 1e-9) return 2;
  return 1;
}

export function diagnose(level: HaulLevel, design: HaulDesign, path: Path, result: HaulResult): Diagnosis | null {
  if (result.outcome === 'arrived') return null;
  const s = result.distanceM;
  const seg = path.segmentAt(s);
  const mu = surfaceFriction(seg.surface, seg.waterPct);
  const m = haulMassKg(level);
  const crew = { count: design.crew, footing: level.footing, mode: designCrewMode(level, design) };
  return {
    atM: s,
    onSlope: seg.angle > 0,
    needN: forceToStart(m, seg.angle, mu.static),
    haveN: crewTension(path, crew, s, 0),
    keepN: forceToKeepMoving(m, seg.angle, mu.kinetic),
  };
}

export function evaluateHaul(
  level: HaulLevel,
  design: HaulDesign,
  opts: { sampleEveryS?: number; stars?: Stars } = {},
): HaulEvaluation {
  const path = buildPath(level, design);
  const targetM = targetDistance(level, design);
  const massKg = haulMassKg(level);
  const problems = haulProblems(level, design);
  const result = simulateHaul({
    path,
    massKg,
    targetS: targetM,
    crew: { count: design.crew, footing: level.footing, mode: designCrewMode(level, design) },
    dt: HAUL_DT,
    sampleEveryS: opts.sampleEveryS ?? 0.25,
  });
  const success = result.outcome === 'arrived' && problems.length === 0;
  const score = success ? scoreOf(level, result) : Number.NaN;
  return {
    kind: 'haul',
    result,
    path,
    targetM,
    massKg,
    fillM3: fillM3(level, design),
    problems,
    success,
    score,
    stars: starsFor(opts.stars ?? level.stars, success, score),
    diagnosis: diagnose(level, design, path, result),
  };
}

export interface LeverEvaluation {
  readonly kind: 'lever';
  readonly analysis: LeverAnalysis;
  readonly massKg: number;
  readonly problems: readonly string[];
  readonly success: boolean;
  readonly score: number;
  readonly stars: number;
}

export function leverProblems(level: LeverLevel, design: LeverDesign, a: LeverAnalysis): string[] {
  const p: string[] = [];
  if (!a.menFit)
    p.push(`Only ${a.maxMen} men fit on the long arm of a ${design.leverLengthM} m lever with this fulcrum.`);
  if (!a.lifts) {
    p.push(
      `The block needs ${kn(a.loadMomentNm)} kN·m of turning force on each lever; the men and the beam give ${kn(a.effortMomentNm)} kN·m.`,
    );
  }
  if (a.breaks)
    p.push(
      `The cedar would snap: ${(a.stressPa / 1e6).toFixed(0)} MPa of bending stress, more than it can take (40 MPa).`,
    );
  if (!a.shimFits) {
    p.push(
      `Each stroke lifts the end ${(a.liftPerStrokeM * 100).toFixed(1)} cm, too little to slip in a ${design.shimCm} cm shim with 1 cm to spare.`,
    );
  }
  if (Number.isFinite(a.strokes) && a.strokes > level.maxStrokes) {
    p.push(`That takes ${a.strokes} strokes; the limit is ${level.maxStrokes}.`);
  }
  return p;
}

export function evaluateLever(level: LeverLevel, design: LeverDesign, stars?: Stars): LeverEvaluation {
  const massKg = blockMassKg(level);
  const analysis = analyzeLever({
    blockMassKg: massKg,
    blockLengthM: level.blockM[0],
    blockHeightM: level.blockM[2],
    leverLengthM: design.leverLengthM,
    loadArmM: design.loadArmM,
    sectionWidthM: level.sectionM[0],
    sectionDepthM: level.sectionM[1],
    levers: design.levers,
    men: design.men,
    shimM: design.shimCm / 100,
    riseM: level.riseM,
  });
  const problems = leverProblems(level, design, analysis);
  const success = problems.length === 0;
  const score = success ? analysis.personSeconds / 60 : Number.NaN;
  return {
    kind: 'lever',
    analysis,
    massKg,
    problems,
    success,
    score,
    stars: starsFor(stars ?? level.stars, success, score),
  };
}

function kn(nm: number): string {
  return (nm / 1000).toFixed(1);
}

/** Weight of a mass at Giza, kN. */
export function weightKn(massKg: number): number {
  return (massKg * G) / 1000;
}
