"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { sampleInstrumentsOf, wantsSaveData } from "@/lib/sim/prefetch";
import { prefetchSampleFiles } from "./samplePart";
import { packsHref } from "@/components/studio/packsLink";
import { OctaveSwitch, RackKeys } from "../RackKeys";
import {
  applySplitJob,
  ASSIGN_KNOB_COUNT,
  type AssignSet,
  pressAssign,
  assignStartsOf,
  clearSplitGroups,
  KNOB_POSITION_DEFAULTS,
  KNOB_POSITIONS,
  MAX_PARTS,
  midiVelocity,
  MODX_DEFAULT_CC,
  newSplitJob,
  noteName,
  PERFORMANCES,
  knobDisplay,
  knobsAtSuperKnob,
  midPositionFromKnob,
  midPositionToKnob,
  setMidPosition,
  setSuperKnobValue,
  stepMidPosition,
  stepSuperKnobValue,
  superKnobSettingsOf,
  toggleSuperKnobLink,
  withSuperKnobSettings,
  type SuperKnobField,
  type SuperKnobSettings,
  linkedControls,
  linkedKnobsOf,
  partsForNote,
  pressKnobPosition,
  pressPartButton,
  pressPartSelect,
  pressScene,
  filterWithOffsets,
  MIX_START,
  MIX_TABS,
  mixHasFilter,
  mixAudio,
  mixesOf,
  offsetText,
  kbdCtrlOf,
  toggleKbdCtrl,
  mixFromKnob,
  mixToKnob,
  panText,
  setMixField,
  stepMixField,
  type MixField,
  type PartMix,
  sceneMemoryOf,
  sceneRecall,
  setSceneMemory,
  MEMORY_SWITCHES,
  superKnobLinksOf,
  withSceneLinks,
  pressSplitGroup,
  rangeFromKnob,
  rangesOf,
  rangeToKnob,
  sceneFromCc,
  scenesOf,
  SCREEN_VELOCITY,
  setRangeField,
  setSplitCount,
  setSplitPoint,
  SPLIT_GROUPS,
  SPLIT_POINT_COUNTS,
  SPLIT_POINT_MAX,
  SPLIT_POINT_MIN,
  splitGroupRanges,
  stepRangeField,
  VEL_MAX,
  VEL_MIN,
  withRanges,
  type PartRange,
  type RangeField,
  type Scene,
  type SplitJob,
} from "@/lib/sim/modx";
import { bendCents, emptyLearn, handleCc, hasReadyMap, toggleLearn, toggleReadyMap, type LearnState } from "@/lib/sim/midi";
import { canRetryLoad } from "@/lib/sim/sampler";
import { loadingText } from "@/lib/sim/progress";
import { setDisplayName, type OpenedSet } from "@/lib/sim/userset";
import {
  ALGORITHMS,
  FEEDBACK_MAX,
  type FmSettings,
  fmSettingsOf,
  OP_LEVEL_MAX,
  opLevelsOf,
  setFmSetting,
  setOpLevel,
  stepFmSetting,
  stepOpLevel,
  usedOperators,
} from "@/lib/sim/fmx";
import { SimEngine } from "./engine";
import { UserSetLoader } from "./UserSetLoader";
import { useMidiIn } from "./useMidiIn";
import { HowToPlay } from "./HowToPlay";
import { MODX_HOW_TO } from "./howto";
import { connectLabel, MODX_LABELS } from "./a11y";
import { SimFader, SimKnob } from "./SimControls";

/** Page controls a keyboard control can move: the Super Knob, the SCENE buttons, Knobs 1–8 and part faders 1–8. */
type LearnTarget = "super" | "scene" | `part${number}` | `knob${number}`;

/** The numbers printed in Yamaha's documents for the controls this page has (docs/SIMULATOR.md, S8c). */
const READY_MAP: Partial<Record<LearnTarget, number>> = {
  super: MODX_DEFAULT_CC.superKnob,
  scene: MODX_DEFAULT_CC.scene,
  ...Object.fromEntries(MODX_DEFAULT_CC.assignKnobs.map((cc, i) => [`knob${i + 1}`, cc])),
};

/** The two views for setting Part limits; the names are the keyboard's (Operation Manual pp. 19, 80, 83). */
const RANGE_VIEWS = {
  note: { label: "Part - Note", limit: "Note Limit", fields: ["low", "high"] },
  velocity: { label: "Velocity - Note", limit: "Velocity Limit", fields: ["velLow", "velHigh"] },
} as const satisfies Record<string, { label: string; limit: string; fields: readonly [RangeField, RangeField] }>;
type RangeView = keyof typeof RANGE_VIEWS;

const rangeText = (field: RangeField, value: number) => (field === "low" || field === "high" ? noteName(value) : String(value));

/** Split Point as a 0..1 position for the DATA knob, and back (C#−2 to G8). */
const pointToKnob = (note: number) => (note - SPLIT_POINT_MIN) / (SPLIT_POINT_MAX - SPLIT_POINT_MIN);
const pointFromKnob = (k: number) => Math.round(SPLIT_POINT_MIN + k * (SPLIT_POINT_MAX - SPLIT_POINT_MIN));

const MIDI_TEXT = {
  off: "ต่อคีย์บอร์ด USB",
  unsupported: "เบราว์เซอร์นี้ไม่มี Web MIDI (ใช้ Chrome หรือ Edge)",
  denied: "ไม่ได้รับอนุญาตให้ใช้ MIDI",
  waiting: "รอคีย์บอร์ด… เสียบสาย USB",
  on: "ต่อแล้ว",
} as const;

/**
 * MODX M-style page of the rack: a Performance of up to eight parts (layer / split), eight part
 * faders, a Super Knob with LEFT / MID / RIGHT, eight Scenes, and play from the screen keys, the
 * computer keyboard or a USB keyboard. An emulation with the store's own sounds; see docs/SIMULATOR.md.
 */
/** S8j2a / S8j2d: Mixing field names as the keyboard prints them, and how each value is shown. */
const MIX_NAMES: Record<MixField, string> = { pan: "Pan", rev: "Rev Send", cutoff: "Cutoff", res: "Res" };
const mixText = (field: MixField, v: number) => (field === "pan" ? panText(v) : field === "rev" ? `${v}` : offsetText(v));

export function ModxPage({ active }: { active: boolean }) {
  const [perfIndex, setPerfIndex] = useState(0);
  const perf = PERFORMANCES[perfIndex];
  const [levels, setLevels] = useState<number[]>(() => perf.parts.map((p) => p.level));
  const [mutes, setMutes] = useState<boolean[]>(() => perf.parts.map(() => false));
  const [knob, setKnob] = useState(perf.knobStart);
  // Knobs 1–8 (Assign knobs): what each moves and where each is now. The Super Knob turns the
  // knobs with Super Knob Link On (S8g2, linkedKnobsOf); it reaches the sound only through them.
  // The Super Knob screen (S8g3) can change each knob's Link and Value Left / Mid / Right.
  const [sk, setSk] = useState<SuperKnobSettings>(() => superKnobSettingsOf(linkedKnobsOf(perf)));
  const [skView, setSkView] = useState(false);
  // S8j: the Scene screen ([PERFORMANCE (HOME)] → Scene, Operation Manual Ja p. 98) with the Memory Switches.
  const [sceneView, setSceneView] = useState(false);
  // S8j2a/S8j2b: the Mixing screen ([PERFORMANCE (HOME)] → Mixing, Operation Manual Ja B0 p. 18),
  // Pan and Rev Send of each Part (names and ranges pp. 94 and 100).
  const [mixes, setMixes] = useState<PartMix[]>(() => mixesOf(perf));
  const [mixView, setMixView] = useState(false);
  const [mixField, setMixFieldName] = useState<MixField>("pan");
  const [mixTab, setMixTab] = useState<1 | 2>(1);
  // S8j2c: Part Keyboard Control Switch per Part (Scene › Kbd Ctrl, Operation Manual Ja B0 p. 102),
  // shown as a column on the Mixing screen (store's placement). All On at the start.
  const [kbd, setKbd] = useState<boolean[]>(() => kbdCtrlOf(perf));
  // S3c step 1: FM-X Part → [EDIT] → Operator 1–8 → Level (Operation Manual Ja B0 pp. 20–21, 307–308).
  // Edited levels per Part (null = the store's patch as it is); lost when the Performance changes.
  const [opLevels, setOpLevels] = useState<(number[] | null)[]>(() => perf.parts.map(() => null));
  const [opView, setOpView] = useState(false);
  const [opFocus, setOpFocus] = useState(0);
  // S3c3: FM-X Settings (Part Common → [EDIT] → General/Pitch → FM-X Settings, Operation Manual Ja B0 p. 288):
  // Feedback 0–7 as printed; Algorithm is the store's own six (not Yamaha's 88). null = the store's patch.
  const [fmSets, setFmSets] = useState<(FmSettings | null)[]>(() => perf.parts.map(() => null));
  const [fmView, setFmView] = useState(false);
  const [fmField, setFmField] = useState<keyof FmSettings>("algorithm");
  const [skFocus, setSkFocus] = useState<{ knob: number; field: SuperKnobField | "pos" }>({ knob: 4, field: "left" });
  const assigns = withSuperKnobSettings(linkedKnobsOf(perf), sk);
  const [assignValues, setAssignValues] = useState<number[]>(() => assignStartsOf(linkedKnobsOf(perf)));
  const setSuperKnob = (v: number) => {
    setKnob(v);
    setAssignValues((a) => knobsAtSuperKnob(assigns, v, a, sk.mid));
  };
  // After an edit on the Super Knob screen the linked knobs move to where the new setting puts
  // them at the current Super Knob value (store's reading; the manual does not say when they move).
  const editSk = (f: (s: SuperKnobSettings) => SuperKnobSettings) => {
    const next = f(sk);
    setSk(next);
    setAssignValues((a) => knobsAtSuperKnob(withSuperKnobSettings(linkedKnobsOf(perf), next), knob, a, next.mid));
  };
  const skValue = skFocus.field === "pos" ? sk.mid : (sk.ranges[skFocus.knob]?.[skFocus.field] ?? 0);
  const skStep = (step: number) =>
    editSk((s) => (skFocus.field === "pos" ? stepMidPosition(s, step) : stepSuperKnobValue(s, skFocus.knob, skFocus.field, step)));
  const [knobBank, setKnobBank] = useState<AssignSet>(0);
  const [knobFocus, setKnobFocus] = useState(0);
  const [knobPositions, setKnobPositions] = useState<number[]>(() => KNOB_POSITION_DEFAULTS.slice());
  const [scenes, setScenes] = useState<Scene[]>(() => scenesOf(perf));
  const [scene, setScene] = useState(0);
  const [shift, setShift] = useState(false);
  const [selected, setSelected] = useState(0);
  const [octave, setOctave] = useState(0);
  const [held, setHeld] = useState<ReadonlySet<number>>(new Set());
  const [loading, setLoading] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  // S16: sounds ready out of sounds loading, shown as "LOADING 1/3".
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  // A2c: a set the visitor recorded with /sampler, playing on one AWM2 part of this Performance (dropped when the sounds reload).
  const [userSet, setUserSet] = useState<{ part: number; name: string } | null>(null);
  // Part limits the player set, and the view for setting them ([SHIFT] + [SPLIT], Operation Manual p. 19).
  const [ranges, setRanges] = useState<PartRange[]>(() => rangesOf(perf));
  const [rangeView, setRangeView] = useState<RangeView | null>(null);
  const [rangeField, setRangeFieldName] = useState<RangeField>("low");
  const [keyEntry, setKeyEntry] = useState(false);
  // The Split Job screen ([SPLIT], Operation Manual pp. 19, 389); nothing changes until Done or [EXIT].
  const [splitJob, setSplitJob] = useState<SplitJob | null>(null);
  const [splitIndex, setSplitIndex] = useState(0);
  const shown = withRanges(perf, ranges);
  // S8j2d: Mixing 2 Cutoff / Res only on Parts the page has a filter for.
  const mixEditable = mixTab === 1 || mixHasFilter(perf.parts[selected]?.engine ?? "FM-X");
  // While keyboard entry is on, a key sets the value under the cursor instead of playing.
  const keyTarget = rangeView === "note" && keyEntry ? { part: selected, field: rangeField } : null;
  const splitKeyTarget = splitJob && keyEntry ? splitIndex : null;

  const [learn, setLearnView] = useState<LearnState<LearnTarget>>(() => emptyLearn());
  const learnRef = useRef(learn);
  const setLearn = (next: LearnState<LearnTarget>) => {
    learnRef.current = next;
    setLearnView(next);
  };

  const engine = useRef<SimEngine | null>(null);
  const loadedFor = useRef(-1);
  const sustain = useRef({ down: false, notes: new Set<number>() });
  const live = useRef({ perf: shown, mutes, kbd, levels, knob, keyTarget, splitKeyTarget });
  useEffect(() => {
    live.current = { perf: shown, mutes, kbd, levels, knob, keyTarget, splitKeyTarget };
  });

  const ensure = useCallback(() => {
    if (!engine.current) engine.current = new SimEngine();
    const e = engine.current;
    e.resume();
    if (loadedFor.current !== perfIndex) {
      loadedFor.current = perfIndex;
      setLoading("loading");
      setProgress([0, 0]);
      const onProgress = (done: number, total: number) => {
        if (loadedFor.current === perfIndex) setProgress([done, total]);
      };
      void e.load(PERFORMANCES[perfIndex], undefined, false, "own", onProgress).then((ok) => {
        if (loadedFor.current === perfIndex) setLoading(ok ? "ready" : "failed");
      });
    }
    return e;
  }, [perfIndex]);

  // S2f: after SAMPLE ERROR, load the same Performance's sounds again without reloading the page.
  const retryLoad = () => {
    loadedFor.current = -1;
    setUserSet(null);
    ensure();
  };

  // Faders, mutes and the Super Knob drive the part channels.
  useEffect(() => {
    const e = engine.current;
    if (!e || loadedFor.current !== perfIndex) return;
    perf.parts.forEach((_, i) => {
      const c = linkedControls(perf, i, levels[i] ?? 0, assigns, assignValues);
      e.setLevel(i, mutes[i] ? 0 : c.level);
      // S8j2d: Mixing 2 Cutoff / Res offsets on the Part's own filter (0 = as before).
      const f = filterWithOffsets(perf.parts[i], c, mixes[i] ?? MIX_START);
      if (f.cutoff !== undefined) e.setCutoff(i, f.cutoff, f.res);
      if (f.bright !== undefined) e.setBright(i, f.bright, f.q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- assigns is rebuilt from perf and sk
  }, [perf, perfIndex, levels, mutes, knob, assignValues, sk, mixes, loading]);

  // S8j2a: Pan and Rev Send reach the part channels (again after each load). Parts at C / 0 add nothing.
  useEffect(() => {
    const e = engine.current;
    if (!e || loadedFor.current !== perfIndex) return;
    mixes.forEach((m, i) => {
      const a = mixAudio(m);
      e.setMix(i, a.pan, a.send);
    });
  }, [mixes, perfIndex, loading]);

  // S3c: edited Operator Levels reach the FM-X parts (again after each load, so a retry keeps them).
  useEffect(() => {
    const e = engine.current;
    if (!e || loadedFor.current !== perfIndex) return;
    opLevels.forEach((l, i) => {
      if (l) e.setFmLevels(i, l);
    });
  }, [opLevels, perfIndex, loading]);
  // S3c3: same for edited FM-X Settings.
  useEffect(() => {
    const e = engine.current;
    if (!e || loadedFor.current !== perfIndex) return;
    fmSets.forEach((s, i) => {
      if (s) e.setFmSettings(i, s);
    });
  }, [fmSets, perfIndex, loading]);

  const choosePerformance = (i: number) => {
    const p = PERFORMANCES[(i + PERFORMANCES.length) % PERFORMANCES.length];
    engine.current?.allOff();
    setHeld(new Set());
    setPerfIndex(PERFORMANCES.indexOf(p));
    setLevels(p.parts.map((x) => x.level));
    setMutes(p.parts.map(() => false));
    setKnob(p.knobStart);
    setAssignValues(assignStartsOf(linkedKnobsOf(p)));
    setSk(superKnobSettingsOf(linkedKnobsOf(p)));
    setSkView(false);
    setSceneView(false);
    setMixes(mixesOf(p));
    setKbd(kbdCtrlOf(p));
    setMixView(false);
    setOpLevels(p.parts.map(() => null));
    setOpView(false);
    setFmSets(p.parts.map(() => null));
    setFmView(false);
    setFmField("algorithm");
    setOpFocus(0);
    setKnobPositions(KNOB_POSITION_DEFAULTS.slice());
    setScenes(scenesOf(p));
    setScene(0);
    setSelected(0);
    setRanges(rangesOf(p));
    setRangeFieldName(rangeView === "velocity" ? "velLow" : "low");
    setSplitJob(null);
    setUserSet(null);
    if (engine.current) loadedFor.current = -1;
  };

  const openUserSet = async (set: OpenedSet) => {
    const part = selected;
    await ensure().useSet(part, set);
    setUserSet({ part, name: set.manifest.name });
  };
  const resetUserSet = () => {
    if (userSet) void engine.current?.useSet(userSet.part, null).catch(() => {});
    setUserSet(null);
  };

  // S14c: opening the Super Knob screen removes the button that opened it, so keyboard focus fell back
  // to the top of the page. Move focus to Knob 1's Link on open, and back to the open button on EXIT
  // (only when focus was lost with the screen, so a Performance change from elsewhere does not move it).
  const skOpenRef = useRef<HTMLButtonElement>(null);
  const skFirstRef = useRef<HTMLButtonElement>(null);
  const skWasOpen = useRef(false);
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (skView && !skWasOpen.current) skFirstRef.current?.focus();
    else if (!skView && skWasOpen.current && lost) skOpenRef.current?.focus();
    skWasOpen.current = skView;
  }, [skView]);
  // S8j: same focus handling for the Scene screen.
  const sceneOpenRef = useRef<HTMLButtonElement>(null);
  const sceneFirstRef = useRef<HTMLButtonElement>(null);
  const sceneWasOpen = useRef(false);
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (sceneView && !sceneWasOpen.current) sceneFirstRef.current?.focus();
    else if (!sceneView && sceneWasOpen.current && lost) sceneOpenRef.current?.focus();
    sceneWasOpen.current = sceneView;
  }, [sceneView]);

  // S8j2a: same focus handling for the Mixing screen.
  const mixOpenRef = useRef<HTMLButtonElement>(null);
  const mixFirstRef = useRef<HTMLButtonElement>(null);
  const mixWasOpen = useRef(false);
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (mixView && !mixWasOpen.current) mixFirstRef.current?.focus();
    else if (!mixView && mixWasOpen.current && lost) mixOpenRef.current?.focus();
    mixWasOpen.current = mixView;
  }, [mixView]);

  // S3c: same focus handling for the Operator Level screen.
  const opOpenRef = useRef<HTMLButtonElement>(null);
  const opFirstRef = useRef<HTMLButtonElement>(null);
  const opWasOpen = useRef(false);
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (opView && !opWasOpen.current) opFirstRef.current?.focus();
    else if (!opView && opWasOpen.current && lost) opOpenRef.current?.focus();
    opWasOpen.current = opView;
  }, [opView]);
  // S3c3: same focus handling for the FM-X Settings screen.
  const fmOpenRef = useRef<HTMLButtonElement>(null);
  const fmFirstRef = useRef<HTMLButtonElement>(null);
  const fmWasOpen = useRef(false);
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (fmView && !fmWasOpen.current) fmFirstRef.current?.focus();
    else if (!fmView && fmWasOpen.current && lost) fmOpenRef.current?.focus();
    fmWasOpen.current = fmView;
  }, [fmView]);

  // S14d: [SPLIT] stays on the panel, so focus stays there when Split Job or Part - Note opens, but EXIT,
  // Done and × vanish with the screen and focus fell back to the top of the page. Return it to [SPLIT].
  const splitBtnRef = useRef<HTMLButtonElement>(null);
  const editOpen = splitJob !== null || rangeView !== null;
  const editWasOpen = useRef(false);
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (!editOpen && editWasOpen.current && lost) splitBtnRef.current?.focus();
    editWasOpen.current = editOpen;
  }, [editOpen]);

  // Load the new Performance's sounds once the engine exists.
  useEffect(() => {
    if (engine.current && loadedFor.current !== perfIndex) ensure();
  }, [perfIndex, ensure]);

  // S15f: when this rack page comes into view, start fetching the current Performance's sample files,
  // so the first tap finds them on the way. Files only: no audio starts. Skipped under Save-Data.
  useEffect(() => {
    if (!active || loadedFor.current === perfIndex || wantsSaveData(navigator)) return;
    prefetchSampleFiles(sampleInstrumentsOf(PERFORMANCES[perfIndex]));
  }, [active, perfIndex]);

  const noteOn = useCallback(
    (note: number, velocity = SCREEN_VELOCITY) => {
      const splitTarget = live.current.splitKeyTarget;
      if (splitTarget !== null) {
        setSplitJob((j) => j && setSplitPoint(j, splitTarget, note));
        setHeld((h) => new Set(h).add(note));
        return;
      }
      const target = live.current.keyTarget;
      if (target) {
        setRanges((r) => setRangeField(r, target.part, target.field, note));
        setHeld((h) => new Set(h).add(note));
        return;
      }
      const e = ensure();
      const { perf: p, mutes: m, kbd: k } = live.current;
      const targets = partsForNote(p, note, m, midiVelocity(velocity), k).map((i) => [i, note + (p.parts[i].shift ?? 0)] as [number, number]);
      sustain.current.notes.delete(note);
      e.noteOn(note, targets, velocity);
      setHeld((h) => new Set(h).add(note));
    },
    [ensure],
  );

  const noteOff = useCallback((note: number) => {
    if (sustain.current.down) sustain.current.notes.add(note);
    else engine.current?.noteOff(note);
    setHeld((h) => {
      const next = new Set(h);
      next.delete(note);
      return next;
    });
  }, []);

  const midi = useMidiIn(active, {
    noteOn,
    noteOff,
    // Pitch bend wheel: ±2 semitones (store's choice), heard on the AN-X, FM-X and AWM2 parts, held notes included (S8e).
    bend: (v) => engine.current?.bend(bendCents(v)),
    sustain: (down) => {
      sustain.current.down = down;
      if (!down) {
        for (const n of sustain.current.notes) engine.current?.noteOff(n);
        sustain.current.notes.clear();
      }
    },
    // CC learn: a knob or slider on the keyboard moves the control it was learnt to.
    cc: (cc, value) => {
      const r = handleCc(learnRef.current, cc, value);
      if (r.state !== learnRef.current) setLearn(r.state);
      for (const { target, value: v } of r.set) {
        if (target === "super") setSuperKnob(v);
        else if (target === "scene") recallSceneAt(sceneFromCc(value));
        else if (target.startsWith("knob")) {
          const n = Number(target.slice(4)) - 1;
          setAssignValues((a) => a.map((x, k) => (k === n ? v : x)));
        } else {
          const i = Number(target.slice(4)) - 1;
          setLevels((l) => (i < l.length ? l.map((x, p) => (p === i ? v : x)) : l));
        }
      }
    },
  });

  const learnHint = (t: LearnTarget) =>
    learn.learning === t ? "หมุนปุ่มบนคีย์บอร์ด…" : learn.map[t] !== undefined ? `CC ${learn.map[t]}` : "ยังไม่ได้ผูก";
  const learnButton = (t: LearnTarget, label: string) => (
    <button
      type="button"
      className={`rack-mini px-1.5 text-[0.55rem] ${learn.learning === t ? "sim-shift-on" : ""}`}
      aria-pressed={learn.learning === t}
      disabled={midi.state !== "on"}
      title={midi.state === "on" ? undefined : "ต่อคีย์บอร์ด USB ก่อน"}
      onClick={() => setLearn(toggleLearn(learnRef.current, t))}
      aria-label={`${label}: ผูกกับปุ่มหรือสไลเดอร์บนคีย์บอร์ด (${learnHint(t)})`}
    >
      LEARN
    </button>
  );

  const applyScenePress = (i: number, store: boolean) => {
    const r = pressScene(scenes, i, store, { levels, mutes, knob, links: superKnobLinksOf(sk), mix: mixes, kbd });
    setScenes(r.scenes);
    setScene(i);
    const s = r.recall;
    if (!s) return;
    // S8j: only the groups whose Memory Switch is On change (Scene screen, Operation Manual Ja p. 98).
    const got = sceneRecall(s);
    if (got.levels) setLevels((l) => l.map((v, p) => got.levels?.[p] ?? v));
    if (got.mutes) setMutes((m) => m.map((v, p) => got.mutes?.[p] ?? v));
    if (got.mix) setMixes((m) => m.map((v, p) => got.mix?.[p] ?? v));
    // S8j2c: Part Keyboard Control Switches come back when the scene's Keyboard Control switch is On.
    if (got.kbd) setKbd((k) => k.map((v, p) => got.kbd?.[p] ?? v));
    // S8g4: a scene that kept Super Knob Link puts the Links back, then the Super Knob moves the linked knobs.
    const nextSk = withSceneLinks(sk, s);
    const nextKnob = got.knob ?? knob;
    setSk(nextSk);
    setKnob(nextKnob);
    setAssignValues((a) => knobsAtSuperKnob(withSuperKnobSettings(linkedKnobsOf(perf), nextSk), nextKnob, a, nextSk.mid));
  };
  const recallScene = (i: number) => {
    applyScenePress(i, shift);
    setShift(false);
  };
  // A SCENE button on the keyboard only ever recalls here; the page's [SHIFT] is left alone.
  function recallSceneAt(i: number) {
    applyScenePress(i, false);
  }

  // KNOB POSITION: recall, or [SHIFT] + button saves the current Super Knob value (Quick Guide p. 23).
  const pressPosition = (i: number) => {
    const r = pressKnobPosition(knobPositions, i, shift, knob);
    setKnobPositions(r.positions);
    setShift(false);
    if (r.recall !== null) setSuperKnob(r.recall);
  };

  // [SHIFT] + [PART SELECT] turns the selected Part's MUTE on or off (Quick Guide p. 25).
  const pressPartSelectButton = () => {
    setMutes((m) => pressPartSelect(m, selected, shift));
    setShift(false);
  };

  // PART [1]–[8]: select the Part; [SHIFT] + PART on an FM-X Part selects Operator 1–8 on the page's
  // own EDIT › Operator screen (Operation Manual Ja B0 p. 425; PM decision 2026-12-08, S4e).
  const pressPart = (i: number) => {
    const r = pressPartButton(i, {
      shift,
      partCount: perf.parts.length,
      selectedEngine: shown.parts[selected]?.engine,
      usedOperators: opUsed,
      editing: splitJob !== null || rangeView !== null,
    });
    if (r.select !== null) setSelected(r.select);
    if (r.openOperator) {
      setSkView(false);
      setSceneView(false);
      setMixView(false);
      setFmView(false);
      setOpView(true);
      if (r.operator !== null) setOpFocus(r.operator);
    }
    if (r.usedShift) setShift(false);
  };

  // [SHIFT] + [SPLIT] opens the Part - Note view; [SPLIT] alone opens Split Job (Operation Manual p. 19).
  const pressSplit = () => {
    setKeyEntry(false);
    setSkView(false);
    setSceneView(false);
    setMixView(false);
    if (shift) {
      setSplitJob(null);
      setRangeView("note");
      setRangeFieldName("low");
    } else if (!splitJob) {
      setRangeView(null);
      setSplitJob(newSplitJob(perf.parts.length));
      setSplitIndex(0);
    }
    setShift(false);
  };
  // Done or [EXIT] confirms; × at the top left closes without confirming (p. 389).
  const closeSplitJob = (confirm: boolean) => {
    if (confirm && splitJob) setRanges((r) => applySplitJob(r, splitJob));
    setSplitJob(null);
    setKeyEntry(false);
    setShift(false);
  };
  const chooseRangeView = (view: RangeView) => {
    setRangeView(view);
    setRangeFieldName(RANGE_VIEWS[view].fields[0]);
    setKeyEntry(false);
  };

  // Another page of the rack is showing: let every note go.
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (!active) setHeld(new Set());
  }
  useEffect(() => {
    if (!active) {
      engine.current?.allOff();
      engine.current?.bend(0);
    }
  }, [active]);

  useEffect(
    () => () => {
      engine.current?.close();
      engine.current = null;
    },
    [],
  );

  const part = shown.parts[selected];
  const rangeValue = ranges[selected]?.[rangeField] ?? 0;
  // S3c: the Operator Level screen shows only while the selected Part is FM-X.
  const fmPatch = part?.engine === "FM-X" ? part.fm : undefined;
  const opOpen = opView && !!fmPatch;
  const opShown = fmPatch ? (opLevels[selected] ?? opLevelsOf(fmPatch)) : [];
  const fmShown = fmPatch ? (fmSets[selected] ?? fmSettingsOf(fmPatch)) : { algorithm: 0, feedback: 0 };
  const fmOpen = fmView && !!fmPatch;
  const opUsed = fmPatch ? usedOperators(ALGORITHMS[fmShown.algorithm] ?? ALGORITHMS[0]) : [];
  const editFm = (f: (s: FmSettings) => FmSettings) =>
    setFmSets((all) => all.map((s, i) => (i === selected && fmPatch ? f(s ?? fmSettingsOf(fmPatch)) : s)));
  const fmMax = fmField === "algorithm" ? ALGORITHMS.length - 1 : FEEDBACK_MAX;
  const editOp = (f: (l: readonly number[]) => number[]) =>
    setOpLevels((all) => all.map((l, i) => (i === selected && fmPatch ? f(l ?? opLevelsOf(fmPatch)) : l)));
  const readyOn = hasReadyMap(learn, READY_MAP);
  const statusText =
    learn.learning ? "MOVE A CONTROL…" : loading === "loading" ? loadingText(...progress) : loading === "failed" ? "SAMPLE ERROR" : loading === "ready" ? "READY" : "TOUCH A KEY";

  return (
    <section aria-label="MODX M แบบจำลอง" className="flex flex-col gap-3">
      <div className="rack-case rack-skin-fm rack-skin-sim relative select-none p-2 sm:p-3">
        <div className="grid grid-cols-6 gap-1.5 md:grid-cols-12 md:gap-2">
          {/*
            [ASSIGN], then Knobs 1–4 (5–8), next to the Super Knob, in the Quick Guide's order
            (top panel 5-2, 5-3, 5-5). [ASSIGN] switches the knobs between Assign 1–4 and 5–8
            (Quick Guide p. 22); that each press alternates is the store's reading. [QUICK EDIT]
            is not built: which parameter each knob controls in its rows is not printed there.
          */}
          <div className="rack-panel col-span-6 md:col-span-3">
            <div className="flex items-center justify-between gap-1">
              <p className="rack-title">KNOB {knobBank + 1}–{knobBank + 4}</p>
              <button
                type="button"
                className="rack-mini px-1.5 text-[0.55rem]"
                aria-pressed
                aria-label={`ASSIGN: ตอนนี้ Knob ${knobBank + 1}–${knobBank + 4} กดเพื่อสลับเป็น Knob ${pressAssign(knobBank) + 1}–${pressAssign(knobBank) + 4}`}
                title="[ASSIGN] สลับ Knob ระหว่าง Assign 1–4 กับ 5–8 (Quick Guide หน้า 22) กดแต่ละครั้งสลับไปอีกชุด เป็นการอ่านของร้าน"
                onClick={() => setKnobBank(pressAssign)}
              >
                ASSIGN {knobBank + 1}–{knobBank + 4}
              </button>
            </div>
            <div className="sim-assign">
              {Array.from({ length: 4 }, (_, j) => {
                const n = knobBank + j;
                const k = assigns[n];
                return (
                  <div key={n} className="sim-assign-knob" onPointerDown={() => setKnobFocus(n)} onFocus={() => setKnobFocus(n)}>
                    <SimKnob
                      name={MODX_LABELS.assignKnob(n + 1, k.name)}
                      label={`Knob ${n + 1} ${k.name}`}
                      hint={k.targets.length ? `${knobDisplay(assignValues[n] ?? k.start)}${k.link ? " SK" : ""}` : "—"}
                      value={assignValues[n] ?? k.start}
                      onChange={(v) => setAssignValues((a) => a.map((x, i) => (i === n ? v : x)))}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-auto flex items-center gap-1">
              {learnButton(`knob${knobFocus + 1}`, `Knob ${knobFocus + 1}`)}
              <span className="rack-hint truncate">
                {knobFocus + 1}: {learnHint(`knob${knobFocus + 1}`)}
              </span>
            </div>
          </div>

          {/* Super Knob and its position buttons. */}
          <div className="rack-panel col-span-6 items-center md:col-span-2">
            <p className="rack-title self-stretch">SUPER KNOB</p>
            <div className="sim-superknob">
              <SimKnob name={MODX_LABELS.superKnob} label="SUPER" hint={`${knobDisplay(knob)}`} value={knob} onChange={setSuperKnob} />
            </div>
            <div className="flex items-center gap-1">
              {learnButton("super", "Super Knob")}
              <span className="rack-hint">{learnHint("super")}</span>
            </div>
            <div className="mt-auto flex gap-1" role="group" aria-label="ตำแหน่ง Super Knob">
              {KNOB_POSITIONS.map((k, i) => (
                <button
                  key={k.label}
                  type="button"
                  className="rack-mini px-1.5 text-[0.55rem]"
                  aria-pressed={knob === knobPositions[i]}
                  onClick={() => pressPosition(i)}
                  aria-label={shift ? `เก็บค่า Super Knob ไว้ที่ ${k.label}` : `เรียกค่า Super Knob ${k.label}`}
                >
                  {k.label}
                </button>
              ))}
            </div>
          </div>

          {/* Display: Performance, parts, Scene. */}
          <div className="rack-panel col-span-6 md:col-span-7">
            <p className="rack-title">PERFORMANCE</p>
            {splitJob ? (
              <div className="flex flex-col gap-2">
                <div className="rack-lcd sim-display">
                  <div className="rack-lcd-row">
                    <span className="flex items-center gap-2">
                      <button type="button" className="sim-range-cell sim-split-btn" aria-label="ปิดหน้า Split Job โดยไม่ยืนยัน" onClick={() => closeSplitJob(false)}>
                        ×
                      </button>
                      Split Job
                    </span>
                    <span className="rack-lcd-small">{perf.name}</span>
                  </div>
                  <div className="sim-split-keys rack-lcd-small">
                    {splitGroupRanges(splitJob).map((k, g) => (
                      <span key={g}>
                        {SPLIT_GROUPS[g]} {noteName(k.low)}–{noteName(k.high)}
                      </span>
                    ))}
                  </div>
                  <ol className="sim-ranges">
                    {shown.parts.map((p, i) => (
                      <li key={i} className="sim-split">
                        <span>{i + 1}</span>
                        <span className="truncate">{p.name}</span>
                        {SPLIT_GROUPS.map((name, g) => (
                          <button
                            key={name}
                            type="button"
                            className={`sim-range-cell sim-split-btn ${splitJob.groups[i]?.includes(g) ? "is-sel" : ""}`}
                            aria-pressed={splitJob.groups[i]?.includes(g) ?? false}
                            aria-label={`PART ${i + 1} เข้า Group ${name}`}
                            disabled={g > splitJob.count}
                            onClick={() => setSplitJob((j) => j && pressSplitGroup(j, i, g, shift))}
                          >
                            {name}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="sim-range-cell sim-split-btn"
                          aria-label={`ยกเลิก Group ของ PART ${i + 1}`}
                          onClick={() => setSplitJob((j) => j && clearSplitGroups(j, i))}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rack-hint">Split Points</span>
                  {SPLIT_POINT_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className="rack-mini"
                      aria-pressed={splitJob.count === n}
                      aria-label={`จำนวน Split Points ${n}`}
                      onClick={() => {
                        setSplitJob((j) => j && setSplitCount(j, n));
                        setSplitIndex((i) => Math.min(i, n - 1));
                      }}
                    >
                      {n}
                    </button>
                  ))}
                  <span className="rack-hint ml-1">Split Point</span>
                  {splitJob.points.slice(0, splitJob.count).map((note, i) => (
                    <button key={i} type="button" className="rack-mini px-1.5" aria-pressed={splitIndex === i} aria-label={`เลือก Split Point ${i + 1} (${noteName(note)})`} onClick={() => setSplitIndex(i)}>
                      {noteName(note)}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SimKnob
                    name={MODX_LABELS.splitData}
                    label="DATA"
                    hint={noteName(splitJob.points[splitIndex])}
                    value={pointToKnob(splitJob.points[splitIndex])}
                    onChange={(k) => setSplitJob((j) => j && setSplitPoint(j, splitIndex, pointFromKnob(k)))}
                  />
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.dec} onClick={() => setSplitJob((j) => j && setSplitPoint(j, splitIndex, j.points[splitIndex] - 1))}>
                    DEC
                  </button>
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.inc} onClick={() => setSplitJob((j) => j && setSplitPoint(j, splitIndex, j.points[splitIndex] + 1))}>
                    INC
                  </button>
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.keyboardEntry} aria-pressed={keyEntry} onClick={() => setKeyEntry((v) => !v)}>
                    KEYBOARD
                  </button>
                  <button type="button" className={`rack-mini ${shift ? "sim-shift-on" : ""}`} aria-label={MODX_LABELS.shift} aria-pressed={shift} onClick={() => setShift((v) => !v)}>
                    SHIFT
                  </button>
                  <span className="ml-auto flex gap-1.5">
                    <button type="button" className="rack-mini" aria-label={MODX_LABELS.splitExit} onClick={() => closeSplitJob(true)}>
                      EXIT
                    </button>
                    <button type="button" className="rack-mini" aria-label={MODX_LABELS.splitDone} onClick={() => closeSplitJob(true)}>
                      Done
                    </button>
                  </span>
                </div>
                <p className="rack-hint leading-snug">
                  {keyEntry
                    ? "กดคีย์เพื่อตั้ง Split Point ที่เลือก (ตอนนี้คีย์จะไม่มีเสียง) · จากคีย์บอร์ด USB ยังไม่ได้ทดสอบกับเครื่องจริง"
                    : "แตะ Group ให้แต่ละ Part · SHIFT + Group = เพิ่มอีก Group · Done หรือ EXIT = ใช้ค่า · × มุมซ้ายบน = ปิดโดยไม่ใช้ค่า"}
                </p>
                <p className="rack-hint leading-snug">คู่มือไม่ได้บอกว่า Group ไหนอยู่ช่วงคีย์ไหน หน้านี้เรียง A จากคีย์ต่ำขึ้นไป และให้คีย์ Split Point อยู่กลุ่มบน เป็นการตีความของร้าน</p>
              </div>
            ) : sceneView ? (
              <div className="flex flex-col gap-2">
                <div className="rack-lcd sim-display">
                  <div className="rack-lcd-row">
                    <span className="truncate">Scene › Memory</span>
                    <span className="rack-lcd-small">SCENE {scene + 1}</span>
                  </div>
                  <ol className="sim-ranges">
                    {MEMORY_SWITCHES.map((m, i) => {
                      const on = m.page ? sceneMemoryOf(scenes[scene])[m.page] : null;
                      const group = m.page;
                      return (
                        <li key={m.name} className="sim-mem">
                          <span className="truncate">{m.name}</span>
                          {group && on !== null ? (
                            <button
                              ref={i === 2 ? sceneFirstRef : undefined}
                              type="button"
                              className={`sim-range-cell ${on ? "is-sel" : ""}`}
                              aria-pressed={on}
                              aria-label={MODX_LABELS.memorySwitch(m.name, scene + 1, on)}
                              onClick={() =>
                                setScenes((sc) => setSceneMemory(sc, scene, group, !on, { levels, mutes, knob, links: superKnobLinksOf(sk), mix: mixes, kbd }))
                              }
                            >
                              {on ? "On" : "Off"}
                            </button>
                          ) : (
                            <span className="rack-lcd-small">
                              <span aria-hidden="true">—</span>
                              <span className="sr-only">{MODX_LABELS.memoryMissing(m.name)}</span>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" className="rack-mini ml-auto" aria-label={MODX_LABELS.sceneExit} onClick={() => setSceneView(false)}>
                    EXIT
                  </button>
                </div>
                <p className="rack-hint leading-snug">
                  Memory On = SCENE {scene + 1} เก็บและเรียกส่วนนั้น · Off = กด SCENE แล้วส่วนนั้นไม่เปลี่ยน · เปิด On = เก็บค่าตอนนี้ของส่วนนั้นไว้ใน SCENE ทันที · กด SCENE 1–8 เพื่อเลือก SCENE
                </p>
                <p className="rack-hint leading-snug">
                  ชื่อรายการตามคู่มือ MODX M หน้า 98 · Mixing ในหน้านี้มี Volume (สไลเดอร์ PART), Mute, Pan, Rev Send, Cutoff และ Res ส่วน Var Send, Dry Level, FEG Depth (หน้า 100–101) ยังไม่มี · Keyboard Control = Kbd Ctrl ของแต่ละ Part (หน้า 102 ตั้งได้ในหน้า Mixing) · SCENE ตั้งต้นของหน้านี้ยังไม่เก็บ Pan / Rev Send / Cutoff / Res / Kbd Ctrl จนกว่าจะกด SHIFT + SCENE · — = ส่วนที่หน้านี้ยังไม่มี · ค่าเริ่มต้นของ Memory Switch คู่มือไม่ได้บอก ค่าเริ่มต้นในหน้านี้เป็นของร้าน · เปิด On แล้วเก็บค่าทันที เป็นการอ่านของร้าน
                </p>
              </div>
            ) : mixView ? (
              <div className="flex flex-col gap-2">
                <div className="rack-lcd sim-display">
                  <div className="rack-lcd-row">
                    <span className="truncate">Mixing {mixTab}</span>
                    <span className="rack-lcd-small">PART {selected + 1}</span>
                  </div>
                  <div className="sim-range sim-mix sim-sk-head rack-lcd-small">
                    <span />
                    <span>Part</span>
                    {MIX_TABS[mixTab].map((f) => (
                      <span key={f}>{MIX_NAMES[f]}</span>
                    ))}
                    <span>{mixTab === 1 ? "Kbd Ctrl" : ""}</span>
                  </div>
                  <ol className="sim-ranges">
                    {shown.parts.map((p, i) => {
                      const hasField = mixTab === 1 || mixHasFilter(p.engine);
                      return (
                        <li key={i} className="sim-range sim-mix">
                          <span>{i + 1}</span>
                          <span className="truncate">{p.name}</span>
                          {MIX_TABS[mixTab].map((field, n) => {
                            const text = hasField ? mixText(field, mixes[i]?.[field] ?? 0) : "—";
                            const sel = hasField && i === selected && field === mixField;
                            return (
                              <button
                                key={field}
                                ref={i === 0 && n === 0 ? mixFirstRef : undefined}
                                type="button"
                                className={`sim-range-cell ${sel ? "is-sel" : ""}`}
                                aria-pressed={sel}
                                disabled={!hasField}
                                aria-label={MODX_LABELS.mixCell(i + 1, MIX_NAMES[field], hasField ? text : "ไม่มีฟิลเตอร์ใน Part FM-X ของหน้านี้")}
                                onClick={() => {
                                  setSelected(i);
                                  setMixFieldName(field);
                                }}
                              >
                                {text}
                              </button>
                            );
                          })}
                          {mixTab === 1 ? (
                            <button
                              type="button"
                              className={`sim-range-cell ${kbd[i] !== false ? "is-sel" : ""}`}
                              aria-pressed={kbd[i] !== false}
                              aria-label={MODX_LABELS.kbdCtrl(i + 1, kbd[i] !== false)}
                              onClick={() => {
                                setSelected(i);
                                setKbd((k) => toggleKbdCtrl(k, i));
                              }}
                            >
                              {kbd[i] !== false ? "On" : "Off"}
                            </button>
                          ) : (
                            <span className="rack-lcd-small">{p.engine}</span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([1, 2] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className="rack-mini"
                      aria-pressed={mixTab === t}
                      aria-label={MODX_LABELS.mixTab(t)}
                      onClick={() => {
                        setMixTab(t);
                        setMixFieldName(MIX_TABS[t][0]);
                      }}
                    >
                      Mixing {t}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SimKnob
                    name={MODX_LABELS.mixData}
                    label="DATA"
                    hint={mixEditable ? mixText(mixField, mixes[selected]?.[mixField] ?? 0) : "—"}
                    value={mixToKnob(mixField, mixes[selected]?.[mixField] ?? 0)}
                    onChange={(k) => mixEditable && setMixes((m) => setMixField(m, selected, mixField, mixFromKnob(mixField, k)))}
                  />
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.dec} onClick={() => mixEditable && setMixes((m) => stepMixField(m, selected, mixField, -1))}>
                    DEC
                  </button>
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.inc} onClick={() => mixEditable && setMixes((m) => stepMixField(m, selected, mixField, 1))}>
                    INC
                  </button>
                  <button type="button" className="rack-mini ml-auto" aria-label={MODX_LABELS.mixExit} onClick={() => setMixView(false)}>
                    EXIT
                  </button>
                </div>
                <p className="rack-hint leading-snug">
                  แตะช่องแล้วหมุน DATA หรือกด INC / DEC · Pan L63–C–R63 · Rev Send 0–127 ส่งเข้ารีเวิร์บของร้าน (ไม่ใช่เอฟเฟกต์ของ Yamaha) · เสียงที่กดค้างเปลี่ยนตามทันที · SHIFT + SCENE เก็บค่าเมื่อ Memory Switch Mixing เป็น On
                </p>
                <p className="rack-hint leading-snug">
                  Mixing 2: Cutoff และ Res ของแต่ละ Part เป็นค่าบวกลบ −64..+63 (Offset On ตามคู่มือ MODX M หน้า 100–101) ขยับฟิลเตอร์ของหน้านี้เอง ไม่ใช่ฟิลเตอร์ของ Yamaha · AN-X ขยับ CUTOFF / เรโซแนนซ์ · AWM2 ขยับฟิลเตอร์ BRIGHT (เปิดเกินเสียงที่อัดไว้ไม่ได้) และ Res ทำให้ยอดเสียงคมขึ้น · Part FM-X ในหน้านี้ไม่มีฟิลเตอร์ จึงเป็น — · ขยับมากน้อยแค่ไหนเป็นการอ่านของร้าน · เริ่มต้น 0 เสียงเหมือนเดิม · SHIFT + SCENE เก็บพร้อม Pan / Rev Send เมื่อ Memory Switch Mixing เป็น On · FEG Depth, Var Send, Dry Level ยังไม่มี
                </p>
                <p className="rack-hint leading-snug">
                  Kbd Ctrl Off = Part นั้นไม่มีเสียงจากคีย์ (คีย์บนจอ คีย์คอมพิวเตอร์ และคีย์บอร์ด USB) · แตะเพื่อสลับ On / Off · โน้ตที่กดค้างอยู่ดังต่อจนปล่อย · SHIFT + SCENE เก็บไว้ และ SCENE เรียกคืนเมื่อ Memory Switch Keyboard Control เป็น On · บนเครื่องอยู่ที่ Scene › Kbd Ctrl (คู่มือ MODX M หน้า 102) การวางไว้ในหน้า Mixing เป็นของร้าน · เริ่มต้น On ทุก Part เป็นของร้าน
                </p>
                <p className="rack-hint leading-snug">
                  บนเครื่อง: [PERFORMANCE (HOME)] → แตะ Mixing (คู่มือ MODX M หน้า 18) · ชื่อและช่วงค่าตามหน้า 94 (Pan, Rev Send) และหน้า 100 (Scene › Mixing 1) · ค่าเริ่มต้น C และ 0 เป็นของร้าน · Pan และระดับส่งเป็นเส้นตรง เป็นการอ่านของร้าน · Var Send และ Dry Level ยังไม่มี · ค่าหายเมื่อเปลี่ยน Performance
                </p>
              </div>
            ) : skView ? (
              <div className="flex flex-col gap-2">
                <div className="rack-lcd sim-display">
                  <div className="rack-lcd-row">
                    <span className="truncate">Motion Control › Super Knob</span>
                    <span className="rack-lcd-small">SUPER {knobDisplay(knob)}</span>
                  </div>
                  <div className="sim-sk sim-sk-head rack-lcd-small">
                    <span>Knob</span>
                    <span>Link</span>
                    <span>Left</span>
                    <span>Mid</span>
                    <span>Right</span>
                    <span>Value</span>
                  </div>
                  <ol className="sim-ranges">
                    {assigns.map((k, i) => {
                      const r = sk.ranges[i];
                      return (
                        <li key={i} className="sim-sk">
                          <span className="truncate">
                            {i + 1} {k.name}
                          </span>
                          <button
                            ref={i === 0 ? skFirstRef : undefined}
                            type="button"
                            className={`sim-range-cell ${r.link ? "is-sel" : ""}`}
                            aria-pressed={r.link}
                            aria-label={MODX_LABELS.skLink(i + 1, r.link)}
                            onClick={() => editSk((s) => toggleSuperKnobLink(s, i))}
                          >
                            {r.link ? "On" : "Off"}
                          </button>
                          {(["left", "mid", "right"] as const).map((field) => (
                            <button
                              key={field}
                              type="button"
                              className={`sim-range-cell ${skFocus.knob === i && skFocus.field === field ? "is-sel" : ""}`}
                              aria-pressed={skFocus.knob === i && skFocus.field === field}
                              aria-label={MODX_LABELS.skValue(i + 1, field, r[field])}
                              disabled={field === "mid" && sk.mid === null}
                              onClick={() => setSkFocus({ knob: i, field })}
                            >
                              {field === "mid" && sk.mid === null ? "—" : r[field]}
                            </button>
                          ))}
                          <span>{knobDisplay(assignValues[i] ?? k.start)}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SimKnob
                    name={MODX_LABELS.skData}
                    label="DATA"
                    hint={skValue === null ? "Off" : `${skValue}`}
                    value={skFocus.field === "pos" ? midPositionToKnob(sk.mid) : (skValue ?? 0) / 1023}
                    onChange={(v) =>
                      editSk((s) => (skFocus.field === "pos" ? setMidPosition(s, midPositionFromKnob(v)) : setSuperKnobValue(s, skFocus.knob, skFocus.field, v * 1023)))
                    }
                  />
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.dec} onClick={() => skStep(-1)}>
                    DEC
                  </button>
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.inc} onClick={() => skStep(1)}>
                    INC
                  </button>
                  <button
                    type="button"
                    className="rack-mini"
                    aria-pressed={skFocus.field === "pos"}
                    aria-label={MODX_LABELS.skMidPosition(sk.mid === null ? "Off" : `${sk.mid}`)}
                    onClick={() => setSkFocus((f) => ({ ...f, field: "pos" }))}
                  >
                    Mid Position {sk.mid === null ? "Off" : sk.mid}
                  </button>
                  <button type="button" className="rack-mini ml-auto" aria-label={MODX_LABELS.skExit} onClick={() => setSkView(false)}>
                    EXIT
                  </button>
                </div>
                <p className="rack-hint leading-snug">
                  แตะ Link เพื่อให้ Knob หมุนตาม Super Knob · แตะช่อง Left / Mid / Right แล้วหมุน DATA หรือกด INC / DEC (0–1023) · Mid Position Off = ไม่ใช้ Mid
                </p>
                <p className="rack-hint leading-snug">
                  ชื่อและช่วงค่าตามคู่มือ MODX M หน้า 85–86 · เส้นตรงระหว่างจุด, ค่าแยกของแต่ละ Knob และการที่ Knob ขยับทันทีหลังแก้ค่า เป็นการอ่านของร้าน · ค่าหายเมื่อเปลี่ยน Performance · SHIFT + SCENE เก็บ Link ของ Knob 1–8 ด้วย (Scene › Memory Switch, คู่มือหน้า 98–99) ส่วน Left / Mid / Right และ Mid Position ไม่ได้เก็บ
                </p>
              </div>
            ) : rangeView ? (
              <div className="flex flex-col gap-2">
                <div className="rack-lcd sim-display">
                  <div className="rack-lcd-row">
                    <span className="truncate">{RANGE_VIEWS[rangeView].limit}</span>
                    <span className="rack-lcd-small">PART {selected + 1}</span>
                  </div>
                  <ol className="sim-ranges">
                    {shown.parts.map((p, i) => (
                      <li key={i} className="sim-range">
                        <span>{i + 1}</span>
                        <span className="truncate">{p.name}</span>
                        {RANGE_VIEWS[rangeView].fields.map((field, f) => (
                          <button
                            key={field}
                            type="button"
                            className={`sim-range-cell ${i === selected && field === rangeField ? "is-sel" : ""}`}
                            aria-pressed={i === selected && field === rangeField}
                            aria-label={`PART ${i + 1} ${RANGE_VIEWS[rangeView].limit} ${f === 0 ? "ค่าแรก" : "ค่าที่สอง"} ${rangeText(field, ranges[i]?.[field] ?? 0)}`}
                            onClick={() => {
                              setSelected(i);
                              setRangeFieldName(field);
                            }}
                          >
                            {rangeText(field, ranges[i]?.[field] ?? 0)}
                          </button>
                        ))}
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SimKnob
                    name={MODX_LABELS.rangeData}
                    label="DATA"
                    hint={rangeText(rangeField, rangeValue)}
                    value={rangeToKnob(rangeField, rangeValue)}
                    onChange={(k) => setRanges((r) => setRangeField(r, selected, rangeField, rangeFromKnob(rangeField, k)))}
                  />
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.dec} onClick={() => setRanges((r) => stepRangeField(r, selected, rangeField, -1))}>
                    DEC
                  </button>
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.inc} onClick={() => setRanges((r) => stepRangeField(r, selected, rangeField, 1))}>
                    INC
                  </button>
                  {rangeView === "note" && (
                    <button type="button" className="rack-mini" aria-label={MODX_LABELS.keyboardEntry} aria-pressed={keyEntry} onClick={() => setKeyEntry((v) => !v)}>
                      KEYBOARD
                    </button>
                  )}
                  {(Object.keys(RANGE_VIEWS) as RangeView[]).map((v) => (
                    <button key={v} type="button" className="rack-mini" aria-label={MODX_LABELS.rangeView(RANGE_VIEWS[v].label)} aria-pressed={rangeView === v} onClick={() => chooseRangeView(v)}>
                      {RANGE_VIEWS[v].label}
                    </button>
                  ))}
                  <button type="button" className="rack-mini ml-auto" aria-label={MODX_LABELS.rangeExit} onClick={() => setRangeView(null)}>
                    EXIT
                  </button>
                </div>
                <p className="rack-hint leading-snug">
                  {rangeView === "note"
                    ? keyEntry
                      ? "กดคีย์เพื่อใส่โน้ตในช่องที่เลือก (ตอนนี้คีย์จะไม่มีเสียง) · จากคีย์บอร์ด USB ยังไม่ได้ทดสอบกับเครื่องจริง"
                      : "แตะช่องแล้วหมุน DATA หรือกด INC / DEC · KEYBOARD = กดคีย์เพื่อใส่โน้ต · ค่าแรกสูงกว่าค่าที่สอง = เล่นนอกช่วง"
                    : `แตะช่องแล้วหมุน DATA หรือกด INC / DEC · คีย์บนจอเล่นที่ velocity ${midiVelocity(SCREEN_VELOCITY)} เสมอ แรงกดอื่นต้องเล่นจากคีย์บอร์ด USB`}
                </p>
              </div>
            ) : fmOpen ? (
              <div className="flex flex-col gap-2">
                <div className="rack-lcd sim-display">
                  <div className="rack-lcd-row">
                    <span className="truncate">Part {selected + 1} › General/Pitch › FM-X Settings</span>
                    <span className="rack-lcd-small truncate">{part?.name}</span>
                  </div>
                  <ol className="sim-ranges">
                    {(["algorithm", "feedback"] as const).map((f, i) => (
                      <li key={f} className="sim-mem">
                        <span className="truncate">{f === "algorithm" ? `Algorithm ของร้าน 1–${ALGORITHMS.length}: ${ALGORITHMS[fmShown.algorithm]?.name ?? ""}` : "Feedback 0–7"}</span>
                        <button
                          ref={i === 0 ? fmFirstRef : undefined}
                          type="button"
                          className={`sim-range-cell ${f === fmField ? "is-sel" : ""}`}
                          aria-pressed={f === fmField}
                          aria-label={f === "algorithm" ? MODX_LABELS.fmAlgorithm(fmShown.algorithm + 1, ALGORITHMS[fmShown.algorithm]?.name ?? "") : MODX_LABELS.fmFeedback(fmShown.feedback)}
                          onClick={() => setFmField(f)}
                        >
                          {f === "algorithm" ? fmShown.algorithm + 1 : fmShown.feedback}
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SimKnob
                    name={MODX_LABELS.fmData}
                    label="DATA"
                    hint={`${fmShown[fmField] + (fmField === "algorithm" ? 1 : 0)}`}
                    value={fmShown[fmField] / fmMax}
                    onChange={(k) => editFm((s) => setFmSetting(s, fmField, k * fmMax))}
                  />
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.dec} onClick={() => editFm((s) => stepFmSetting(s, fmField, -1))}>
                    DEC
                  </button>
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.inc} onClick={() => editFm((s) => stepFmSetting(s, fmField, 1))}>
                    INC
                  </button>
                  <button type="button" className="rack-mini ml-auto" aria-label={MODX_LABELS.fmExit} onClick={() => setFmView(false)}>
                    EXIT
                  </button>
                </div>
                <p className="rack-hint leading-snug">
                  อัลกอริทึมของร้าน 6 แบบ ไม่ใช่ของ Yamaha (เครื่องจริงมี 88 แบบ ดูใน Data List) · Feedback 0–7 · เสียงที่กดค้างเปลี่ยนตามทันที
                </p>
                <p className="rack-hint leading-snug">
                  ชื่อและช่วงค่าตามคู่มือ MODX M หน้า 288 (Algorithm, Feedback (Feedback Level) 0–7) · บนเครื่อง: [PERFORMANCE (HOME)] → เลือก Part Common → [EDIT] → General/Pitch → FM-X Settings · Feedback เป็นเส้นตรง 0–7 เป็นการอ่านของร้าน · ค่าหายเมื่อเปลี่ยน Performance และ SCENE ไม่ได้เก็บ
                </p>
              </div>
            ) : opOpen ? (
              <div className="flex flex-col gap-2">
                <div className="rack-lcd sim-display">
                  <div className="rack-lcd-row">
                    <span className="truncate">
                      Part {selected + 1} › Operator {opFocus + 1} › Level
                    </span>
                    <span className="rack-lcd-small truncate">{part?.name}</span>
                  </div>
                  <ol className="sim-ranges">
                    {opShown.map((v, i) => (
                      <li key={i} className="sim-mem">
                        <span className="truncate">Operator {i + 1}</span>
                        <button
                          ref={i === 0 ? opFirstRef : undefined}
                          type="button"
                          className={`sim-range-cell ${i === opFocus ? "is-sel" : ""}`}
                          aria-pressed={i === opFocus}
                          aria-label={opUsed[i] ? MODX_LABELS.opLevel(i + 1, v) : MODX_LABELS.opUnused(i + 1)}
                          disabled={!opUsed[i]}
                          onClick={() => setOpFocus(i)}
                        >
                          {opUsed[i] ? v : "—"}
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SimKnob
                    name={MODX_LABELS.opData}
                    label="DATA"
                    hint={`${opShown[opFocus] ?? 0}`}
                    value={(opShown[opFocus] ?? 0) / OP_LEVEL_MAX}
                    onChange={(k) => editOp((l) => setOpLevel(l, opFocus, k * OP_LEVEL_MAX))}
                  />
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.dec} onClick={() => editOp((l) => stepOpLevel(l, opFocus, -1))}>
                    DEC
                  </button>
                  <button type="button" className="rack-mini" aria-label={MODX_LABELS.inc} onClick={() => editOp((l) => stepOpLevel(l, opFocus, 1))}>
                    INC
                  </button>
                  <button type="button" className="rack-mini ml-auto" aria-label={MODX_LABELS.opExit} onClick={() => setOpView(false)}>
                    EXIT
                  </button>
                </div>
                <p className="rack-hint leading-snug">
                  แตะ Operator แล้วหมุน DATA หรือกด INC / DEC · Level 0–99 · เสียงที่กดค้างเปลี่ยนตามทันที · — = Operator ที่ algorithm ของร้านไม่ได้ใช้
                </p>
                <p className="rack-hint leading-snug">
                  SHIFT + PART 1–8 = เลือก Operator 1–8 ของ Part FM-X นี้ (คู่มือ MODX M หน้า 425: เลือก ไม่ใช่ MUTE) · คู่มือไม่ได้บอกว่าเครื่องแสดงหน้าจอไหนหลังกด หน้านี้เป็นหน้าของร้าน
                </p>
                <p className="rack-hint leading-snug">
                  ชื่อและช่วงค่าตามคู่มือ MODX M หน้า 307–308 (Level (Operator Level) 0–99) · บนเครื่อง: [EDIT] → เลือก Part → [NAVIGATION] เลือก Operator 1–8 (หน้า 20–21) → Level · เสียงและ algorithm เป็นของร้าน ไม่ใช่ 88 algorithm ของเครื่อง · Level เป็นเส้นตรง 0–99 เป็นการอ่านของร้าน · ค่าหายเมื่อเปลี่ยน Performance และ SCENE ไม่ได้เก็บ
                </p>
              </div>
            ) : (
              <div className="rack-lcd sim-display" aria-live="polite">
                <div className="rack-lcd-row">
                  <span className="truncate">{perf.name}</span>
                  <span className="rack-lcd-small">SCENE {scene + 1}</span>
                </div>
                <ol className="sim-parts">
                  {shown.parts.map((p, i) => (
                    <li key={i} className={`sim-part ${i === selected ? "is-sel" : ""} ${mutes[i] ? "is-mute" : ""}`}>
                      <span>{i + 1}</span>
                      <span className="truncate">{userSet?.part === i ? `USER ${setDisplayName(userSet.name)}` : p.name}</span>
                      <span>{p.engine}</span>
                      <span className="hidden sm:inline">
                        {noteName(p.low)}–{noteName(p.high)}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="rack-lcd-row rack-lcd-small flex-wrap gap-x-2">
                  <span>
                    PART {selected + 1} {part ? `${part.engine} ${noteName(part.low)}–${noteName(part.high)} VEL ${part.velLow ?? VEL_MIN}–${part.velHigh ?? VEL_MAX}` : "—"}
                    {mutes[selected] ? " MUTE" : ""}
                    {kbd[selected] === false ? " KBD CTRL OFF" : ""}
                  </span>
                  <span>{statusText}</span>
                </div>
              </div>
            )}
            {!splitJob && !rangeView && !skView && !sceneView && !mixView && !opOpen && !fmOpen && (
              <div className="sim-retry">
                <button ref={skOpenRef} type="button" className="rack-mini" aria-label={MODX_LABELS.skOpen} onClick={() => setSkView(true)}>
                  Motion Control › Super Knob
                </button>
                <button ref={sceneOpenRef} type="button" className="rack-mini" aria-label={MODX_LABELS.sceneOpen} onClick={() => setSceneView(true)}>
                  Scene
                </button>
                <button ref={mixOpenRef} type="button" className="rack-mini" aria-label={MODX_LABELS.mixOpen} onClick={() => setMixView(true)}>
                  Mixing
                </button>
                {fmPatch && (
                  <button ref={opOpenRef} type="button" className="rack-mini" aria-label={MODX_LABELS.opOpen(selected + 1)} onClick={() => setOpView(true)}>
                    EDIT › Operator › Level
                  </button>
                )}
                {fmPatch && (
                  <button ref={fmOpenRef} type="button" className="rack-mini" aria-label={MODX_LABELS.fmOpen(selected + 1)} onClick={() => setFmView(true)}>
                    EDIT › FM-X Settings
                  </button>
                )}
              </div>
            )}
            {!splitJob && !rangeView && !skView && !sceneView && !mixView && !opOpen && !fmOpen && (
              <UserSetLoader
                target={`PART ${selected + 1}`}
                canLoad={part?.engine === "AWM2" && !!part.gm}
                loadedName={userSet?.part === selected ? userSet.name : null}
                onOpen={openUserSet}
                onReset={resetUserSet}
              />
            )}
            {canRetryLoad(loading) && (
              <div className="sim-retry">
                <button type="button" className="rack-mini" onClick={retryLoad}>
                  โหลดเสียงอีกครั้ง
                </button>
                <span className="rack-hint leading-snug">โหลดไฟล์เสียงตัวอย่างไม่สำเร็จ เสียงส่วนนั้นจะเงียบจนกว่าจะโหลดได้</span>
              </div>
            )}
          </div>

          {/*
            Eight part faders over PART buttons 1–8, as on the keyboard: a PART button selects the
            part; [SHIFT] + [PART SELECT] mutes the selected part (Quick Guide pp. 24–25).
          */}
          <div className="rack-panel col-span-6 md:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <p className="rack-title">PART LEVEL</p>
              <span className="ml-auto flex items-center gap-1">
                <span className="rack-hint hidden sm:inline">
                  {selected + 1}: {learnHint(`part${selected + 1}`)}
                </span>
                {learnButton(`part${selected + 1}`, `Part ${selected + 1} level`)}
              </span>
              <button
                type="button"
                className={`rack-mini px-1.5 text-[0.55rem] ${shift ? "sim-shift-on" : ""}`}
                onClick={pressPartSelectButton}
                aria-label={shift ? `MUTE Part ${selected + 1} เปิดหรือปิด` : "PART SELECT (กด SHIFT ก่อนเพื่อ MUTE)"}
              >
                PART SELECT (MUTE)
              </button>
            </div>
            <div className="sim-faders">
              {Array.from({ length: MAX_PARTS }, (_, i) => {
                const exists = i < perf.parts.length;
                return (
                  <div key={i} className={`sim-strip ${exists ? "" : "is-empty"}`}>
                    <SimFader
                      name={MODX_LABELS.partFader(i + 1)}
                      empty={!exists}
                      label={`${i + 1}`}
                      hint={exists ? `${Math.round((levels[i] ?? 0) * 100)}` : "—"}
                      value={exists ? (levels[i] ?? 0) : 0}
                      onChange={(v) => exists && setLevels((l) => l.map((x, p) => (p === i ? v : x)))}
                    />
                    <button
                      type="button"
                      className={`rack-mini sim-part-btn w-full ${mutes[i] ? "is-mute" : ""}`}
                      disabled={!exists && !(shift && fmPatch && !editOpen)}
                      aria-pressed={selected === i}
                      onClick={() => pressPart(i)}
                      aria-label={shift && fmPatch && !editOpen ? MODX_LABELS.shiftOperator(i + 1) : `เลือก PART ${i + 1}${mutes[i] ? " (MUTE)" : ""}`}
                    >
                      {i + 1}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scene buttons. As on the keyboard, [SHIFT] + SCENE stores the current faders, mutes, knob, Super Knob Links (S8g4), Pan / Rev Send (S8j2a) and Kbd Ctrl (S8j2c). */}
          <div className="rack-panel col-span-6 md:col-span-3">
            <p className="rack-title">SCENE</p>
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Scene">
              {scenes.map((_, i) => (
                <button key={i} type="button" className="rack-preset" aria-label={MODX_LABELS.scene(i + 1, shift)} aria-pressed={scene === i} onClick={() => recallScene(i)}>
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-1.5">
              <button type="button" className="rack-preset shrink-0" aria-label={MODX_LABELS.shift} aria-pressed={shift} onClick={() => setShift((v) => !v)}>
                SHIFT
              </button>
              <button
                ref={splitBtnRef}
                type="button"
                className={`rack-preset shrink-0 ${shift ? "sim-shift-on" : ""}`}
                onClick={pressSplit}
                aria-label={shift ? "เปิดหน้า Part - Note ตั้งช่วงโน้ตของแต่ละ Part" : "SPLIT เปิดหน้า Split Job"}
              >
                SPLIT
              </button>
              <p className="rack-hint w-full leading-snug">
                {shift ? `กด SCENE เพื่อเก็บ · KNOB POSITION เพื่อเก็บค่า · PART SELECT เพื่อ MUTE · SPLIT เพื่อตั้งช่วงโน้ต${fmPatch ? " · PART 1–8 เพื่อเลือก Operator" : ""}` : "SPLIT = แบ่งคีย์ · SHIFT + SCENE = STORE · SHIFT + SPLIT = ช่วงโน้ต"}
              </p>
            </div>
          </div>

          {/* Performance select and USB. */}
          <div className="rack-panel col-span-6 md:col-span-3">
            <p className="rack-title">CATEGORY / USB</p>
            <div className="flex items-center gap-1.5">
              <button type="button" className="rack-mini" onClick={() => choosePerformance(perfIndex - 1)} aria-label="Performance ก่อนหน้า">
                −
              </button>
              <select className="rack-select" aria-label="เลือก Performance" value={perfIndex} onChange={(e) => choosePerformance(Number(e.target.value))}>
                {PERFORMANCES.map((p, i) => (
                  <option key={p.name} value={i}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button type="button" className="rack-mini" onClick={() => choosePerformance(perfIndex + 1)} aria-label="Performance ถัดไป">
                +
              </button>
            </div>
            <button type="button" className="rack-preset h-auto py-2 text-left leading-snug" onClick={() => void midi.connect()} aria-pressed={midi.state === "on"} aria-label={connectLabel(MIDI_TEXT[midi.state])}>
              {MIDI_TEXT[midi.state]}
              {midi.state === "on" && midi.names.length > 0 && <span className="block font-normal opacity-80">{midi.names.join(", ")}</span>}
            </button>
            <p className="rack-hint leading-snug">
              เล่นจากคีย์บอร์ดจริงผ่าน USB (Chrome / Edge) · LEARN: กดแล้วหมุนปุ่มบนคีย์บอร์ด · ยังไม่ได้ทดสอบกับเครื่องจริง
            </p>
            <button
              type="button"
              className={`rack-mini h-auto px-1.5 py-1 text-[0.6rem] leading-snug ${readyOn ? "sim-shift-on" : ""}`}
              aria-pressed={readyOn}
              disabled={midi.state !== "on"}
              title={midi.state === "on" ? undefined : "ต่อคีย์บอร์ด USB ก่อน"}
              onClick={() => setLearn(toggleReadyMap(learnRef.current, READY_MAP))}
              aria-label={MODX_LABELS.readyMap}
            >
              ใช้เลข CC ตามเอกสาร Yamaha
            </button>
            <details className="rack-hint leading-snug">
              <summary className="cursor-pointer">เลข CC ค่าเริ่มต้น · ยังไม่ได้ทดสอบกับเครื่องจริง</summary>
              <ul className="mt-1 flex flex-col gap-0.5">
                <li>Super Knob = CC {MODX_DEFAULT_CC.superKnob}</li>
                <li>SCENE 1–8 = CC {MODX_DEFAULT_CC.scene} (ค่า 0–15 = Scene 1 … 112–127 = Scene 8)</li>
                <li>
                  Knob 1–8 = CC {MODX_DEFAULT_CC.assignKnobs[0]}–{MODX_DEFAULT_CC.assignKnobs[ASSIGN_KNOB_COUNT - 1]}
                </li>
                <li>Control slider: ยังไม่พบเลข CC ในเอกสาร ใช้ LEARN</li>
                <li>ถ้าเปลี่ยนเลขบนเครื่องไว้ ใช้ LEARN แทน</li>
              </ul>
            </details>
            <div className="mt-auto flex justify-end">
              <OctaveSwitch octave={octave} onChange={setOctave} />
            </div>
          </div>

          <div className="rack-panel rack-keys col-span-6 md:col-span-12">
            <div className="flex items-center justify-between gap-3">
              <p className="rack-title">KEYS</p>
              <p className="rack-hint hidden sm:block">ซ้อนเสียง · แบ่งช่วงคีย์ · Super Knob · 8 Scene</p>
            </div>
            <RackKeys active={active} held={held} octave={octave} onNoteOn={(n) => noteOn(n)} onNoteOff={noteOff} />
          </div>
        </div>
      </div>

      <HowToPlay sections={MODX_HOW_TO} />

      <p className="text-sm text-muted">
        <b className="text-ink">จำลองการทำงานแบบ MODX M · ไม่ใช่เสียงจริงของเครื่อง</b> เสียงทั้งหมดเป็นของร้าน: ส่วน AWM2 ใช้แซมเปิลเปิด FluidR3_GM
        ของ Frank Wen (CC BY 3.0) ฉบับที่ร้านตัดให้เล็กลง (เก็บไว้ทุก 4 โน้ต) ส่วน AN-X ใช้ซินธ์อนาล็อกที่ร้านเขียนเอง ส่วน FM-X ใช้ FM 8 operator ที่ร้านเขียนเอง (ไม่ใช่ algorithm ของ Yamaha) MODX เป็นเครื่องหมายการค้าของ Yamaha Corporation ร้านไม่ได้เกี่ยวข้องกับ Yamaha
      </p>
      <p className="text-sm">
        <Link href={packsHref("modx-m") ?? "/packs"} className="font-semibold text-ink underline underline-offset-2">
          ดูแพ็กเสียงสำหรับ MODX M
        </Link>
      </p>
    </section>
  );
}
