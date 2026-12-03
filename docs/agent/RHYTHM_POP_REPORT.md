# RHYTHM POP renewal

2026-12-03 KST · Local implementation and verification recorded. No push or deployment.

## Scope and baseline

Start: clean `main`, HEAD `3b2e3e350fb5ea4666e20996d37d30e4dd848c1f`, ten existing local commits ahead of `origin/main`. Fetch and fast-forward-only pull completed without changing that baseline. Existing user work and prior commits were retained.

The old Rhythm used one repeating percussion/bass pattern with pitches tied to chart lanes. Difficulty changed music BPM (90/120/150/180), so four difficulties were four different playback timelines rather than one song with four charts. It had tap-only scoring, no held-lane state, and no sustained-note gameplay. The old v1 chart counts were 52/141/241/450. The old score data remains compatible only with those legacy charts.

Actual baseline screenshots and dimensions are in ignored `outputs/rhythm-pop/before/`. At 320×568 the old host was 314px high with 625px content; at 844×390 it was 214px with 464px content. These were measured browser dimensions, not inferred from CSS.

## Implementation

The independent Rhythm window, Game launcher and all common Window/Genie controllers are retained. `Rhythm.tsx` and `rhythm.css` now provide the deep-navy/pastel song-selection screen, four original CSS covers, explicit preview, carousel buttons and touch swipe, four chart choices, compact selected-chart best, named records/help/settings dialogs, gameplay HUD, four colored lanes/pads, holds, feedback, pause overlay and graded result. No new Dock item or application window was introduced.

`rhythmSongs.ts` owns four compositions and sixteen charts. `rhythmAudio.ts` renders the chosen composition once to PCM and plays an `AudioBufferSourceNode`; `rhythmTimeline.ts` maps high-resolution input timestamps to the audio output clock. `rhythmEngine.ts` owns deterministic judgments; `rhythmInput.ts` tracks separate input sources; `rhythmRecords.ts` owns versioned data; `useRhythmPop.ts` manages the playback lifecycle.

The existing shared `getPlayAudio` context is reused with separate Rhythm gain nodes. The now-unreferenced old `toneBuffer`, `PlayAudio.tone`, tone cache and `"tone"` voice variant were removed after Graft and text-reference checks. Drum sample loading, acoustic voices, limiter and percussion behavior were retained. No dependency or lockfile change was needed. Existing public audio files and their licenses were not deleted.

## Four actual music sources

See [production/provenance](RHYTHM_POP_MUSIC.md). These are original score-driven, synthesized compositions with distinct motifs, responses, harmony, bass and percussion, intro/theme/build/drop/variation/outro forms and a natural ending. They are not commercial recordings or acquired song files.

| Song | Direction | BPM | Actual score length |
| --- | --- | ---: | ---: |
| Candy Rush | Electro pop | 128 | 75.000s |
| Neon Drive | Future bass | 150 | 76.800s |
| Pixel Party | Chiptune EDM | 160 | 72.000s |
| Hypernova | Drum & bass | 174 | 77.241379s |

Only a Preview/Play/Resume action starts music. Preview plays twelve seconds of the actual drop and stops on song switch, Play, inactive window, minimize, close, page hiding or blur. Offline preparations are serialized and stale requests do not start playback. There is one cached rendered song; cold preparation shows actual indeterminate loading. Website BGM remains disabled.

Format: 32kHz stereo float PCM; new hosted audio-file bytes: **0**. Cached final PCM: 18,432,000–19,773,800 bytes. This excludes temporary OfflineAudioContext nodes/buffers and browser overhead. Network MP3 decoding is not used for these new songs. The main lazy Rhythm bundle is 43,689 bytes JS and 16,226 bytes CSS raw, measured from the verified production build.

Music is normalized to 0.72 peak; the active input-effect set is capped at eight, at 0.032 each, with a 14ms eviction fade. The eight-voice sum budget is below 1; retiring fades and mixed live-output peak are not included in that analytical bound. Digital headroom analysis is separate from physical audio, subjective loudness and another app's audio. Actual listening quality, musical enjoyment and human assessment of chart difficulty remain **UNKNOWN**. Automated waveform/playback checks do not substitute for listening.

## Sixteen real charts

Charts select actual composition onsets; no random chart placement is used. Every head and hold endpoint is on the musical grid. Same-lane release gaps are at least two sixteenths; difficult patterns add other musical voices, chords and holds without changing audio playback speed. Full metadata is in `outputs/rhythm-pop/chart-metadata.json`.

| Song | Difficulty | Notes | Holds | Notes/s | Max chord |
| --- | --- | ---: | ---: | ---: | ---: |
| Candy Rush | Easy | 93 | 0 | 1.24 | 1 |
| Candy Rush | Normal | 208 | 5 | 2.77 | 2 |
| Candy Rush | Hard | 430 | 10 | 5.73 | 2 |
| Candy Rush | Expert | 576 | 20 | 7.68 | 3 |
| Neon Drive | Easy | 99 | 0 | 1.29 | 1 |
| Neon Drive | Normal | 161 | 6 | 2.10 | 2 |
| Neon Drive | Hard | 423 | 12 | 5.51 | 2 |
| Neon Drive | Expert | 654 | 24 | 8.52 | 3 |
| Pixel Party | Easy | 115 | 0 | 1.60 | 1 |
| Pixel Party | Normal | 329 | 6 | 4.57 | 2 |
| Pixel Party | Hard | 600 | 12 | 8.33 | 2 |
| Pixel Party | Expert | 794 | 24 | 11.03 | 3 |
| Hypernova | Easy | 97 | 0 | 1.26 | 1 |
| Hypernova | Normal | 239 | 7 | 3.09 | 2 |
| Hypernova | Hard | 559 | 14 | 7.24 | 2 |
| Hypernova | Expert | 823 | 28 | 10.65 | 3 |

Total: **6,200 notes / 168 holds**. Minimum same-lane head/release gap per song is 234.375 / 200 / 187.5 / 172.414ms on the dense charts; Easy gaps are longer. These are automated playability checks, not a promise that every person/device can comfortably play Expert.

## Input, judgments and timing contract

- Physical D/F/J/K map to cyan/pink/violet/yellow. Each lane maintains independent source ownership, so releasing one pointer does not release another pointer/key. Repeated keydown cannot farm points. IME/modifiers/editable targets are excluded by the existing input guard.
- Every valid empty-lane press still lights that lane/pad, but adds no fake judgment, score or combo change. CSS opacity releases over 140ms; a new press interrupts the fade. Pointer capture, exit, cancel, lost capture, blur and inactive-window cleanup are handled.
- Tap windows are inclusive ±45/90/140ms with sub-microsecond float tolerance. A hold requires its own head press, preserves that head grade and yields one score/count/combo unit at completion. Release up to 75ms before its tail is accepted; earlier release or cancellation fails. A failed hold cannot be rejudged.
- Pause stops music and freezes timeline/judgments, clears input, and suspends held notes. Explicit resume uses a one-second count-in and allows 180ms of song time to regrip the held lane. There is no automatic resume after minimize/activation.
- Score is `round(100000 × weighted / (100 × totalNotes))`; weights are 100/75/40/0. In-play accuracy uses completed outcomes only; final accuracy uses the whole completed chart. Chord combo outcomes are applied in musical order, independent of DOM key delivery order. S/A/B/C/D boundaries are 95/90/80/70%.
- Note position and progress are calculated from audio time, not accumulated frame deltas. Input uses normalized event timestamps and `getOutputTimestamp` when valid, otherwise the context clock. Offset −200…+200ms is applied once to both note display and judgment clock; it changes neither music rate nor duration. Note speed 0.75…2× changes visual travel only.
- Autonomous frame resolution has a 32ms input-delivery grace; event judgment windows remain unchanged. Native events delayed beyond that grace are not proven recoverable. Physical keyboard/touch, display, OS mixer, Bluetooth and speaker delay were not measured. No hardware-latency or universal FPS claim is made.

## Records and data preservation

The original `same-studio-rhythm-v1` bytes are never rewritten or deleted. Compatible legacy values are displayed separately. New `same-studio-rhythm-v2` records are keyed by song, difficulty, chart version and scoring version. New best compares only that compatible key. Settings/selection/result writes refresh the latest v2 data before applying their intended field updates, preventing the reproduced sequential stale-tab overwrite. LocalStorage is not an atomic multi-process transaction.

Corrupt preferences recover independently without discarding validated records. Valid older chart/scoring-version records remain separate. An unsupported outer schema is left intact. Deterministic tests cover these paths and v1 byte preservation; generated automatic-play records are confined to isolated QA contexts and are not user gameplay records.

## Verification ledger

Windows NT 10.0.26300, Node24.14.1/npm11.11.0. Generated reports, screenshots, WAV previews and videos are ignored under `outputs/rhythm-pop/`.

| Check | Observed result |
| --- | --- |
| Unit suite | 333/333 PASS, including thirteen new Rhythm checks and retained legacy validation |
| TypeScript | PASS |
| Affected ESLint | PASS |
| Five locales | New 22 keys × five; i18n10/10 and raw audit zero issues |
| Production build | PASS; pre-existing vinext middleware deprecation and route-classification notices |
| Rendered HTML | 28/28 PASS |
| Independent engine review | 16/16 actual charts at exact timestamps → 100,000/100%/full combo; boundaries/holds/cancel/chords/storage recovery PASS |
| Early Edge UI matrix | 269 checks / 76 layouts / 32 screenshots PASS after visual overlap/contrast fixes |
| All sixteen full-song browser runs | Edge158 normal motion + video: 16/16 PASS, 6,200 notes/168 holds, every chart 100,000 points/100%/zero MISS; runtime errors0 |
| Edge final normal-motion suite | 289/289 PASS, 76 layouts, 37 screenshots, runtime/HTTP errors0; software note recovery error0.107px after162.8ms deliberate stall |
| Windows WebKit final Rhythm suite | 232/232 PASS, 71 layouts, 15 screenshots, runtime/HTTP errors 0. Installed test engine has no Web Audio. |
| Windows Firefox on the Phase 3 build | 54/54 PASS on 161.0.1, including native D/F/J/K, layout, preview, pause and resume. The earlier layout probe failed. The consolidation's first process exited before BiDi connected. A fresh profile with `MOZ_HEADLESS=1` passed. |
| Edge signal analysis and current arcade smoke | 4/4 synthesized tracks PASS. Arcade smoke 17/17 PASS including song selection, v2 records, Minesweeper and 2048. |
| Rhythm tests on the Phase 3 source | Gameplay 77/77 and focused unit 13/13 PASS. Phase 3 unit 328/328, SSR HTML 28/28 and localization 10/10 reused against matching source hashes. |

The full-song suite used the final engine/PCM sources before cosmetic combo/countdown/result and key-contrast polish. That polish does not change notes, clock, input or scoring. A subsequent full chart and final UI checks validate the final build. Across recorded full-song samples, rAF median was 8.3ms, per-chart p95 8.8–9.0ms, and the largest observed gap was 285.1ms (other charts differ; raw arrays are retained). These are instrumented Windows Edge frame intervals with video, not a physical latency or universal smoothness guarantee.

The first UI run's nominal automated PASS did not establish visual quality: screenshot review found a 320px header/song overlap and insufficient contrast from shared shell/pressed CSS. Those issues were repaired, a title-overlap assertion was added and the matrix rerun. A focus-return check was also corrected to wait for next-frame restoration. WebKit then exposed an actual activator-ownership issue: the dialog had remembered `document.activeElement`, which is not reliably the clicked button. The UI now stores `event.currentTarget` as its exact return target. Earlier failed reports remain separate evidence, not final passes.

## Adaptive and unchanged scope

Menu/gameplay use the actual independent window area, container queries and flex sizing. Small menus use four compact chart choices and an accessible icon preview. Actual gameplay allocates remaining height to all four lanes and keeps 44px pads. Extreme text enlargement can use accessible internal scroll. The game board remains navy in Light/Dark/System; global theme, locale and text settings do not reset the selected song or game data. Decorative motion respects reduced motion; essential falling notes and input feedback remain usable.

The intro, clock/calendar/logo/wallpaper, Dock icons/order/magnification, app portfolio, support/policy routes, rounded font files, Drum Studio UI, Minesweeper Classic Silver, 2048 Soft & Cozy and common Window/Genie source files were not redesigned. Shared audio cleanup only removed the unused old tonal path. Regression coverage is limited to affected behavior, not an unrelated whole-site retest.

Physical macOS Safari/Chrome, iOS/iPadOS/Android/tablet/foldable touch hardware, safe areas, OS/browser zoom, screen reader, audio device interruption, long manual play and hardware output latency are **UNKNOWN**. Windows Playwright WebKit is an engine test, not actual Safari. Installed Windows Chrome was not present in any of the three standard program/user installation locations checked during this task; no browser was installed for this task.

## Delivery and execution metadata

Reviewed preview: [Phase 3 build](http://127.0.0.1:3013/) → Game → Rhythm. This build contains the same nine runtime, package and test files inspected at consolidation. Push, remote branch/tag creation, publication and deployment were **0**.

Approved roles actually invoked: `sol-high` core, `terra-medium` UI, `luna-high` localization, `sol-extra-high` independent integrity review, `luna-max` Firefox runner. They did not redelegate. Their configured model/effort combinations follow the checked role files. Provider-side runtime effort, manager model metadata, Fast service tier and actual billing/token totals are not exposed and remain **UNKNOWN**; no model/Fast setting was changed. Graft estimates and RTK compression are tool estimates, not billing measurements.

The local consolidation separated the dialog focus fix (`0bebe5d`), gameplay feedback (`152d5d6`), dedicated tests (`5ab2c0e`) and arcade smoke (`d9a473c`). This report and [current state](CURRENT_STATE.md) are recorded in the handoff commit. Consolidation evidence is in `outputs/pre-phase4-git/`, including `ff-retry/`, `games-edge/`, `rhythm-music/` and the focused unit log. Full-chart and Windows WebKit evidence remains in `outputs/rhythm-pop/`. User audition, human chart difficulty review and real-device QA remain outstanding.
