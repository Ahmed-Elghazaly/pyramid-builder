import { describeHaul, describeLever } from '../game/describe';
import {
  blockMassKg,
  buildPath,
  designCrewMode,
  designRun,
  designSurface,
  designWater,
  evaluateHaul,
  evaluateLever,
  fillM3,
  haulMassKg,
  targetDistance,
  weightKn,
  type HaulEvaluation,
  type LeverEvaluation,
} from '../game/evaluate';
import { cubits, duration, kN, metres, slopeText, tonnes } from '../game/format';
import { LEVELS, type HaulDesign, type HaulLevel, type Level, type LeverDesign, type LeverLevel } from '../game/levels';
import { playbackRate, sampleAt } from '../game/playback';
import { sanitizeDesign, type SavedState } from '../game/saved';

export type { SavedState };
import { browserStore, loadProgress, recordResult, saveProgress, totalStars, type Progress } from '../game/progress';
import { LEVER_CREW, maxLeverMen, STONES, SURFACES, surfaceFriction, type CrewMode, type SurfaceId } from '../physics';
import { drawForceChart, forceProfile, type ForceProfile } from '../render/ForceChart';
import { drawHaulScene } from '../render/HaulScene';
import { drawLeverScene } from '../render/LeverScene';
import { byId, byIdAs, choiceControl, el, rangeControl, starText } from './dom';

type Design = HaulDesign | LeverDesign;
type Evaluation = HaulEvaluation | LeverEvaluation;

const CREW_MODE_LABELS: Record<CrewMode, string> = {
  ahead: 'On the ramp',
  stairs: 'On the stairs',
  redirect: 'Down the stairs, round a post',
};

/** Seconds of animation per lever stroke. */
const STROKE_ANIM_S = 0.55;

export class App {
  private index = 0;
  private readonly designs = new Map<string, Design>();
  private evaluation: Evaluation | null = null;
  private profile: ForceProfile | null = null;
  private progress: Progress;
  private readonly store = browserStore();
  private readonly fails = new Map<string, number>();
  private playStart = 0;
  private playRate = 1;
  private playing = false;
  private playT = 0;
  private raf = 0;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private readonly scene = byIdAs('scene', HTMLCanvasElement);
  private readonly chart = byIdAs('chart', HTMLCanvasElement);
  private readonly chartWrap = byIdAs('chart-wrap', HTMLElement);
  private readonly levelNav = byIdAs('levels', HTMLElement);
  private readonly head = byIdAs('level-head', HTMLElement);
  private readonly story = byIdAs('story-text', HTMLElement);
  private readonly controls = byIdAs('controls', HTMLElement);
  private readonly facts = byIdAs('facts', HTMLElement);
  private readonly runButton = byIdAs('run', HTMLButtonElement);
  private readonly result = byIdAs('result', HTMLElement);
  private readonly notes = byIdAs('notes-list', HTMLElement);
  private readonly forcesToggle = byIdAs('show-forces', HTMLInputElement);
  private readonly replay = byIdAs('replay', HTMLButtonElement);
  private readonly status = byIdAs('status', HTMLElement);
  private readonly banner = byIdAs('banner', HTMLElement);

  constructor(saved?: SavedState) {
    this.progress = loadProgress(this.store);
    for (const l of LEVELS) {
      const d = saved?.designs?.[l.id];
      if (d) this.designs.set(l.id, sanitizeDesign(l, d as unknown as Design));
    }
    const fromSaved = LEVELS.findIndex((l) => l.id === saved?.level);
    if (fromSaved >= 0) this.index = fromSaved;
    const fromHash = LEVELS.findIndex((l) => `#${l.id}` === location.hash);
    if (fromHash >= 0) this.index = fromHash;
    // No <form>: sandboxed frames without allow-forms block form submission.
    this.runButton.addEventListener('click', () => {
      this.run();
    });
    this.controls.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type === 'number') {
        e.preventDefault();
        e.target.dispatchEvent(new Event('change'));
        this.run();
      }
    });
    this.forcesToggle.addEventListener('change', () => {
      this.draw();
    });
    this.replay.addEventListener('click', () => {
      this.startPlayback();
    });
    window.addEventListener('hashchange', () => {
      const i = LEVELS.findIndex((l) => `#${l.id}` === location.hash);
      if (i >= 0 && i !== this.index) this.select(i);
    });
    const help = byIdAs('help', HTMLDialogElement);
    byId('help-open').addEventListener('click', () => {
      help.showModal();
    });
    byId('help-close').addEventListener('click', () => {
      help.close();
    });
    new ResizeObserver(() => {
      this.draw();
    }).observe(this.scene.parentElement!);
    new ResizeObserver(() => {
      this.drawChart();
    }).observe(this.chartWrap);
    this.select(this.index);
  }

  saveState(): SavedState {
    const designs: Record<string, Record<string, unknown>> = {};
    for (const [id, d] of this.designs) designs[id] = { ...d };
    return { level: this.level.id, designs };
  }

  private get level(): Level {
    return LEVELS[this.index]!;
  }

  private design(): Design {
    const lvl = this.level;
    let d = this.designs.get(lvl.id);
    if (!d) {
      d = { ...lvl.defaults };
      this.designs.set(lvl.id, d);
    }
    return d;
  }

  private haulDesign(): HaulDesign {
    return this.design() as HaulDesign;
  }

  private leverDesign(): LeverDesign {
    return this.design() as LeverDesign;
  }

  private setDesign(patch: Partial<HaulDesign> | Partial<LeverDesign>): void {
    const lvl = this.level;
    this.designs.set(lvl.id, { ...this.design(), ...patch });
    this.stopPlayback();
    if (this.evaluation) {
      this.evaluation = null;
      this.profile = null;
      this.result.replaceChildren(el('p', { class: 'muted' }, 'Design changed. Press the button to try it.'));
      this.chartWrap.hidden = true;
      this.replay.hidden = true;
      this.banner.hidden = true;
    }
    this.renderFacts();
    this.draw();
  }

  select(i: number): void {
    this.stopPlayback();
    this.index = i;
    this.evaluation = null;
    this.profile = null;
    const lvl = this.level;
    if (location.hash !== `#${lvl.id}`) history.replaceState(null, '', `#${lvl.id}`);
    document.title = `${lvl.title} · Seked`;
    this.renderNav();
    this.head.replaceChildren(
      el('p', { class: 'eyebrow' }, `Level ${i + 1} of ${LEVELS.length} · ${lvl.place} · ${lvl.when}`),
      el('h2', { id: 'level-title' }, lvl.title),
      el('p', { class: 'goal' }, lvl.goal),
    );
    this.story.replaceChildren(...lvl.story.map((p) => el('p', {}, p)));
    this.notes.replaceChildren(
      ...lvl.notes.map((n) =>
        el(
          'li',
          { class: `note note-${n.kind}` },
          el('span', { class: 'badge' }, n.kind === 'evidence' ? 'Evidence' : n.kind === 'theory' ? 'Theory' : 'Model'),
          el('span', {}, n.text, n.source ? el('cite', {}, ` ${n.source}`) : null),
        ),
      ),
    );
    this.renderControls();
    this.renderFacts();
    this.result.replaceChildren();
    this.banner.hidden = true;
    this.chartWrap.hidden = true;
    this.replay.hidden = true;
    this.runButton.textContent = lvl.kind === 'lever' ? 'Lever it up' : 'Haul';
    this.forcesToggle.parentElement!.hidden = lvl.kind === 'lever';
    this.draw();
  }

  private renderNav(): void {
    this.levelNav.replaceChildren(
      ...LEVELS.map((l, i) => {
        const stars = this.progress.stars[l.id] ?? 0;
        const b = el(
          'button',
          {
            type: 'button',
            class: 'level-chip',
            'aria-label': `Level ${i + 1}: ${l.title}${l.stars ? `, ${stars} of 3 stars` : ''}`,
            title: l.title,
          },
          el('span', { class: 'chip-num' }, l.id === 'sandbox' ? '∞' : String(i + 1)),
          l.stars ? el('span', { class: 'chip-stars', 'aria-hidden': 'true' }, starText(stars)) : null,
        );
        if (i === this.index) b.setAttribute('aria-current', 'step');
        b.addEventListener('click', () => {
          this.select(i);
        });
        return b;
      }),
    );
    const total = totalStars(this.progress);
    const max = LEVELS.filter((l) => l.stars).length * 3;
    byId('total-stars').textContent = `${total} / ${max} ★`;
  }

  private renderControls(): void {
    const lvl = this.level;
    this.controls.replaceChildren();
    if (lvl.kind === 'lever') this.renderLeverControls(lvl);
    else this.renderHaulControls(lvl);
  }

  private renderHaulControls(lvl: HaulLevel): void {
    const d = this.haulDesign();
    const c = lvl.controls;
    const parts: HTMLElement[] = [];
    parts.push(
      rangeControl({
        id: 'crew',
        label: 'Haulers',
        min: c.crew.min,
        max: c.crew.max,
        step: 1,
        value: d.crew,
        onInput: (v) => {
          this.setDesign({ crew: v });
        },
      }),
    );
    if (c.surfaces) {
      parts.push(
        choiceControl<SurfaceId>(
          'surface',
          'Under the runners',
          c.surfaces.map((s) => ({ value: s, label: SURFACES[s].name })),
          d.surface,
          (v) => {
            this.setDesign({ surface: v });
            this.renderControls();
          },
        ),
      );
    }
    if (c.water && designSurface(lvl, d) === 'wetSand') {
      parts.push(
        rangeControl({
          id: 'water',
          label: 'Water in the sand',
          unit: '% by volume',
          min: 0,
          max: 12,
          step: 0.5,
          value: d.waterPct,
          onInput: (v) => {
            this.setDesign({ waterPct: v });
          },
        }),
      );
    }
    if (c.run && lvl.riseM > 0) {
      parts.push(
        rangeControl({
          id: 'ramp-length',
          label: 'Ramp length along the ground',
          unit: 'm',
          min: c.run.min,
          max: c.run.max,
          step: c.run.step,
          value: d.run,
          describe: (v) => {
            const t = slopeText(lvl.riseM, v);
            return `Slope ${t.percent} · ${t.degrees} · seked ${t.seked}`;
          },
          onInput: (v) => {
            this.setDesign({ run: v });
          },
        }),
      );
    }
    if (c.crewModes && lvl.riseM > 0) {
      parts.push(
        choiceControl<CrewMode>(
          'crew-mode',
          'Where the crew walks',
          c.crewModes.map((m) => ({ value: m, label: CREW_MODE_LABELS[m] })),
          d.crewMode,
          (v) => {
            this.setDesign({ crewMode: v });
          },
        ),
      );
    }
    this.controls.append(...parts);
  }

  private renderLeverControls(lvl: LeverLevel): void {
    const d = this.leverDesign();
    const c = lvl.controls;
    this.controls.append(
      rangeControl({
        id: 'levers',
        label: 'Levers under each end',
        min: c.levers.min,
        max: c.levers.max,
        step: 1,
        value: d.levers,
        onInput: (v) => {
          this.setDesign({ levers: v });
        },
      }),
      rangeControl({
        id: 'lever-length',
        label: 'Lever length',
        unit: 'm',
        min: c.leverLengthM.min,
        max: c.leverLengthM.max,
        step: c.leverLengthM.step,
        value: d.leverLengthM,
        onInput: (v) => {
          this.setDesign({ leverLengthM: v });
        },
      }),
      rangeControl({
        id: 'load-arm',
        label: 'Fulcrum distance from the block',
        unit: 'm',
        min: c.loadArmM.min,
        max: c.loadArmM.max,
        step: c.loadArmM.step,
        value: d.loadArmM,
        onInput: (v) => {
          this.setDesign({ loadArmM: v });
        },
      }),
      rangeControl({
        id: 'men',
        label: 'Men on each lever',
        min: c.men.min,
        max: c.men.max,
        step: 1,
        value: d.men,
        onInput: (v) => {
          this.setDesign({ men: v });
        },
      }),
      rangeControl({
        id: 'shim',
        label: 'Shim thickness',
        unit: 'cm',
        min: c.shimCm.min,
        max: c.shimCm.max,
        step: c.shimCm.step,
        value: d.shimCm,
        onInput: (v) => {
          this.setDesign({ shimCm: v });
        },
      }),
    );
  }

  private renderFacts(): void {
    const lvl = this.level;
    const rows: [string, string][] = [];
    const stone = STONES[lvl.stone];
    const [l, w, h] = lvl.blockM;
    if (lvl.kind === 'haul') {
      const d = this.haulDesign();
      const m = haulMassKg(lvl);
      rows.push([`${stone.name} block`, `${l} × ${w} × ${h} m, ${tonnes(blockMassKg(lvl))}`]);
      rows.push(['With sledge', `${tonnes(m)}, weighs ${weightKn(m).toFixed(1)} kN`]);
      const surface = designSurface(lvl, d);
      const mu = surfaceFriction(surface, designWater(lvl, d));
      rows.push([
        SURFACES[surface].name,
        `friction ${mu.static.toFixed(2)} to start, ${mu.kinetic.toFixed(2)} sliding`,
      ]);
      if (lvl.riseM > 0) {
        const run = designRun(lvl, d);
        const t = slopeText(lvl.riseM, run);
        rows.push(['Rise', `${metres(lvl.riseM)} (${cubits(lvl.riseM)})`]);
        if (!lvl.controls.run)
          rows.push(['Ramp', `${metres(run)} long, ${t.percent} (${t.degrees}, seked ${t.seked})`]);
        const fill = fillM3(lvl, d);
        const max = lvl.limits.maxFillM3;
        rows.push(['Ramp fill', max !== undefined ? `${Math.round(fill)} of ${max} m³` : `${Math.round(fill)} m³`]);
      } else {
        rows.push(['Distance', metres(targetDistance(lvl, d))]);
      }
    } else {
      const d = this.leverDesign();
      const m = blockMassKg(lvl);
      const arm = d.leverLengthM - d.loadArmM;
      rows.push([`${stone.name} block`, `${l} × ${w} × ${h} m, ${tonnes(m)}`]);
      rows.push(['Course to climb', `${(lvl.riseM * 100).toFixed(0)} cm (${cubits(lvl.riseM)})`]);
      rows.push(['Mechanical advantage', `${(arm / d.loadArmM).toFixed(1)} (long arm ${arm.toFixed(2)} m)`]);
      rows.push(['Lift per stroke', `${((LEVER_CREW.strokeDropM * d.loadArmM * 100) / arm).toFixed(1)} cm`]);
      rows.push(['Men who fit on each lever', String(maxLeverMen(d.leverLengthM, d.loadArmM))]);
      rows.push(['Stroke limit', String(lvl.maxStrokes)]);
    }
    this.facts.replaceChildren(el('dl', {}, ...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])));
  }

  private run(): void {
    const lvl = this.level;
    this.stopPlayback();
    if (lvl.kind === 'haul') {
      const d = this.haulDesign();
      const e = evaluateHaul(lvl, d);
      this.evaluation = e;
      this.profile = forceProfile(
        e.path,
        e.massKg,
        { count: d.crew, footing: lvl.footing, mode: designCrewMode(lvl, d) },
        e.targetM,
      );
      if (e.problems.length > 0) {
        this.finish();
        return;
      }
    } else {
      this.evaluation = evaluateLever(lvl, this.leverDesign());
      this.profile = null;
    }
    this.result.replaceChildren(el('p', { class: 'muted' }, lvl.kind === 'lever' ? 'Levering…' : 'Hauling…'));
    this.banner.hidden = true;
    // On a phone the scene is above the controls: bring it into view to watch.
    if (matchMedia('(max-width: 860px)').matches && this.scene.getBoundingClientRect().top < 0) {
      this.scene.parentElement!.scrollIntoView({ block: 'start', behavior: this.reducedMotion ? 'auto' : 'smooth' });
    }
    this.status.textContent = lvl.kind === 'lever' ? 'Levering' : 'Hauling';
    this.startPlayback();
  }

  private playDuration(): number {
    const e = this.evaluation;
    if (!e) return 0;
    if (e.kind === 'haul') return e.result.timeS / this.playRate;
    const strokes = e.success ? e.analysis.strokes : 1;
    return strokes * STROKE_ANIM_S;
  }

  private startPlayback(): void {
    const e = this.evaluation;
    if (!e) return;
    this.playRate = e.kind === 'haul' ? playbackRate(e.result.timeS) : 1;
    this.playStart = performance.now();
    this.playing = true;
    this.replay.hidden = true;
    if (e.kind === 'haul') this.chartWrap.hidden = false;
    if (this.reducedMotion) {
      this.playT = this.playDuration();
      this.playing = false;
      this.finish();
      return;
    }
    const tick = (): void => {
      if (!this.playing) return;
      this.playT = (performance.now() - this.playStart) / 1000;
      if (this.playT >= this.playDuration()) {
        this.playT = this.playDuration();
        this.playing = false;
        this.finish();
        return;
      }
      this.draw();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopPlayback(): void {
    this.playing = false;
    this.playT = 0;
    cancelAnimationFrame(this.raf);
  }

  private finish(): void {
    const lvl = this.level;
    const e = this.evaluation;
    if (!e) return;
    this.draw();
    this.drawChart();
    this.replay.hidden = e.kind === 'haul' ? e.problems.length > 0 : false;
    const text =
      e.kind === 'haul' && lvl.kind === 'haul'
        ? describeHaul(lvl, this.haulDesign(), e)
        : describeLever(e as LeverEvaluation, (lvl as LeverLevel).riseM);
    const success = e.success;
    if (success) {
      this.progress = recordResult(this.progress, lvl.id, e.stars, e.score);
      saveProgress(this.store, this.progress);
      this.renderNav();
    } else {
      this.fails.set(lvl.id, (this.fails.get(lvl.id) ?? 0) + 1);
    }
    const best = this.progress.best[lvl.id];
    const unit = lvl.kind === 'lever' ? 'man-minutes' : lvl.score === 'crew' ? 'haulers' : 'hauler-minutes';
    const fmt = (v: number): string => (lvl.kind === 'haul' && lvl.score === 'crew' ? String(v) : v.toFixed(1));
    const card = el(
      'div',
      { class: `result-card ${success ? 'ok' : 'fail'}` },
      el('h3', {}, text.title),
      success && lvl.stars
        ? el('p', { class: 'stars', 'aria-label': `${e.stars} of 3 stars` }, starText(e.stars))
        : null,
      ...text.lines.map((t) => el('p', {}, t)),
      success && lvl.stars && best !== undefined
        ? el(
            'p',
            { class: 'muted' },
            `Your best: ${fmt(best)} ${unit}. Three stars at ${fmt(lvl.stars.three)} or fewer.`,
          )
        : null,
      success ? el('p', { class: 'lesson' }, lvl.lesson) : null,
      !success && (this.fails.get(lvl.id) ?? 0) >= 2 ? el('p', { class: 'hint' }, `Hint: ${lvl.hint}`) : null,
    );
    if (success && this.index < LEVELS.length - 1) {
      const next = el('button', { type: 'button', class: 'secondary' }, `Next: ${LEVELS[this.index + 1]!.title}`);
      next.addEventListener('click', () => {
        this.select(this.index + 1);
      });
      card.append(next);
    }
    this.result.replaceChildren(card);
    this.banner.textContent = success && lvl.stars ? `${text.title} ${starText(e.stars)}` : text.title;
    this.banner.className = `banner ${success ? 'ok' : 'fail'}`;
    this.banner.hidden = false;
    this.status.textContent = `${text.title}. ${text.lines.join(' ')}`;
  }

  /** The scene as it should look now: at rest, or partway through playback. */
  private draw(): void {
    const canvas = this.scene;
    const wrap = canvas.parentElement!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lvl = this.level;
    const built = LEVELS.filter((l) => l.stars).length * 3;
    const progressFraction = totalStars(this.progress) / built;
    if (lvl.kind === 'haul') {
      const d = this.haulDesign();
      const e = this.evaluation?.kind === 'haul' ? this.evaluation : null;
      const path = e?.path ?? buildPath(lvl, d);
      const sample = e ? sampleAt(e.result.samples, this.playT * this.playRate) : undefined;
      drawHaulScene(ctx, w, h, {
        level: lvl,
        design: d,
        path,
        targetM: e?.targetM ?? targetDistance(lvl, d),
        massKg: haulMassKg(lvl),
        sample: sample ?? { t: 0, s: 0, v: 0, tension: 0, friction: 0, gravityAlong: 0, normal: 0, stuck: true },
        time: this.playT,
        showForces: this.forcesToggle.checked && !!e,
        progress: progressFraction,
        running: this.playing,
        follow: !!e && e.problems.length === 0,
      });
      canvas.setAttribute('aria-label', this.describeScene(lvl, d, sample?.s ?? 0));
      if (this.playing) this.drawChart();
    } else {
      const d = this.leverDesign();
      const e = this.evaluation?.kind === 'lever' ? this.evaluation : evaluateLever(lvl, d);
      drawLeverScene(ctx, w, h, {
        level: lvl,
        design: d,
        evaluation: e,
        strokeT: this.evaluation ? this.playT / STROKE_ANIM_S : 0,
        running: !!this.evaluation && (this.playing || this.playT > 0),
      });
      canvas.setAttribute(
        'aria-label',
        `A ${tonnes(e.massKg)} block at the foot of a ${(lvl.riseM * 100).toFixed(0)} cm course, with ${d.levers} lever${d.levers > 1 ? 's' : ''} of ${d.leverLengthM} m under each end.`,
      );
    }
  }

  private describeScene(lvl: HaulLevel, d: HaulDesign, s: number): string {
    const surface = SURFACES[designSurface(lvl, d)].short;
    const ramp = lvl.riseM > 0 ? `, up a ${metres(lvl.riseM)} ramp ${metres(designRun(lvl, d))} long` : '';
    const where = this.evaluation ? ` The sledge is ${s.toFixed(1)} m along.` : '';
    return `${d.crew} haulers and a sledge with a ${tonnes(haulMassKg(lvl))} load on ${surface}${ramp}.${where}`;
  }

  private drawChart(): void {
    const e = this.evaluation;
    if (!e || e.kind !== 'haul' || !this.profile || this.chartWrap.hidden) return;
    const canvas = this.chart;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = this.playT * this.playRate;
    const shown = e.result.samples.filter((p) => p.t <= t + 1e-9);
    const cursor = sampleAt(e.result.samples, t)?.s ?? null;
    drawForceChart(ctx, w, h, this.profile, shown, cursor);
    canvas.setAttribute(
      'aria-label',
      `Forces along the route. The haul took ${duration(e.result.timeS)}; peak rope pull ${kN(e.result.peakTensionN)}.`,
    );
  }
}
