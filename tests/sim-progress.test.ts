/** S16 (docs/SIMULATOR.md): loading progress on the MODX M and FANTOM-0 displays, with slowed mocked loads. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { firstThenRest, loadingText, oneAtATime, settleWithProgress } from "../src/lib/sim/progress.ts";

const later = <T,>(ms: number, value: T, fail = false) =>
  new Promise<T>((resolve, reject) => setTimeout(() => (fail ? reject(new Error("sample file 503")) : resolve(value)), ms));

test("display text counts sounds ready out of sounds loading", () => {
  assert.equal(loadingText(0, 3), "LOADING 0/3");
  assert.equal(loadingText(2, 3), "LOADING 2/3");
  assert.equal(loadingText(3, 3), "LOADING 3/3");
  assert.equal(loadingText(5, 3), "LOADING 3/3");
  assert.equal(loadingText(-1, 2), "LOADING 0/2");
});

test("nothing to count keeps the old LOADING… text", () => {
  assert.equal(loadingText(0, 0), "LOADING…");
  assert.equal(loadingText(0, Number.NaN), "LOADING…");
});

test("progress starts at 0 and steps up as slow loads finish, failures included", async () => {
  const seen: string[] = [];
  const results = await settleWithProgress(
    [later(60, "piano"), later(20, "strings", true), later(40, "fm")],
    (d, t) => seen.push(loadingText(d, t)),
  );
  assert.deepEqual(seen, ["LOADING 0/3", "LOADING 1/3", "LOADING 2/3", "LOADING 3/3"]);
  assert.deepEqual(
    results.map((r) => r.status),
    ["fulfilled", "rejected", "fulfilled"],
  );
});

test("results keep the order given, not the order loads finished", async () => {
  const results = await settleWithProgress([later(30, 1), later(5, 2)]);
  assert.deepEqual(
    results.map((r) => (r.status === "fulfilled" ? r.value : null)),
    [1, 2],
  );
});

test("an empty Performance (no samples, no FM) reports 0/0 once", async () => {
  const seen: [number, number][] = [];
  await settleWithProgress([], (d, t) => seen.push([d, t]));
  assert.deepEqual(seen, [[0, 0]]);
});

test("S15d: one at a time starts each load after the one before settles, failures included", async () => {
  const started: string[] = [];
  const finished: string[] = [];
  const task = (name: string, ms: number, fail = false) => () => {
    started.push(`${name}@${finished.length}`);
    return later(ms, name, fail).finally(() => finished.push(name));
  };
  const runs = oneAtATime([task("piano", 30), task("strings", 5, true), task("bass", 10)]);
  assert.equal(runs.length, 3);
  // Only the first has started before anything settles.
  assert.deepEqual(started, ["piano@0"]);
  const seen: string[] = [];
  const results = await settleWithProgress(runs, (d, t) => seen.push(loadingText(d, t)));
  assert.deepEqual(started, ["piano@0", "strings@1", "bass@2"]);
  assert.deepEqual(finished, ["piano", "strings", "bass"]);
  assert.deepEqual(seen, ["LOADING 0/3", "LOADING 1/3", "LOADING 2/3", "LOADING 3/3"]);
  assert.deepEqual(results.map((r) => r.status), ["fulfilled", "rejected", "fulfilled"]);
});

test("S15d: the first load is ready without waiting for the later ones", async () => {
  const [first, second] = oneAtATime([() => later(5, "piano"), () => later(200, "strings")]);
  const winner = await Promise.race([first.then(() => "first"), second.then(() => "second")]);
  assert.equal(winner, "first");
  await second;
});

test("S15d: a task that throws straight away still lets the next one run", async () => {
  const runs = oneAtATime<string>([
    () => {
      throw new Error("bad url");
    },
    () => later(1, "bass"),
  ]);
  const results = await Promise.allSettled(runs);
  assert.deepEqual(results.map((r) => r.status), ["rejected", "fulfilled"]);
});

test("S15e: the first load starts alone, the rest start together once it settles", async () => {
  const started: string[] = [];
  const finished: string[] = [];
  const task = (name: string, ms: number, fail = false) => () => {
    started.push(`${name}@${finished.length}`);
    return later(ms, name, fail).finally(() => finished.push(name));
  };
  const runs = firstThenRest([task("piano", 20), task("strings", 30), task("bass", 5)]);
  assert.equal(runs.length, 3);
  assert.deepEqual(started, ["piano@0"]);
  const seen: string[] = [];
  const results = await settleWithProgress(runs, (d, t) => seen.push(loadingText(d, t)));
  // Strings and bass both started after piano finished and before either of them finished.
  assert.deepEqual(started, ["piano@0", "strings@1", "bass@1"]);
  assert.deepEqual(finished, ["piano", "bass", "strings"]);
  assert.deepEqual(seen, ["LOADING 0/3", "LOADING 1/3", "LOADING 2/3", "LOADING 3/3"]);
  assert.deepEqual(results.map((r) => r.status), ["fulfilled", "fulfilled", "fulfilled"]);
});

test("S15e: a first load that fails or throws still lets the rest run", async () => {
  const runs = firstThenRest<string>([
    () => {
      throw new Error("bad url");
    },
    () => later(1, "bass"),
    () => later(1, "strings", true),
  ]);
  const results = await Promise.allSettled(runs);
  assert.deepEqual(results.map((r) => r.status), ["rejected", "fulfilled", "rejected"]);
  assert.deepEqual(firstThenRest([]), []);
});
