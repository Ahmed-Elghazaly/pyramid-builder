import { pullThroughPost } from './capstan';
import { G, HAULER, ROPE_ON_POST_MU, type Footing } from './constants';
import { surfaceFriction } from './friction';
import { haulerTension } from './hauler';
import type { Path } from './path';

/**
 * Where the crew walks.
 * - `ahead`: on the route itself, in front of the sledge.
 * - `stairs`: on staircases beside a ramp (feet on steps cannot slip); on the
 *   flat they walk on the route's own ground.
 * - `redirect`: the rope runs up to a post at the top of the ramp and back down
 *   to a crew who walk down the staircases, so their weight helps them, but the
 *   rope rubs half a turn round the post.
 */
export type CrewMode = 'ahead' | 'stairs' | 'redirect';

export interface CrewSpec {
  readonly count: number;
  /** Ground under the crew's feet when they are not on steps. */
  readonly footing: Footing;
  readonly mode: CrewMode;
}

export interface HaulSpec {
  readonly path: Path;
  /** Block plus sledge, kg. */
  readonly massKg: number;
  readonly crew: CrewSpec;
  /** Distance along the path at which the haul is done, m. Defaults to the path's end. */
  readonly targetS?: number;
  readonly maxTimeS?: number;
  readonly dt?: number;
  /** Record a sample every this many seconds (0 to keep none). */
  readonly sampleEveryS?: number;
}

export interface HaulSample {
  readonly t: number;
  readonly s: number;
  readonly v: number;
  /** Rope tension at the sledge, N. */
  readonly tension: number;
  /** Friction on the sledge along the path (negative = backwards), N. */
  readonly friction: number;
  /** Weight component along the path, pulling back, N. */
  readonly gravityAlong: number;
  readonly normal: number;
  readonly stuck: boolean;
}

export type HaulOutcome = 'arrived' | 'cannotStart' | 'stalled' | 'timeout';

export interface HaulResult {
  readonly outcome: HaulOutcome;
  readonly timeS: number;
  readonly distanceM: number;
  readonly samples: readonly HaulSample[];
  /** Work done by the rope on the sledge, J. */
  readonly ropeWorkJ: number;
  /** Heat lost to sliding friction, J. */
  readonly frictionWorkJ: number;
  readonly peakSpeedMs: number;
  readonly peakTensionN: number;
  /** Crew size × haul time, person-seconds. */
  readonly personSeconds: number;
}

/** Rope tension at the sledge from the whole crew, N. */
export function crewTension(path: Path, crew: CrewSpec, s: number, speedMs: number): number {
  if (crew.count <= 0) return 0;
  if (crew.mode === 'redirect') {
    // The crew walk down stairs alongside the steepest part of the route.
    let ramp = 0;
    for (const seg of path.segments) ramp = Math.max(ramp, seg.angle);
    const each = haulerTension(speedMs, 'stairs', ramp, 'down');
    return pullThroughPost(each * crew.count, ROPE_ON_POST_MU, Math.PI);
  }
  const crewS = Math.min(s + HAULER.leadM, path.length);
  const angle = path.angleAt(crewS);
  const footing = crew.mode === 'stairs' && angle > 0 ? 'stairs' : crew.footing;
  return haulerTension(speedMs, footing, angle, 'up') * crew.count;
}

/**
 * Simulate hauling a sledge along a path: Newton's second law along the route,
 * with gravity, Coulomb friction (separate static and sliding coefficients,
 * with proper sticking) and the crew's rope tension, integrated with
 * semi-implicit Euler at a fixed step.
 */
export function simulateHaul(spec: HaulSpec): HaulResult {
  const { path, massKg: m, crew } = spec;
  const target = Math.min(spec.targetS ?? path.length, path.length);
  const dt = spec.dt ?? 1 / 100;
  const maxTime = spec.maxTimeS ?? 3600;
  const sampleEvery = spec.sampleEveryS ?? 0.25;
  const samples: HaulSample[] = [];

  let t = 0;
  let s = 0;
  let v = 0;
  let stuck = true;
  let ropeWork = 0;
  let frictionWork = 0;
  let peakV = 0;
  let peakT = 0;
  let nextSample = 0;
  let furthest = 0;
  let outcome: HaulOutcome = 'timeout';

  const record = (tension: number, friction: number, gAlong: number, normal: number): void => {
    if (sampleEvery <= 0 || t + 1e-9 < nextSample) return;
    samples.push({ t, s, v, tension, friction, gravityAlong: gAlong, normal, stuck });
    nextSample += sampleEvery;
  };

  while (t < maxTime) {
    const seg = path.segmentAt(s);
    const mu = surfaceFriction(seg.surface, seg.waterPct);
    const normal = m * G * Math.cos(seg.angle);
    const gAlong = m * G * Math.sin(seg.angle);
    const tension = crewTension(path, crew, s, v);
    peakT = Math.max(peakT, tension);
    const applied = tension - gAlong;

    if (stuck) {
      if (applied < -mu.static * normal && s <= 0) {
        // It would slide back off the start: the crew cannot hold it, let alone raise it.
        record(tension, mu.kinetic * normal, gAlong, normal);
        outcome = furthest > 0.01 ? 'stalled' : 'cannotStart';
        break;
      }
      if (Math.abs(applied) <= mu.static * normal) {
        // Static friction holds it. Nothing about the forces changes while it
        // stands still, so it will stand here for good.
        record(tension, -applied, gAlong, normal);
        outcome = furthest < 1e-9 ? 'cannotStart' : 'stalled';
        break;
      }
      stuck = false;
      const friction = -Math.sign(applied) * mu.kinetic * normal;
      v += ((applied + friction) / m) * dt;
      record(tension, friction, gAlong, normal);
    } else {
      const dir = Math.sign(v);
      const friction = -dir * mu.kinetic * normal;
      const vNew = v + ((applied + friction) / m) * dt;
      record(tension, friction, gAlong, normal);
      if (Math.sign(vNew) !== dir) {
        // Crossed zero within the step: friction stops it here.
        v = 0;
        stuck = true;
        t += dt;
        continue;
      }
      v = vNew;
    }

    const ds = v * dt;
    const sNew = Math.max(0, s + ds);
    const moved = sNew - s;
    ropeWork += tension * moved;
    frictionWork += mu.kinetic * normal * Math.abs(moved);
    s = sNew;
    furthest = Math.max(furthest, s);
    if (s === 0 && v < 0) {
      v = 0;
      stuck = true;
    }
    t += dt;
    peakV = Math.max(peakV, v);
    if (s >= target) {
      s = target;
      outcome = 'arrived';
      break;
    }
  }

  if (sampleEvery > 0) {
    const seg = path.segmentAt(s);
    const mu = surfaceFriction(seg.surface, seg.waterPct);
    const tension = crewTension(path, crew, s, v);
    const normal = m * G * Math.cos(seg.angle);
    const gAlong = m * G * Math.sin(seg.angle);
    // Still sliding at the finish: sliding friction. Standing: static friction balances the rest.
    const friction =
      v > 0 ? -mu.kinetic * normal : -Math.max(-mu.static * normal, Math.min(mu.static * normal, tension - gAlong));
    const last = samples[samples.length - 1];
    if (!last || last.t !== t) {
      samples.push({ t, s, v, tension, friction, gravityAlong: gAlong, normal, stuck: v === 0 });
    }
  }

  return {
    outcome,
    timeS: t,
    distanceM: s,
    samples,
    ropeWorkJ: ropeWork,
    frictionWorkJ: frictionWork,
    peakSpeedMs: peakV,
    peakTensionN: peakT,
    personSeconds: crew.count * t,
  };
}

/** Pull needed to start a sledge from rest on a slope, N. */
export function forceToStart(massKg: number, angleRad: number, muStatic: number): number {
  return massKg * G * (Math.sin(angleRad) + muStatic * Math.cos(angleRad));
}

/** Pull needed to keep it sliding at a steady speed, N. */
export function forceToKeepMoving(massKg: number, angleRad: number, muKinetic: number): number {
  return massKg * G * (Math.sin(angleRad) + muKinetic * Math.cos(angleRad));
}

/** Smallest crew that gets the sledge to the target (binary search; more haulers never hurt). */
export function minimumCrew(
  spec: Omit<HaulSpec, 'crew'> & { crew: Omit<CrewSpec, 'count'> },
  maxCrew = 2000,
): number | null {
  const ok = (n: number): boolean =>
    simulateHaul({ ...spec, crew: { ...spec.crew, count: n }, sampleEveryS: 0, dt: spec.dt ?? 1 / 50 }).outcome ===
    'arrived';
  if (!ok(maxCrew)) return null;
  let lo = 0;
  let hi = maxCrew;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ok(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}
