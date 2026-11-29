/**
 * S17 / S17c (docs/SIMULATOR.md): the simulators load trimmed FluidR3_GM copies from the site
 * first, then the full files on gleitz.github.io; the trimmed copies keep every 4th note.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  SITE_SAMPLE_INSTRUMENTS,
  fetchFirstSampleFile,
  keptNotes,
  parseMidiJs,
  pickRecording,
  recordedNotes,
  sampleFileUrls,
  siteSoundfontUrl,
  soundfontUrl,
  trimMidiJs,
  type FetchText,
} from "../src/lib/sim/sampler.ts";
import { PERFORMANCES } from "../src/lib/sim/modx.ts";
import { FANTOM_SCENES } from "../src/lib/sim/fantom.ts";

const DIR = join(import.meta.dirname, "..", "public", "samples", "fluidr3");

test("every sample instrument of both simulators is served by the site", () => {
  const used = new Set<string>();
  for (const p of PERFORMANCES) for (const part of p.parts) if (part.gm) used.add(part.gm);
  for (const s of FANTOM_SCENES) for (const z of s.zones) for (const pt of z.tone.partials) if (pt.gm) used.add(pt.gm);
  assert.ok(used.size > 0);
  for (const gm of used) assert.ok(SITE_SAMPLE_INSTRUMENTS.includes(gm), gm);
});

test("site files exist, read as midi-js files, keep every 4th note, and stay at or under 20 MB", () => {
  let total = 0;
  for (const name of SITE_SAMPLE_INSTRUMENTS) {
    for (const format of ["ogg", "mp3"] as const) {
      const path = join(DIR, `${name}-${format}.js`);
      assert.ok(existsSync(path), path);
      total += statSync(path).size;
      const notes = recordedNotes(parseMidiJs(readFileSync(path, "utf8"))).map((n) => n.midi);
      assert.equal(notes[0], 21, `${name} lowest A0`);
      assert.equal(notes[notes.length - 1], 108, `${name} highest C8`);
      assert.ok(notes.slice(1, -1).every((m) => m % 4 === 0), name);
      // No key is more than 2 semitones from a recording (3 only for A#0..B0 near the A0 end).
      for (let k = 21; k <= 108; k++) assert.ok(Math.abs(pickRecording(k, notes)!.offset) <= (k < 24 ? 3 : 2), `${name} ${k}`);
    }
  }
  assert.ok(total <= 20 * 1024 * 1024, `total ${total}`);
});

test("keptNotes keeps multiples of the step and both ends", () => {
  const all = Array.from({ length: 88 }, (_, i) => 21 + i);
  const kept = keptNotes(all);
  assert.equal(kept.length, 23);
  assert.deepEqual(kept.slice(0, 4), [21, 24, 28, 32]);
  assert.equal(kept[kept.length - 1], 108);
  assert.deepEqual(keptNotes([60]), [60]);
  assert.deepEqual(keptNotes([]), []);
  assert.throws(() => keptNotes(all, 0));
});

test("trimMidiJs keeps the kept notes' data unchanged and stays readable", () => {
  const src =
    "if (typeof(MIDI) === 'undefined') var MIDI = {};\nMIDI.Soundfont.acoustic_bass = {\n" +
    '"A0": "data:audio/ogg;base64,AA",\n"Bb0": "data:audio/ogg;base64,BB",\n"C1": "data:audio/ogg;base64,CC",\n"Db1": "data:audio/ogg;base64,DD",\n"E1": "data:audio/ogg;base64,EE",\n"F1": "data:audio/ogg;base64,FF",\n}';
  const out = trimMidiJs(src);
  assert.match(out, /MIDI\.Soundfont\.acoustic_bass = \{/);
  assert.deepEqual(parseMidiJs(out), { A0: "data:audio/ogg;base64,AA", C1: "data:audio/ogg;base64,CC", E1: "data:audio/ogg;base64,EE", F1: "data:audio/ogg;base64,FF" });
  assert.throws(() => trimMidiJs("nothing"));
});

test("site copy first, full host file second; other kits and instruments only the host", () => {
  assert.deepEqual(sampleFileUrls("acoustic_grand_piano", "mp3"), [
    "/samples/fluidr3/acoustic_grand_piano-mp3.js",
    soundfontUrl("acoustic_grand_piano", "mp3"),
  ]);
  assert.deepEqual(sampleFileUrls("acoustic_grand_piano", "ogg", "MusyngKite"), [soundfontUrl("acoustic_grand_piano", "ogg", "MusyngKite")]);
  assert.deepEqual(sampleFileUrls("flute", "ogg"), [soundfontUrl("flute", "ogg")]);
  assert.throws(() => siteSoundfontUrl("../x", "ogg"));
});

const FILE = 'MIDI.Soundfont.acoustic_bass = {\n"A0": "data:audio/ogg;base64,AA",\n}';

test("fetchFirstSampleFile falls back to the host when the site file fails, and a retry starts at the site again", async () => {
  const urls = sampleFileUrls("acoustic_bass", "ogg");
  const calls: string[] = [];
  const answers: ("down" | 404 | "ok")[] = [404, "ok", "down", "down", "ok"];
  const f: FetchText = async (url) => {
    calls.push(url);
    const a = answers[calls.length - 1];
    if (a === "down") throw new TypeError("Failed to fetch");
    if (a === "ok") return { ok: true, status: 200, text: async () => FILE };
    return { ok: false, status: a, text: async () => "" };
  };
  assert.deepEqual(Object.keys(await fetchFirstSampleFile(urls, f)), ["A0"]);
  assert.deepEqual(calls, urls);
  await assert.rejects(fetchFirstSampleFile(urls, f), /Failed to fetch/);
  assert.deepEqual(Object.keys(await fetchFirstSampleFile(urls, f)), ["A0"]);
  assert.deepEqual(calls, [...urls, ...urls, urls[0]]);
});
