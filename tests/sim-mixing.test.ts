import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MIX_BOUNDS,
  mixAudio,
  mixesOf,
  mixFromKnob,
  mixIsStart,
  mixToKnob,
  panText,
  PERFORMANCES,
  pressScene,
  sceneRecall,
  scenesOf,
  setMixField,
  setSceneMemory,
  stepMixField,
} from "../src/lib/sim/modx.ts";

const perf = PERFORMANCES[1];
const now = { levels: perf.parts.map(() => 0.5), mutes: perf.parts.map(() => false), knob: 0.4, links: Array(8).fill(false) };

test("S8j2a: every Performance starts at Pan C and Rev Send 0, which is today's sound (no panner, no send)", () => {
  for (const p of PERFORMANCES) {
    const m = mixesOf(p);
    assert.equal(m.length, p.parts.length);
    for (const x of m) {
      assert.ok(mixIsStart(x));
      assert.deepEqual(mixAudio(x), { pan: 0, send: 0 });
    }
  }
});

test("S8j2a: printed ranges Pan L63–C–R63 and Rev Send 0–127 (Operation Manual Ja B0 p. 100)", () => {
  assert.deepEqual(MIX_BOUNDS.pan, { min: -63, max: 63 });
  assert.deepEqual(MIX_BOUNDS.rev, { min: 0, max: 127 });
  let m = mixesOf(perf);
  m = setMixField(m, 1, "pan", -99);
  m = setMixField(m, 1, "rev", 300.4);
  assert.deepEqual(m[1], { pan: -63, rev: 127, cutoff: 0, res: 0 });
  assert.deepEqual(m[0], { pan: 0, rev: 0, cutoff: 0, res: 0 });
  m = stepMixField(m, 1, "pan", -1);
  assert.equal(m[1].pan, -63);
  m = stepMixField(m, 1, "rev", -1);
  assert.equal(m[1].rev, 126);
  assert.deepEqual(setMixField(m, 9, "pan", 3), m);
  assert.deepEqual(setMixField(m, 0, "pan", Number.NaN), m);
});

test("S8j2a: Pan shows L/C/R and DATA covers the whole range", () => {
  assert.equal(panText(0), "C");
  assert.equal(panText(-63), "L63");
  assert.equal(panText(12), "R12");
  assert.equal(mixFromKnob("pan", 0), -63);
  assert.equal(mixFromKnob("pan", 0.5), 0);
  assert.equal(mixFromKnob("pan", 1), 63);
  assert.equal(mixFromKnob("rev", 1), 127);
  assert.equal(mixToKnob("pan", 0), 0.5);
  assert.deepEqual(mixAudio({ pan: -63, rev: 127, cutoff: 0, res: 0 }), { pan: -1, send: 1 });
  assert.deepEqual(mixAudio({ pan: 63, rev: 0, cutoff: 0, res: 0 }), { pan: 1, send: 0 });
});

test("S8j2a: default scenes leave Pan / Rev Send alone; SHIFT + SCENE stores them and SCENE recalls them", () => {
  for (const s of scenesOf(perf)) assert.equal(sceneRecall(s).mix, undefined);
  const mix = setMixField(mixesOf(perf), 0, "pan", 20);
  const scenes = pressScene(scenesOf(perf), 3, true, { ...now, mix }).scenes;
  assert.deepEqual(sceneRecall(scenes[3]).mix, mix);
  // The stored copy does not change when the page's values change later.
  mix[0].pan = -5;
  assert.equal(scenes[3].mix?.[0].pan, 20);
});

test("S8j2a: the Mixing switch decides; turning it On records Pan / Rev Send at once", () => {
  const mix = setMixField(mixesOf(perf), 2, "rev", 64);
  let scenes = pressScene(scenesOf(perf), 1, true, { ...now, mix }).scenes;
  scenes = setSceneMemory(scenes, 1, "mixing", false, { ...now, mix });
  assert.equal(sceneRecall(scenes[1]).mix, undefined);
  const later = setMixField(mix, 2, "rev", 10);
  scenes = setSceneMemory(scenes, 1, "mixing", true, { ...now, mix: later });
  assert.equal(sceneRecall(scenes[1]).mix?.[2].rev, 10);
});
