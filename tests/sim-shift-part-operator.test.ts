import { test } from "node:test";
import assert from "node:assert/strict";
import { pressPartButton, PERFORMANCES } from "../src/lib/sim/modx.ts";

const ALL = [true, true, true, true, true, true, true, true];
const SOME = [true, true, false, true, false, false, false, false];
const base = { shift: false, partCount: 4, selectedEngine: "FM-X" as const, usedOperators: ALL, editing: false };

test("PART button without SHIFT selects the Part, as before", () => {
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(pressPartButton(i, base), { select: i, openOperator: false, operator: null, usedShift: false });
  }
  assert.equal(pressPartButton(5, base).select, null); // no Part 6 in a 4-part Performance
});

test("SHIFT + PART [1]–[8] on an FM-X Part selects Operator 1–8 and never selects a Part (p. 425)", () => {
  for (let i = 0; i < 8; i++) {
    const r = pressPartButton(i, { ...base, shift: true });
    assert.deepEqual(r, { select: null, openOperator: true, operator: i, usedShift: true });
  }
});

test("an Operator the store's algorithm does not use opens the screen but keeps the current Operator", () => {
  const r = pressPartButton(2, { ...base, shift: true, usedOperators: SOME });
  assert.deepEqual(r, { select: null, openOperator: true, operator: null, usedShift: true });
  assert.equal(pressPartButton(3, { ...base, shift: true, usedOperators: SOME }).operator, 3);
});

test("SHIFT + PART on AWM2 / AN-X Parts, or while Split Job is open, works as before", () => {
  for (const e of ["AWM2", "AN-X"] as const) {
    assert.deepEqual(pressPartButton(1, { ...base, shift: true, selectedEngine: e }), {
      select: 1,
      openOperator: false,
      operator: null,
      usedShift: false,
    });
  }
  assert.equal(pressPartButton(1, { ...base, shift: true, editing: true }).select, 1);
  assert.equal(pressPartButton(1, { ...base, shift: true, editing: true }).openOperator, false);
});

test("the press never mutes and the store's Performances keep their parts", () => {
  const r = pressPartButton(0, { ...base, shift: true });
  assert.ok(!("mute" in r));
  assert.ok(PERFORMANCES.some((p) => p.parts.some((x) => x.engine === "FM-X")));
});
