import test from "node:test";
import assert from "node:assert/strict";
import { GAME_LEVELS } from "../app/components/play/games/minesEngine.ts";
import { RhythmRun, RHYTHM_HOLD_RELEASE, RHYTHM_REGRIP, rhythmGrade, rhythmJudgment, rhythmTravel } from "../app/components/play/games/rhythmEngine.ts";
import { RhythmInputState } from "../app/components/play/games/rhythmInput.ts";
import {
  commitRhythmPopSave, getRhythmRecord, loadRhythmPopSave, newLegacyRhythmSave, newRhythmPopSave, recordRhythmResult,
  RHYTHM_LEGACY_SAVE, RHYTHM_POP_SAVE, rhythmRecordKey, validateLegacyRhythmSave, validateRhythmPopSave,
} from "../app/components/play/games/rhythmRecords.ts";
import { composeRhythmSong, getRhythmChart, RHYTHM_SONGS } from "../app/components/play/games/rhythmSongs.ts";
import { calibratedRhythmTime, rhythmAudioClock, rhythmAudioPosition } from "../app/components/play/games/rhythmTimeline.ts";

const lane = (id, time, laneId = 0, endTime) => ({ id, lane: laneId, time, endTime });
const close = (actual, expected, epsilon = 1e-8) => assert.ok(Math.abs(actual - expected) < epsilon, `${actual} should be ${expected}`);

test("four original song scores have their actual tempo, sections, layers, and previews", () => {
  assert.deepEqual(RHYTHM_SONGS.map(song => [song.id, song.genre, song.bpm]), [
    ["candy-rush", "electro-pop", 128], ["neon-drive", "future-bass", 150],
    ["pixel-party", "chiptune-edm", 160], ["hypernova", "drum-and-bass", 174],
  ]);
  const phrases = new Set();
  for (const song of RHYTHM_SONGS) {
    assert.ok(song.duration >= 60 && song.duration <= 120);
    assert.ok(song.previewDuration >= 10 && song.previewDuration <= 15);
    assert.ok(song.previewStart > 15 && song.previewStart + song.previewDuration < song.duration);
    close(song.step, 15 / song.bpm);
    const events = composeRhythmSong(song.id);
    const voices = new Set(events.map(event => event.voice));
    for (const voice of ["kick", "snare", "hat", "bass", "chord", "lead", "counter", "riser"]) assert.ok(voices.has(voice));
    assert.ok(events.every(event => event.step * song.step < song.duration && event.steps > 0 && event.velocity > 0 && event.velocity <= 1));
    const previewStep = Math.round(song.previewStart / song.step);
    const build = events.find(event => event.voice === "riser");
    assert.ok(build.step < previewStep && build.step + build.steps === previewStep);
    const chorus = events.filter(event => event.step >= previewStep && event.step < previewStep + 32);
    assert.ok(chorus.some(event => event.voice === "kick") && chorus.some(event => event.voice === "counter"));
    assert.ok(events.filter(event => event.voice === "lead").some(event => event.step * song.step > song.duration - 2));
    phrases.add(JSON.stringify(chorus.map(({ step, voice, midi }) => [step - previewStep, voice, midi])));
  }
  assert.equal(phrases.size, 4);
});

test("all sixteen charts use real authored onsets without overlaps and increase density and chords", () => {
  let count = 0;
  for (const song of RHYTHM_SONGS) {
    const music = new Set(composeRhythmSong(song.id).map(event => event.step));
    let previousCount = 0;
    for (const [index, level] of GAME_LEVELS.entries()) {
      const chart = getRhythmChart(song.id, level);
      assert.equal(chart.songId, song.id);
      assert.equal(chart.level, level);
      assert.equal(chart.bpm, song.bpm);
      assert.equal(chart.duration, song.duration);
      assert.ok(chart.notes.length > previousCount);
      previousCount = chart.notes.length;
      const starts = new Map();
      const laneEnd = [0, 0, 0, 0];
      for (const [id, note] of chart.notes.entries()) {
        assert.equal(note.id, id);
        assert.ok([0,1,2,3].includes(note.lane));
        assert.ok(note.time >= 16 * song.step);
        assert.ok(id === 0 || note.time >= chart.notes[id - 1].time);
        const tick = Math.round(note.time / song.step);
        close(note.time, tick * song.step);
        assert.ok(music.has(tick));
        assert.ok(note.time >= laneEnd[note.lane] + 2 * song.step - 1e-8);
        laneEnd[note.lane] = note.endTime ?? note.time;
        assert.ok(laneEnd[note.lane] < song.duration - .75);
        if (note.endTime !== undefined) {
          assert.ok(note.endTime - note.time >= 4 * song.step - 1e-8);
          assert.ok(music.has(Math.round(note.endTime / song.step)));
        }
        starts.set(tick, (starts.get(tick) ?? 0) + 1);
      }
      assert.equal(Math.max(...starts.values()), [1, 2, 2, 3][index]);
      assert.equal(chart.notes.some(note => note.endTime !== undefined), level !== "easy");
      count++;
    }
  }
  assert.equal(count, 16);
});

test("sixteen live charts can be judged perfectly without any lane conflicts", () => {
  for (const song of RHYTHM_SONGS) for (const level of GAME_LEVELS) {
    const chart = getRhythmChart(song.id, level);
    const run = new RhythmRun(chart.notes);
    const inputs = new RhythmInputState();
    const events = chart.notes.flatMap(note => [
      { note, time: note.time, down: true },
      { note, time: note.endTime ?? note.time + .026, down: false },
    ]).sort((first, second) => first.time - second.time || Number(first.down) - Number(second.down));
    for (const { note, time, down } of events) {
      const source = `key:${note.lane}`;
      if (down) {
        assert.equal(inputs.press(source, note.lane), true);
        run.press(note.lane, time);
      } else {
        assert.equal(inputs.release(source), note.lane);
        run.release(note.lane, time);
      }
    }
    run.advance(chart.duration);
    assert.equal(run.complete, true, `${song.id} ${level}`);
    assert.equal(run.accuracy, 100);
    assert.deepEqual(run.score, {
      points: 100_000, combo: chart.notes.length, best: chart.notes.length,
      counts: { perfect: chart.notes.length, great: 0, good: 0, miss: 0 },
    });
  }
});

test("judgment uses exact inclusive signed boundaries and nearest unresolved lane notes", () => {
  assert.deepEqual([0, .045, .04501, -.09, .09001, .14, -.14001].map(rhythmJudgment), ["perfect", "perfect", "great", "great", "good", "good", "miss"]);
  assert.deepEqual([100, 95, 94.99, 90, 80, 70, 69.99].map(rhythmGrade), ["S", "S", "A", "A", "B", "C", "D"]);
  const run = new RhythmRun([lane(0, 2), lane(1, 2, 1), lane(2, 2.12)]);
  assert.equal(run.press(3, 2).length, 0);
  assert.equal(run.press(0, 2.10)[0].noteId, 2);
  assert.equal(run.press(0, 2.10)[0].noteId, 0);
  assert.equal(run.press(0, 2.10).length, 0);
  assert.equal(run.press(1, 2.14)[0].kind, "good");
  assert.ok(run.complete);
});

test("scores and accuracy count only real notes and use the correct denominator", () => {
  const run = new RhythmRun([lane(0, 1), lane(1, 2), lane(2, 3), lane(3, 4)]);
  run.press(0, 1);
  assert.equal(run.accuracy, 100);
  assert.equal(run.score.points, 25_000);
  run.press(0, 2.09);
  assert.equal(run.accuracy, 87.5);
  run.press(0, 3.14);
  run.press(1, 3.5);
  assert.equal(run.score.combo, 3);
  assert.equal(run.score.counts.miss, 0);
  run.advance(4.141);
  assert.equal(run.accuracy, 53.75);
  assert.equal(run.score.points, 53_750);
  assert.deepEqual(run.score.counts, { perfect: 1, great: 1, good: 1, miss: 1 });
  assert.equal(run.score.combo, 0);
  assert.equal(run.score.best, 3);
});

test("a completed hold counts once, accepts other lanes, and cannot auto-start from an early press", () => {
  const run = new RhythmRun([lane(0, 1, 0, 2), lane(1, 1.5, 3)]);
  assert.equal(run.press(0, .8).length, 0);
  assert.deepEqual(run.advance(1.05), []);
  assert.equal(run.visible(1.05, 1).find(note => note.id === 0).holding, false);
  assert.equal(run.press(0, 1.08)[0].stage, "hold-start");
  assert.equal(run.score.points, 0);
  assert.equal(run.visible(1.4, 1).find(note => note.id === 0).holding, true);
  assert.equal(run.press(3, 1.5)[0].kind, "perfect");
  assert.equal(run.release(0, 2 - RHYTHM_HOLD_RELEASE)[0].kind, "great");
  assert.ok(run.complete);
  assert.equal(run.release(0, 2).length, 0);
  assert.equal(run.visible(2, 1).length, 0);
  assert.equal(run.score.points, 87_500);
  assert.deepEqual(run.score.counts, { perfect: 1, great: 1, good: 0, miss: 0 });
  assert.equal(run.score.best, 2);
});

test("hold early lift, canceled pointer, and regrip timeout each consume one miss", () => {
  const notes = [lane(0, 1, 0, 2)];
  for (const [at, cancelled] of [[1.7, false], [1.99, true]]) {
    const run = new RhythmRun(notes);
    run.press(0, 1);
    assert.equal(run.release(0, at, cancelled)[0].kind, "miss");
    assert.equal(run.press(0, 1.2).length, 0);
    assert.equal(run.score.counts.miss, 1);
  }
  const resumed = new RhythmRun(notes);
  resumed.press(0, 1);
  resumed.suspend();
  resumed.resume(1.7);
  assert.equal(resumed.advance(1.7 + RHYTHM_REGRIP + .001)[0].kind, "miss");
  assert.equal(resumed.score.counts.miss, 1);
});

test("pause freezes holds and resumes with the same head quality after regrip", () => {
  const run = new RhythmRun([lane(0, 1, 0, 2), lane(1, 1.7, 2)]);
  run.press(0, .95);
  run.suspend();
  assert.deepEqual(run.release(0, 1.6, true), []);
  run.resume(1.6);
  run.press(2, 1.7);
  assert.deepEqual(run.press(0, 1.75), []);
  assert.equal(run.advance(2)[0].kind, "great");
  assert.equal(run.score.points, 87_500);
  assert.equal(run.score.best, 2);
});

test("combo ignores arrival order within the same chord and applies misses once", () => {
  const notes = [lane(0, 1), lane(1, 1, 1), lane(2, 1, 2), lane(3, 2)];
  const scoreFor = order => {
    const run = new RhythmRun(notes);
    for (const index of order) run.press(index, 1);
    run.advance(1.2);
    run.press(0, 2);
    return run.score;
  };
  assert.deepEqual(scoreFor([0, 1]), scoreFor([1, 0]));
  assert.deepEqual(scoreFor([0, 1]), { points: 75_000, combo: 1, best: 2, counts: { perfect: 3, great: 0, good: 0, miss: 1 } });
});

test("independent keys and multiple pointers only release lanes with no remaining owner", () => {
  const input = new RhythmInputState();
  assert.equal(input.press("key:KeyD", 0), true);
  assert.equal(input.press("key:KeyD", 0), false);
  assert.equal(input.press("pointer:1", 0), false);
  assert.equal(input.press("pointer:2", 1), true);
  assert.equal(input.press("pointer:3", 3), true);
  assert.deepEqual(input.pressed, [true, true, false, true]);
  assert.equal(input.release("pointer:2"), 1);
  assert.equal(input.release("key:KeyD"), undefined);
  assert.deepEqual(input.pressed, [true, false, false, true]);
  assert.equal(input.release("pointer:1"), 0);
  assert.deepEqual(input.clear(), [3]);
  assert.deepEqual(input.pressed, [false, false, false, false]);
});

test("output-timestamp mapping, elapsed resume time, offset, and note speed stay independent", () => {
  const context = { currentTime: 5, getOutputTimestamp: () => ({ contextTime: 4.95, performanceTime: 1970 }) };
  close(rhythmAudioClock(context, 2000, 1990), 4.97);
  close(rhythmAudioClock(context, 2000, performance.timeOrigin + 1990), 4.97, 1e-6);
  close(rhythmAudioClock(context, 2000, 1), 4.98);
  const fallback = { currentTime: 5, getOutputTimestamp: () => ({ contextTime: 0, performanceTime: 0 }) };
  close(rhythmAudioClock(fallback, 2000, 1990), 4.99);
  close(rhythmAudioPosition({ start: 5.5, offset: 2.6 }, 5), 2.1);
  close(rhythmAudioPosition({ start: 5.5, offset: 2.6 }, 5.5), 2.6);
  close(calibratedRhythmTime(2.6, -65), 2.535);
  assert.ok(rhythmTravel(.75) > rhythmTravel(2));
});

test("record keys isolate songs, difficulty and scoring/chart revisions, recovering only corrupted fields", () => {
  const chart = getRhythmChart("candy-rush", "hard");
  const legacy = newLegacyRhythmSave();
  const current = newRhythmPopSave(legacy);
  const run = new RhythmRun(chart.notes);
  for (const note of chart.notes) run.press(note.lane, note.time);
  run.advance(chart.duration);
  const first = recordRhythmResult(current, chart, run.score, run.accuracy);
  const second = recordRhythmResult(first.save, chart, run.score, run.accuracy);
  assert.equal(first.result.best, true);
  assert.equal(second.result.best, false);
  assert.equal(getRhythmRecord(second.save, chart).plays, 2);
  assert.equal(getRhythmRecord(second.save, getRhythmChart("neon-drive", "hard")), null);
  assert.equal(getRhythmRecord(second.save, getRhythmChart("candy-rush", "normal")), null);
  assert.equal(rhythmRecordKey(chart), "candy-rush:hard:chart1:score1");
  const altered = { ...second.save, songId: "unknown", level: "invalid", settings: { ...second.save.settings, volume: 17, speed: 19 } };
  const repaired = validateRhythmPopSave(altered);
  assert.deepEqual(repaired.records, second.save.records);
  assert.deepEqual(repaired.legacy, legacy);
  assert.equal(repaired.settings.volume, 17);
  assert.equal(repaired.settings.speed, 1);
  assert.equal(repaired.songId, "candy-rush");
  assert.equal(repaired.level, "easy");
});

test("freshly committed preferences preserve another tab's results and leave v1 and unsupported data intact", t => {
  const legacy = newLegacyRhythmSave();
  const v1 = JSON.stringify(legacy);
  const kv = new Map([[RHYTHM_LEGACY_SAVE, v1]]);
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  const localStorage = { getItem: key => kv.get(key) ?? null, setItem: (key, value) => kv.set(key, value) };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  });
  const tabA = loadRhythmPopSave();
  const tabB = loadRhythmPopSave();
  const chart = getRhythmChart("neon-drive", "easy");
  const run = new RhythmRun(chart.notes);
  run.advance(chart.duration);
  commitRhythmPopSave(tabB, latest => recordRhythmResult(latest, chart, run.score, run.accuracy).save, localStorage);
  commitRhythmPopSave(tabA, latest => ({ ...latest, settings: { ...latest.settings, offset: 95 } }), localStorage);
  assert.equal(getRhythmRecord(loadRhythmPopSave(), chart).plays, 1);
  assert.equal(loadRhythmPopSave().settings.offset, 95);
  assert.equal(kv.get(RHYTHM_LEGACY_SAVE), v1);
  const newer = JSON.stringify({ version: 3, records: { future: 1 } });
  kv.set(RHYTHM_POP_SAVE, newer);
  commitRhythmPopSave(tabA, latest => ({ ...latest, level: "expert" }), localStorage);
  assert.equal(kv.get(RHYTHM_POP_SAVE), newer);
  const prior = loadRhythmPopSave();
  const unknownScoreKey = "neon-drive:easy:chart2:score2";
  const futureResult = { completion: 0.5, recorded: 3 };
  const mixed = { ...tabB, records: { [unknownScoreKey]: futureResult }, legacy: { version: 2 } };
  kv.set(RHYTHM_POP_SAVE, JSON.stringify(mixed));
  assert.equal(commitRhythmPopSave(prior, latest => ({ ...latest, level: "hard" }), localStorage).persisted, true);
  const persisted = JSON.parse(kv.get(RHYTHM_POP_SAVE));
  assert.deepEqual(persisted.records[unknownScoreKey], futureResult);
  assert.deepEqual(persisted.legacy, mixed.legacy);
  const broken = "{\"version\":2";
  kv.set(RHYTHM_POP_SAVE, broken);
  const session = commitRhythmPopSave(prior, latest => ({ ...latest, level: "normal" }), localStorage);
  assert.equal(session.save.level, "normal");
  assert.equal(session.persisted, false);
  assert.equal(kv.get(RHYTHM_POP_SAVE), broken);
});

test("legacy Rhythm corruption leaves separate valid difficulty records and preferences available", () => {
  const prior = newLegacyRhythmSave();
  const accuracy = 500 / 52;
  const easy = { points: 500, accuracy, combo: 5, plays: 2, grade: rhythmGrade(accuracy) };
  const partial = { ...prior, level: "wrong", settings: { ...prior.settings, volume: 25, speed: -1 },
    records: { ...prior.records, easy, normal: { ...easy, accuracy: -5 } } };
  const recovered = validateLegacyRhythmSave(partial);
  assert.deepEqual(recovered.records.easy, easy);
  assert.deepEqual(recovered.records.normal, prior.records.normal);
  assert.equal(newRhythmPopSave(recovered).settings.volume, 25);
  assert.equal(newRhythmPopSave(recovered).settings.speed, 1);
  assert.equal(newRhythmPopSave(recovered).level, "easy");
});

test("an incomplete embedded legacy Rhythm copy preserves the standalone v1 records and settings", () => {
  const standalone = newLegacyRhythmSave();
  const accuracy = 3000 / 52;
  standalone.level = "normal";
  standalone.settings.volume = 30;
  standalone.records.easy = { points: 3000, accuracy, combo: 15, plays: 6, grade: rhythmGrade(accuracy) };
  const raw = { version: 2, legacy: { version: 1 } };
  const loaded = validateRhythmPopSave(raw, standalone);
  assert.deepEqual(loaded.legacy, standalone);
  assert.equal(loaded.level, "normal");
  assert.equal(loaded.settings.volume, 30);

  const embedded = newLegacyRhythmSave();
  embedded.records.easy = { points: 500, accuracy: 500 / 52, combo: 5, plays: 2, grade: "D" };
  embedded.records.hard = { points: 750, accuracy: 750 / 241, combo: 5, plays: 1, grade: "D" };
  const merged = validateRhythmPopSave({ ...raw, legacy: embedded }, standalone);
  assert.deepEqual(merged.legacy.records.easy, standalone.records.easy);
  assert.deepEqual(merged.legacy.records.hard, embedded.records.hard);
});
