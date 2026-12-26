import type { HaulSample } from '../physics';

/** The state of a haul at any moment, interpolated between recorded samples. */
export function sampleAt(samples: readonly HaulSample[], t: number): HaulSample | undefined {
  if (samples.length === 0) return undefined;
  const first = samples[0]!;
  if (t <= first.t) return first;
  const last = samples[samples.length - 1]!;
  if (t >= last.t) return last;
  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid]!.t <= t) lo = mid;
    else hi = mid;
  }
  const a = samples[lo]!;
  const b = samples[hi]!;
  const f = (t - a.t) / (b.t - a.t);
  const mix = (x: number, y: number): number => x + (y - x) * f;
  return {
    t,
    s: mix(a.s, b.s),
    v: mix(a.v, b.v),
    tension: mix(a.tension, b.tension),
    friction: mix(a.friction, b.friction),
    gravityAlong: mix(a.gravityAlong, b.gravityAlong),
    normal: mix(a.normal, b.normal),
    stuck: f < 0.5 ? a.stuck : b.stuck,
  };
}

/**
 * How many times faster than real time to play a haul back, so that a short
 * pull plays at life speed and an hour-long one still fits in about 12 s.
 */
export function playbackRate(durationS: number, targetS = 12): number {
  return Math.max(1, durationS / targetS);
}
