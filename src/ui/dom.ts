/** Small helpers for building the interface without a framework. */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c);
  }
  return node;
}

export function byId(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node;
}

/** An element of a known type, checked at runtime. */
export function byIdAs<T extends HTMLElement>(id: string, type: new () => T): T {
  const node = byId(id);
  if (!(node instanceof type)) throw new Error(`#${id} is not a ${type.name}`);
  return node;
}

export interface RangeOptions {
  readonly id: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly unit?: string;
  readonly describe?: (value: number) => string;
  readonly onInput: (value: number) => void;
}

/** A slider paired with a number box; either one updates the other. */
export function rangeControl(o: RangeOptions): HTMLElement {
  const range = el('input', {
    type: 'range',
    id: o.id,
    min: String(o.min),
    max: String(o.max),
    step: String(o.step),
    value: String(o.value),
  });
  const number = el('input', {
    type: 'number',
    id: `${o.id}-n`,
    min: String(o.min),
    max: String(o.max),
    step: String(o.step),
    value: String(o.value),
    inputmode: o.step < 1 ? 'decimal' : 'numeric',
    'aria-label': `${o.label}${o.unit ? `, ${o.unit}` : ''}`,
  });
  const note = el('span', { class: 'control-note', id: `${o.id}-note` });
  const set = (raw: number, from: HTMLInputElement): void => {
    if (!Number.isFinite(raw)) return;
    const v = clampStep(raw, o.min, o.max, o.step);
    if (from !== range) range.value = String(v);
    if (from !== number) number.value = String(v);
    note.textContent = o.describe ? o.describe(v) : '';
    o.onInput(v);
  };
  range.addEventListener('input', () => {
    set(range.valueAsNumber, range);
  });
  number.addEventListener('change', () => {
    set(number.valueAsNumber, number);
    number.value = range.value;
  });
  note.textContent = o.describe ? o.describe(o.value) : '';
  return el(
    'div',
    { class: 'control' },
    el('label', { for: o.id }, o.label, o.unit ? el('span', { class: 'unit' }, ` (${o.unit})`) : null),
    el('div', { class: 'control-row' }, range, number),
    note,
  );
}

export interface Choice<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** A set of radio buttons drawn as a segmented control. */
export function choiceControl<T extends string>(
  name: string,
  legend: string,
  choices: readonly Choice<T>[],
  value: T,
  onChange: (v: T) => void,
): HTMLElement {
  const set = el('fieldset', { class: 'choices' }, el('legend', {}, legend));
  for (const c of choices) {
    const input = el('input', { type: 'radio', name, value: c.value, id: `${name}-${c.value}` });
    input.checked = c.value === value;
    input.addEventListener('change', () => {
      if (input.checked) onChange(c.value);
    });
    set.append(el('label', { for: input.id, class: 'choice' }, input, el('span', {}, c.label)));
  }
  return set;
}

export function clampStep(v: number, min: number, max: number, step: number): number {
  const c = Math.min(max, Math.max(min, v));
  const n = Math.round((c - min) / step);
  return Math.round((min + n * step) * 1e6) / 1e6;
}

export function starText(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
}
