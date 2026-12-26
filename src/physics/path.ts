import type { SurfaceId } from './friction';

/** One straight piece of the route, climbing at a constant angle. */
export interface Segment {
  readonly length: number;
  /** Angle above horizontal, radians. */
  readonly angle: number;
  readonly surface: SurfaceId;
  /** Water content, % by volume, for wetted sand. */
  readonly waterPct: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A route made of straight segments, measured along its length (s, metres). */
export class Path {
  readonly segments: readonly Segment[];
  readonly length: number;
  private readonly starts: number[] = [];
  private readonly origins: Point[] = [];

  constructor(segments: readonly Segment[]) {
    if (segments.length === 0) throw new Error('A path needs at least one segment');
    this.segments = segments;
    let s = 0;
    let x = 0;
    let y = 0;
    for (const seg of segments) {
      if (!(seg.length > 0)) throw new Error('Segment lengths must be positive');
      this.starts.push(s);
      this.origins.push({ x, y });
      s += seg.length;
      x += seg.length * Math.cos(seg.angle);
      y += seg.length * Math.sin(seg.angle);
    }
    this.length = s;
  }

  /** Index of the segment that contains s (the later one at a joint). */
  indexAt(s: number): number {
    const c = Math.min(Math.max(s, 0), this.length);
    for (let i = this.segments.length - 1; i > 0; i--) {
      if (c >= this.starts[i]!) return i;
    }
    return 0;
  }

  segmentAt(s: number): Segment {
    return this.segments[this.indexAt(s)]!;
  }

  angleAt(s: number): number {
    return this.segmentAt(s).angle;
  }

  pointAt(s: number): Point {
    const i = this.indexAt(s);
    const seg = this.segments[i]!;
    const o = this.origins[i]!;
    const d = Math.min(Math.max(s, 0), this.length) - this.starts[i]!;
    return { x: o.x + d * Math.cos(seg.angle), y: o.y + d * Math.sin(seg.angle) };
  }

  heightAt(s: number): number {
    return this.pointAt(s).y;
  }

  startOf(index: number): number {
    return this.starts[index]!;
  }

  /** Horizontal extent and top of the whole route. */
  bounds(): { width: number; height: number } {
    const end = this.pointAt(this.length);
    let maxY = 0;
    for (const o of this.origins) maxY = Math.max(maxY, o.y);
    return { width: end.x, height: Math.max(maxY, end.y) };
  }
}

/** Approach on the flat, then a ramp, then a level platform at the top. */
export function rampPath(opts: {
  approach: number;
  rise: number;
  run: number;
  top: number;
  surface: SurfaceId;
  waterPct?: number;
}): Path {
  const water = opts.waterPct ?? 0;
  const segs: Segment[] = [];
  if (opts.approach > 0) segs.push({ length: opts.approach, angle: 0, surface: opts.surface, waterPct: water });
  if (opts.rise > 0 && opts.run > 0) {
    segs.push({
      length: Math.hypot(opts.rise, opts.run),
      angle: Math.atan2(opts.rise, opts.run),
      surface: opts.surface,
      waterPct: water,
    });
  }
  if (opts.top > 0) segs.push({ length: opts.top, angle: 0, surface: opts.surface, waterPct: water });
  return new Path(segs);
}
