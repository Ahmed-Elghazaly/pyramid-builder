/**
 * The capstan equation (Euler–Eytelwein).
 *
 * A rope sliding round a fixed post, with friction coefficient μ and a wrap
 * angle φ in radians, changes tension by a factor e^(μφ) from one side to the
 * other. Pulling a load through the post, the load side gets the smaller
 * tension; holding a load, a small pull on the free end resists a much larger
 * one. So a fixed post multiplies holding force, never pulling force.
 */
export function capstanFactor(mu: number, wrapRad: number): number {
  if (mu < 0 || wrapRad < 0) throw new RangeError('μ and wrap angle must be ≥ 0');
  return Math.exp(mu * wrapRad);
}

/** Tension reaching the load when haulers pull the free end through a post, N. */
export function pullThroughPost(haulTension: number, mu: number, wrapRad: number): number {
  return haulTension / capstanFactor(mu, wrapRad);
}

/** Largest load tension that a given hold on the free end can stop from slipping round the post, N. */
export function holdWithPost(holdTension: number, mu: number, wrapRad: number): number {
  return holdTension * capstanFactor(mu, wrapRad);
}
