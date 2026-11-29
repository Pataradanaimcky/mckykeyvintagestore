/**
 * Makes the site's trimmed FluidR3_GM copies (docs/SIMULATOR.md S17, S17c). Not part of the build.
 *
 *   node scripts/trim-fluidr3.ts <folder with the full files>
 *
 * The folder holds `<instrument>-<ogg|mp3>.js` from
 * https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/044fab8e1456bfafc5776e86dfd6bb8697149aef/FluidR3_GM/
 * (FluidR3_GM, CC BY 3.0). Writes the trimmed copies to public/samples/fluidr3/ and prints sizes.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { SITE_SAMPLE_INSTRUMENTS, trimMidiJs } from "../src/lib/sim/sampler.ts";

const src = process.argv[2];
if (!src) throw new Error("usage: node scripts/trim-fluidr3.ts <folder>");
const out = join(import.meta.dirname, "..", "public", "samples", "fluidr3");
mkdirSync(out, { recursive: true });
let total = 0;
for (const name of SITE_SAMPLE_INSTRUMENTS) {
  for (const format of ["ogg", "mp3"]) {
    const file = `${name}-${format}.js`;
    const trimmed = trimMidiJs(readFileSync(join(src, file), "utf8"));
    writeFileSync(join(out, file), trimmed);
    total += Buffer.byteLength(trimmed);
    console.log(file, Buffer.byteLength(trimmed));
  }
}
console.log("total", total);
