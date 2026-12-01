import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignStartsOf,
  knobDisplay,
  knobsAtSuperKnob,
  linkedKnobsOf,
  midPositionFromKnob,
  midPositionToKnob,
  PERFORMANCES,
  setMidPosition,
  setSuperKnobValue,
  stepMidPosition,
  stepSuperKnobValue,
  superKnobSettingsOf,
  toggleSuperKnobLink,
  withSuperKnobSettings,
} from "../src/lib/sim/modx.ts";

test("S8g3: the screen's starting settings move the knobs exactly as before", () => {
  for (const perf of PERFORMANCES) {
    const knobs = linkedKnobsOf(perf);
    const s = superKnobSettingsOf(knobs);
    const edited = withSuperKnobSettings(knobs, s);
    let a = assignStartsOf(knobs);
    let b = a.slice();
    for (let i = 0; i <= 20; i++) {
      a = knobsAtSuperKnob(knobs, i / 20, a);
      b = knobsAtSuperKnob(edited, i / 20, b, s.mid);
      assert.deepEqual(b, a, `${perf.name} at ${i / 20}`);
    }
  }
});

test("S8g3: Link On makes a knob follow; Link Off leaves it", () => {
  const knobs = linkedKnobsOf(PERFORMANCES[0]);
  let s = superKnobSettingsOf(knobs);
  assert.equal(s.ranges[0].link, false);
  s = toggleSuperKnobLink(s, 0);
  s = setSuperKnobValue(s, 0, "left", 1023);
  s = setSuperKnobValue(s, 0, "right", 0);
  const at = (sk: number) => knobsAtSuperKnob(withSuperKnobSettings(knobs, s), sk, assignStartsOf(knobs), s.mid);
  assert.equal(knobDisplay(at(0)[0]), 1023);
  assert.equal(knobDisplay(at(1)[0]), 0);
  s = toggleSuperKnobLink(s, 0);
  assert.equal(at(1)[0], assignStartsOf(knobs)[0]);
});

test("S8g3: Mid Position puts Value Mid at that Super Knob value", () => {
  const knobs = linkedKnobsOf(PERFORMANCES[0]);
  let s = toggleSuperKnobLink(superKnobSettingsOf(knobs), 0);
  s = setSuperKnobValue(s, 0, "left", 0);
  s = setSuperKnobValue(s, 0, "mid", 900);
  s = setSuperKnobValue(s, 0, "right", 1023);
  s = setMidPosition(s, 256);
  const v = knobsAtSuperKnob(withSuperKnobSettings(knobs, s), 256 / 1023, assignStartsOf(knobs), s.mid);
  assert.equal(knobDisplay(v[0]), 900);
});

test("S8g3: values stay in Yamaha's printed ranges", () => {
  let s = superKnobSettingsOf(linkedKnobsOf(PERFORMANCES[0]));
  s = setSuperKnobValue(s, 2, "right", 5000);
  assert.equal(s.ranges[2].right, 1023);
  s = stepSuperKnobValue(s, 2, "left", -10);
  assert.equal(s.ranges[2].left, 0);
  assert.equal(s.mid, null);
  s = stepMidPosition(s, -1);
  assert.equal(s.mid, null);
  s = stepMidPosition(s, 1);
  assert.equal(s.mid, 1);
  s = stepMidPosition(s, -1);
  assert.equal(s.mid, null);
  s = setMidPosition(s, 2000);
  assert.equal(s.mid, 1022);
  assert.equal(midPositionFromKnob(0), null);
  assert.equal(midPositionFromKnob(1), 1022);
  assert.equal(midPositionFromKnob(0.0001), 1);
  assert.equal(midPositionToKnob(null), 0);
  assert.equal(setSuperKnobValue(s, 9, "left", 3), s);
});
