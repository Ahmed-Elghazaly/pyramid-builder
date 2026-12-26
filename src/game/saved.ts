import type { HaulDesign, Level, LeverDesign } from './levels';

/** What survives a reload of the page by its host: the level and the settings you chose on each. */
export interface SavedState {
  readonly level?: string;
  readonly designs?: Record<string, Record<string, unknown>>;
}

/** Keep only saved values that have the same keys and types as a level's defaults. */
export function restoreDesign<D extends HaulDesign | LeverDesign>(
  defaults: D,
  saved: Record<string, unknown> | undefined,
): D {
  if (!saved || typeof saved !== 'object') return { ...defaults };
  const out: Record<string, unknown> = { ...defaults };
  for (const [k, v] of Object.entries(defaults)) {
    const s = saved[k];
    if (typeof s === typeof v && (typeof s !== 'number' || Number.isFinite(s))) out[k] = s;
  }
  return out as D;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Bring restored settings back inside what the level allows. */
export function sanitizeDesign(level: Level, design: HaulDesign | LeverDesign): HaulDesign | LeverDesign {
  if (level.kind === 'haul') {
    const d = restoreDesign(level.defaults, design as unknown as Record<string, unknown>);
    const c = level.controls;
    return {
      crew: Math.round(clamp(d.crew, c.crew.min, c.crew.max)),
      surface: (c.surfaces ?? [level.defaults.surface]).includes(d.surface) ? d.surface : level.defaults.surface,
      waterPct: clamp(d.waterPct, 0, 12),
      run: c.run ? clamp(d.run, c.run.min, c.run.max) : level.defaults.run,
      crewMode: (c.crewModes ?? [level.defaults.crewMode]).includes(d.crewMode) ? d.crewMode : level.defaults.crewMode,
    };
  }
  const d = restoreDesign(level.defaults, design as unknown as Record<string, unknown>);
  const c = level.controls;
  return {
    levers: Math.round(clamp(d.levers, c.levers.min, c.levers.max)),
    leverLengthM: clamp(d.leverLengthM, c.leverLengthM.min, c.leverLengthM.max),
    loadArmM: clamp(d.loadArmM, c.loadArmM.min, c.loadArmM.max),
    men: Math.round(clamp(d.men, c.men.min, c.men.max)),
    shimCm: clamp(d.shimCm, c.shimCm.min, c.shimCm.max),
  };
}
