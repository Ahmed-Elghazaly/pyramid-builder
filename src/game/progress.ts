/** Stars and best scores per level, kept in localStorage when the browser allows it. */
export interface Progress {
  readonly stars: Readonly<Record<string, number>>;
  readonly best: Readonly<Record<string, number>>;
}

export const EMPTY_PROGRESS: Progress = { stars: {}, best: {} };

const KEY = 'seked.progress.v1';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadProgress(store: KeyValueStore | null): Progress {
  if (!store) return EMPTY_PROGRESS;
  try {
    const raw = store.getItem(KEY);
    if (!raw) return EMPTY_PROGRESS;
    const data = JSON.parse(raw) as Partial<Progress>;
    return { stars: sanitize(data.stars, 0, 3), best: sanitize(data.best, 0, Number.MAX_VALUE) };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(store: KeyValueStore | null, progress: Progress): void {
  if (!store) return;
  try {
    store.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Storage full or blocked (private mode, sandboxed frame): progress just isn't kept.
  }
}

/** Record a result, keeping the better of the old and new stars and score. */
export function recordResult(progress: Progress, levelId: string, stars: number, score: number): Progress {
  const oldStars = progress.stars[levelId] ?? 0;
  const oldBest = progress.best[levelId];
  const better = Number.isFinite(score) && (oldBest === undefined || score < oldBest);
  return {
    stars: { ...progress.stars, [levelId]: Math.max(oldStars, stars) },
    best: better ? { ...progress.best, [levelId]: score } : progress.best,
  };
}

export function totalStars(progress: Progress): number {
  return Object.values(progress.stars).reduce((a, b) => a + b, 0);
}

function sanitize(obj: unknown, min: number, max: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) out[k] = v;
  }
  return out;
}

/** localStorage, or null where reading it throws (some sandboxed frames). */
export function browserStore(): KeyValueStore | null {
  try {
    const s = globalThis.localStorage;
    s.getItem(KEY);
    return s;
  } catch {
    return null;
  }
}
