/** S15f (docs/SIMULATOR.md): sample files start loading when the MODX M / FANTOM-0 rack page comes into view. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPrefetcher, sampleInstrumentsOf, wantsSaveData } from "../src/lib/sim/prefetch.ts";
import { PERFORMANCES } from "../src/lib/sim/modx.ts";
import { asPerformance, FANTOM_SCENES } from "../src/lib/sim/fantom.ts";

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

function slowLoader(failing: string[] = []) {
  const started: string[] = [];
  const finish = new Map<string, () => void>();
  const load = (key: string) => {
    started.push(key);
    return new Promise<string>((resolve, reject) =>
      finish.set(key, () => (failing.includes(key) ? reject(new Error(`${key} 503`)) : resolve(`file:${key}`))),
    );
  };
  return { load, started, done: (k: string) => finish.get(k)!() };
}

test("sample instruments come in part order, each once, AN-X and FM-X parts left out", () => {
  for (const p of PERFORMANCES) {
    const list = sampleInstrumentsOf(p);
    assert.equal(new Set(list).size, list.length, p.name);
    for (const gm of list) assert.ok(p.parts.some((x) => x.gm === gm), p.name);
  }
  const grand = asPerformance(FANTOM_SCENES[0]);
  const first = grand.parts.find((x) => x.gm && !(x.engine === "AN-X" && x.an) && !(x.engine === "FM-X" && x.fm));
  assert.equal(sampleInstrumentsOf(grand)[0], first?.gm);
});

test("all start together by default; with firstAlone the rest wait for the first", async () => {
  const a = slowLoader();
  createPrefetcher(a.load).start(["piano", "bass", "strings"]);
  await tick();
  assert.deepEqual(a.started, ["piano", "bass", "strings"]);

  const b = slowLoader();
  createPrefetcher(b.load).start(["piano", "bass", "strings"], true);
  await tick();
  assert.deepEqual(b.started, ["piano"]);
  b.done("piano");
  await tick();
  assert.deepEqual(b.started, ["piano", "bass", "strings"]);
});

test("take hands over the prefetch once without fetching again; next time it fetches fresh", async () => {
  const s = slowLoader();
  const pf = createPrefetcher(s.load);
  pf.start(["piano", "piano"]);
  pf.start(["piano"]);
  const got = pf.take("piano");
  s.done("piano");
  assert.equal(await got, "file:piano");
  assert.deepEqual(s.started, ["piano"]);
  assert.deepEqual(pf.pending(), []);
  void pf.take("piano").catch(() => {});
  assert.deepEqual(s.started, ["piano", "piano"]);
});

test("a failed prefetch is forgotten so the tap (or a retry) asks again", async () => {
  const s = slowLoader(["piano"]);
  const pf = createPrefetcher(s.load);
  pf.start(["piano"]);
  s.done("piano");
  await tick();
  assert.deepEqual(pf.pending(), []);
  const again = pf.take("piano");
  assert.deepEqual(s.started, ["piano", "piano"]);
  s.done("piano");
  await assert.rejects(again);
});

test("a failing first file still lets the rest start (FANTOM-0 order)", async () => {
  const s = slowLoader(["piano"]);
  const pf = createPrefetcher(s.load);
  pf.start(["piano", "bass"], true);
  s.done("piano");
  await tick();
  assert.deepEqual(s.started, ["piano", "bass"]);
  assert.deepEqual(pf.pending(), ["bass"]);
});

test("a load that throws at once does not escape start", async () => {
  const pf = createPrefetcher<string>(() => {
    throw new Error("bad name");
  });
  assert.doesNotThrow(() => pf.start(["x", "y"]));
  await tick();
  assert.deepEqual(pf.pending(), []);
});

test("Save-Data skips the prefetch", () => {
  assert.equal(wantsSaveData({ connection: { saveData: true } }), true);
  assert.equal(wantsSaveData({ connection: { saveData: false } }), false);
  assert.equal(wantsSaveData({}), false);
  assert.equal(wantsSaveData(undefined), false);
});
