/**
 * S15f (docs/SIMULATOR.md, PM decision 2026-12-01): the MODX M and FANTOM-0 pages start fetching the
 * current Performance's / Scene's sample files when their rack page comes into view, so the first tap
 * finds them already on the way. Nothing is fetched on home-page load, and only files are fetched: no
 * audio starts before the visitor plays.
 */
import { firstThenRest } from "./progress.ts";
import type { Performance } from "./modx.ts";

/**
 * Sample instruments (`gm`) of the parts the engine plays from a sample file, in part order, each once
 * (the same test as `SimEngine.load`: an AN-X part with its settings or an FM-X part with its patch is
 * not a sample part).
 */
export function sampleInstrumentsOf(perf: Performance): string[] {
  const out: string[] = [];
  for (const p of perf.parts) {
    if ((p.engine === "AN-X" && p.an) || (p.engine === "FM-X" && p.fm) || !p.gm) continue;
    if (!out.includes(p.gm)) out.push(p.gm);
  }
  return out;
}

/** True when the browser asks to save data (Save-Data / Data Saver); the pages then wait for the first tap as before. */
export function wantsSaveData(nav: unknown): boolean {
  const c = (nav as { connection?: { saveData?: unknown } } | undefined)?.connection;
  return c?.saveData === true;
}

export interface Prefetcher<T> {
  /**
   * Starts fetching `keys` not already on the way: all together, or with `firstAlone` the first one
   * alone and the rest once it has settled (the FANTOM-0 order, S15e). Never throws.
   */
  start(keys: readonly string[], firstAlone?: boolean): void;
  /**
   * The prefetched result for `key` if one is on the way or in, handed over once (then forgotten);
   * otherwise a fresh `load(key)`. A prefetch that failed is forgotten as soon as it fails, so a
   * retry asks again, as before S15f.
   */
  take(key: string): Promise<T>;
  /** Keys on the way or waiting to be taken (for tests). */
  pending(): string[];
}

export function createPrefetcher<T>(load: (key: string) => Promise<T>): Prefetcher<T> {
  const held = new Map<string, Promise<T>>();
  const track = (key: string, p: Promise<T>) => {
    held.set(key, p);
    p.catch(() => {
      if (held.get(key) === p) held.delete(key);
    });
  };
  return {
    start(keys, firstAlone = false) {
      const fresh = [...new Set(keys)].filter((k) => !held.has(k));
      if (!fresh.length) return;
      const tasks = fresh.map((k) => () => load(k));
      const runs = firstAlone ? firstThenRest(tasks) : tasks.map((t) => new Promise<T>((resolve) => resolve(t())));
      fresh.forEach((k, i) => track(k, runs[i]));
    },
    take(key) {
      const p = held.get(key);
      if (p) {
        held.delete(key);
        return p;
      }
      return load(key);
    },
    pending: () => [...held.keys()],
  };
}
