/**
 * MODX M Super Knob → Assignable Knobs 1–8 (SIMULATOR.md S8g). Used by the MODX M page through linkedKnobsOf in modx.ts (S8g2).
 *
 * Facts from Yamaha's MODX M Operation Manual, Japanese edition B0, pp. 85–86
 * ([PERFORMANCE (HOME)] → Motion Control → Super Knob), sources in docs/SIMULATOR.md:
 * - Super Knob Value 0–1023; Mid Position Off or 1–1022.
 * - Assignable Knob 1–8 Value 0–1023 (the current knob values).
 * - Value Left = the knob's value at Super Knob 0, Value Right = at 1023, Value Mid = at the
 *   Mid Position; Value Mid is disabled when Mid Position is Off.
 * - Super Knob Link Off: the knob is not affected when the Super Knob value changes.
 *
 * Store's reading (not printed by Yamaha): the knob value moves in a straight line between the
 * points (Left → Mid → Right, or Left → Right when Mid Position is Off), rounded to a whole value,
 * and each knob has its own Link, Left, Mid and Right.
 */

export const SUPER_KNOB_MAX = 1023;
export const KNOB_VALUE_MAX = 1023;
export const MID_POSITION_MIN = 1;
export const MID_POSITION_MAX = 1022;

export interface SuperKnobRange {
  /** Super Knob Link: Off leaves the knob where it is. */
  link: boolean;
  /** Value Left / Mid / Right, 0–1023. */
  left: number;
  mid: number;
  right: number;
}

/** Mid Position: null = Off, otherwise 1–1022. */
export type MidPosition = number | null;

const clampInt = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));

/** Mid Position kept inside Yamaha's printed range (Off stays Off). */
export const clampMidPosition = (mid: MidPosition): MidPosition =>
  mid === null ? null : clampInt(mid, MID_POSITION_MIN, MID_POSITION_MAX);

const line = (from: number, to: number, t: number) => from + (to - from) * t;

/**
 * The value one Assignable Knob takes when the Super Knob is at `superValue` (0–1023).
 * With Link Off it returns `current` (the knob's own value) unchanged.
 */
export function knobValueAt(range: SuperKnobRange, superValue: number, midPosition: MidPosition, current: number): number {
  if (!range.link) return clampInt(current, 0, KNOB_VALUE_MAX);
  const s = clampInt(superValue, 0, SUPER_KNOB_MAX);
  const left = clampInt(range.left, 0, KNOB_VALUE_MAX);
  const right = clampInt(range.right, 0, KNOB_VALUE_MAX);
  const mid = clampMidPosition(midPosition);
  if (mid === null) return Math.round(line(left, right, s / SUPER_KNOB_MAX));
  const m = clampInt(range.mid, 0, KNOB_VALUE_MAX);
  if (s <= mid) return Math.round(line(left, m, s / mid));
  return Math.round(line(m, right, (s - mid) / (SUPER_KNOB_MAX - mid)));
}

/** All eight knobs at once; `current` holds the knobs' own values for the ones with Link Off. */
export function knobValuesAt(
  ranges: readonly SuperKnobRange[],
  superValue: number,
  midPosition: MidPosition,
  current: readonly number[],
): number[] {
  return ranges.map((r, i) => knobValueAt(r, superValue, midPosition, current[i] ?? 0));
}

/**
 * Yamaha's note (p. 86): when the values rise from Value Left to Value Right, Knobs 1–8 turn the
 * same way as the Super Knob. True when this knob turns the same way (or does not move).
 */
export const turnsWithSuperKnob = (range: SuperKnobRange) => range.right >= range.left;

/** 0–1023 knob value as the 0..1 position the simulator's knobs use, and back. */
export const toUnit = (value: number) => clampInt(value, 0, KNOB_VALUE_MAX) / KNOB_VALUE_MAX;
export const fromUnit = (unit: number) => clampInt(unit * KNOB_VALUE_MAX, 0, KNOB_VALUE_MAX);
