/**
 * MODX M-style simulator: the rules, kept apart from audio so they can be tested.
 *
 * Works the way the keyboard is described (docs/SIMULATOR.md, sources there): a Performance of
 * parts, each part with a key range and its own engine (AWM2 sample, AN-X analog style and an
 * FM-X-style 8-operator FM voice of the store's own, src/lib/sim/fmx.ts), eight faders for part levels, a Super Knob with Left / Mid / Right position
 * buttons, and Scene buttons that recall settings. Every sound here is the store's own; the
 * sample part plays openly licensed General MIDI samples, not Yamaha's waveforms.
 */

import { FM_PATCHES, type FmPatch } from "./fmx.ts";
import {
  clampMidPosition,
  fromUnit,
  KNOB_VALUE_MAX,
  knobValueAt,
  MID_POSITION_MAX,
  MID_POSITION_MIN,
  type MidPosition,
  SUPER_KNOB_MAX,
  type SuperKnobRange,
  toUnit,
} from "./superknob.ts";

export type Engine = "AWM2" | "AN-X" | "FM-X";

/** Analog-style part settings, same meaning as the POLY page (each 0..1). */
export interface AnSettings {
  saw: number;
  pulse: number;
  sub: number;
  cutoff: number;
  res: number;
  env: number;
  attack: number;
  release: number;
}

export interface Part {
  name: string;
  engine: Engine;
  /** AWM2 parts: General MIDI instrument name in the FluidR3_GM set. */
  gm?: string;
  /** AN-X parts. */
  an?: AnSettings;
  /** FM-X parts: the store's own FM patch (not a Yamaha voice). */
  fm?: FmPatch;
  /** Note Limit: lowest and highest MIDI note this part plays (inclusive). Low above high plays outside the gap. */
  low: number;
  high: number;
  /** Velocity Limit, 1..127 (default the full range). Low above high plays outside the gap. */
  velLow?: number;
  velHigh?: number;
  /** Fader position 0..1. */
  level: number;
  /** Transpose in semitones. */
  shift?: number;
}

/** What the Super Knob does to one part as it turns from 0 to 1. */
export interface KnobAssign {
  part: number;
  /** "bright" (Knobs 1–8 only): AWM2 parts' low-pass, 1 = open as the sample is, 0 = darkest (S2d). */
  param: "level" | "cutoff" | "bright";
  from: number;
  to: number;
}

export interface Scene {
  /** Fader positions for parts 1..8 (missing = keep). */
  levels: number[];
  /** Muted parts. */
  mutes: boolean[];
  knob: number;
  /**
   * S8g4: Super Knob Link On/Off of Knobs 1–8 kept in the scene (Scene › Memory Switch
   * "Super Knob Link", MODX M Operation Manual Ja pp. 98–99). Missing = the scene does not keep
   * them, so a recall leaves the Links as they are (the page's default scenes; Yamaha's default
   * Memory Switch settings are not printed).
   */
  links?: boolean[];
  /**
   * S8j: the scene's Memory Switches for the groups this page has (Scene screen, MODX M Operation
   * Manual Ja p. 98). Missing = the page's earlier behaviour: Super Knob and Mixing On, Super Knob
   * Link On only when the scene kept Links (see `sceneMemoryOf`).
   */
  memory?: SceneMemory;
  /**
   * S8j2a: Pan and Rev Send of each Part kept in the scene (Scene › Mixing 1, MODX M Operation Manual
   * Ja B0 p. 100), used on recall when the Mixing switch is On. Missing = the scene does not keep them
   * (the page's default scenes), so a recall leaves Pan and Rev Send as they are.
   */
  mix?: PartMix[];
  /**
   * S8j2c: Part Keyboard Control Switch of each Part kept in the scene (Scene › Kbd Ctrl, MODX M
   * Operation Manual Ja B0 p. 102), used on recall when the Keyboard Control switch is On. Missing =
   * the scene does not keep them (the page's default scenes), so a recall leaves them as they are.
   */
  kbd?: boolean[];
}

/**
 * S8j2c: Part Keyboard Control Switch, Off / On per Part (Scene › Kbd Ctrl, Operation Manual Ja B0
 * p. 102): a Part set Off does not sound from the keys. Every Part starts On, the store's choice,
 * which is how the page played before; Yamaha's starting values are not used.
 */
export const kbdCtrlOf = (perf: Performance): boolean[] => perf.parts.map(() => true);

/** Turns one Part's Keyboard Control Switch Off or On. Unknown Parts change nothing. */
export function toggleKbdCtrl(kbd: readonly boolean[], part: number): boolean[] {
  const next = kbd.slice();
  if (part >= 0 && part < next.length) next[part] = !next[part];
  return next;
}

/**
 * S8j2a: per-Part Pan (L63–C–R63, kept here as −63..63, 0 = C) and Rev Send (0–127), the names and
 * ranges printed for Mixing 1 (Operation Manual Ja B0 p. 100). Every Part starts at C and 0, the
 * store's choice, which is how the page sounded before; Yamaha's starting values are not used.
 */
export interface PartMix {
  pan: number;
  rev: number;
  /**
   * S8j2d: Cutoff and Res of Scene › Mixing 2 as offsets −64..+63 (Offset On, Operation Manual Ja B0
   * pp. 100–101), moving the page's own filter of the Part (see `filterWithOffsets`). 0 = unchanged.
   */
  cutoff: number;
  res: number;
}
export type MixField = keyof PartMix;
export const MIX_BOUNDS: Record<MixField, { min: number; max: number }> = {
  pan: { min: -63, max: 63 },
  rev: { min: 0, max: 127 },
  cutoff: { min: -64, max: 63 },
  res: { min: -64, max: 63 },
};
export const MIX_START: PartMix = { pan: 0, rev: 0, cutoff: 0, res: 0 };
/** Scene › Mixing 1 (Pan, Rev Send) and Mixing 2 (Cutoff, Res) fields this page has, in the manual's tab order. */
export const MIX_TABS = { 1: ["pan", "rev"], 2: ["cutoff", "res"] } as const satisfies Record<1 | 2, readonly MixField[]>;

/** The Pan, Rev Send and filter offsets a Performance starts with: C, 0, 0, 0 on every Part. */
export const mixesOf = (perf: Performance): PartMix[] => perf.parts.map(() => ({ ...MIX_START }));

/** Sets Pan or Rev Send of one Part, whole numbers inside the printed range. Non-numbers and unknown Parts change nothing. */
export function setMixField(mixes: readonly PartMix[], part: number, field: MixField, value: number): PartMix[] {
  const next = mixes.slice();
  const current = next[part];
  if (!current || !Number.isFinite(value)) return next;
  const { min, max } = MIX_BOUNDS[field];
  next[part] = { ...current, [field]: Math.min(max, Math.max(min, Math.round(value))) };
  return next;
}

/** [INC] / [DEC] on Pan or Rev Send. */
export const stepMixField = (mixes: readonly PartMix[], part: number, field: MixField, delta: number) =>
  setMixField(mixes, part, field, (mixes[part]?.[field] ?? 0) + delta);

/** A Mixing value as a 0..1 DATA knob position, and back. */
export const mixToKnob = (field: MixField, value: number) => {
  const { min, max } = MIX_BOUNDS[field];
  return (value - min) / (max - min);
};
export const mixFromKnob = (field: MixField, knob: number) => {
  const { min, max } = MIX_BOUNDS[field];
  return Math.round(min + clamp01(knob) * (max - min));
};

/** Pan as the keyboard prints it: "L63" … "C" … "R63". */
export const panText = (pan: number) => (pan === 0 ? "C" : pan < 0 ? `L${-pan}` : `R${pan}`);

/**
 * What the audio uses: pan −1..1 (straight line from L63 to R63) and the reverb send 0..1 (Rev Send / 127).
 * Both lines are the store's reading; the manual prints names and ranges only.
 */
export const mixAudio = (m: PartMix) => ({ pan: clamp01((m.pan + 63) / 126) * 2 - 1, send: clamp01(m.rev / 127) });

/** True when a Part's Pan and Rev Send are as they start, so the audio needs no panner or reverb send for it. */
export const mixIsStart = (m: PartMix) => m.pan === 0 && m.rev === 0;

/** A Mixing 2 offset as the keyboard prints a signed value: "-64" … "0" … "+63". */
export const offsetText = (v: number) => (v > 0 ? `+${v}` : `${v}`);

/** Q of the AWM2 tone filter as it starts (Butterworth, the value the engine has always used). */
export const TONE_Q = 0.7071;

/** True when the page has a filter that Mixing 2 Cutoff / Res can move on this engine (FM-X parts have none). */
export const mixHasFilter = (engine: Engine) => engine === "AN-X" || engine === "AWM2";

/**
 * S8j2d: a Part's filter after its Mixing 2 Cutoff and Res offsets. The keyboard prints only the
 * names and the −64..+63 range (pp. 100–101); how far an offset moves the page's filter is the
 * store's reading: AN-X cutoff and resonance (0..1) move by offset / 128; on AWM2 parts Cutoff moves
 * the BRIGHT tone filter by offset / 64 (it cannot open past "as recorded") and Res sets its Q from
 * TONE_Q, ×2 every +16. FM-X parts have no filter on this page, so nothing changes. An offset of 0
 * gives back exactly what came in, so unedited Performances sound as before.
 */
export function filterWithOffsets(
  part: Pick<Part, "engine" | "an">,
  c: { cutoff?: number; bright?: number },
  m: Pick<PartMix, "cutoff" | "res">,
): { cutoff?: number; bright?: number; res?: number; q?: number } {
  const out: { cutoff?: number; bright?: number; res?: number; q?: number } = {};
  if (part.engine === "AN-X") {
    if (c.cutoff !== undefined) out.cutoff = m.cutoff === 0 ? c.cutoff : clamp01(c.cutoff + m.cutoff / 128);
    if (part.an) out.res = m.res === 0 ? part.an.res : clamp01(part.an.res + m.res / 128);
  } else if (part.engine === "AWM2") {
    if (c.bright !== undefined) out.bright = m.cutoff === 0 ? c.bright : clamp01(c.bright + m.cutoff / 64);
    out.q = m.res === 0 ? TONE_Q : Math.min(12, Math.max(0.1, TONE_Q * 2 ** (m.res / 16)));
  } else {
    if (c.cutoff !== undefined) out.cutoff = c.cutoff;
    if (c.bright !== undefined) out.bright = c.bright;
  }
  return out;
}

/**
 * Memory Switch items on the Scene screen, in the manual's order ([PERFORMANCE (HOME)] → Scene,
 * Operation Manual Ja p. 98, values Off / On). `page` = the group this page has; the others
 * (Arpeggio, Motion Sequencer, Amplitude EG, Arp/MS FX) are not on this page.
 * Yamaha's default switch settings are not printed.
 */
export const MEMORY_SWITCHES = [
  { name: "Arpeggio", page: null },
  { name: "Motion Sequencer", page: null },
  { name: "Super Knob", page: "superKnob" },
  { name: "Super Knob Link", page: "superKnobLink" },
  { name: "Mixing", page: "mixing" },
  { name: "Keyboard Control", page: "keyboardControl" },
  { name: "Amplitude EG", page: null },
  { name: "Arp/MS FX", page: null },
] as const;

/** The Memory Switches of the groups this page has. Mixing here is only Part Volume (fader) and Part Mute (pp. 100–101). */
export interface SceneMemory {
  superKnob: boolean;
  superKnobLink: boolean;
  mixing: boolean;
  /** S8j2c: Part Keyboard Control Switches (Scene › Kbd Ctrl, p. 102). */
  keyboardControl: boolean;
}
export type MemoryGroup = keyof SceneMemory;

/**
 * A scene's Memory Switches; a scene without them keeps what the page kept before S8j. Keyboard
 * Control is On only once the scene kept the switches (like Super Knob Link), so the page's default
 * scenes never change them.
 */
export const sceneMemoryOf = (scene: Scene): SceneMemory => ({
  superKnob: true,
  superKnobLink: !!scene.links,
  mixing: true,
  keyboardControl: !!scene.kbd,
  ...scene.memory,
});

/**
 * Sets one Memory Switch of one scene. On the keyboard an edit on the Scene screen is recorded to the
 * selected scene (p. 98), so turning a switch On records the group's current values into it (store's
 * reading); Off keeps the values but a recall no longer uses them.
 */
export function setSceneMemory(
  scenes: readonly Scene[],
  slot: number,
  group: MemoryGroup,
  on: boolean,
  now: { levels: readonly number[]; mutes: readonly boolean[]; knob: number; links: readonly boolean[]; mix?: readonly PartMix[]; kbd?: readonly boolean[] },
): Scene[] {
  const s = scenes[slot];
  if (!s) return scenes.slice();
  const next: Scene = { ...s, memory: { ...sceneMemoryOf(s), [group]: on } };
  if (on && group === "mixing") {
    next.levels = now.levels.slice();
    next.mutes = now.mutes.slice();
    if (now.mix) next.mix = now.mix.map((m) => ({ ...m }));
  }
  if (on && group === "superKnob") next.knob = clamp01(now.knob);
  if (on && group === "superKnobLink") next.links = now.links.slice();
  if (on && group === "keyboardControl" && now.kbd) next.kbd = now.kbd.slice();
  const out = scenes.slice();
  out[slot] = next;
  return out;
}

/** What a recall of this scene changes: only the groups whose Memory Switch is On. */
export function sceneRecall(scene: Scene): {
  levels?: number[];
  mutes?: boolean[];
  knob?: number;
  links?: boolean[];
  mix?: PartMix[];
  kbd?: boolean[];
} {
  const m = sceneMemoryOf(scene);
  return {
    ...(m.mixing ? { levels: scene.levels, mutes: scene.mutes } : {}),
    ...(m.mixing && scene.mix ? { mix: scene.mix } : {}),
    ...(m.superKnob ? { knob: scene.knob } : {}),
    ...(m.superKnobLink && scene.links ? { links: scene.links } : {}),
    ...(m.keyboardControl && scene.kbd ? { kbd: scene.kbd } : {}),
  };
}

export interface Performance {
  name: string;
  /** Up to eight keyboard parts. */
  parts: Part[];
  knob: KnobAssign[];
  /** Initial Super Knob position. */
  knobStart: number;
  scenes?: Scene[];
}

export const MAX_PARTS = 8;
export const SCENE_COUNT = 8;
/** Super Knob position buttons. */
export const KNOB_POSITIONS = [
  { label: "LEFT", value: 0 },
  { label: "MID", value: 0.5 },
  { label: "RIGHT", value: 1 },
] as const;

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Velocity Limit range printed by Yamaha (MONTAGE M Operation Manual, Part Settings; docs/SIMULATOR.md, S1). */
export const VEL_MIN = 1;
export const VEL_MAX = 127;
/** The on-screen keys have no touch strength; they always play at this velocity (0..1). */
export const SCREEN_VELOCITY = 0.8;

/** Velocity 0..1 as used by the page and the audio, as a MIDI value 1..127. */
export const midiVelocity = (v: number) => Math.min(VEL_MAX, Math.max(VEL_MIN, Math.round(v * VEL_MAX)));

/**
 * Note Limit / Velocity Limit test. With the first value above the second the part plays outside
 * the gap: C5 to C4 plays up to C4 and from C5; 93 to 34 plays 1–34 and 93–127 (same manual).
 */
export const inLimit = (value: number, low: number, high: number) =>
  low <= high ? value >= low && value <= high : value <= high || value >= low;

/**
 * Parts that sound for `note`: inside the Note Limit and not muted. With `velocity` (MIDI 1..127)
 * the part's Velocity Limit counts too. With `kbd`, a Part whose Keyboard Control Switch is Off
 * (false) does not sound from the keys (S8j2c, Operation Manual Ja B0 p. 102).
 */
export function partsForNote(
  perf: Performance,
  note: number,
  mutes: readonly boolean[] = [],
  velocity?: number,
  kbd: readonly boolean[] = [],
): number[] {
  const out: number[] = [];
  perf.parts.forEach((p, i) => {
    if (i >= MAX_PARTS || mutes[i] || kbd[i] === false || !inLimit(note, p.low, p.high)) return;
    if (velocity !== undefined && !inLimit(velocity, p.velLow ?? VEL_MIN, p.velHigh ?? VEL_MAX)) return;
    out.push(i);
  });
  return out;
}

/** Note Limit range printed by Yamaha, C−2 to G8 (MODX M Operation Manual p. 75; docs/SIMULATOR.md, S1b). */
export const NOTE_MIN = 0;
export const NOTE_MAX = 127;

/** One Part's limits as the player has set them on the page. */
export interface PartRange {
  low: number;
  high: number;
  velLow: number;
  velHigh: number;
}
export type RangeField = keyof PartRange;

/** Lowest and highest value of each limit. */
export const RANGE_BOUNDS: Record<RangeField, { min: number; max: number }> = {
  low: { min: NOTE_MIN, max: NOTE_MAX },
  high: { min: NOTE_MIN, max: NOTE_MAX },
  velLow: { min: VEL_MIN, max: VEL_MAX },
  velHigh: { min: VEL_MIN, max: VEL_MAX },
};

/** The limits a Performance starts with. */
export const rangesOf = (perf: Performance): PartRange[] =>
  perf.parts.map((p) => ({ low: p.low, high: p.high, velLow: p.velLow ?? VEL_MIN, velHigh: p.velHigh ?? VEL_MAX }));

/** Sets one limit of one Part, kept to whole numbers inside its printed range. Non-numbers and unknown Parts change nothing. */
export function setRangeField(ranges: readonly PartRange[], part: number, field: RangeField, value: number): PartRange[] {
  const next = ranges.slice();
  const current = next[part];
  if (!current || !Number.isFinite(value)) return next;
  const { min, max } = RANGE_BOUNDS[field];
  next[part] = { ...current, [field]: Math.min(max, Math.max(min, Math.round(value))) };
  return next;
}

/** [INC] / [DEC]: moves one limit by `delta`, stopping at the ends of its range. */
export const stepRangeField = (ranges: readonly PartRange[], part: number, field: RangeField, delta: number) =>
  setRangeField(ranges, part, field, (ranges[part]?.[field] ?? 0) + delta);

/** A limit's value as a 0..1 position for the page's DATA knob, and back. */
export const rangeToKnob = (field: RangeField, value: number) => {
  const { min, max } = RANGE_BOUNDS[field];
  return (value - min) / (max - min);
};
export const rangeFromKnob = (field: RangeField, knob: number) => {
  const { min, max } = RANGE_BOUNDS[field];
  return Math.round(min + clamp01(knob) * (max - min));
};

/** The Performance with the player's limits in place of the store's. */
export const withRanges = (perf: Performance, ranges: readonly PartRange[]): Performance => ({
  ...perf,
  parts: perf.parts.map((p, i) => ({ ...p, ...ranges[i] })),
});

/**
 * Split Job ([SPLIT], MODX M Operation Manual pp. 19, 389): 1–3 Split Points, C#−2 to G8, and Parts
 * put into Groups A–D ([SHIFT] + a Group button adds another Group). The manual's "Off" is not
 * offered because the manual does not say what it does. Yamaha's manuals also do not say which
 * keys each Group plays. The page's reading (docs/SIMULATOR.md, S1c): Groups run upward from A, a
 * Split Point is the lowest key of the next Group, and a Part in several Groups plays them and any
 * Group between them.
 */
export const SPLIT_GROUPS = ["A", "B", "C", "D"] as const;
export const SPLIT_POINT_MIN = 1;
export const SPLIT_POINT_MAX = NOTE_MAX;
export const SPLIT_POINT_COUNTS = [1, 2, 3] as const;
export type SplitPointCount = (typeof SPLIT_POINT_COUNTS)[number];

export interface SplitJob {
  count: SplitPointCount;
  /** Split Points 1–3 as MIDI notes; only the first `count` are in use. */
  points: number[];
  /** For each Part, the Groups it is in (0 = A … 3 = D), lowest first. */
  groups: number[][];
}

/** Keeps the Split Points in use rising, one key apart at least, inside C#−2 to G8. */
function orderedPoints(points: readonly number[], count: number): number[] {
  const next = points.slice();
  for (let i = 0; i < count; i++) next[i] = Math.max(next[i], SPLIT_POINT_MIN + i, i > 0 ? next[i - 1] + 1 : SPLIT_POINT_MIN);
  for (let i = count - 1; i >= 0; i--) next[i] = Math.min(next[i], SPLIT_POINT_MAX - (count - 1 - i), i < count - 1 ? next[i + 1] - 1 : SPLIT_POINT_MAX);
  return next;
}

/** The screen as it opens: one Split Point at C3 (the store's starting values) and no Part in a Group. */
export const newSplitJob = (partCount: number): SplitJob => ({
  count: 1,
  points: [60, 72, 84],
  groups: Array.from({ length: partCount }, () => []),
});

export const setSplitCount = (job: SplitJob, count: SplitPointCount): SplitJob => ({
  ...job,
  count,
  points: orderedPoints(job.points, count),
});

/** Sets one Split Point; it stops at its neighbours so every Group keeps at least one key. */
export function setSplitPoint(job: SplitJob, index: number, note: number): SplitJob {
  if (index < 0 || index >= job.count || !Number.isFinite(note)) return job;
  const low = index > 0 ? job.points[index - 1] + 1 : SPLIT_POINT_MIN;
  const high = index < job.count - 1 ? job.points[index + 1] - 1 : SPLIT_POINT_MAX - (job.count - 1 - index);
  const points = job.points.slice();
  points[index] = Math.min(high, Math.max(low, Math.round(note)));
  return { ...job, points };
}

/** The keys of each Group in use: one more Group than Split Points, from C−2 up to G8. */
export function splitGroupRanges(job: SplitJob): { low: number; high: number }[] {
  const edges = job.points.slice(0, job.count);
  return [...edges, NOTE_MAX + 1].map((next, i) => ({ low: i === 0 ? NOTE_MIN : edges[i - 1], high: next - 1 }));
}

/** A Group button: puts the Part in that Group alone, or with [SHIFT] adds or removes it. */
export function pressSplitGroup(job: SplitJob, part: number, group: number, shift: boolean): SplitJob {
  const current = job.groups[part];
  if (!current || group < 0 || group > job.count) return job;
  const groups = job.groups.slice();
  if (!shift) groups[part] = [group];
  else groups[part] = current.includes(group) ? current.filter((g) => g !== group) : [...current, group].sort((a, b) => a - b);
  return { ...job, groups };
}

/** × on a Part's row: cancels its Group assignment. */
export function clearSplitGroups(job: SplitJob, part: number): SplitJob {
  if (!job.groups[part]) return job;
  const groups = job.groups.slice();
  groups[part] = [];
  return { ...job, groups };
}

/** Done / [EXIT]: Parts in a Group get that key range as their Note Limit; other Parts stay as they were. */
export function applySplitJob(ranges: readonly PartRange[], job: SplitJob): PartRange[] {
  const keys = splitGroupRanges(job);
  return ranges.map((range, part) => {
    const inUse = (job.groups[part] ?? []).filter((g) => g < keys.length);
    if (inUse.length === 0) return range;
    return { ...range, low: keys[Math.min(...inUse)].low, high: keys[Math.max(...inUse)].high };
  });
}

/** The value one assignment gives at Super Knob position `knob` (straight line from `from` to `to`). */
export const morph = (a: KnobAssign, knob: number) => a.from + (a.to - a.from) * clamp01(knob);

/**
 * Knobs 1–4 (5–8): the keyboard's eight Assign knobs (MODX M Quick Guide, top panel 5-3; default
 * CC 17–24, Data List note *4). What each moves in a Performance is set per Performance; these are
 * the store's own settings, not Yamaha's. A level target scales the part (1 = as it was); a cutoff
 * target is added to the part's cutoff (0 = as it was), on AN-X parts only. A bright target
 * scales the low-pass of AWM2 parts (1 = open, as the sample was recorded; S2d).
 */
export const ASSIGN_KNOB_COUNT = 8;
export interface AssignKnob {
  /** Short name shown under the knob, or "—" when the knob moves nothing. */
  name: string;
  targets: KnobAssign[];
  /** Position the knob starts at; at this position the Performance sounds as written. */
  start: number;
  /** Super Knob Link with Value Left / Mid / Right (Operation Manual p. 86); missing = Link Off. */
  link?: SuperKnobRange;
}

const EMPTY_KNOB: AssignKnob = { name: "—", targets: [], start: 0.5 };

/**
 * The store's Knob 1–8 settings for a Performance: Knob 1 CUTOFF opens or closes every AN-X part
 * (±0.3), Knob 2 LAYER turns down every part but Part 1, Knob 3 BRIGHT closes a low-pass on every
 * AWM2 part (starts fully open, so the Performance sounds as written). Knobs 4–8 move nothing yet.
 */
export function assignKnobsOf(perf: Performance): AssignKnob[] {
  const out: AssignKnob[] = Array.from({ length: ASSIGN_KNOB_COUNT }, () => EMPTY_KNOB);
  const an = perf.parts.flatMap((p, i) => (p.engine === "AN-X" && i < MAX_PARTS ? [i] : []));
  if (an.length > 0) out[0] = { name: "CUTOFF", start: 0.5, targets: an.map((part) => ({ part, param: "cutoff", from: -0.3, to: 0.3 })) };
  const layers = perf.parts.flatMap((_, i) => (i > 0 && i < MAX_PARTS ? [i] : []));
  if (layers.length > 0) out[1] = { name: "LAYER", start: 1, targets: layers.map((part) => ({ part, param: "level", from: 0, to: 1 })) };
  const awm = perf.parts.flatMap((p, i) => (p.engine === "AWM2" && i < MAX_PARTS ? [i] : []));
  if (awm.length > 0) out[2] = { name: "BRIGHT", start: 1, targets: awm.map((part) => ({ part, param: "bright", from: 0, to: 1 })) };
  return out;
}

/**
 * The four knobs show Assign 1–4 or Assign 5–8. The keyboard's [ASSIGN] button "switches the knobs
 * to function as Assign 1–4 or as Assign 5–8" (MODX M Quick Guide p. 22, top panel 5-2). That each
 * press goes to the other set, and that 1–4 comes first, is the store's reading; the guide does not
 * print the order. Returns the first knob index shown: 0 (Knobs 1–4) or 4 (Knobs 5–8).
 */
export type AssignSet = 0 | 4;
export const pressAssign = (set: AssignSet): AssignSet => (set === 0 ? 4 : 0);

/** Knob positions a Performance starts with. */
export const assignStartsOf = (knobs: readonly AssignKnob[]) => knobs.map((k) => k.start);

/**
 * A part's level and cutoff after its fader, the Super Knob and Knobs 1–8. The Super Knob's level
 * assignment scales the fader; its cutoff assignment replaces the part's cutoff. Knobs 1–8 then
 * scale the level, move the cutoff and set `bright` (AWM2 parts only, 1 = open; see AssignKnob).
 */
export function partControls(
  perf: Performance,
  index: number,
  fader: number,
  knob: number,
  assigns: readonly AssignKnob[] = [],
  assignValues: readonly number[] = [],
): { level: number; cutoff?: number; bright?: number } {
  const part = perf.parts[index];
  let level = clamp01(fader);
  let cutoff = part.an?.cutoff;
  let bright = part.engine === "AWM2" ? 1 : undefined;
  for (const a of perf.knob) {
    if (a.part !== index) continue;
    if (a.param === "level") level *= clamp01(morph(a, knob));
    else if (a.param === "cutoff") cutoff = clamp01(morph(a, knob));
  }
  // Knob cutoff moves are added up first and clamped once, so the order of the knobs does not matter.
  assigns.forEach((k, n) => {
    const value = assignValues[n] ?? k.start;
    for (const a of k.targets) {
      if (a.part !== index) continue;
      if (a.param === "level") level *= clamp01(morph(a, value));
      else if (a.param === "bright") {
        if (bright !== undefined) bright *= clamp01(morph(a, value));
      } else if (cutoff !== undefined) cutoff = cutoff + morph(a, value);
    }
  });
  if (cutoff !== undefined) cutoff = clamp01(cutoff);
  return bright === undefined ? { level, cutoff } : { level, cutoff, bright };
}

/**
 * S8g2: the Super Knob turns Knobs 1–8 (Quick Guide p. 23: "multiple parameters (Assign 1–8)
 * assigned to knobs 1–4 (5–8)"; Operation Manual Ja pp. 85–86: Super Knob Link, Value Left / Mid /
 * Right, sources in docs/SIMULATOR.md). The store's own Super Knob settings of each Performance
 * move onto Knob 5 LEVEL (level targets) and Knob 6 SWEEP (AN-X cutoff targets), each with Super
 * Knob Link On, Value Left 0 and Value Right 1023, Mid Position Off. Knobs 1–3 keep Link Off. The
 * straight line between Left and Right is the store's reading (superknob.ts). A Super Knob cutoff
 * that set the cutoff becomes a move from the part's own cutoff, so the sound is the same.
 */
export const SUPER_LINK: SuperKnobRange = { link: true, left: 0, mid: 512, right: SUPER_KNOB_MAX };
/** Mid Position of the store's Performances: Off. */
export const SUPER_MID_POSITION = null;

/** A Super Knob position 0..1 as the 0..1 position of one linked knob. */
const linkedAt = (range: SuperKnobRange, superKnob: number, current: number, mid: MidPosition = SUPER_MID_POSITION) =>
  toUnit(knobValueAt(range, fromUnit(superKnob), mid, fromUnit(current)));

export function linkedKnobsOf(perf: Performance): AssignKnob[] {
  const out = assignKnobsOf(perf).slice();
  const level = perf.knob.filter((a) => a.param === "level" && a.part < MAX_PARTS);
  const sweep = perf.knob.flatMap((a) => {
    const base = perf.parts[a.part]?.an?.cutoff;
    return a.param === "cutoff" && a.part < MAX_PARTS && base !== undefined ? [{ ...a, from: a.from - base, to: a.to - base }] : [];
  });
  const knob = (name: string, targets: KnobAssign[]): AssignKnob => ({
    name,
    targets,
    link: SUPER_LINK,
    start: linkedAt(SUPER_LINK, perf.knobStart, 0),
  });
  if (level.length > 0) out[4] = knob("LEVEL", level);
  if (sweep.length > 0) out[5] = knob("SWEEP", sweep);
  return out;
}

/** Knob positions after the Super Knob moves to `superKnob` (0..1); knobs with Link Off stay where they are. */
export const knobsAtSuperKnob = (knobs: readonly AssignKnob[], superKnob: number, values: readonly number[], mid: MidPosition = SUPER_MID_POSITION) =>
  knobs.map((k, i) => (k.link?.link ? linkedAt(k.link, superKnob, values[i] ?? k.start, mid) : (values[i] ?? k.start)));

/**
 * S8g3: the Super Knob screen ([PERFORMANCE (HOME)] → Motion Control → Super Knob, MODX M
 * Operation Manual pp. 85–86): Super Knob Link On/Off and Value Left / Mid / Right (0–1023) for
 * each of Knobs 1–8, and one Mid Position (Off, 1–1022). That the eight knobs share one Mid
 * Position follows the manual's list (one "Super Knob Mid Position" item); per-knob Link and
 * values are the store's reading (see superknob.ts). A Performance starts with the settings of
 * linkedKnobsOf, so it sounds as before until the player edits them.
 */
export interface SuperKnobSettings {
  ranges: SuperKnobRange[];
  mid: MidPosition;
}
export type SuperKnobField = "left" | "mid" | "right";

/** Values a knob with Link Off shows on the screen (store's own choice: the full range). */
const UNLINKED: SuperKnobRange = { link: false, left: 0, mid: 512, right: KNOB_VALUE_MAX };

export const superKnobSettingsOf = (knobs: readonly AssignKnob[]): SuperKnobSettings => ({
  ranges: knobs.map((k) => ({ ...(k.link ?? UNLINKED) })),
  mid: SUPER_MID_POSITION,
});

/** The knobs with the screen's Link and values put on them. */
export const withSuperKnobSettings = (knobs: readonly AssignKnob[], s: SuperKnobSettings): AssignKnob[] =>
  knobs.map((k, i) => ({ ...k, link: s.ranges[i] ?? UNLINKED }));

const clampValue = (v: number) => Math.min(KNOB_VALUE_MAX, Math.max(0, Math.round(Number.isFinite(v) ? v : 0)));

export function toggleSuperKnobLink(s: SuperKnobSettings, knob: number): SuperKnobSettings {
  if (knob < 0 || knob >= s.ranges.length) return s;
  return { ...s, ranges: s.ranges.map((r, i) => (i === knob ? { ...r, link: !r.link } : r)) };
}

export function setSuperKnobValue(s: SuperKnobSettings, knob: number, field: SuperKnobField, value: number): SuperKnobSettings {
  if (knob < 0 || knob >= s.ranges.length) return s;
  return { ...s, ranges: s.ranges.map((r, i) => (i === knob ? { ...r, [field]: clampValue(value) } : r)) };
}

export const stepSuperKnobValue = (s: SuperKnobSettings, knob: number, field: SuperKnobField, step: number) =>
  setSuperKnobValue(s, knob, field, (s.ranges[knob]?.[field] ?? 0) + step);

export const setMidPosition = (s: SuperKnobSettings, mid: MidPosition): SuperKnobSettings => ({ ...s, mid: clampMidPosition(mid) });

/** DEC below 1 gives Off; INC from Off gives 1 (Off sits below 1 in the printed range "Off, 1–1022"). */
export function stepMidPosition(s: SuperKnobSettings, step: number): SuperKnobSettings {
  if (s.mid === null) return step > 0 ? setMidPosition(s, MID_POSITION_MIN) : s;
  const next = s.mid + step;
  return setMidPosition(s, next < MID_POSITION_MIN ? null : Math.min(MID_POSITION_MAX, next));
}

/** The DATA knob (0..1) as a Mid Position: the far left is Off, then 1–1022. */
export const midPositionFromKnob = (unit: number): MidPosition =>
  unit <= 0 ? null : Math.max(MID_POSITION_MIN, Math.min(MID_POSITION_MAX, Math.round(unit * MID_POSITION_MAX)));
export const midPositionToKnob = (mid: MidPosition) => (mid === null ? 0 : mid / MID_POSITION_MAX);

/** A part's level and cutoff when the Super Knob works only through the linked knobs of `linkedKnobsOf`. */
export const linkedControls = (perf: Performance, index: number, fader: number, knobs: readonly AssignKnob[], values: readonly number[]) =>
  partControls({ ...perf, knob: [] }, index, fader, 0, knobs, values);

/** 0..1 knob position as the 0–1023 value the keyboard shows (Operation Manual p. 86). */
export const knobDisplay = (unit: number) => fromUnit(unit);

/** Default scenes: Scene 1 is the Performance as written; the others are filled from the knob positions. */
export function scenesOf(perf: Performance): Scene[] {
  const base: Scene = { levels: perf.parts.map((p) => p.level), mutes: perf.parts.map(() => false), knob: perf.knobStart };
  const out: Scene[] = [];
  for (let i = 0; i < SCENE_COUNT; i++) out.push(perf.scenes?.[i] ?? { ...base, knob: i === 0 ? perf.knobStart : i / (SCENE_COUNT - 1) });
  return out;
}

/** Stores the current faders, mutes and knob (and, when given, the Super Knob Links) into one scene slot. */
export function storeScene(
  scenes: readonly Scene[],
  slot: number,
  levels: readonly number[],
  mutes: readonly boolean[],
  knob: number,
  links?: readonly boolean[],
  mix?: readonly PartMix[],
  kbd?: readonly boolean[],
): Scene[] {
  const next = scenes.slice();
  const memory = scenes[slot]?.memory;
  next[slot] = {
    levels: levels.slice(),
    mutes: mutes.slice(),
    knob: clamp01(knob),
    ...(links ? { links: links.slice() } : {}),
    ...(mix ? { mix: mix.map((m) => ({ ...m })) } : {}),
    ...(kbd ? { kbd: kbd.slice() } : {}),
    ...(memory ? { memory: { ...memory } } : {}),
  };
  return next;
}

/** The Super Knob Link On/Off of Knobs 1–8 now, as a scene keeps them (S8g4). */
export const superKnobLinksOf = (s: SuperKnobSettings): boolean[] => s.ranges.map((r) => r.link);

/** The Super Knob screen settings after a scene recall: a scene that kept Links puts them back; values and Mid Position stay. */
export function withSceneLinks(s: SuperKnobSettings, scene: Scene): SuperKnobSettings {
  const links = sceneRecall(scene).links;
  if (!links) return s;
  return { ...s, ranges: s.ranges.map((r, i) => ({ ...r, link: links[i] ?? r.link })) };
}

/**
 * One press of a SCENE button. On the keyboard, SCENE recalls and [SHIFT] + SCENE stores
 * ("SCENE buttons (STORE)", MODX M Quick Guide, top panel 5-15). Returns the scenes after the
 * press and the scene to recall (null when it stored).
 */
export function pressScene(
  scenes: readonly Scene[],
  slot: number,
  shift: boolean,
  now: {
    levels: readonly number[];
    mutes: readonly boolean[];
    knob: number;
    links?: readonly boolean[];
    mix?: readonly PartMix[];
    kbd?: readonly boolean[];
  },
): { scenes: Scene[]; recall: Scene | null } {
  if (shift) return { scenes: storeScene(scenes, slot, now.levels, now.mutes, now.knob, now.links, now.mix, now.kbd), recall: null };
  return { scenes: scenes.slice(), recall: scenes[slot] ?? null };
}

/** Super Knob values the KNOB POSITION buttons start with (store's own choice; Yamaha's defaults are not printed). */
export const KNOB_POSITION_DEFAULTS: readonly number[] = KNOB_POSITIONS.map((k) => k.value);

/**
 * One press of a KNOB POSITION button ([LEFT] [MID] [RIGHT]). On the keyboard the button recalls
 * a stored Super Knob setting and [SHIFT] + the button saves the current value to it (MODX M
 * Quick Guide, p. 23, top panel 5-6). Returns the stored values after the press and the knob
 * value to recall (null when it saved).
 */
export function pressKnobPosition(
  positions: readonly number[],
  slot: number,
  shift: boolean,
  knob: number,
): { positions: number[]; recall: number | null } {
  const next = positions.slice();
  if (slot < 0 || slot >= KNOB_POSITIONS.length) return { positions: next, recall: null };
  if (shift) {
    next[slot] = clamp01(knob);
    return { positions: next, recall: null };
  }
  return { positions: next, recall: next[slot] ?? KNOB_POSITIONS[slot].value };
}

/**
 * One press of [PART SELECT]. The guide prints it as "[PART SELECT] (MUTE)": with [SHIFT] it
 * turns the selected Part's MUTE on or off (Quick Guide, p. 25, top panel 5-12). What the button
 * does without [SHIFT] is not used here, so a plain press changes nothing.
 */
export function pressPartSelect(mutes: readonly boolean[], selected: number, shift: boolean): boolean[] {
  const next = mutes.slice();
  if (shift && selected >= 0 && selected < next.length) next[selected] = !next[selected];
  return next;
}

/** What one press of PART [1]–[8] does on the page. */
export type PartButtonPress = {
  /** Part to select, or null to leave the selection. */
  select: number | null;
  /** True: open (or stay on) the EDIT › Operator screen of the selected FM-X Part. */
  openOperator: boolean;
  /** Operator to move to (0–7), or null to keep the current one. */
  operator: number | null;
  /** True when the press used [SHIFT], so the page lets [SHIFT] go. */
  usedShift: boolean;
};

/**
 * PART [1]–[8]. Without [SHIFT] it selects the Part (Quick Guide p. 25). With [SHIFT] on an FM-X
 * Part it selects Operator 1–8 (Operation Manual Ja B0 p. 425: "[SHIFT] + PART [1] ～ [8] …
 * オペレーター1～ 8 … を選ぶ"; selects, never mutes). The keyboard's screen after the shortcut is
 * not printed, so the page shows its own EDIT › Operator screen (PM decision 2026-12-08). An
 * Operator the store's algorithm does not use opens the screen but keeps the current Operator.
 * Elements and Oscillators are not on the page, so on AWM2 and AN-X Parts, and while Split Job or
 * Part - Note is open (`editing`), the press works as before: it selects the Part.
 */
export function pressPartButton(
  button: number,
  o: { shift: boolean; partCount: number; selectedEngine: Engine | undefined; usedOperators: readonly boolean[]; editing: boolean },
): PartButtonPress {
  if (o.shift && o.selectedEngine === "FM-X" && !o.editing && button >= 0 && button < 8) {
    return { select: null, openOperator: true, operator: o.usedOperators[button] ? button : null, usedShift: true };
  }
  const ok = button >= 0 && button < o.partCount;
  return { select: ok ? button : null, openOperator: false, operator: null, usedShift: false };
}

/**
 * Control Change numbers a MODX M uses unless the player changed them (MODX M Data List: MIDI
 * Parameter Change Table, SYSTEM, defaults 5F and 5C; MIDI Data Format note *4 for the knobs).
 * The keyboard lets the player change them, so LEARN stays. No number is printed for the Control
 * sliders as far as read. Sources in docs/SIMULATOR.md, S8c.
 */
export const MODX_DEFAULT_CC = {
  superKnob: 95,
  scene: 92,
  assignKnobs: [17, 18, 19, 20, 21, 22, 23, 24],
} as const;

/**
 * The Scene a Scene CC value selects: 0–15 is Scene 1, 16–31 Scene 2 … 112–127 Scene 8
 * (MODX M Operation Manual, Scene CC). Returns 0…7.
 */
export function sceneFromCc(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(SCENE_COUNT - 1, Math.max(0, Math.floor(value / 16)));
}

/** Name of a note for the display, e.g. 60 → "C3" (Yamaha numbering: middle C is C3). */
export function noteName(note: number): string {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return `${names[((note % 12) + 12) % 12]}${Math.floor(note / 12) - 2}`;
}

const AN = {
  pad: { saw: 0.5, pulse: 0.6, sub: 0.3, cutoff: 0.45, res: 0.3, env: 0.3, attack: 0.6, release: 0.7 },
  brass: { saw: 0.9, pulse: 0.2, sub: 0.3, cutoff: 0.35, res: 0.2, env: 0.7, attack: 0.15, release: 0.25 },
  bass: { saw: 0.6, pulse: 0.35, sub: 1, cutoff: 0.25, res: 0.35, env: 0.55, attack: 0, release: 0.1 },
  lead: { saw: 0.2, pulse: 0.9, sub: 0.3, cutoff: 0.6, res: 0.3, env: 0.35, attack: 0.05, release: 0.25 },
  sweep: { saw: 0.8, pulse: 0.3, sub: 0.2, cutoff: 0.15, res: 0.6, env: 0.9, attack: 0.55, release: 0.6 },
  strings: { saw: 0.85, pulse: 0, sub: 0.15, cutoff: 0.55, res: 0.1, env: 0.2, attack: 0.45, release: 0.5 },
} satisfies Record<string, AnSettings>;

const ALL = { low: 0, high: 127 };

/** The store's own Performances for the simulator (not Yamaha presets). */
export const PERFORMANCES: Performance[] = [
  {
    name: "MCKY Stage Piano",
    parts: [
      { name: "Grand", engine: "AWM2", gm: "acoustic_grand_piano", ...ALL, level: 0.85 },
      { name: "Warm Pad", engine: "AN-X", an: AN.pad, ...ALL, level: 0.35 },
    ],
    knob: [{ part: 1, param: "level", from: 0, to: 1 }],
    knobStart: 0.3,
  },
  {
    name: "MCKY EP & Strings",
    parts: [
      { name: "Tine EP", engine: "AWM2", gm: "electric_piano_1", ...ALL, level: 0.8 },
      { name: "Strings", engine: "AN-X", an: AN.strings, ...ALL, level: 0.5 },
      { name: "FM Tine", engine: "FM-X", fm: FM_PATCHES.tine, ...ALL, velLow: 80, velHigh: 127, level: 0.45 },
    ],
    knob: [
      { part: 1, param: "level", from: 0.1, to: 1 },
      { part: 2, param: "level", from: 1, to: 0.3 },
      { part: 1, param: "cutoff", from: 0.35, to: 0.75 },
    ],
    knobStart: 0.4,
  },
  {
    name: "MCKY Split Bass/Piano",
    parts: [
      { name: "Fingered Bass", engine: "AWM2", gm: "electric_bass_finger", low: 0, high: 53, level: 0.85, shift: -12 },
      { name: "Grand", engine: "AWM2", gm: "acoustic_grand_piano", low: 54, high: 127, level: 0.8 },
    ],
    knob: [{ part: 0, param: "level", from: 0.6, to: 1 }],
    knobStart: 0.8,
  },
  {
    name: "MCKY Brass Section",
    parts: [
      { name: "Brass", engine: "AWM2", gm: "brass_section", ...ALL, level: 0.75 },
      { name: "Synth Brass", engine: "AN-X", an: AN.brass, ...ALL, level: 0.5 },
    ],
    knob: [{ part: 1, param: "cutoff", from: 0.2, to: 0.7 }],
    knobStart: 0.4,
  },
  {
    name: "MCKY Organ Gospel",
    parts: [
      { name: "Organ", engine: "AWM2", gm: "drawbar_organ", ...ALL, level: 0.8 },
      { name: "Organ Low", engine: "AWM2", gm: "rock_organ", low: 0, high: 59, level: 0.5 },
    ],
    knob: [{ part: 1, param: "level", from: 0, to: 1 }],
    knobStart: 0.5,
  },
  {
    name: "MCKY Sweep Pad",
    parts: [
      { name: "Sweep", engine: "AN-X", an: AN.sweep, ...ALL, level: 0.7 },
      { name: "Choir", engine: "AWM2", gm: "choir_aahs", ...ALL, level: 0.4 },
      { name: "FM Bell", engine: "FM-X", fm: FM_PATCHES.bell, low: 60, high: 127, level: 0.35 },
    ],
    knob: [
      { part: 0, param: "cutoff", from: 0.1, to: 0.8 },
      { part: 1, param: "level", from: 0, to: 1 },
      { part: 2, param: "level", from: 0.2, to: 1 },
    ],
    knobStart: 0.2,
  },
  {
    name: "MCKY Bass & Lead",
    parts: [
      { name: "AN Bass", engine: "AN-X", an: AN.bass, low: 0, high: 59, level: 0.85, shift: -12 },
      { name: "AN Lead", engine: "AN-X", an: AN.lead, low: 60, high: 127, level: 0.7 },
    ],
    knob: [
      { part: 0, param: "cutoff", from: 0.15, to: 0.6 },
      { part: 1, param: "cutoff", from: 0.4, to: 0.9 },
    ],
    knobStart: 0.4,
  },
  {
    name: "MCKY Strings Layer",
    parts: [
      { name: "Strings", engine: "AWM2", gm: "string_ensemble_1", ...ALL, level: 0.8 },
      { name: "Pizz", engine: "AWM2", gm: "pizzicato_strings", ...ALL, velLow: 90, velHigh: 127, level: 0.4 },
      { name: "AN Strings", engine: "AN-X", an: AN.strings, ...ALL, level: 0.3 },
    ],
    knob: [
      { part: 1, param: "level", from: 1, to: 0 },
      { part: 2, param: "level", from: 0, to: 1 },
    ],
    knobStart: 0.5,
  },
];
