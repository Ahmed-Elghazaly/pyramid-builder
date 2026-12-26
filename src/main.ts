import './styles.css';
import { App, type SavedState } from './ui/App';

/** The host page's live-reload hook, where there is one (it keeps your settings across a republish). */
interface Hot {
  snapshot(fn: () => unknown): void;
  ready?: (fn: (data: unknown) => void) => void;
  data?: unknown;
}

const hot = (globalThis as { claude?: { hot?: Hot } }).claude?.hot;
const start = (data: unknown): void => {
  const app = new App(data as SavedState | undefined);
  hot?.snapshot(() => app.saveState());
};
if (hot?.ready) hot.ready(start);
else start(hot?.data);
