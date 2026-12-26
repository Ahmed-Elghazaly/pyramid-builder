/**
 * Physical constants and the model's assumptions.
 *
 * Every number here is either a measured value with a source, or a modelling
 * assumption, and the comment says which. docs/PHYSICS.md explains each one.
 */

/**
 * Normal gravity on the WGS 84 ellipsoid (Somigliana's formula), m/s².
 * Giza is at about 29.98° N, where g ≈ 9.793 m/s², a little less than the
 * 9.80665 "standard gravity" used in engineering tables.
 */
export function normalGravity(latitudeDeg: number): number {
  const s2 = Math.sin((latitudeDeg * Math.PI) / 180) ** 2;
  const ge = 9.7803253359; // equatorial gravity, m/s²
  const k = 0.00193185265241; // Somigliana's constant
  const e2 = 0.00669437999013; // first eccentricity squared
  return (ge * (1 + k * s2)) / Math.sqrt(1 - e2 * s2);
}

/** Latitude of the Giza plateau, degrees north. */
export const GIZA_LATITUDE = 29.98;

/** Local gravity at Giza, m/s². */
export const G = normalGravity(GIZA_LATITUDE);

/** The Old Kingdom royal cubit, m (seven palms of four digits). Commonly given as 52.3 to 52.5 cm. */
export const ROYAL_CUBIT_M = 0.5236;

/** Palms in a royal cubit. */
export const PALMS_PER_CUBIT = 7;

/**
 * A hauler. Model assumptions, not measurements: an adult man of about 60 kg,
 * who can lean into a rope with up to 500 N when standing still, and whose pull
 * falls linearly to zero at a brisk 2 m/s (a simple force–velocity line, like
 * the one muscles follow). At a steady 0.5 m/s that is 375 N. For comparison,
 * Edwards (2003) assumed 68 kgf (667 N) per man, close to a man's body weight.
 */
export const HAULER = {
  massKg: 60,
  stallForceN: 500,
  maxSpeedMs: 2,
  /** How far ahead of the sledge the middle of the crew walks, m. */
  leadM: 8,
} as const;

/**
 * How hard a barefoot hauler can push on the ground before his feet slip:
 * horizontal force ≤ μ × body weight. Assumptions in the range of measured
 * shoe-and-foot friction on loose and firm ground. On a staircase the steps
 * take the push, so feet cannot slip.
 */
export const FOOTING_MU = {
  sand: 0.6,
  packed: 0.7,
  stairs: Number.POSITIVE_INFINITY,
} as const;

export type Footing = keyof typeof FOOTING_MU;

/**
 * Friction of a fibre rope sliding round a fixed wooden post (for the capstan
 * equation). Assumption at the low end of rope-on-wood values; ancient ropes of
 * halfa grass or papyrus were likely rougher, which would make posts waste more.
 */
export const ROPE_ON_POST_MU = 0.3;

/** Building stones. Densities are typical values for each rock type, kg/m³ (typical ranges in comments). */
export const STONES = {
  /** Nummulitic limestone of the Giza plateau, the pyramid's core. Porous; limestones run 2,300–2,700. */
  gizaLimestone: { name: 'Giza limestone', densityKgM3: 2400 },
  /** Fine white limestone from Tura, used for the casing. */
  turaLimestone: { name: 'Tura limestone', densityKgM3: 2550 },
  /** Aswan granite, used for the King's Chamber. Granites run 2,630–2,750. */
  aswanGranite: { name: 'Aswan granite', densityKgM3: 2650 },
  /** Egyptian alabaster (travertine, a banded calcite), quarried at Hatnub. Calcite itself is 2,710. */
  travertine: { name: 'Hatnub travertine', densityKgM3: 2600 },
} as const;

export type StoneId = keyof typeof STONES;

/**
 * Timber for levers: cedar, imported from Lebanon in the Old Kingdom (Khufu's
 * boat is mostly cedar). Density about 450 kg/m³ (specific gravity 0.45, MFA
 * CAMEO). The allowable bending stress is an assumption: well below the
 * 50–90 MPa that small clear softwood samples reach in tests, because a real
 * beam has knots and splits and was used again and again.
 */
export const CEDAR = { densityKgM3: 450, allowableStressPa: 40e6 } as const;
