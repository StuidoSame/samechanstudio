# RHYTHM POP music source and production

2026-12-03 KST. These four compositions were authored for this repository as musical event scores and synthesized instruments. They contain no downloaded song, commercial artist recording, copied game chart, external album artwork, or third-party instrument sample. The existing Drum Studio CC0 files remain unchanged and are not needed by these songs.

## Source and use

The reproducible composition source is `app/components/play/games/rhythmSongs.ts`: separate melodies and answers, scales, chord progressions, bass figures, percussion patterns and six-part forms. `rhythmAudio.ts` implements the instruments, stereo placement, melodic echo, musical dynamics and final fade. The four covers are original CSS graphics in `rhythm.css`.

There is no acquired third-party music license or required third-party music attribution for these generated sources. No external music rights were assumed from a free-download label. Commercial website hosting, interactive game synchronization, browser delivery and editing of these original project sources require no additional third-party music asset permission. This provenance statement is not a legal originality certification or a claim that an external artist supplied the tracks.

## Actual playback format

| Song | Direction | BPM | Duration |
| --- | --- | ---: | ---: |
| Candy Rush | Electro pop | 128 | 75.000 s |
| Neon Drive | Future bass | 150 | 76.800 s |
| Pixel Party | Chiptune EDM | 160 | 72.000 s |
| Hypernova | Drum & bass | 174 | 77.241379 s |

The final playable asset is a stereo 32,000 Hz floating-point PCM `AudioBuffer`, rendered on demand in an `OfflineAudioContext`. It is synthesized music, not a recorded MP3/AAC/Opus release. Sixteenth-note source times drive both the musical arrangement and every difficulty chart. Changing difficulty never changes the song buffer, tempo, length or playback rate.

Only the explicitly selected preview/play action creates the live audio context and prepares music. One completed song is cached; pending offline renders are serialized and obsolete requests cannot begin playback. The preview uses the actual drop excerpt for 12 seconds. There are no new audio downloads or public music files: distributed audio file bytes **0**. Final PCM memory is 18,432,000–19,773,800 bytes per cached song, excluding temporary rendering nodes and instrument buffers. Cold preparation takes real time and shows an indeterminate preparation state; no fabricated percentage is displayed.

The renderer limits music peak to 0.72 and keeps the active input-effect set at eight, with each effect at most 0.032 and a 14ms eviction fade. Eight concurrent effects plus music sum to at most 0.976 at full game volume; this is an analytical budget, not a measurement of the mixed live output or retiring-voice overlap; it does not measure the operating system, physical speaker, another app's simultaneous audio, or subjective loudness. A 220 ms ending fade and short stop envelopes avoid abrupt hard cuts.

## Verification and limits

`npm run test:rhythm:music` renders all four actual sources in installed Windows Edge, checks exact duration to one sample, non-silent finite stereo signal, peak/RMS and clipped samples, and exports the actual 12-second excerpts as ignored WAV review files under `outputs/rhythm-pop/music/`. The source is preserved in version control; generated PCM/WAV and QA videos are ignored evidence.

Signal analysis, successful browser playback and event-grid correspondence do **not** establish listening quality, musical excitement, genre authenticity, mix balance on speakers/headphones, or enjoyable human chart difficulty. No human listening review was performed in this environment. Those checks remain **UNKNOWN** and require user audition and real play. Windows WebKit results are not macOS/iOS Safari results. Playback videos recorded with Playwright have no captured system audio and must not be presented as sound-synchronization recordings.
