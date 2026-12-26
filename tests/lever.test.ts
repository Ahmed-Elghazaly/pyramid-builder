import { describe, expect, it } from 'vitest';
import { analyzeLever, CEDAR, edgeLiftForce, G, LEVER_CREW, maxLeverMen, type LeverSpec } from '../src/physics';

const base: LeverSpec = {
  blockMassKg: 2500,
  blockLengthM: 1.3,
  blockHeightM: 0.8,
  leverLengthM: 3,
  loadArmM: 0.3,
  sectionWidthM: 0.08,
  sectionDepthM: 0.1,
  levers: 1,
  men: 3,
  shimM: 0.1,
  riseM: 0.99,
};

describe('lifting one edge of a block', () => {
  it('takes exactly half its weight when level', () => {
    expect(edgeLiftForce(2500, 1.3, 0.8)).toBeCloseTo((2500 * G) / 2, 9);
  });
  it('takes less as the block tilts up, since its centre moves towards the pivot', () => {
    const t = 0.1;
    expect(edgeLiftForce(2500, 1.3, 0.8, t)).toBeCloseTo(((2500 * G) / 2) * (1 - (0.8 / 1.3) * Math.tan(t)), 9);
    expect(edgeLiftForce(2500, 1.3, 0.8, t)).toBeLessThan(edgeLiftForce(2500, 1.3, 0.8));
  });
});

describe('the lever', () => {
  const a = analyzeLever(base);
  it('balances turning moments about the fulcrum', () => {
    expect(a.loadMomentNm).toBeCloseTo(a.tipForceN * base.loadArmM, 9);
    const men = LEVER_CREW.pressN * (2.7 + 2.2 + 1.7);
    const beam = CEDAR.densityKgM3 * 0.08 * 0.1 * 3 * G * (1.5 - 0.3);
    expect(a.beamMassKg).toBeCloseTo(CEDAR.densityKgM3 * 0.08 * 0.1 * 3, 9);
    expect(a.effortMomentNm).toBeCloseTo(men + beam, 6);
    expect(a.lifts).toBe(true);
    expect(a.mechanicalAdvantage).toBeCloseTo(9, 12);
  });
  it('works out bending stress as M / (b d² / 6)', () => {
    expect(a.stressPa).toBeCloseTo(a.loadMomentNm / ((0.08 * 0.1 ** 2) / 6), 3);
    expect(a.breaks).toBe(false);
    const long = analyzeLever({ ...base, leverLengthM: 4, loadArmM: 0.6, men: 6 });
    expect(long.breaks).toBe(true);
  });
  it('trades lift per stroke for force', () => {
    expect(a.liftPerStrokeM).toBeCloseTo(LEVER_CREW.strokeDropM / 9, 12);
    const out = analyzeLever({ ...base, loadArmM: 0.6 });
    expect(out.liftPerStrokeM).toBeGreaterThan(a.liftPerStrokeM);
    expect(out.loadMomentNm).toBeGreaterThan(a.loadMomentNm);
  });
  it('counts two strokes per shim height, one for each end', () => {
    expect(a.shimFits).toBe(true);
    expect(a.strokes).toBe(2 * Math.ceil(0.99 / 0.1));
    expect(a.personSeconds).toBe(3 * a.strokes * LEVER_CREW.strokeS);
    expect(analyzeLever({ ...base, shimM: 0.2 }).shimFits).toBe(false);
    expect(analyzeLever({ ...base, shimM: 0 }).strokes).toBe(Number.POSITIVE_INFINITY);
  });
  it('shares the load between levers side by side', () => {
    const two = analyzeLever({ ...base, levers: 2 });
    expect(two.tipForceN).toBeCloseTo(a.tipForceN / 2, 9);
    expect(two.endForceN).toBeCloseTo(a.endForceN, 9);
    expect(two.personSeconds).toBe(2 * a.personSeconds);
  });
  it('only fits so many men on the long arm', () => {
    expect(maxLeverMen(3, 0.3)).toBe(5);
    expect(analyzeLever({ ...base, men: 6 }).menFit).toBe(false);
    expect(analyzeLever({ ...base, men: 1 }).lifts).toBe(false);
    expect(maxLeverMen(1, 2)).toBe(0);
  });
  it('is only fine when everything holds', () => {
    expect(a.ok).toBe(true);
    expect(analyzeLever({ ...base, men: 1 }).ok).toBe(false);
  });
});
