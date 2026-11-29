import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignKnobsOf,
  assignStartsOf,
  knobDisplay,
  knobsAtSuperKnob,
  linkedControls,
  linkedKnobsOf,
  PERFORMANCES,
  partControls,
} from "../src/lib/sim/modx.ts";

const near = (a: number | undefined, b: number | undefined, msg: string) => {
  assert.equal(a === undefined, b === undefined, msg);
  if (a !== undefined && b !== undefined) assert.ok(Math.abs(a - b) < 2e-3, `${msg}: ${a} vs ${b}`);
};

test("S8g2: every Performance sounds the same with the Super Knob moved onto linked Knobs 5–6", () => {
  const knob13 = [
    [0.5, 1, 1],
    [0, 0.3, 0.6],
    [1, 0, 0.2],
  ];
  for (const perf of PERFORMANCES) {
    const old = assignKnobsOf(perf);
    const linked = linkedKnobsOf(perf);
    for (const k13 of knob13) {
      const oldValues = assignStartsOf(old).map((v, i) => (i < 3 ? k13[i] : v));
      let values = assignStartsOf(linked).map((v, i) => (i < 3 ? k13[i] : v));
      for (let s = 0; s <= 20; s++) {
        const sk = s / 20;
        values = knobsAtSuperKnob(linked, sk, values);
        perf.parts.forEach((p, i) => {
          const before = partControls(perf, i, p.level, sk, old, oldValues);
          const after = linkedControls(perf, i, p.level, linked, values);
          const msg = `${perf.name} part ${i + 1} at ${sk}`;
          near(after.level, before.level, `${msg} level`);
          near(after.cutoff, before.cutoff, `${msg} cutoff`);
          near(after.bright, before.bright, `${msg} bright`);
        });
      }
    }
  }
});

test("S8g2: linked knobs start where the Performance's Super Knob starts, Knobs 1–3 stay Link Off", () => {
  for (const perf of PERFORMANCES) {
    const linked = linkedKnobsOf(perf);
    for (const k of linked.slice(0, 3)) assert.equal(k.link, undefined);
    for (const k of linked.filter((x) => x.link)) assert.ok(Math.abs(k.start - perf.knobStart) < 1e-3, perf.name);
    // Every Super Knob target landed on a knob.
    const moved = linked.slice(4).reduce((n, k) => n + k.targets.length, 0);
    assert.equal(moved, perf.knob.length, perf.name);
  }
});

test("S8g2: turning the Super Knob leaves Link Off knobs where they are and moves linked ones Left → Right", () => {
  const perf = PERFORMANCES[1];
  const linked = linkedKnobsOf(perf);
  const start = [0.2, 0.7, 0.4, 0.5, 0.9, 0.9, 0.5, 0.5];
  const at0 = knobsAtSuperKnob(linked, 0, start);
  const at1 = knobsAtSuperKnob(linked, 1, start);
  assert.deepEqual(at0.slice(0, 4), start.slice(0, 4));
  assert.equal(at0[4], 0);
  assert.equal(at1[4], 1);
  assert.equal(at1[5], 1);
  assert.equal(knobDisplay(at1[4]), 1023);
  assert.equal(knobDisplay(0.5), 512);
});
