/**
 * FM-X-style part for the MODX M simulator: an 8-operator FM voice, kept apart from audio so it
 * can be tested (SIMULATOR.md S3).
 *
 * Yamaha's MODX M has an FM-X engine with 8 operators and 88 algorithms (sources in
 * docs/SIMULATOR.md). Yamaha's algorithm charts are not copied here: the algorithms below are
 * the store's own small set, named by shape, not by Yamaha's numbers. Operators are numbered
 * 1–8 on the page and 0–7 in code. Phase modulation with sine operators, as in any textbook FM
 * synth; one operator per algorithm may feed back on itself.
 */

export const OP_COUNT = 8;

export interface Algorithm {
  name: string;
  /** mods[i] = operators that modulate operator i. A modulator always has a higher index than its target. */
  mods: number[][];
  /** Operators heard at the output. */
  carriers: number[];
  /** Operator that feeds back on itself (-1 = none). */
  feedbackOp: number;
}

const chain = (from: number, to: number) => {
  const mods: number[][] = Array.from({ length: OP_COUNT }, () => []);
  for (let i = from; i < to; i++) mods[i].push(i + 1);
  return mods;
};

/** The store's own algorithms (not Yamaha's FM-X charts). */
export const ALGORITHMS: readonly Algorithm[] = [
  {
    name: "2 STACKS",
    mods: (() => {
      const m = chain(0, 3);
      for (let i = 4; i < 7; i++) m[i].push(i + 1);
      return m;
    })(),
    carriers: [0, 4],
    feedbackOp: 7,
  },
  {
    name: "4 PAIRS",
    mods: [[1], [], [3], [], [5], [], [7], []],
    carriers: [0, 2, 4, 6],
    feedbackOp: 7,
  },
  { name: "1 STACK", mods: chain(0, 7), carriers: [0], feedbackOp: 7 },
  { name: "3 TO 1 + PAIRS", mods: [[1, 2, 3], [], [], [], [5], [], [7], []], carriers: [0, 4, 6], feedbackOp: 3 },
  { name: "ORGAN", mods: [[], [], [], [], [], [], [], []], carriers: [0, 1, 2, 3, 4, 5, 6, 7], feedbackOp: 7 },
  { name: "BELL", mods: [[1], [2], [], [4], [5], [], [7], []], carriers: [0, 3, 6], feedbackOp: 2 },
];

/** Problems with an algorithm (empty = fine). Rejects loops, unknown operators and missing carriers. */
export function checkAlgorithm(a: Algorithm): string[] {
  const errors: string[] = [];
  if (a.mods.length !== OP_COUNT) errors.push(`needs ${OP_COUNT} operator lists`);
  a.mods.forEach((list, i) => {
    for (const m of list) {
      if (!Number.isInteger(m) || m < 0 || m >= OP_COUNT) errors.push(`operator ${i + 1}: unknown modulator ${m}`);
      else if (m <= i) errors.push(`operator ${i + 1}: modulator ${m + 1} must come after it (no loops)`);
    }
  });
  if (a.carriers.length === 0) errors.push("no carrier");
  for (const c of a.carriers) if (!Number.isInteger(c) || c < 0 || c >= OP_COUNT) errors.push(`unknown carrier ${c}`);
  if (a.feedbackOp < -1 || a.feedbackOp >= OP_COUNT) errors.push(`unknown feedback operator ${a.feedbackOp}`);
  return errors;
}

/** Order to compute operators in: every modulator before the operators it modulates (8 down to 1). */
export const renderOrder = (): number[] => Array.from({ length: OP_COUNT }, (_, i) => OP_COUNT - 1 - i);

/** Operators that reach the output, directly or through other operators. The others are silent and can be skipped. */
export function usedOperators(a: Algorithm): boolean[] {
  const used = Array.from({ length: OP_COUNT }, () => false);
  const visit = (op: number) => {
    if (used[op]) return;
    used[op] = true;
    for (const m of a.mods[op] ?? []) visit(m);
  };
  for (const c of a.carriers) visit(c);
  return used;
}

export interface Operator {
  /** Frequency = note frequency × ratio. */
  ratio: number;
  /** Output level 0..1 (for a modulator: how much it bends its target). */
  level: number;
  /** Envelope times in seconds, sustain 0..1. */
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export interface FmPatch {
  algorithm: number;
  ops: Operator[];
  /** Self-feedback amount 0..1 on the algorithm's feedback operator. */
  feedback: number;
}

/** Modulation index at full modulator level (radians). The store's own choice. */
export const MOD_INDEX = 4;
const TWO_PI = Math.PI * 2;

export interface FmVoice {
  freq: number;
  velocity: number;
  gate: boolean;
  phase: Float64Array;
  env: Float64Array;
  stage: Uint8Array; // 0 attack, 1 decay, 2 sustain, 3 release, 4 done
  out: Float64Array;
  fb: [number, number];
}

export function newVoice(freq: number, velocity = 1): FmVoice {
  return {
    freq,
    velocity: Math.min(1, Math.max(0, velocity)),
    gate: true,
    phase: new Float64Array(OP_COUNT),
    env: new Float64Array(OP_COUNT),
    stage: new Uint8Array(OP_COUNT),
    out: new Float64Array(OP_COUNT),
    fb: [0, 0],
  };
}

export function releaseVoice(v: FmVoice) {
  v.gate = false;
  for (let i = 0; i < OP_COUNT; i++) if (v.stage[i] < 3) v.stage[i] = 3;
}

/** True when every operator that is heard has finished its release. */
export function voiceDone(v: FmVoice, a: Algorithm): boolean {
  return a.carriers.every((c) => v.stage[c] === 4);
}

/** One envelope step (linear segments, the store's own simple shape). */
function stepEnv(v: FmVoice, i: number, op: Operator, dt: number) {
  switch (v.stage[i]) {
    case 0:
      v.env[i] += op.attack > 0 ? dt / op.attack : 1;
      if (v.env[i] >= 1) {
        v.env[i] = 1;
        v.stage[i] = 1;
      }
      break;
    case 1:
      v.env[i] -= op.decay > 0 ? ((1 - op.sustain) * dt) / op.decay : 1;
      if (v.env[i] <= op.sustain) {
        v.env[i] = op.sustain;
        v.stage[i] = 2;
      }
      break;
    case 3:
      v.env[i] -= op.release > 0 ? dt / op.release : 1;
      if (v.env[i] <= 0) {
        v.env[i] = 0;
        v.stage[i] = 4;
      }
      break;
  }
}

/**
 * Adds `out.length` samples of one voice to `out`. The mix of carriers is divided by the
 * carrier count so a full chord of carriers stays within -1..1. `bendRatio` scales the pitch.
 */
export function renderVoice(v: FmVoice, patch: FmPatch, out: Float32Array, sampleRate: number, bendRatio = 1) {
  const alg = ALGORITHMS[patch.algorithm] ?? ALGORITHMS[0];
  const used = usedOperators(alg);
  const order = renderOrder();
  const dt = 1 / sampleRate;
  const carrierGain = v.velocity / alg.carriers.length;
  const fbAmount = Math.min(1, Math.max(0, patch.feedback)) * Math.PI;
  for (let n = 0; n < out.length; n++) {
    for (const i of order) {
      if (!used[i]) continue;
      const op = patch.ops[i];
      let mod = 0;
      for (const m of alg.mods[i]) mod += v.out[m];
      if (i === alg.feedbackOp) mod += fbAmount * (v.fb[0] + v.fb[1]) * 0.5;
      const amp = op.level * v.env[i];
      const y = Math.sin(TWO_PI * v.phase[i] + MOD_INDEX * mod) * amp;
      if (i === alg.feedbackOp) v.fb = [v.fb[1], amp > 0 ? y / amp : 0];
      v.out[i] = y;
      v.phase[i] += v.freq * bendRatio * op.ratio * dt;
      if (v.phase[i] >= 1) v.phase[i] -= Math.floor(v.phase[i]);
      stepEnv(v, i, op, dt);
    }
    let s = 0;
    for (const c of alg.carriers) s += v.out[c];
    out[n] += s * carrierGain;
  }
}

/** Note number to frequency (A4 = MIDI 69 = 440 Hz). */
export const noteFreq = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Voices per FM-X-style part: the store's own limit, kept low so phones keep up (SIMULATOR.md S3b). */
export const FM_MAX_VOICES = 6;

/**
 * S3c step 1: Operator Level as the MODX M prints it, "Level (Operator Level)", 0–99 (Operation
 * Manual Ja B0 p. 308; reached by [PERFORMANCE (HOME)] → [EDIT] → Part → Operator → Level, p. 307).
 * The engine keeps 0..1; the straight line between them is the store's reading (the manual does
 * not print how a Level value turns into loudness or modulation depth).
 */
export const OP_LEVEL_MAX = 99;
export const opLevelValue = (level: number) => Math.round(Math.min(1, Math.max(0, level)) * OP_LEVEL_MAX);
export const opLevelFromValue = (value: number) => Math.min(OP_LEVEL_MAX, Math.max(0, Math.round(value))) / OP_LEVEL_MAX;
/** The patch's eight Operator Levels as 0–99 values. */
export const opLevelsOf = (patch: FmPatch): number[] => patch.ops.map((op) => opLevelValue(op.level));
/** Sets one Operator Level (0–99, kept in range); returns new values, the old array is unchanged. */
export function setOpLevel(levels: readonly number[], op: number, value: number): number[] {
  const next = levels.slice();
  if (op >= 0 && op < next.length) next[op] = Math.min(OP_LEVEL_MAX, Math.max(0, Math.round(value)));
  return next;
}
/** One step down (−1) or up (+1), as DEC / INC. */
export const stepOpLevel = (levels: readonly number[], op: number, step: number) => setOpLevel(levels, op, (levels[op] ?? 0) + step);
/** The patch with its Operator Levels taken from 0–99 values (missing values keep the patch's own). */
export function withOpLevels(patch: FmPatch, levels: readonly number[]): FmPatch {
  return { ...patch, ops: patch.ops.map((op, i) => (levels[i] === undefined ? op : { ...op, level: opLevelFromValue(levels[i]) })) };
}

/**
 * S3c3: FM-X Settings as the MODX M prints them on p. 288 of the Operation Manual Ja B0
 * ([PERFORMANCE (HOME)] → Part Common → [EDIT] → General/Pitch → FM-X Settings): "Feedback
 * (Feedback Level)" 0–7, and "Algorithm (Algorithm Number)", whose 88 charts are in Yamaha's Data
 * List and are not copied here. The page offers the store's own six ALGORITHMS instead, labelled as
 * the store's. Feedback 0–7 as a straight line onto the engine's 0..1 is the store's reading.
 */
export const FEEDBACK_MAX = 7;
export const feedbackValue = (amount: number) => Math.round(Math.min(1, Math.max(0, amount)) * FEEDBACK_MAX);
export const feedbackFromValue = (value: number) => Math.min(FEEDBACK_MAX, Math.max(0, Math.round(value))) / FEEDBACK_MAX;

/** What the FM-X Settings screen shows: algorithm = index into the store's ALGORITHMS, feedback = 0–7. */
export interface FmSettings {
  algorithm: number;
  feedback: number;
}
export const fmSettingsOf = (patch: FmPatch): FmSettings => ({ algorithm: patch.algorithm, feedback: feedbackValue(patch.feedback) });
const clampAlg = (a: number) => Math.min(ALGORITHMS.length - 1, Math.max(0, Math.round(a)));
/** Sets one field, kept in range; returns new settings, the old object is unchanged. */
export function setFmSetting(s: FmSettings, field: keyof FmSettings, value: number): FmSettings {
  if (field === "algorithm") return { ...s, algorithm: clampAlg(value) };
  return { ...s, feedback: Math.min(FEEDBACK_MAX, Math.max(0, Math.round(value))) };
}
/** One step down (−1) or up (+1), as DEC / INC. */
export const stepFmSetting = (s: FmSettings, field: keyof FmSettings, step: number) => setFmSetting(s, field, s[field] + step);
/**
 * The patch with Algorithm and Feedback from the screen. A Feedback value equal to what the
 * `base` patch shows keeps the base's exact amount, so a part whose Feedback was never changed
 * sounds as before.
 */
export function withFmSettings(patch: FmPatch, s: FmSettings, base: FmPatch = patch): FmPatch {
  const feedback = s.feedback === feedbackValue(base.feedback) ? base.feedback : feedbackFromValue(s.feedback);
  return { ...patch, algorithm: clampAlg(s.algorithm), feedback };
}

/**
 * A polyphonic FM-X-style part: the voices of one patch, with a voice limit. A new note past the
 * limit takes the oldest voice. Used by the AudioWorklet (src/worklets/fmx-processor.js), kept
 * here so it can be tested without audio.
 */
export class FmPoly {
  patch: FmPatch;
  /** The store's patch as loaded; edits are applied on top of it. */
  readonly base: FmPatch;
  levels: readonly number[] | null = null;
  settings: FmSettings | null = null;
  bendRatio = 1;
  readonly maxVoices: number;
  voices: { note: number; voice: FmVoice }[] = [];

  constructor(patch: FmPatch, maxVoices = FM_MAX_VOICES) {
    this.patch = patch;
    this.base = patch;
    this.maxVoices = Math.max(1, Math.floor(maxVoices));
  }

  noteOn(note: number, velocity: number) {
    this.voices = this.voices.filter((v) => v.note !== note);
    while (this.voices.length >= this.maxVoices) this.voices.shift();
    this.voices.push({ note, voice: newVoice(noteFreq(note), velocity) });
  }

  noteOff(note: number) {
    for (const v of this.voices) if (v.note === note) releaseVoice(v.voice);
  }

  allOff() {
    for (const v of this.voices) releaseVoice(v.voice);
  }

  /** Operator Levels 0–99 (S3c); held notes follow at once. */
  setOpLevels(levels: readonly number[]) {
    this.levels = levels.slice();
    this.rebuild();
  }

  /** Algorithm (store's 0–5) and Feedback 0–7 (S3c3); held notes follow at once. */
  setFmSettings(s: FmSettings) {
    const before = this.patch.algorithm;
    this.settings = { algorithm: s.algorithm, feedback: s.feedback };
    this.rebuild();
    // A new algorithm may put feedback on another operator: forget the old operator's last samples.
    if (this.patch.algorithm !== before) for (const v of this.voices) v.voice.fb = [0, 0];
  }

  private rebuild() {
    const leveled = this.levels ? withOpLevels(this.base, this.levels) : this.base;
    this.patch = this.settings ? withFmSettings(leveled, this.settings, this.base) : leveled;
  }

  /** Pitch bend in cents, for held and new notes. */
  setBend(cents: number) {
    this.bendRatio = 2 ** (cents / 1200);
  }

  /**
   * Mixes all voices into `out` (cleared first) and drops voices that have finished. A full chord
   * can add up past 1, so the mix goes through a soft limit (tanh), which keeps it within -1..1.
   */
  render(out: Float32Array, sampleRate: number) {
    out.fill(0);
    const alg = ALGORITHMS[this.patch.algorithm] ?? ALGORITHMS[0];
    for (const v of this.voices) renderVoice(v.voice, this.patch, out, sampleRate, this.bendRatio);
    if (this.voices.length > 0) for (let n = 0; n < out.length; n++) out[n] = Math.tanh(out[n]);
    this.voices = this.voices.filter((v) => !voiceDone(v.voice, alg));
  }
}

const o = (ratio: number, level: number, attack: number, decay: number, sustain: number, release: number): Operator => ({ ratio, level, attack, decay, sustain, release });
const silent = o(1, 0, 0, 0, 0, 0.1);

/** The store's own FM-X-style sounds for the MODX M simulator (not Yamaha presets). */
export const FM_PATCHES = {
  /** Electric-piano-like: four carrier/modulator pairs, a short bright attack on two of them. */
  tine: {
    algorithm: 1,
    feedback: 0,
    ops: [
      o(1, 0.9, 0.002, 1.8, 0.25, 0.4),
      o(1, 0.35, 0.002, 1.2, 0.1, 0.3),
      o(1, 0.5, 0.002, 2.4, 0.2, 0.5),
      o(14, 0.18, 0.001, 0.25, 0, 0.1),
      silent,
      silent,
      silent,
      silent,
    ],
  },
  /** Bell-like: three short stacks with ratios that are not whole numbers. */
  bell: {
    algorithm: 5,
    feedback: 0.1,
    ops: [
      o(1, 0.8, 0.002, 3.5, 0, 1.5),
      o(3.5, 0.45, 0.002, 2.5, 0, 1),
      o(1, 0.25, 0.002, 1.5, 0, 0.8),
      o(2, 0.5, 0.002, 2.8, 0, 1.2),
      o(5.19, 0.3, 0.002, 1.6, 0, 0.8),
      o(1, 0.2, 0.002, 1, 0, 0.5),
      o(4, 0.25, 0.002, 1.2, 0, 0.6),
      o(1, 0.2, 0.002, 0.6, 0, 0.3),
    ],
  },
} satisfies Record<string, FmPatch>;
