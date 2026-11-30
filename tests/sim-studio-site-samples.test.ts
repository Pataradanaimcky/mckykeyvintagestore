/**
 * S17e (docs/SIMULATOR.md): /studio MODX M and FANTOM-0 previews try the site's trimmed copy first,
 * then the full file on gleitz.github.io, in the same order as the simulators (`sampleFileUrls`).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SITE_SAMPLE_INSTRUMENTS, firstThatLoads, parseMidiJs, sampleFileUrls, siteSoundfontUrl, soundfontUrl, withTrailingComma } from "../src/lib/sim/sampler.ts";

test("firstThatLoads gives the site copy when it loads, without touching the host", async () => {
  const tried: string[] = [];
  const urls = sampleFileUrls("acoustic_grand_piano", "ogg");
  const got = await firstThatLoads(urls, async (u) => {
    tried.push(u);
    return u;
  });
  assert.equal(got, siteSoundfontUrl("acoustic_grand_piano", "ogg"));
  assert.deepEqual(tried, [siteSoundfontUrl("acoustic_grand_piano", "ogg")]);
});

test("firstThatLoads falls back to the host when the site copy fails", async () => {
  const tried: string[] = [];
  const got = await firstThatLoads(sampleFileUrls("acoustic_bass", "mp3"), async (u) => {
    tried.push(u);
    if (u.startsWith("/samples/")) throw new Error("sample 404");
    return u;
  });
  assert.equal(got, soundfontUrl("acoustic_bass", "mp3"));
  assert.deepEqual(tried, [siteSoundfontUrl("acoustic_bass", "mp3"), soundfontUrl("acoustic_bass", "mp3")]);
});

test("firstThatLoads throws the last error when nothing loads, and for no urls", async () => {
  await assert.rejects(
    firstThatLoads(["a", "b"], async (u) => {
      throw new Error(`fail ${u}`);
    }),
    /fail b/,
  );
  await assert.rejects(firstThatLoads([], async (u) => u), /no sample url/);
});

test("an instrument the site does not serve goes straight to the host", async () => {
  const tried: string[] = [];
  await firstThatLoads(sampleFileUrls("flute", "ogg"), async (u) => {
    tried.push(u);
    return u;
  });
  assert.deepEqual(tried, [soundfontUrl("flute", "ogg")]);
});

test("only the /studio organizer asks for site copies; pack pages keep the host", () => {
  const src = (p: string) => readFileSync(join(import.meta.dirname, "..", p), "utf8");
  const organizer = src("src/components/studio/Organizer.tsx");
  assert.ok(organizer.includes("new GmPreview({ siteCopies: true })"));
  assert.ok(!/new GmPreview\(\)/.test(organizer));
  assert.ok(!src("src/components/catalog/PatchList.tsx").includes("siteCopies"));
});

/** smplr 1.1.0's own midi-js reader (midiJsToJson in node_modules/smplr/dist/index.mjs), copied for the test. */
function smplrRead(source: string): Record<string, string> {
  const header = source.indexOf("MIDI.Soundfont.");
  if (header < 0) throw Error("Invalid MIDI.js Soundfont format");
  const start = source.indexOf("=", header) + 2;
  const end = source.lastIndexOf(",");
  return JSON.parse(source.slice(start, end) + "}");
}

test("smplr reads every note of every site copy once the trailing comma is added", () => {
  const dir = join(import.meta.dirname, "..", "public", "samples", "fluidr3");
  for (const inst of SITE_SAMPLE_INSTRUMENTS) {
    for (const fmt of ["ogg", "mp3"] as const) {
      const text = readFileSync(join(dir, `${inst}-${fmt}.js`), "utf8");
      assert.throws(() => smplrRead(text), SyntaxError, `${inst} ${fmt} read without the comma`);
      const read = smplrRead(withTrailingComma(text));
      assert.deepEqual(Object.keys(read), Object.keys(parseMidiJs(text)), `${inst} ${fmt}`);
    }
  }
});

test("withTrailingComma leaves a file that already ends with a comma as it is", () => {
  const host = 'MIDI.Soundfont.x = {\n"A0": "data:audio/ogg;base64,AA==",\n"C8": "data:audio/ogg;base64,BB==",\n}\n';
  assert.equal(withTrailingComma(host), host);
  assert.deepEqual(Object.keys(smplrRead(host)), ["A0", "C8"]);
  const trimmed = 'MIDI.Soundfont.x = {\n"A0": "data:audio/ogg;base64,AA==",\n"C8": "data:audio/ogg;base64,BB=="\n}\n';
  assert.deepEqual(smplrRead(withTrailingComma(trimmed)), { A0: "data:audio/ogg;base64,AA==", C8: "data:audio/ogg;base64,BB==" });
});
