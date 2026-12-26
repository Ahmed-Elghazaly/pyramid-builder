import { describe, expect, it } from 'vitest';
import { niceStep, forceProfile } from '../src/render/ForceChart';
import { crewLayout } from '../src/render/HaulScene';
import { endHeights, strokePhase } from '../src/render/LeverScene';
import { fitView, followView, toScreen, toWorld } from '../src/render/view';
import { forceToStart, G, HAULER, FOOTING_MU, rampPath } from '../src/physics';
import { shadeColor } from '../src/render/figures';

describe('views', () => {
  const box = { minX: 0, maxX: 20, minY: -1, maxY: 4 };
  it('keep true proportions and fit the box', () => {
    const v = fitView(box, 800, 400, 10);
    expect(v.scale).toBeCloseTo(Math.min(780 / 20, 380 / 5), 9);
    const [x0] = toScreen(v, 0, 0);
    const [x1] = toScreen(v, 20, 0);
    expect(x1 - x0).toBeCloseTo(20 * v.scale, 9);
    const [wx, wy] = toWorld(v, ...toScreen(v, 3, 2));
    expect(wx).toBeCloseTo(3, 9);
    expect(wy).toBeCloseTo(2, 9);
  });
  it('follow a point but never show past the ends', () => {
    const wide = { minX: 0, maxX: 200, minY: 0, maxY: 5 };
    const start = followView(wide, 800, 400, 0, 40);
    expect(toScreen(start, 0, 0)[0]).toBeCloseTo(0, 6);
    const end = followView(wide, 800, 400, 200, 40);
    expect(toScreen(end, 200, 0)[0]).toBeCloseTo(800, 6);
    const small = followView(box, 800, 400, 5, 40);
    expect(toScreen(small, 10, 0)[0]).toBeCloseTo(400, 6);
  });
});

describe('scene helpers', () => {
  it('lays the crew out in files of at most 45', () => {
    expect(crewLayout(0)).toEqual({ files: 0, rows: 0 });
    expect(crewLayout(40)).toEqual({ files: 1, rows: 40 });
    expect(crewLayout(172)).toEqual({ files: 4, rows: 43 });
  });
  it('raises the two ends of the block in turn', () => {
    expect(endHeights(0, 0.1, 1)).toEqual([0, 0]);
    expect(endHeights(1, 0.1, 1)).toEqual([0.1, 0]);
    expect(endHeights(2, 0.1, 1)).toEqual([0.1, 0.1]);
    expect(endHeights(99, 0.1, 0.99)).toEqual([0.99, 0.99]);
    expect(strokePhase(2.25)).toEqual({ index: 2, within: 0.25, end: 'left' });
    expect(strokePhase(3.5).end).toBe('right');
  });
  it('picks round chart steps', () => {
    expect(niceStep(0.7)).toBe(1);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(17)).toBe(20);
    expect(niceStep(70)).toBe(100);
    expect(niceStep(0)).toBe(1);
  });
  it('works out forces along the route without simulating', () => {
    // A long approach, so the crew (walking 8 m ahead) is still on the flat at the start.
    const path = rampPath({ approach: 20, rise: 2, run: 10, top: 5, surface: 'drySand' });
    const p = forceProfile(path, 1000, { count: 10, footing: 'sand', mode: 'ahead' }, 30, 30);
    expect(p.s).toHaveLength(31);
    expect(p.start[0]).toBeCloseTo(forceToStart(1000, 0, 0.85), 6);
    expect(p.crew[0]).toBeCloseTo(10 * FOOTING_MU.sand * HAULER.massKg * G, 6);
    expect(Math.max(...p.keep)).toBeGreaterThan(p.keep[0]!);
  });
  it('darkens colours', () => {
    expect(shadeColor('#ffffff', 1)).toBe('#ffffff');
    expect(shadeColor('#646464', 0.5)).toBe('rgb(50, 50, 50)');
  });
});
