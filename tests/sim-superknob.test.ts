import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clampMidPosition,
  fromUnit,
  knobValueAt,
  knobValuesAt,
  SUPER_KNOB_MAX,
  toUnit,
  turnsWithSuperKnob,
  type SuperKnobRange,
} from "../src/lib/sim/superknob.ts";

const r = (left: number, mid: number, right: number, link = true): SuperKnobRange => ({ link, left, mid, right });

test("Value Left at Super Knob 0 and Value Right at 1023 (Operation Manual p. 86)", () => {
  assert.equal(knobValueAt(r(100, 500, 900), 0, null, 0), 100);
  assert.equal(knobValueAt(r(100, 500, 900), SUPER_KNOB_MAX, null, 0), 900);
  assert.equal(knobValueAt(r(100, 500, 900), 0, 300, 0), 100);
  assert.equal(knobValueAt(r(100, 500, 900), SUPER_KNOB_MAX, 300, 0), 900);
});

test("Value Mid at the Mid Position, ignored when Mid Position is Off", () => {
  assert.equal(knobValueAt(r(0, 800, 0), 300, 300, 0), 800);
  // Off: Value Mid has no effect, so the halfway value is halfway from Left to Right.
  assert.equal(knobValueAt(r(0, 800, 1023), 512, null, 0), 512);
  assert.equal(knobValueAt(r(0, 0, 1023), 512, null, 0), knobValueAt(r(0, 1023, 1023), 512, null, 0));
});

test("Super Knob Link Off leaves the knob where it is", () => {
  for (const s of [0, 400, 1023]) assert.equal(knobValueAt(r(0, 500, 1023, false), s, 500, 321), 321);
  assert.deepEqual(knobValuesAt([r(0, 0, 1023), r(0, 0, 1023, false)], 1023, null, [10, 20]), [1023, 20]);
});

test("store's reading: straight line between the points, whole values inside 0–1023", () => {
  const range = r(1023, 200, 0);
  let last = Infinity;
  for (let s = 0; s <= SUPER_KNOB_MAX; s += 31) {
    const v = knobValueAt(range, s, 600, 0);
    assert.ok(Number.isInteger(v) && v >= 0 && v <= 1023);
    assert.ok(v <= last, "Left 1023 → Mid 200 → Right 0 only goes down");
    last = v;
  }
  assert.equal(knobValueAt(r(0, 0, 1000), 1023 / 2, null, 0), 500);
});

test("Left below Right turns the knob the same way as the Super Knob (p. 86 note)", () => {
  assert.equal(turnsWithSuperKnob(r(0, 0, 1023)), true);
  assert.equal(turnsWithSuperKnob(r(1023, 0, 0)), false);
  assert.ok(knobValueAt(r(1023, 0, 0), 1023, null, 0) < knobValueAt(r(1023, 0, 0), 0, null, 0));
});

test("out-of-range input is held to Yamaha's printed ranges", () => {
  assert.equal(clampMidPosition(0), 1);
  assert.equal(clampMidPosition(1023), 1022);
  assert.equal(clampMidPosition(null), null);
  assert.equal(knobValueAt(r(-50, 0, 5000), -10, null, 0), 0);
  assert.equal(knobValueAt(r(-50, 0, 5000), 99999, null, 0), 1023);
  assert.equal(knobValueAt(r(0, 0, 1023), Number.NaN, null, 0), 0);
  assert.equal(fromUnit(toUnit(700)), 700);
  assert.equal(toUnit(2000), 1);
});
