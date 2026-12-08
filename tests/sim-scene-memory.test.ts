import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MEMORY_SWITCHES,
  PERFORMANCES,
  pressScene,
  sceneMemoryOf,
  sceneRecall,
  scenesOf,
  setSceneMemory,
  type Scene,
} from "../src/lib/sim/modx.ts";

const perf = PERFORMANCES[0];
const now = {
  levels: perf.parts.map(() => 0.3),
  mutes: perf.parts.map((_, i) => i === 0),
  knob: 0.75,
  links: [true, false, true, false, true, false, true, false],
};

test("S8j: Memory Switch list follows the manual's eight items (Ja p. 98), four on this page", () => {
  assert.deepEqual(
    MEMORY_SWITCHES.map((m) => m.name),
    ["Arpeggio", "Motion Sequencer", "Super Knob", "Super Knob Link", "Mixing", "Keyboard Control", "Amplitude EG", "Arp/MS FX"],
  );
  assert.deepEqual(
    MEMORY_SWITCHES.filter((m) => m.page).map((m) => m.page),
    ["superKnob", "superKnobLink", "mixing", "keyboardControl"],
  );
});

test("S8j: scenes without switches recall as before (faders, mutes, knob; Links only when kept)", () => {
  for (const s of scenesOf(perf)) {
    assert.deepEqual(sceneMemoryOf(s), { superKnob: true, superKnobLink: false, mixing: true, keyboardControl: false });
    const r = sceneRecall(s);
    assert.deepEqual(r.levels, s.levels);
    assert.deepEqual(r.mutes, s.mutes);
    assert.equal(r.knob, s.knob);
    assert.equal(r.links, undefined);
  }
  const stored = pressScene(scenesOf(perf), 1, true, now).scenes[1];
  assert.equal(stored.memory, undefined);
  assert.deepEqual(sceneRecall(stored).links, now.links);
});

test("S8j: a switch set Off leaves that group alone on recall", () => {
  let scenes: Scene[] = pressScene(scenesOf(perf), 2, true, now).scenes;
  scenes = setSceneMemory(scenes, 2, "mixing", false, now);
  let r = sceneRecall(scenes[2]);
  assert.equal(r.levels, undefined);
  assert.equal(r.mutes, undefined);
  assert.equal(r.knob, 0.75);
  scenes = setSceneMemory(scenes, 2, "superKnob", false, now);
  scenes = setSceneMemory(scenes, 2, "superKnobLink", false, now);
  r = sceneRecall(scenes[2]);
  assert.deepEqual(r, {});
  // Storing again keeps the scene's switches.
  scenes = pressScene(scenes, 2, true, { ...now, knob: 0.1 }).scenes;
  assert.deepEqual(sceneMemoryOf(scenes[2]), { superKnob: false, superKnobLink: false, mixing: false, keyboardControl: false });
  assert.deepEqual(sceneRecall(scenes[2]), {});
});

test("S8j: turning a switch On records the group's current values into that scene only", () => {
  const start = scenesOf(perf);
  const scenes = setSceneMemory(start, 4, "superKnobLink", true, now);
  assert.deepEqual(scenes[4].links, now.links);
  assert.deepEqual(sceneRecall(scenes[4]).links, now.links);
  assert.equal(scenes[4].knob, start[4].knob);
  assert.deepEqual(scenes[4].levels, start[4].levels);
  const mixed = setSceneMemory(setSceneMemory(start, 4, "mixing", false, now), 4, "mixing", true, now);
  assert.deepEqual(mixed[4].levels, now.levels);
  assert.deepEqual(mixed[4].mutes, now.mutes);
  const knob = setSceneMemory(setSceneMemory(start, 4, "superKnob", false, now), 4, "superKnob", true, now);
  assert.equal(knob[4].knob, 0.75);
  for (const i of [0, 1, 2, 3, 5, 6, 7]) assert.deepEqual(scenes[i], start[i]);
});
