/**
 * Thai names for screen readers on the MODX M and FANTOM-0 simulator pages (S14).
 * The visible text stays the keyboard's own words; these names add what each control does, in Thai.
 * Knobs and sliders already take Tab and the arrow keys (Knob.tsx, Fader.tsx); SimControls.tsx wraps
 * them in a named group so the Thai name is read out with them.
 */

/** True when the text has Thai letters. */
export const hasThai = (s: string) => /[฀-๿]/.test(s);

export const MODX_LABELS = {
  assignKnob: (n: number, name: string) => `ปุ่มหมุน Knob ${n} (${name}) ใช้ลูกศรเพื่อหมุน`,
  superKnob: "ปุ่มหมุน Super Knob ใช้ลูกศรเพื่อหมุน",
  splitData: "ปุ่มหมุน DATA ตั้งโน้ตของ Split Point ใช้ลูกศรเพื่อหมุน",
  rangeData: "ปุ่มหมุน DATA ตั้งค่าของช่องที่เลือก ใช้ลูกศรเพื่อหมุน",
  partFader: (n: number) => `สไลเดอร์ระดับเสียง PART ${n} ใช้ลูกศรเพื่อเลื่อน`,
  dec: "DEC ลดค่าลงหนึ่งขั้น",
  inc: "INC เพิ่มค่าขึ้นหนึ่งขั้น",
  keyboardEntry: "KEYBOARD ตั้งโน้ตด้วยการกดคีย์",
  shift: "SHIFT เปิดหรือปิด ใช้กับปุ่มอื่นเพื่อหน้าที่ที่สอง",
  splitExit: "EXIT ออกจากหน้า Split Job",
  splitDone: "Done ยืนยันและออกจากหน้า Split Job",
  rangeView: (view: string) => `เปิดหน้า ${view}`,
  rangeExit: "EXIT ออกจากหน้าตั้งช่วงของ Part",
  skOpen: "เปิดหน้า Super Knob ตั้งว่า Knob ไหนหมุนตาม Super Knob",
  skLink: (n: number, on: boolean) => `Super Knob Link ของ Knob ${n} ตอนนี้${on ? "เปิด" : "ปิด"} กดเพื่อสลับ`,
  skValue: (n: number, field: string, v: number) => `เลือกค่า Value ${field === "left" ? "Left" : field === "mid" ? "Mid" : "Right"} ของ Knob ${n} ตอนนี้ ${v}`,
  skMidPosition: (v: string) => `เลือก Mid Position ตอนนี้ ${v}`,
  skData: "ปุ่มหมุน DATA ตั้งค่าที่เลือกในหน้า Super Knob ใช้ลูกศรเพื่อหมุน",
  skExit: "EXIT ออกจากหน้า Super Knob",
  sceneOpen: "เปิดหน้า Scene ตั้ง Memory Switch ว่า SCENE ที่เลือกเก็บอะไรบ้าง",
  sceneExit: "EXIT ออกจากหน้า Scene",
  memorySwitch: (name: string, n: number, on: boolean) => `Memory Switch ${name} ของ SCENE ${n} ตอนนี้${on ? "เปิด" : "ปิด"} กดเพื่อสลับ`,
  opOpen: (n: number) => `EDIT เปิดหน้า Level ของ Operator 1–8 ของ PART ${n} (FM-X)`,
  opLevel: (n: number, v: number) => `เลือก Level ของ Operator ${n} ตอนนี้ ${v}`,
  opUnused: (n: number) => `Operator ${n} ไม่ได้ใช้ในเสียงนี้`,
  opData: "ปุ่มหมุน DATA ตั้ง Level ของ Operator ที่เลือก ใช้ลูกศรเพื่อหมุน",
  opExit: "EXIT ออกจากหน้า Operator Level",
  shiftOperator: (n: number) => `SHIFT + PART ${n} เลือก Operator ${n} ของ Part FM-X ที่เลือกอยู่ (ไม่ใช่ MUTE)`,
  fmOpen: (n: number) => `EDIT เปิดหน้า FM-X Settings ของ PART ${n} (Algorithm ของร้าน, Feedback)`,
  fmAlgorithm: (n: number, name: string) => `เลือก Algorithm ของร้าน แบบที่ ${n} ${name} (ไม่ใช่ของ Yamaha)`,
  fmFeedback: (v: number) => `เลือก Feedback ตอนนี้ ${v}`,
  fmData: "ปุ่มหมุน DATA ตั้งค่าที่เลือกใน FM-X Settings ใช้ลูกศรเพื่อหมุน",
  fmExit: "EXIT ออกจากหน้า FM-X Settings",
  mixOpen: "เปิดหน้า Mixing ตั้ง Pan, Rev Send, Kbd Ctrl, Cutoff และ Res ของแต่ละ PART",
  mixCell: (part: number, field: string, v: string) => `เลือก ${field} ของ PART ${part} ตอนนี้ ${v}`,
  mixData: "ปุ่มหมุน DATA ตั้งค่าที่เลือกในหน้า Mixing ใช้ลูกศรเพื่อหมุน",
  mixExit: "EXIT ออกจากหน้า Mixing",
  mixTab: (t: number) => (t === 1 ? "Mixing 1: Pan, Rev Send และ Kbd Ctrl" : "Mixing 2: Cutoff และ Res ของแต่ละ Part"),
  kbdCtrl: (part: number, on: boolean) => `Kbd Ctrl ของ PART ${part} ตอนนี้${on ? "เปิด มีเสียงจากคีย์" : "ปิด ไม่มีเสียงจากคีย์"} กดเพื่อสลับ`,
  memoryMissing: (name: string) => `${name} ยังไม่มีในหน้านี้`,
  scene: (n: number, store: boolean) => (store ? `เก็บค่าปัจจุบันไว้ที่ SCENE ${n}` : `เรียก SCENE ${n}`),
  readyMap: "ใช้เลข CC ตามเอกสาร Yamaha กับปุ่มบนหน้า ยังไม่ได้ทดสอบกับเครื่องจริง",
} as const;

export const FANTOM_LABELS = {
  panKnob: (n: number) => `ปุ่มหมุน PAN ของ ZONE ${n} ใช้ลูกศรเพื่อหมุน`,
  ctrlKnob: (job: string, zone: number) => `ปุ่มหมุน ${job} ของ ZONE ${zone} ใช้ลูกศรเพื่อหมุน`,
  levelFader: (n: number) => `สไลเดอร์ LEVEL ของ ZONE ${n} ใช้ลูกศรเพื่อเลื่อน`,
  knobMode: (mode: string) => (mode === "CTRL" ? "ปุ่มหมุนทำหน้าที่ CTRL ของ ZONE ปัจจุบัน" : "ปุ่มหมุนทำหน้าที่ PAN และสไลเดอร์ทำหน้าที่ LEVEL"),
  split: (state: "off" | "armed" | "on") =>
    state === "on" ? "SPLIT เปิดอยู่ กดเพื่อปิด" : state === "armed" ? "SPLIT รอคีย์ กดคีย์เพื่อตั้งจุดแบ่ง หรือกดอีกครั้งเพื่อยกเลิก" : "SPLIT กดแล้วกดคีย์เพื่อตั้งจุดแบ่ง",
  padMode: "PAD MODE กดแล้วเลือก Pad เพื่อเปลี่ยนหน้าที่ของ Pad",
  transpose: (held: boolean) =>
    held ? "TRANSPOSE กดค้างอยู่ OCTAVE DOWN / UP จะเลื่อนครึ่งเสียง แตะอีกครั้งเพื่อปล่อย" : "TRANSPOSE แตะเพื่อกดค้าง แล้วใช้ OCTAVE DOWN / UP เลื่อนครึ่งเสียง",
  octave: (button: "DOWN" | "UP", transposeHeld: boolean) =>
    `OCTAVE ${button}: ${transposeHeld ? "TRANSPOSE" : "OCTAVE"} ${button === "UP" ? "ขึ้น" : "ลง"} · กด DOWN กับ UP พร้อมกัน = กลับค่าเดิม`,
} as const;

/** Names used for the USB connect button on both pages, so the button says what it does. */
export const connectLabel = (status: string) => `${status} · เล่นจากคีย์บอร์ดจริงผ่าน USB ยังไม่ได้ทดสอบกับเครื่องจริง`;
