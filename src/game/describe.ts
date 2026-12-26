import type { HaulEvaluation, LeverEvaluation } from './evaluate';
import { duration, kN, plural } from './format';
import type { HaulDesign, HaulLevel } from './levels';

export interface ResultText {
  readonly title: string;
  readonly lines: readonly string[];
}

/** Plain-words account of a haul: what happened, and the forces that decided it. */
export function describeHaul(level: HaulLevel, design: HaulDesign, e: HaulEvaluation): ResultText {
  if (e.problems.length > 0) return { title: 'Not allowed', lines: [...e.problems] };
  const r = e.result;
  if (r.outcome === 'arrived') {
    const lines = [
      `${plural(design.crew, 'hauler')} brought it ${e.targetM.toFixed(1)} m in ${duration(r.timeS)}, at up to ${r.peakSpeedMs.toFixed(2)} m/s.`,
    ];
    if (level.score === 'personMinutes') lines.push(`Total work: ${e.score.toFixed(1)} hauler-minutes.`);
    lines.push(`The rope pulled with up to ${kN(r.peakTensionN)}.`);
    return { title: 'It’s there', lines };
  }
  const d = e.diagnosis;
  if (!d) return { title: 'It didn’t arrive', lines: [] };
  if (r.outcome === 'cannotStart') {
    return {
      title: 'It won’t budge',
      lines: [
        `To start it needs ${kN(d.needN)}; your ${plural(design.crew, 'hauler')} can give ${kN(d.haveN)} standing still.`,
        d.keepN < d.haveN
          ? `Once moving it would need only ${kN(d.keepN)}: starting is the hard part.`
          : `Even sliding it would need ${kN(d.keepN)}.`,
      ],
    };
  }
  if (r.outcome === 'stalled') {
    return {
      title: d.onSlope ? 'Stuck on the ramp' : 'It stopped',
      lines: [
        `It stopped ${d.atM.toFixed(1)} m along, after ${duration(r.timeS)}.`,
        `There it needs ${kN(d.needN)} to start again; the crew can give ${kN(d.haveN)}.`,
      ],
    };
  }
  return { title: 'Out of time', lines: [`After ${duration(r.timeS)} it had gone only ${d.atM.toFixed(1)} m.`] };
}

export function describeLever(e: LeverEvaluation, riseM: number): ResultText {
  const a = e.analysis;
  if (!e.success) {
    const title = a.breaks ? 'The lever snaps' : !a.lifts ? 'It won’t lift' : 'That won’t work';
    return { title, lines: [...e.problems] };
  }
  return {
    title: 'Up a course',
    lines: [
      `${plural(a.strokes, 'stroke')} raised it ${(riseM * 100).toFixed(0)} cm; each stroke lifts an end up to ${(a.liftPerStrokeM * 100).toFixed(1)} cm.`,
      `Each lever tip pushes up ${kN(a.tipForceN)} with a mechanical advantage of ${a.mechanicalAdvantage.toFixed(1)}; the timber feels ${(a.stressPa / 1e6).toFixed(0)} MPa.`,
      `Total work: ${e.score.toFixed(1)} man-minutes.`,
    ],
  };
}
