import { monotoneCubic } from './interp';

/**
 * Friction between a wooden sledge's runners and what it slides on.
 *
 * - Sand: after Fall et al., "Sliding friction on wet and dry sand", Physical
 *   Review Letters 112, 175502 (2014). On their polydisperse standard sand the
 *   dynamic friction coefficient fell by about 40% with a little water, to an
 *   optimum of about 0.3 near 5% water; with more water it rose again, as the
 *   capillary bridges between grains merge and the sand softens. The force to
 *   start a sled fell by up to 70% (dry sand piles up in front of it). The
 *   curve below follows those numbers; its shape above 5% is a smooth guess
 *   that only keeps the paper's trend.
 * - Timber trackway (sleepers laid across the path): handbook values for wood
 *   on wood, about 0.25–0.5 dry and about 0.2 wet. A test at Karnak, where
 *   three men pulled a one-tonne block on a sledge over wetted stone, also
 *   implies about 0.2 (Edwards, Technology and Culture 44, 2003).
 */

export type SurfaceId = 'drySand' | 'wetSand' | 'timberDry' | 'timberWet';

export interface Friction {
  /** Coefficient to start sliding. */
  readonly static: number;
  /** Coefficient while sliding. */
  readonly kinetic: number;
}

export const SURFACES: Record<SurfaceId, { name: string; short: string }> = {
  drySand: { name: 'Dry sand', short: 'dry sand' },
  wetSand: { name: 'Wetted sand', short: 'wetted sand' },
  timberDry: { name: 'Timber trackway, dry', short: 'dry timber' },
  timberWet: { name: 'Timber trackway, wetted', short: 'wetted timber' },
};

/** Water content of the sand, percent by volume, at which friction is lowest. */
export const OPTIMAL_WATER_PCT = 5;
export const MAX_WATER_PCT = 12;

/** Sliding friction on sand against water content (% by volume). */
export const wetSandKinetic = monotoneCubic([
  [0, 0.5],
  [1, 0.43],
  [2, 0.37],
  [3, 0.33],
  [4, 0.31],
  [5, 0.3],
  [6, 0.31],
  [8, 0.35],
  [10, 0.4],
  [12, 0.45],
]);

/** Static friction on sand. Dry sand heaps up in front of the runners, so starting needs much more force. */
export function wetSandStatic(waterPct: number): number {
  const w = clamp(waterPct, 0, MAX_WATER_PCT);
  // Ratio of static to kinetic falls from 1.7 (dry, heaping) to 1.1 (damp, no heap) by 3% water.
  const ratio = w >= 3 ? 1.1 : 1.7 - (0.6 * w) / 3;
  return wetSandKinetic(w) * ratio;
}

export function surfaceFriction(surface: SurfaceId, waterPct = 0): Friction {
  switch (surface) {
    case 'drySand':
      return { static: wetSandStatic(0), kinetic: wetSandKinetic(0) };
    case 'wetSand':
      return { static: wetSandStatic(waterPct), kinetic: wetSandKinetic(clamp(waterPct, 0, MAX_WATER_PCT)) };
    case 'timberDry':
      return { static: 0.45, kinetic: 0.35 };
    case 'timberWet':
      return { static: 0.25, kinetic: 0.2 };
  }
}

/**
 * Water needed to bring the top layer of sand under the runners to a given
 * content, litres per metre of track. Assumes a 1.2 m wide strip wetted 5 cm deep.
 */
export function waterLitresPerMetre(waterPct: number, widthM = 1.2, depthM = 0.05): number {
  return (clamp(waterPct, 0, MAX_WATER_PCT) / 100) * widthM * depthM * 1000;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}
