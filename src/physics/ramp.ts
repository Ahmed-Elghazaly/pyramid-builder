import { PALMS_PER_CUBIT } from './constants';

/**
 * Volume of fill in a straight ramp with upright side walls (brick-retained),
 * m³: a triangular prism, half the rise times the run times the width.
 */
export function rampVolume(rise: number, run: number, width: number): number {
  return 0.5 * rise * run * width;
}

/** Slope as a percentage (rise over run × 100), the way the Hatnub ramp is described. */
export function slopePercent(rise: number, run: number): number {
  return (rise / run) * 100;
}

export function slopeDegrees(rise: number, run: number): number {
  return (Math.atan2(rise, run) * 180) / Math.PI;
}

/**
 * The seked: how many palms you go across for each cubit you go up. Egyptian
 * builders gave slopes this way (Rhind Mathematical Papyrus, problems 56–60).
 * The Great Pyramid's faces have a seked of 5½ palms.
 */
export function seked(rise: number, run: number): number {
  return (PALMS_PER_CUBIT * run) / rise;
}

/** Slope angle, degrees, for a given seked in palms. */
export function sekedToDegrees(palms: number): number {
  return (Math.atan2(PALMS_PER_CUBIT, palms) * 180) / Math.PI;
}

/** Run needed for a rise at a given slope angle. */
export function runForAngle(rise: number, degrees: number): number {
  return rise / Math.tan((degrees * Math.PI) / 180);
}
