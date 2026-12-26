import { FOOTING_MU, G, HAULER, type Footing } from './constants';

/**
 * How hard one hauler's legs can drive him forward along the ground, N.
 *
 * Two limits apply, and the smaller one wins:
 * - muscle: a force–velocity line, the full stall force at standstill falling
 *   to zero at the top speed;
 * - grip: feet slip once the push along the ground exceeds μ times the normal
 *   force, which on a slope of angle α is the body weight times cos α.
 */
export function groundPush(speedMs: number, footing: Footing, slopeRad = 0): number {
  const muscle = HAULER.stallForceN * Math.max(0, 1 - Math.max(0, speedMs) / HAULER.maxSpeedMs);
  const grip = FOOTING_MU[footing] * HAULER.massKg * G * Math.cos(slopeRad);
  return Math.min(muscle, grip);
}

/**
 * The rope tension one hauler delivers while walking at a given speed, N.
 *
 * Walking uphill, part of his push only carries his own body up the slope
 * (m g sin α), and the rest goes into the rope. Walking downhill, gravity adds
 * that same amount. Never negative: a hauler who cannot keep up lets the rope go slack.
 */
export function haulerTension(
  speedMs: number,
  footing: Footing,
  slopeRad: number,
  walking: 'up' | 'down' = 'up',
): number {
  const own = HAULER.massKg * G * Math.sin(slopeRad);
  const push = groundPush(speedMs, footing, slopeRad);
  return Math.max(0, walking === 'up' ? push - own : push + own);
}
