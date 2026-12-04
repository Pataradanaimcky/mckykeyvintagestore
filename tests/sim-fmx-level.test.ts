import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import {
  FM_PATCHES,
  FmPoly,
  OP_COUNT,
  OP_LEVEL_MAX,
  opLevelFromValue,
  opLevelsOf,
  opLevelValue,
  setOpLevel,
  stepOpLevel,
  withOpLevels,
} from "../src/lib/sim/fmx.ts";

const SR = 48000;
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test("Operator Level is 0–99 as the MODX M manual prints (p. 308)", () => {
  assert.equal(OP_LEVEL_MAX, 99);
  assert.equal(opLevelValue(0), 0);
  assert.equal(opLevelValue(1), 99);
  assert.equal(opLevelValue(2), 99);
  assert.equal(opLevelValue(-1), 0);
  assert.equal(opLevelFromValue(99), 1);
  assert.equal(opLevelFromValue(150), 1);
  assert.equal(opLevelFromValue(-3), 0);
  for (let v = 0; v <= 99; v++) assert.equal(opLevelValue(opLevelFromValue(v)), v);
});

test("store patches show eight levels in range", () => {
  for (const p of Object.values(FM_PATCHES)) {
    const l = opLevelsOf(p);
    assert.equal(l.length, OP_COUNT);
    for (const v of l) assert.ok(Number.isInteger(v) && v >= 0 && v <= 99);
  }
  assert.equal(opLevelsOf(FM_PATCHES.tine)[0], 89);
});

test("set and step keep the range and do not change the old array", () => {
  const l = opLevelsOf(FM_PATCHES.tine);
  const a = setOpLevel(l, 0, 120);
  assert.equal(a[0], 99);
  assert.equal(l[0], 89);
  assert.equal(setOpLevel(l, 3, -5)[3], 0);
  assert.equal(stepOpLevel(l, 1, 1)[1], l[1] + 1);
  assert.equal(stepOpLevel(setOpLevel(l, 1, 0), 1, -1)[1], 0);
  assert.equal(stepOpLevel(setOpLevel(l, 1, 99), 1, 1)[1], 99);
  assert.deepEqual(setOpLevel(l, 8, 50), l);
});

test("withOpLevels changes only the levels and leaves the store patch as it was", () => {
  const base = FM_PATCHES.bell;
  const before = JSON.stringify(base);
  const p = withOpLevels(base, setOpLevel(opLevelsOf(base), 2, 0));
  assert.equal(p.ops[2].level, 0);
  assert.equal(p.ops[2].ratio, base.ops[2].ratio);
  assert.equal(p.algorithm, base.algorithm);
  assert.equal(JSON.stringify(base), before);
});

test("carrier level 0 makes a held note silent; back up and it sounds again", () => {
  // tine: four pairs; silence every carrier and the voice goes quiet at once.
  const poly = new FmPoly(FM_PATCHES.tine);
  poly.noteOn(60, 1);
  const out = new Float32Array(128);
  for (let i = 0; i < 4; i++) poly.render(out, SR);
  assert.ok(peak(out) > 0.01);
  poly.setOpLevels(Array(OP_COUNT).fill(0));
  poly.render(out, SR);
  assert.equal(peak(out), 0);
  poly.setOpLevels(opLevelsOf(FM_PATCHES.tine));
  poly.render(out, SR);
  assert.ok(peak(out) > 0.001);
  assert.equal(poly.voices.length, 1);
});

test("built worklet takes a levels message without stopping the note", () => {
  execFileSync(process.execPath, ["scripts/build-worklets.mjs"], { stdio: "ignore" });
  const code = readFileSync("public/worklets/fmx-poly.js", "utf8");
  let Processor: new (o: unknown) => { port: { onmessage: (e: { data: unknown }) => void }; process: (i: unknown, o: Float32Array[][]) => boolean } = null!;
  runInNewContext(code, {
    sampleRate: SR,
    AudioWorkletProcessor: class {
      port = { onmessage: null };
    },
    registerProcessor: (_name: string, cls: typeof Processor) => {
      Processor = cls;
    },
  });
  const node = new Processor({ processorOptions: { patch: FM_PATCHES.tine } });
  const out = [[new Float32Array(128), new Float32Array(128)]];
  node.port.onmessage({ data: { type: "on", note: 60, velocity: 1 } });
  node.process([], out);
  assert.ok(peak(out[0][0]) > 0.01);
  node.port.onmessage({ data: { type: "levels", levels: Array(OP_COUNT).fill(0) } });
  node.process([], out);
  assert.equal(peak(out[0][0]), 0);
  node.port.onmessage({ data: { type: "levels", levels: opLevelsOf(FM_PATCHES.tine) } });
  node.process([], out);
  assert.ok(peak(out[0][0]) > 0.001);
});
