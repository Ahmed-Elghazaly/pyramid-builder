import { CEDAR, G } from './constants';

/**
 * Raising a block with a lever and packing, the way Herodotus describes
 * (Histories 2.125): lift one end a little, slip a timber shim under it, lift
 * the other end, shim it, and repeat until the block stands a course higher.
 */
export interface LeverSpec {
  readonly blockMassKg: number;
  /** Block length along the lever, m (the end you lift). */
  readonly blockLengthM: number;
  readonly blockHeightM: number;
  /** Whole lever length, m. */
  readonly leverLengthM: number;
  /** Distance from the lever's tip (under the block) to the fulcrum, m. */
  readonly loadArmM: number;
  /** Square-ish timber section, m. */
  readonly sectionWidthM: number;
  readonly sectionDepthM: number;
  /** Levers working side by side under the same end; they share the load equally. */
  readonly levers: number;
  /** Men on each lever. */
  readonly men: number;
  /** Thickness of each shim slipped under the raised end, m. */
  readonly shimM: number;
  /** Height to raise the block, m. */
  readonly riseM: number;
}

/** Model assumptions about the lever crew. */
export const LEVER_CREW = {
  /** Downward force one man puts on a lever by hanging his weight on it and pushing, N (about his 60 kg weight). */
  pressN: 550,
  /** Men stand this far apart along the lever, m; the first is at the very end. */
  spacingM: 0.5,
  /** How far a man can bring his end of the lever down in one stroke, m (from about chest to knee height). */
  strokeDropM: 1,
  /** Time for one lift-and-shim, s. */
  strokeS: 20,
  /** Gap left so the shim can be pushed in, m. */
  clearanceM: 0.01,
} as const;

export interface LeverAnalysis {
  /** Upward force needed at one end of the block, N (shared by the levers). */
  readonly endForceN: number;
  /** Upward force each lever's tip must give, N. */
  readonly tipForceN: number;
  readonly effortArmM: number;
  /** Turning moment the men and the beam's own weight give each lever about the fulcrum, N·m. */
  readonly effortMomentNm: number;
  /** Turning moment the block puts on each lever about the fulcrum, N·m. */
  readonly loadMomentNm: number;
  readonly beamMassKg: number;
  readonly mechanicalAdvantage: number;
  readonly lifts: boolean;
  /** Peak bending stress in the timber, at the fulcrum, Pa. */
  readonly stressPa: number;
  readonly breaks: boolean;
  /** How far the tip rises in one full stroke, m. */
  readonly liftPerStrokeM: number;
  readonly shimFits: boolean;
  readonly maxMen: number;
  readonly menFit: boolean;
  /** Strokes to raise both ends by the full rise. */
  readonly strokes: number;
  readonly personSeconds: number;
  readonly ok: boolean;
}

/**
 * Upward force at one edge of a uniform block, lifting it so it pivots about
 * the opposite bottom edge, tilted by θ: F = (m g / 2)(1 − (h / L) tan θ).
 * At θ = 0 it is exactly half the block's weight.
 */
export function edgeLiftForce(massKg: number, lengthM: number, heightM: number, tiltRad = 0): number {
  return ((massKg * G) / 2) * (1 - (heightM / lengthM) * Math.tan(tiltRad));
}

/** Most men who fit on the effort arm, standing one spacing apart from the end. */
export function maxLeverMen(leverLengthM: number, loadArmM: number): number {
  return Math.max(0, Math.floor((leverLengthM - loadArmM) / LEVER_CREW.spacingM));
}

export function analyzeLever(spec: LeverSpec): LeverAnalysis {
  const L = spec.leverLengthM;
  const a = spec.loadArmM;
  const effortArm = L - a;
  const endForce = edgeLiftForce(spec.blockMassKg, spec.blockLengthM, spec.blockHeightM, 0);
  const levers = Math.max(1, Math.floor(spec.levers));
  const tipForce = endForce / levers;
  const beamMass = CEDAR.densityKgM3 * spec.sectionWidthM * spec.sectionDepthM * L;
  // The beam's own weight acts at its middle, L/2 from the tip.
  const beamMoment = beamMass * G * (L / 2 - a);
  let menMoment = 0;
  for (let i = 0; i < spec.men; i++) {
    menMoment += LEVER_CREW.pressN * Math.max(0, effortArm - i * LEVER_CREW.spacingM);
  }
  const effortMoment = menMoment + beamMoment;
  const loadMoment = tipForce * a;
  const sectionModulus = (spec.sectionWidthM * spec.sectionDepthM ** 2) / 6;
  // At the moment of lift the fulcrum carries the bending moment of the load side.
  const stress = loadMoment / sectionModulus;
  const liftPerStroke = (LEVER_CREW.strokeDropM * a) / effortArm;
  const shimFits = spec.shimM > 0 && spec.shimM <= liftPerStroke - LEVER_CREW.clearanceM + 1e-12;
  const maxMen = maxLeverMen(L, a);
  const menFit = spec.men >= 1 && spec.men <= maxMen && spec.levers >= 1;
  const strokes = spec.shimM > 0 ? 2 * Math.ceil(spec.riseM / spec.shimM - 1e-9) : Number.POSITIVE_INFINITY;
  const lifts = effortMoment >= loadMoment;
  const breaks = stress > CEDAR.allowableStressPa;
  return {
    endForceN: endForce,
    tipForceN: tipForce,
    effortArmM: effortArm,
    effortMomentNm: effortMoment,
    loadMomentNm: loadMoment,
    beamMassKg: beamMass,
    mechanicalAdvantage: effortArm / a,
    lifts,
    stressPa: stress,
    breaks,
    liftPerStrokeM: liftPerStroke,
    shimFits,
    maxMen,
    menFit,
    strokes,
    personSeconds: levers * spec.men * strokes * LEVER_CREW.strokeS,
    ok: lifts && !breaks && shimFits && menFit,
  };
}
