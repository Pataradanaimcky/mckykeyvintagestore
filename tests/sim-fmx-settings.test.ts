import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import {
  ALGORITHMS,
  FEEDBACK_MAX,
  FM_PATCHES,
  FmPoly,
  feedbackFromValue,
  feedbackValue,
  fmSettingsOf,
  opLevelsOf,
  setFmSetting,
  stepFmSetting,
  usedOperators,
  withFmSettings,
} from "../src/lib/sim/fmx.ts";

const SR = 48000;
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

const renderBlocks = (poly: FmPoly, blocks: number) => {
  const all: number[] = [];
  const out = new Float32Array(128);
  for (let b = 0; b < blocks; b++) {
    poly.render(out, SR);
    all.push(...out);
  }
  return all;
};

test("Feedback is 0–7 as the MODX M manual prints (p. 288)", () => {
  assert.equal(FEEDBACK_MAX, 7);
  assert.equal(feedbackValue(0), 0);
  assert.equal(feedbackValue(1), 7);
  assert.equal(feedbackValue(-1), 0);
  assert.equal(feedbackFromValue(7), 1);
  assert.equal(feedbackFromValue(12), 1);
  assert.equal(feedbackFromValue(-2), 0);
  for (let v = 0; v <= 7; v++) assert.equal(feedbackValue(feedbackFromValue(v)), v);
});

test("the store offers its own six algorithms, all of which reach the output", () => {
  assert.equal(ALGORITHMS.length, 6);
  for (const a of ALGORITHMS) assert.ok(usedOperators(a).some(Boolean));
});

test("set and step keep the range and do not change the old settings", () => {
  const s = fmSettingsOf(FM_PATCHES.bell);
  assert.deepEqual(s, { algorithm: 5, feedback: 1 });
  assert.equal(setFmSetting(s, "algorithm", 9).algorithm, 5);
  assert.equal(setFmSetting(s, "algorithm", -1).algorithm, 0);
  assert.equal(setFmSetting(s, "feedback", 20).feedback, 7);
  assert.equal(stepFmSetting(s, "feedback", 1).feedback, 2);
  assert.equal(stepFmSetting(setFmSetting(s, "feedback", 0), "feedback", -1).feedback, 0);
  assert.equal(stepFmSetting(s, "algorithm", 1).algorithm, 5);
  assert.deepEqual(s, { algorithm: 5, feedback: 1 });
});

test("unchanged Feedback keeps the store patch's exact amount; a new value replaces it", () => {
  const base = FM_PATCHES.bell;
  const before = JSON.stringify(base);
  const same = withFmSettings(base, fmSettingsOf(base));
  assert.equal(same.feedback, base.feedback);
  assert.equal(same.algorithm, base.algorithm);
  const other = withFmSettings(base, { algorithm: 2, feedback: 7 });
  assert.equal(other.feedback, 1);
  assert.equal(other.algorithm, 2);
  assert.deepEqual(other.ops, base.ops);
  assert.equal(JSON.stringify(base), before);
});

test("settings equal to the store patch sound exactly as before", () => {
  for (const patch of Object.values(FM_PATCHES)) {
    const a = new FmPoly(patch);
    const b = new FmPoly(patch);
    a.noteOn(60, 0.8);
    b.noteOn(60, 0.8);
    b.setFmSettings(fmSettingsOf(patch));
    assert.deepEqual(renderBlocks(b, 8), renderBlocks(a, 8));
  }
});

test("a held note follows a new algorithm and feedback at once, and Level edits stay", () => {
  const poly = new FmPoly(FM_PATCHES.tine);
  poly.noteOn(60, 1);
  const ref = new FmPoly(FM_PATCHES.tine);
  ref.noteOn(60, 1);
  renderBlocks(poly, 4);
  renderBlocks(ref, 4);
  poly.setOpLevels(opLevelsOf(FM_PATCHES.tine).map((v, i) => (i === 1 ? 0 : v)));
  poly.setFmSettings({ algorithm: 4, feedback: 7 });
  assert.equal(poly.patch.algorithm, 4);
  assert.equal(poly.patch.feedback, 1);
  assert.equal(poly.patch.ops[1].level, 0);
  const a = renderBlocks(poly, 4);
  const b = renderBlocks(ref, 4);
  assert.notDeepEqual(a, b);
  assert.ok(a.every((x) => Number.isFinite(x) && Math.abs(x) <= 1));
  assert.ok(peak(Float32Array.from(a)) > 0.01);
  assert.equal(poly.voices.length, 1);
  // Back to the store's settings: the patch is the store's again apart from the edited Level.
  poly.setFmSettings(fmSettingsOf(FM_PATCHES.tine));
  assert.equal(poly.patch.algorithm, FM_PATCHES.tine.algorithm);
  assert.equal(poly.patch.feedback, FM_PATCHES.tine.feedback);
  assert.equal(poly.patch.ops[1].level, 0);
});

test("built worklet takes a settings message without stopping the note", () => {
  execFileSync(process.execPath, ["scripts/build-worklets.mjs"], { stdio: "ignore" });
  const code = readFileSync("public/worklets/fmx-poly.js", "utf8");
  let Processor: new (o: unknown) => { poly: FmPoly; port: { onmessage: (e: { data: unknown }) => void }; process: (i: unknown, o: Float32Array[][]) => boolean } = null!;
  runInNewContext(code, {
    sampleRate: SR,
    AudioWorkletProcessor: class {
      port = { onmessage: null };
    },
    registerProcessor: (_name: string, cls: typeof Processor) => {
      Processor = cls;
    },
  });
  const node = new Processor({ processorOptions: { patch: FM_PATCHES.bell } });
  const out = [[new Float32Array(128), new Float32Array(128)]];
  node.port.onmessage({ data: { type: "on", note: 60, velocity: 1 } });
  node.process([], out);
  assert.ok(peak(out[0][0]) > 0.01);
  node.port.onmessage({ data: { type: "settings", algorithm: 2, feedback: 7 } });
  assert.equal(node.poly.patch.algorithm, 2);
  assert.equal(node.poly.patch.feedback, 1);
  node.process([], out);
  assert.ok(peak(out[0][0]) > 0.001);
});
