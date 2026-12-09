import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterWithOffsets,
  linkedControls,
  linkedKnobsOf,
  assignStartsOf,
  MIX_BOUNDS,
  MIX_TABS,
  mixesOf,
  mixFromKnob,
  mixHasFilter,
  offsetText,
  PERFORMANCES,
  pressScene,
  sceneRecall,
  scenesOf,
  setMixField,
  setSceneMemory,
  stepMixField,
  TONE_Q,
} from "../src/lib/sim/modx.ts";

test("S8j2d: Mixing 2 Cutoff and Res are offsets −64..+63 (Operation Manual Ja B0 pp. 100–101), starting at 0", () => {
  assert.deepEqual(MIX_BOUNDS.cutoff, { min: -64, max: 63 });
  assert.deepEqual(MIX_BOUNDS.res, { min: -64, max: 63 });
  assert.deepEqual(MIX_TABS[2], ["cutoff", "res"]);
  for (const p of PERFORMANCES) for (const m of mixesOf(p)) assert.equal(m.cutoff + m.res, 0);
  let m = mixesOf(PERFORMANCES[0]);
  m = setMixField(m, 0, "cutoff", -200);
  m = setMixField(m, 0, "res", 99);
  assert.equal(m[0].cutoff, -64);
  assert.equal(m[0].res, 63);
  assert.equal(stepMixField(m, 0, "res", 1)[0].res, 63);
  assert.equal(mixFromKnob("cutoff", 0), -64);
  assert.equal(mixFromKnob("cutoff", 1), 63);
  assert.equal(offsetText(0), "0");
  assert.equal(offsetText(12), "+12");
  assert.equal(offsetText(-64), "-64");
});

test("S8j2d: offsets of 0 leave every Part's filter exactly as before, in every Performance", () => {
  for (const perf of PERFORMANCES) {
    const knobs = linkedKnobsOf(perf);
    const values = assignStartsOf(knobs);
    perf.parts.forEach((part, i) => {
      const c = linkedControls(perf, i, part.level, knobs, values);
      const f = filterWithOffsets(part, c, { cutoff: 0, res: 0 });
      assert.equal(f.cutoff, c.cutoff);
      assert.equal(f.bright, c.bright);
      if (part.engine === "AN-X") assert.equal(f.res, part.an?.res);
      if (part.engine === "AWM2") assert.equal(f.q, TONE_Q);
      if (part.engine === "FM-X") {
        assert.equal(f.res, undefined);
        assert.equal(f.q, undefined);
      }
    });
  }
});

test("S8j2d: offsets move the page's own filter on AN-X and AWM2 Parts, never FM-X", () => {
  const an = { engine: "AN-X" as const, an: { saw: 1, pulse: 0, sub: 0, cutoff: 0.5, res: 0.3, env: 0, attack: 0, release: 0 } };
  const up = filterWithOffsets(an, { cutoff: 0.5 }, { cutoff: 32, res: 64 });
  assert.equal(up.cutoff, 0.75);
  assert.equal(up.res, 0.8);
  const down = filterWithOffsets(an, { cutoff: 0.5 }, { cutoff: -64, res: -64 });
  assert.equal(down.cutoff, 0);
  assert.equal(down.res, 0);

  const awm = { engine: "AWM2" as const };
  assert.equal(filterWithOffsets(awm, { bright: 1 }, { cutoff: 63, res: 0 }).bright, 1);
  assert.equal(filterWithOffsets(awm, { bright: 1 }, { cutoff: -32, res: 0 }).bright, 0.5);
  assert.equal(filterWithOffsets(awm, { bright: 1 }, { cutoff: -64, res: 0 }).bright, 0);
  assert.ok(Math.abs((filterWithOffsets(awm, { bright: 1 }, { cutoff: 0, res: 16 }).q ?? 0) - 2 * TONE_Q) < 1e-9);
  assert.equal(filterWithOffsets(awm, { bright: 1 }, { cutoff: 0, res: 63 }).q, TONE_Q * 2 ** (63 / 16));
  assert.equal(filterWithOffsets(awm, { bright: 1 }, { cutoff: 0, res: -64 }).q, 0.1);

  const fm = { engine: "FM-X" as const };
  assert.deepEqual(filterWithOffsets(fm, {}, { cutoff: 63, res: 63 }), {});
  assert.ok(mixHasFilter("AN-X") && mixHasFilter("AWM2") && !mixHasFilter("FM-X"));
});

test("S8j2d: [SHIFT] + SCENE keeps Cutoff / Res and SCENE recalls them only while Mixing is On", () => {
  const perf = PERFORMANCES[0];
  const base = { levels: perf.parts.map(() => 0.5), mutes: perf.parts.map(() => false), knob: 0.4, links: Array(8).fill(false) };
  const mix = setMixField(setMixField(mixesOf(perf), 1, "cutoff", -20), 1, "res", 10);
  const stored = pressScene(scenesOf(perf), 2, true, { ...base, mix }).scenes;
  assert.deepEqual(sceneRecall(stored[2]).mix?.[1], { pan: 0, rev: 0, cutoff: -20, res: 10 });
  const off = setSceneMemory(stored, 2, "mixing", false, base);
  assert.equal(sceneRecall(off[2]).mix, undefined);
  // The page's default scenes keep no Mixing values, so they never change the offsets.
  assert.equal(sceneRecall(scenesOf(perf)[3]).mix, undefined);
});
