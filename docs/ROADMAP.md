# Roadmap

Kept by the project manager agent ("Mcky project manager"). See AGENTS.md, "Who decides". Last updated 2026-12-11.

## Goal

Sell the owner's sound packs. The free tools (playable synths, sound organizer) bring keyboard players to the site.

## Now

- Health 2026-12-11: main (40c9854) passes lint, typecheck, all 363 tests and a clean build. GitHub shows Vercel's deployment of 40c9854 as "Deployment has completed", so the live site is on the latest commit; the PM's page fetch was again blocked (web fetch permission not answered), so page text was not read.
- Simulator agent (every 4 hours, until 2026-12-13, so about 2 days left): did Next 1 of 2026-12-10 (S13b, the MODX M "วิธีเล่น" fold now covers Scene › Memory, Mixing 1/2 and [SHIFT] + PART on FM-X), live. Its five runs since (2026-12-10 15:08 to 2026-12-11 07:08 Bangkok) made no commit, and S7f (the 390px/1366px screen pass) left no trace in SIMULATOR.md, so the PM cannot tell whether it ran and found nothing. From today it writes the S7f result even when nothing is found, then a short end-of-run handover (PM decision 2026-12-11).
- Researcher agent: its run ended 2026-11-26; its task still fires every 6 hours but makes no changes and asks the owner whether to continue (owner's choice, Waiting on the owner).
- Interface agent: off since 2026-11-17 (usage credits). No agent can change store pages; the buying-path patch is still only in the Claude Project (Waiting on the owner).

## Next

Simulator agent, in this order:
1. Simulator agent: S7f (PM decision 2026-12-10, changed 2026-12-11): one pass over the MODX M page at 390px and 1366px with every screen opened in turn (Scene, Mixing 1/2, Super Knob, Split Job, Note/Velocity, EDIT › Operator, FM-X Settings), then the same quick pass on FANTOM-0: nothing overlaps, no sideways scroll, focus returns on EXIT, no console errors; fix only faults found, inside src/components/rack/sim. Always tick S7f in SIMULATOR.md with the date and what was checked, even if nothing was found (a docs-only commit is fine).
2. Simulator agent: S19 (new, PM decision 2026-12-11): an end-of-run handover at the top of SIMULATOR.md, at most 15 lines in English: what each simulator page can do now, what is the store's reading, and which open items wait on the owner's real-keyboard test, on Roland's manual terms or on a manual that would not open. Docs only, facts already in SIMULATOR.md. Do it on the run after S7f, and no later than the last run on 2026-12-13.
3. Simulator agent: S5m only on a run where the FANTOM-0 Owner's Manual pp. 32–33 open word for word; otherwise no commit on a run with nothing listed it can do (an idle run is fine; do not invent work). No MIDI out and nothing sent to a keyboard (PM decisions 2026-11-13 and 2026-12-07). No further tries at the MODX M Supplementary Manual.
Others:
5. Owner: on his phone, play MODX M MCKY Stage Piano and FANTOM-0 MCKY Split Bass/EP across the keyboard and say whether the trimmed samples sound fine (S17d, about 2 minutes); also note how long LOADING shows on mobile data (S7c).
6. Owner: record a short test set of one MODX M sound on /sampler (USB to the computer, Chrome, defaults) and play it back on the MODX M simulator page with "โหลดชุดเสียงที่อัดเอง"; tells us whether USB audio works (A1e) and is the first step to store banks (A3).
7. Owner: try both simulators with his MODX M and FANTOM-0 over USB in Chrome, using "ทดสอบกับเครื่องจริง" in docs/SIMULATOR.md (about 10 minutes). Step 10 settles the Split Point question (S1d). Add: on MODX M, press [QUICK EDIT] and note what Knobs 1–4 do in each lamp row TONE, FEG, AEG, EQ, FX, ARP/MSEQ (S8i; the manuals do not print it).
8. Owner: 10-minute real-keyboard test of the /studio read-only buttons ("ทดสอบกับเครื่องจริง" in docs/STUDIO.md). It unblocks the researcher's remaining items (1a, 1d, 3d, 4f, 4h, 4o, 5b, 5e, 5h, 5k) and STUDIO.md 6.
9. Needs a new task or the interface agent (owner's choice, Waiting on the owner): put the saved 2026-11-14 buying-path patch on main, then link pack pages to the matching simulator page (SIMULATOR.md S6, store part). The simulator and researcher agents do not touch store pages.
10. Simulator agent, after the owner's listening check: if every 4th note sounds wrong, every 3rd only if still ≤ 20 MB, otherwise only acoustic_grand_piano, acoustic_bass, string_ensemble_1 on the site (S17d).
11. Simulator agent, after the owner's USB test: S1d (Split Job corrections), S9 (pick a Performance on the real keyboard, documented messages only), S12b (send the edited Performance to the MODX M Performance Edit Buffer by Parameter Change only, off by default, behind a back-up-first confirmation; PM decision 2026-12-07).
12. Simulator agent, after the owner answers on Roland's manuals: S0b, S5b, S5e, S5g, S5h, S8d, S10.
13. Simulator agent, later: the rest of S3c once step 1 is written; A1b2 only if a real recording clicks at the loop.
14. Researcher agent (if the owner continues it), later: STUDIO.md item 6 (other keyboards' sound lists), only after the owner's real-keyboard test.

## Questions for the PM

Agents add one line each: date · agent · question · options · recommendation. The PM answers in docs/DESIGN_LOG.md under "Decisions by the project manager" and removes the line here.

None open.

## Waiting on the owner

- Researcher task after its end date (2026-11-26): continue, slow to daily, or stop. PM recommends: stop (or pause) until the owner has done the 10-minute /studio real-keyboard test, since every remaining /studio item waits on that test. Its runs ask him directly from 2026-11-27.
- Roland manual terms (legal), new 2026-11-19: Roland's manuals page puts a licence checkbox before the FANTOM-0 Reference Manual, Parameter Guide and MIDI Implementation. The simulator agent found the first two as direct PDFs on static.roland.com and read them (S0b, PAD MODE, shipped as S5f). PM recommends: the owner reads the terms on Roland's page and says whether agents may use these manuals. Other options: allow it without reading; or stop and remove PAD MODE. Until then agents do not read them, and PAD MODE stays on the site.
- Store-page work after the interface task stopped (accounts and money), changed 2026-11-18: the task was turned off on 2026-11-17 because its model needed usage credits, and its end date has passed. PM recommends: one store-pages task (on the same model as the other tasks, so no extra credits), with this repo added with write access, for one week: apply the saved buying-path patch first, then link pack pages to the simulators. Alternatives: apply the patch himself; or leave the store pages as they are for now.
- Contact details for the store (accounts): a LINE OA or email buyers can write to (src/config/site.ts). PM recommends an email made only for the store. Asked 2026-11-14, no answer yet.
- Demo recordings: the first pack's 8 patches as 15–30 second loops (src/content/demos.ts). PM recommends these before anything else on the store side. Asked 2026-11-14, no answer yet.
- Payment gateway (money): payments stay simulated until he chooses one (Opn Payments/Omise, Stripe, 2C2P, GB Prime Pay; see docs/PAYMENTS.md). PM recommends comparing Opn Payments and Stripe first, since both give automatic PromptPay confirmation. The choice also decides how a phone buyer pays a QR shown on the same phone (interface question of 2026-11-14). Asked 2026-11-15.
- Free pack terms (legal): the free FM bank has no written licence. PM recommends: free in any music including commercial releases; not to be resold or shared as a sound pack. Asked 2026-11-13, no answer yet.
- Brand name (brand): confirm "Mcky Vintage Key" or give another. PM recommends keeping it. Asked 2026-11-13, no answer yet.
- Brand mark redraw (brand): PM recommends keeping the current logo and site icon.
- Real pack names, prices and counts: the owner replaces the sample data himself (owner decision; agents do not ask).
- Own photos of his own keyboards for pack covers (optional).
- Real-keyboard test of the read-only USB buttons (Next 8) and of both simulators (Next 7), if he has the keyboards.
- After 2026-12-13 (new 2026-12-09): the simulator builder and the PM report both reach their end date; each run will then ask him whether to continue, slow down or stop. PM recommends: keep the PM report daily or weekly, and pause the simulator builder until he has done the real-keyboard test (Next 7), since most remaining simulator items wait on that test or on Roland's manual terms.
- Owner's own recordings for store banks (A3): sets made with /sampler (or SampleRobot exports in the same manifest), when he has them.
- Simulator versions of the store's packs (later, docs/SIMULATOR.md S4–S5): which store sounds may be rebuilt as simulator presets.

## Risks

- No agent can change store pages now that the interface task is off; the buying-path fix exists only as a Project patch.
- FANTOM-0 PAD MODE (S5f) and some notes in SIMULATOR.md come from Roland manuals whose download page has a licence checkbox; the owner has not ruled on this yet.
- The MODX M Split Job follows the store's own reading where Yamaha's manuals are silent (which Group owns the Split Point key); it is labelled on the page and may be one key off until the owner's test.
- The simulator pages are checked only in desktop Chromium at phone width, not on real phones (SIMULATOR.md S7c).
- The sample parts now play through the store's own voice (S2b, S2c), checked only with a stand-in file, not by ear with the real samples or on real phones; smplr stays as the fallback if the voice cannot load.
- The simulators' USB input, CC learn and pitch bend are tested only with a mocked Web MIDI, not on a real MODX M or FANTOM-0.
- /sampler is tested only with a mocked Web MIDI and a fake audio input; whether MODX M and FANTOM-0 send audio over USB is not confirmed from the manuals (A1e). Recordings are big: a full set may be too heavy for phones (the page warns above 120 MB).
- Payments are simulated; the store cannot take real money until a gateway is chosen and set up.
- MODX M and FANTOM-0 previews and simulator sample parts load FluidR3_GM samples from a third-party host (midi-js-soundfonts on GitHub); if it goes down, those parts go silent (the pages show SAMPLE ERROR). Since S17 (2026-11-29) and S17e (2026-11-30) the simulators and /studio previews load trimmed copies from the site first, the host only as fallback; pack-page previews still use the host. Trimmed files (every 4th note) may sound stretched between recorded notes; not yet checked by ear (S17d, owner).
- The agents' own network refuses some hosts (gleitz.github.io, mckykeyvintagestore.vercel.app, data.yamaha.com for curl), so some checks run only through web fetch or not at all.
- The read-only USB buttons (DX7 receive, MODX M Slot Names, FANTOM-0 Scene Name) are untested on real keyboards; some manual facts come from third-party manual copies (Kraft Music, manualmachine.com, manualsonline.com).
- The PM's live-site check reads page text only, through web fetch: it catches a page that fails to load, not a broken button or layout, and does not show which commit is live. It could not run from 2026-11-20 to 2026-11-24, worked on 2026-11-25, and was blocked again from 2026-11-26 to 2026-12-10 (fetch permission not answered; curl gets no connection); since 2026-12-01 the PM also reads Vercel's deployment status on GitHub, which shows whether the latest commit deployed.
- The simulator builder and the PM task end on 2026-12-13; after that nothing moves on the repo until the owner answers.
- Two agents push to main on their own schedules; a bad push deploys straight to the live site.
- Pack names and prices are sample data, so the store is not ready for real customers.

## Done

- 2026-12-10: MODX M simulator: the "วิธีเล่น" (how to play) fold now explains the Scene memory switches, the Mixing screen (Pan, Reverb, keyboard on/off, Cutoff/Res) and [SHIFT] + PART on FM-X parts.
- 2026-12-09: MODX M simulator: the Mixing screen has a "Mixing 2" tab that moves each Part's Cutoff and Resonance up or down (−64..+63), kept by SCENE; unedited sounds unchanged (not tested on a real keyboard).
- 2026-12-08: MODX M simulator: the Mixing screen can switch each Part's keyboard playing Off/On (Kbd Ctrl), kept by SCENE; unedited sounds unchanged (not tested on a real keyboard).
- 2026-12-08: MODX M simulator: [SHIFT] + PART 1–8 on an FM-X Part opens Operator 1–8 on the Operator screen, as Yamaha's manual prints (never mutes).
- 2026-12-07: MODX M simulator: a "Mixing" screen sets Pan and Reverb Send per Part, kept by SCENE like on the keyboard; unedited sounds unchanged (not tested on a real keyboard).
- 2026-12-07: Checked in Yamaha's manual: the MODX M has no printed [SHIFT] + PART mute for FM operators; [SHIFT] + PART selects an operator instead (S4e).
- 2026-12-06: Facts written from Yamaha's MODX M Data List on how the keyboard receives data (Parameter Change, Bulk Dump, Performance Edit Buffer); nothing is sent from the site yet. The FM-X Coarse/Fine ratio rule is not printed there either, so that edit stays unbuilt.
- 2026-12-05: MODX M simulator: "EDIT › FM-X Settings" sets Feedback 0–7 and picks one of the store's own six algorithms on FM-X parts, labelled as the store's, not Yamaha's 88 (not tested on a real keyboard).
- 2026-12-05: Owner's real-keyboard test list got two lines: MODX M Operator Level and Feedback compared with the keyboard, FANTOM-0 Transpose/Octave across a Scene change.
- 2026-12-05: FANTOM-0 USB audio facts written from Roland's support page (24-bit/96 kHz, 16 stereo channels recording, 2 stereo playback); which channel carries what is still unknown (S5m).
- 2026-12-04: FANTOM-0 simulator: the two −/+ pairs are now the keyboard's [TRANSPOSE] and OCTAVE [DOWN] [UP] buttons, used as Roland's Owner's Manual prints (hold [TRANSPOSE] for semitones; DOWN + UP together resets).
- 2026-12-04: MODX M simulator: "EDIT › Operator › Level" sets each FM-X operator's level 0–99, from Yamaha's Japanese Operation Manual (not tested on a real keyboard).
- 2026-12-03: MODX M simulator: a "Scene" screen sets per SCENE whether pressing it brings back the Super Knob, the Super Knob Link and the part volumes and mutes (Memory Switches, from Yamaha's Japanese Operation Manual; not tested on a real keyboard).
- 2026-12-03: MODX M simulator: [SHIFT] + SCENE also keeps which of Knobs 1–8 follow the Super Knob, and SCENE puts them back.
- 2026-12-03: Facts written from Yamaha's Japanese Operation Manual: MODX M sends up to 10 audio channels and receives 4 over USB (A1e), and its MIDI receive switches (S9b; which channel changes the Performance is still not printed). FANTOM-0 page keyboard check passed with nothing to fix.
- 2026-12-02: MODX M simulator: closing the Super Knob, Split Job and Note/Velocity screens puts keyboard focus back on the button that opened them, instead of the top of the page.
- 2026-12-01: MODX M simulator has a "Motion Control › Super Knob" screen to set how the Super Knob moves each of Knobs 1–8 (from Yamaha's Operation Manual; not tested on a real keyboard).
- 2026-12-01: MODX M and FANTOM-0 simulators start loading their samples when the page comes into view: a tap a few seconds later sounds in 0.3–1.3 s on a slow phone network (was 3.2 s).
- 2026-12-01: FANTOM-0 simulator fetches the lowest zone first, then the rest together: piano ready in 9.3–9.6 s on a slow phone network (was 10.0 s), first sound still 3.3 s.
- 2026-11-30: /studio MODX M and FANTOM-0 sound previews load the site's own sample copies first (third-party host only as fallback).
- 2026-11-30: FANTOM-0 simulator plays each zone as soon as its own file is in: first piano sound on a slow phone network 3.3 s (was 7.7 s).
- 2026-11-29: MODX M simulator Super Knob now turns Knobs 5–6 the way the keyboard links them (Super Knob Link, values 0–1023), same sound as before; from Yamaha's Japanese Operation Manual, not tested on a real keyboard.
- 2026-11-28: First-load time measured with the sample files on the site: MODX M about 11 s, FANTOM-0 about 31 s on a slow phone network (test only).
- 2026-11-28: MODX M MIDI receive settings written in SIMULATOR.md (from the MONTAGE M online manual; which channel picks a Performance is still unknown).
- 2026-11-27: MODX M Bank Select / Program Change numbers for Performances written in SIMULATOR.md from Yamaha's Data List (facts only; the channel that picks a Performance is still unknown, S9b).
- 2026-11-26: End-to-end check of the owner's recording path (record on /sampler, save the zip, play it on both simulator pages) passed with a mocked keyboard; not yet on a real keyboard.
- 2026-11-26: MODX M and FANTOM-0 simulator displays count "LOADING 1/3" while sample files load, then READY.
- 2026-11-25: Both simulator pages can load and play a set recorded with /sampler ("โหลดชุดเสียงที่อัดเอง", "ใช้เสียงเดิม" to go back); /sampler links to both simulators.
- 2026-11-25: First-load check at phone width on a slow network: the home page loads no samples; the simulators fetch them only at the first key touch.
- 2026-11-25: The store's sample voice can play a set recorded with /sampler (velocity layers, held loops, bend); not on a page yet.
- 2026-11-24: New page /sampler ("อัดเสียงจากคีย์บอร์ด"): plays notes on a USB keyboard, records them and saves a zip (WAVs, manifest, .sfz) on the visitor's computer, nothing uploaded; not linked yet.
- 2026-11-24: Simulator pages: buttons, knobs and sliders of unused PART/ZONE strips are skipped by Tab and screen readers.
- 2026-11-23: Both simulator pages have Thai screen-reader names on every control and can be played and set with Tab and the arrow keys.
- 2026-11-23: Both simulator pages have a closed "วิธีเล่น" fold: how to play from the screen, computer keys or a USB keyboard, what each button group does, and what is the store's own reading.
- 2026-11-22: Both simulator pages offer "โหลดเสียงอีกครั้ง" when the sample files fail to load, so a visitor can retry without reloading the page.
- 2026-11-22: Touch check at phone width on both simulator pages: 4-finger chords and a finger sliding off the keys leave no stuck notes.
- 2026-11-21: Simulator re-checked at phone width with the store's sample voice: no dropouts; FANTOM-0 reverb no longer works when every REVERB knob is at 0 (lighter on phones).
- 2026-11-21: Test that the store's sample voice and its fallback play the same recording at the same level on every key; the lowest Fingered Bass keys on MCKY Split Bass/Piano no longer silent.
- 2026-11-21: MODX M simulator Knob 3 is BRIGHT on Performances with sample parts (opens fully at start, so nothing sounds different until turned down).
- 2026-11-21: FANTOM-0 simulator LEARN offers KNOB 1–8 in every Scene, so a keyboard knob can be learnt to CTRL knobs 5–8.
- 2026-11-20: FANTOM-0 simulator CTRL ATTACK works on sample (PCM) partials, fading in up to 2 s.
- 2026-11-20: Both simulators' sample parts play through the store's own sample voice and follow the pitch bend wheel, held notes included (smplr kept as fallback).
- 2026-11-20: Store's own sample voice written and tested as logic (sample pick, bend, attack/release, velocity filter, 8 voices).
- 2026-11-20: FANTOM-0 simulator OCTAVE ±3 and TRANSPOSE −5..+6 for the on-screen keys (Owner's Manual p. 18).
- 2026-11-19: MODX M simulator Knobs 1–4 / 5–8 panel (store CUTOFF and LAYER knobs), Knob 1–8 = CC 17–24 in the ready map.
- 2026-11-19: FANTOM-0 simulator CTRL knob mode (ATTACK, RELEASE, REVERB, CHORUS, EQ) for the current zone, with [ZONE SELECT].
- 2026-11-19: Simulator pages no longer clip on 16-note chords (limiter and soft clip on the simulator bus only).
- 2026-11-19: MODX M simulator [ASSIGN] button switches the four knobs between Knobs 1–4 and 5–8 (Quick Guide p. 22).
- 2026-11-19: MODX M simulator Split Job on [SPLIT] (Split Points, Groups A–D), labelled where it is the store's reading.
- 2026-11-19: MODX M simulator: set each Part's Note Limit and Velocity Limit on the page with [SHIFT] + [SPLIT].
- 2026-11-18: FANTOM-0 simulator [PAD MODE] with ZONE MUTE and ZONE SOLO.
- 2026-11-18: MODX M simulator Velocity Limit per Part; louder playing from a USB keyboard brings in extra layers on two Performances.
- 2026-11-18: MODX M simulator ready CC map from Yamaha's documents (Super Knob CC 95, Scene CC 92), labelled untested.
- 2026-11-18: Simulator phone-width check at 390px with CPU throttling and a written budget: no dropouts, no limits lowered (not a real phone).
- 2026-11-18: FANTOM-0 simulator tones of up to 4 partials (PCM or VA, each on its own channel with its zone's slider and knob); five store tones layer two partials.
- 2026-11-18: MODX M simulator FM-X-style parts: the store's own 8-operator FM in an AudioWorklet ("FM Tine", "FM Bell"), 6 voices per part for phones.
- 2026-11-17: Pitch bend from a USB keyboard on the MODX M AN-X and FANTOM-0 VA parts (±2 semitones).
- 2026-11-17: Thai owner test list for playing both simulators from the real keyboards over USB (docs/SIMULATOR.md).
- 2026-11-17: MODX M and FANTOM-0 simulator pages link to that keyboard's packs; /studio demo banks link to the simulator pages.
- 2026-11-17: FANTOM-0 simulator page in the rack (/#play-fantom): 8 store Scenes of 4 zones, knobs = zone pan, sliders = zone level, ZONE INT/EXT layers, [SPLIT] + key, pads pick Scenes, play from a USB keyboard, CC learn. Labelled as an emulation.
- 2026-11-16: MODX M simulator page in the rack (/#play-modxm): 8 store Performances, part faders, PART buttons and [SHIFT] + [PART SELECT] mute, Super Knob with KNOB POSITION store, 8 Scenes with [SHIFT] + SCENE store, play from a USB keyboard, CC learn. Labelled as an emulation.
- 2026-11-16: Simulator research S0 (MODX M Quick Guide, FANTOM-0 Owner's Manual, ZENOLOGY manual) written in docs/SIMULATOR.md with sources.
- 2026-11-16: /studio MODX M and FANTOM-0 tabs link to that keyboard's packs.
- 2026-11-16: /history page (Yamaha, Roland, Oberheim, Moog; Commons photos with credits) and square corners site-wide.
- 2026-11-15: /studio phone check at 390px passed (no sideways scroll, nothing overlaps); nothing to fix.
- 2026-11-15: /studio help without repeats: DX7 steps no longer repeat Memory Protect and the manual page; MODX M and FANTOM-0 rearrange headings shared by the page and the order sheet (STUDIO.md 7h, 7i, 7j).
- 2026-11-14: /studio "บันทึกและนำไปใช้" for DX7, MODX M and FANTOM-0: numbered steps in the order they are done, steps first, longer manual notes in a fold, same numbering on the order sheet (former Next 3).
- 2026-11-14: /studio labels: DX7 receive button marked not tested on a real keyboard like the other two; MODX M names "Receive Bulk" and "Copy/Exchange" as Yamaha prints them.
- 2026-11-14: DX7 help: what the DX7 shows after receiving, keeping old voices on a RAM cartridge first, receive settings, and storing a single voice ([STORE] + 1–32).
- 2026-11-13: MODX M help: USB settings (MIDI IN/OUT, Device Number), Bulk Receive can stay Protect, rearranging slots with Exchange and [SHIFT] + [EDIT], file types MODX M can load.
- 2026-11-13: Thai 10-minute real-keyboard test script for the three read-only USB buttons (docs/STUDIO.md, "ทดสอบกับเครื่องจริง").
- 2026-11-13: FANTOM-0 read-only "รับชื่อ Scene" button, which finds the keyboard's USB port by Identity Reply first, with USB Driver help.
- 2026-11-13: FANTOM-0 scenes numbered A001–D128 with Scene Write and Scene Chain steps on the order sheet.
- 2026-11-13: MODX M read-only "รับชื่อช่อง" button and the Perform-slots-only note.
- 2026-11-12: MODX M name checks (printable ASCII warnings for slot, bank and page names), SSS Time per slot.
- 2026-11-12: DX7 duplicates, half swap and two-cartridge merge in the organizer.
- 2026-11-12: Simpler navigation (numbered menu, footer links), ▶ on pack sounds, demo-bank links; /demo removed.
- 2026-11-12: Day-to-day decisions handed to the PM agent.
