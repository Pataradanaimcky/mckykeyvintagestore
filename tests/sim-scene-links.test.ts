import { test } from "node:test";
import assert from "node:assert/strict";
import {
  linkedKnobsOf,
  PERFORMANCES,
  pressScene,
  scenesOf,
  superKnobLinksOf,
  superKnobSettingsOf,
  toggleSuperKnobLink,
  withSceneLinks,
} from "../src/lib/sim/modx.ts";

const perf = PERFORMANCES[0];

test("S8g4: default scenes keep no Super Knob Link, so a recall leaves the Links as they are", () => {
  const sk = toggleSuperKnobLink(superKnobSettingsOf(linkedKnobsOf(perf)), 0);
  for (const scene of scenesOf(perf)) {
    assert.equal(scene.links, undefined);
    assert.deepEqual(withSceneLinks(sk, scene), sk);
  }
});

test("S8g4: SHIFT + SCENE keeps Knob 1–8 Links and a later recall puts them back", () => {
  const start = superKnobSettingsOf(linkedKnobsOf(perf));
  const edited = toggleSuperKnobLink(toggleSuperKnobLink(start, 0), 4);
  const now = { levels: perf.parts.map((p) => p.level), mutes: perf.parts.map(() => false), knob: 0.25 };
  const stored = pressScene(scenesOf(perf), 2, true, { ...now, links: superKnobLinksOf(edited) });
  assert.equal(stored.recall, null);
  assert.deepEqual(stored.scenes[2].links, superKnobLinksOf(edited));
  // The Links change again, then SCENE 3 is pressed: the stored Links come back, values and Mid Position stay.
  const later = toggleSuperKnobLink(edited, 0);
  const r = pressScene(stored.scenes, 2, false, now);
  assert.ok(r.recall);
  const back = withSceneLinks(later, r.recall);
  assert.deepEqual(superKnobLinksOf(back), superKnobLinksOf(edited));
  assert.equal(back.mid, later.mid);
  back.ranges.forEach((x, i) => {
    assert.equal(x.left, later.ranges[i].left);
    assert.equal(x.mid, later.ranges[i].mid);
    assert.equal(x.right, later.ranges[i].right);
  });
});

test("S8g4: storing without Links (as before) keeps a scene without Links", () => {
  const now = { levels: [1], mutes: [false], knob: 0.5 };
  const r = pressScene(scenesOf(perf), 1, true, now);
  assert.equal(r.scenes[1].links, undefined);
});
