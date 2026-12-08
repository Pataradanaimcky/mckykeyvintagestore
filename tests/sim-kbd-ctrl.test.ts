import { test } from "node:test";
import assert from "node:assert/strict";
import {
  kbdCtrlOf,
  MEMORY_SWITCHES,
  partsForNote,
  PERFORMANCES,
  pressScene,
  sceneMemoryOf,
  sceneRecall,
  scenesOf,
  setSceneMemory,
  toggleKbdCtrl,
} from "../src/lib/sim/modx.ts";

const perf = PERFORMANCES[0];
const now = {
  levels: perf.parts.map(() => 0.4),
  mutes: perf.parts.map(() => false),
  knob: 0.5,
  links: Array(8).fill(false),
};

test("S8j2c: every Part starts On, so every Performance plays exactly as before", () => {
  for (const p of PERFORMANCES) {
    const kbd = kbdCtrlOf(p);
    assert.equal(kbd.length, p.parts.length);
    assert.ok(kbd.every(Boolean));
    for (let note = 0; note < 128; note++) {
      for (const vel of [1, 64, 127]) assert.deepEqual(partsForNote(p, note, [], vel, kbd), partsForNote(p, note, [], vel));
    }
  }
});

test("S8j2c: a Part set Off does not sound from the keys (Operation Manual Ja B0 p. 102)", () => {
  const layered = PERFORMANCES.find((p) => partsForNote(p, 60).length >= 2)!;
  const both = partsForNote(layered, 60);
  const kbd = toggleKbdCtrl(kbdCtrlOf(layered), both[0]);
  assert.equal(kbd[both[0]], false);
  assert.deepEqual(partsForNote(layered, 60, [], undefined, kbd), both.slice(1));
  assert.deepEqual(toggleKbdCtrl(kbd, both[0]), kbdCtrlOf(layered), "a second tap turns it back On");
  assert.deepEqual(toggleKbdCtrl(kbd, 99), kbd, "unknown Parts change nothing");
});

test("S8j2c: Keyboard Control is a Memory Switch on this page; default scenes leave Kbd Ctrl alone", () => {
  assert.equal(MEMORY_SWITCHES.find((m) => m.name === "Keyboard Control")?.page, "keyboardControl");
  for (const s of scenesOf(perf)) {
    assert.equal(sceneMemoryOf(s).keyboardControl, false);
    assert.equal(sceneRecall(s).kbd, undefined);
  }
});

test("S8j2c: SHIFT + SCENE stores Kbd Ctrl and SCENE recalls it while the switch is On", () => {
  const kbd = [false, true, true, true].slice(0, perf.parts.length);
  let scenes = pressScene(scenesOf(perf), 3, true, { ...now, kbd }).scenes;
  assert.equal(sceneMemoryOf(scenes[3]).keyboardControl, true);
  assert.deepEqual(sceneRecall(scenes[3]).kbd, kbd);
  scenes = setSceneMemory(scenes, 3, "keyboardControl", false, { ...now, kbd });
  assert.equal(sceneRecall(scenes[3]).kbd, undefined);
  // Turning it On again records the current switches into that scene.
  const later = kbdCtrlOf(perf);
  scenes = setSceneMemory(scenes, 3, "keyboardControl", true, { ...now, kbd: later });
  assert.deepEqual(sceneRecall(scenes[3]).kbd, later);
  // Other scenes untouched.
  assert.deepEqual(scenes[2], scenesOf(perf)[2]);
});
