import { test } from "node:test";
import assert from "node:assert/strict";
import { OCTAVE_RANGE, pressOctaveButton, signedText, stepKeyShift, TRANSPOSE_RANGE } from "../src/lib/sim/fantom.ts";

test("Octave ±3 and Transpose −5 to +6, as the Owner's Manual p. 18 prints", () => {
  assert.deepEqual(OCTAVE_RANGE, { min: -3, max: 3 });
  assert.deepEqual(TRANSPOSE_RANGE, { min: -5, max: 6 });
});

test("steps stop at the ends of the range", () => {
  let t = 0;
  for (let i = 0; i < 10; i++) t = stepKeyShift(t, 1, TRANSPOSE_RANGE);
  assert.equal(t, 6);
  for (let i = 0; i < 20; i++) t = stepKeyShift(t, -1, TRANSPOSE_RANGE);
  assert.equal(t, -5);
  assert.equal(stepKeyShift(3, 1, OCTAVE_RANGE), 3);
  assert.equal(stepKeyShift(-3, -1, OCTAVE_RANGE), -3);
  assert.equal(stepKeyShift(0, 1, OCTAVE_RANGE), 1);
});

test("display text", () => {
  assert.equal(signedText(2), "+2");
  assert.equal(signedText(0), "0");
  assert.equal(signedText(-5), "−5");
});

test("OCTAVE [DOWN]/[UP] step the octave; with [TRANSPOSE] held they step the transpose (Owner's Manual p. 18)", () => {
  const start = { octave: 0, transpose: 0 };
  assert.deepEqual(pressOctaveButton(start, "UP", false, false), { octave: 1, transpose: 0 });
  assert.deepEqual(pressOctaveButton(start, "DOWN", false, false), { octave: -1, transpose: 0 });
  assert.deepEqual(pressOctaveButton(start, "UP", true, false), { octave: 0, transpose: 1 });
  assert.deepEqual(pressOctaveButton(start, "DOWN", true, false), { octave: 0, transpose: -1 });
  let s = start;
  for (let i = 0; i < 9; i++) s = pressOctaveButton(s, "UP", false, false);
  assert.equal(s.octave, 3);
  for (let i = 0; i < 9; i++) s = pressOctaveButton(s, "DOWN", true, false);
  assert.equal(s.transpose, -5);
});

test("[DOWN] and [UP] together return to the original setting, only the one being set", () => {
  const s = { octave: 2, transpose: -3 };
  assert.deepEqual(pressOctaveButton(s, "UP", false, true), { octave: 0, transpose: -3 });
  assert.deepEqual(pressOctaveButton(s, "DOWN", true, true), { octave: 2, transpose: 0 });
});
