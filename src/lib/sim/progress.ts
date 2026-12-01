/**
 * S16 (docs/SIMULATOR.md): loading progress for the simulator displays. While a Performance's or
 * Scene's sounds load, the display shows "LOADING 1/3" (sounds ready / sounds being prepared:
 * one per sample part, plus the FM-X engine where a part uses it), then READY as before.
 */

/** Display text while loading; with nothing to count it stays "LOADING…" as before S16. */
export function loadingText(done: number, total: number): string {
  if (!(total > 0)) return "LOADING…";
  const d = Math.max(0, Math.min(total, Math.floor(done)));
  return `LOADING ${d}/${total}`;
}

/**
 * Waits for every promise (fulfilled or not) like Promise.allSettled, calling `onProgress(done, total)`
 * once at the start (0/total) and again each time one settles, in the order they settle.
 */
export async function settleWithProgress<T>(
  items: readonly Promise<T>[],
  onProgress?: (done: number, total: number) => void,
): Promise<PromiseSettledResult<T>[]> {
  const total = items.length;
  let done = 0;
  onProgress?.(0, total);
  return Promise.allSettled(
    items.map((p) =>
      p.finally(() => {
        done += 1;
        onProgress?.(done, total);
      }),
    ),
  );
}

/**
 * S15d (docs/SIMULATOR.md): starts each task only after the one before it has settled (fulfilled or
 * not), in the order given, and returns one promise per task straight away. The FANTOM-0 page loads
 * its zones' sample files this way, lowest-numbered zone first, so the first file is not slowed by the
 * others sharing the line and each zone can play as soon as its own file is in.
 */
export function oneAtATime<T>(tasks: readonly (() => Promise<T>)[]): Promise<T>[] {
  let previous: Promise<unknown> | null = null;
  return tasks.map((task) => {
    // The first starts at once (no extra wait before the first fetch); each next one after the one before.
    const run: Promise<T> = previous ? previous.then(task, task) : new Promise<T>((resolve) => resolve(task()));
    previous = run.catch(() => undefined);
    return run;
  });
}

/**
 * S15e (docs/SIMULATOR.md, PM decision 2026-12-01): starts the first task at once and all the others
 * together as soon as the first has settled (fulfilled or not); returns one promise per task straight
 * away. The FANTOM-0 page loads its zones' sample files this way: the lowest-numbered zone's file gets
 * the line to itself (fast first sound, as in S15d), then the rest share it (READY sooner than one at
 * a time). `oneAtATime` above is kept so the S15d order can come back if this is not faster.
 */
export function firstThenRest<T>(tasks: readonly (() => Promise<T>)[]): Promise<T>[] {
  if (tasks.length === 0) return [];
  const first: Promise<T> = new Promise<T>((resolve) => resolve(tasks[0]()));
  const settled = first.catch(() => undefined);
  return [first, ...tasks.slice(1).map((task) => settled.then(task))];
}
