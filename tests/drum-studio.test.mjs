import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PlayAudio } from "../app/components/play/audio.ts";
import { DRUM_INSTRUMENTS, drumSampleUrl } from "../app/components/play/drumSamples.ts";
import {
  appendDrumEvent, DRUM_KEYS, DRUM_STORAGE, drumKey, editDrumRecording, finishDrumRecording, parseDrumSave, persistDrumPatch,
  planMetronome, readDrumRecordingState, RECORDING_LIMIT, RECORDING_MS, tapTempo,
} from "../app/components/play/drum/drumModel.ts";

test("drum shortcuts map physical key codes and ignore held, repeat, modifier and IME input", () => {
  const keys = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon", "Space"];
  const voices = ["crash", "closed-hat", "open-hat", "snare", "high-tom", "mid-tom", "floor-tom", "ride", "kick"];
  assert.deepEqual(DRUM_KEYS.map(([code]) => code), keys);
  assert.deepEqual(keys.map(code => drumKey({ code, key: "한" }, new Set())), voices);
  for (const property of ["repeat", "isComposing", "altKey", "metaKey", "ctrlKey", "shiftKey"]) {
    assert.equal(drumKey({ code: "KeyD", [property]: true }, new Set()), undefined);
  }
  assert.equal(drumKey({ code: "KeyD" }, new Set(["KeyD"])), undefined);
  assert.equal(drumKey({ code: "KeyF" }, new Set(["KeyD"])), "snare");
  assert.equal(drumKey({ code: "Escape" }, new Set()), undefined);
});

test("local recording preserves ordered hits and rejects malformed, oversized or unknown data", () => {
  const events = [];
  assert.equal(appendDrumEvent(events, 1000, 1021, "kick", .82), true);
  assert.equal(appendDrumEvent(events, 1000, 1021, "crash", .7), true);
  assert.equal(appendDrumEvent(events, 1000, 1000 + RECORDING_MS + 5, "snare", .7), false);
  const take = finishDrumRecording(events, 250);
  assert.deepEqual(take, { duration: 250, events: [
    { instrument: "kick", at: 21, velocity: .82 },
    { instrument: "crash", at: 21, velocity: .7 },
  ] });
  const value = { version: 1, settings: { master: .25, bpm: 80, guide: false, muted: true }, recording: take };
  assert.deepEqual(parseDrumSave(JSON.stringify(value)), {
    version: 1,
    settings: { master: .25, metronome: .48, bpm: 80, guide: false, muted: true },
    recording: take,
  });
  const invalids = [
    { ...value, version: 2 },
    { ...value, recording: { ...take, duration: 20 } },
    { ...value, recording: { ...take, events: [...take.events, { instrument: "kick", at: 19, velocity: .9 }] } },
    { ...value, recording: { ...take, events: [{ instrument: "other", at: 22, velocity: .7 }] } },
    { ...value, recording: { ...take, events: Array(RECORDING_LIMIT + 1).fill(take.events[0]) } },
  ];
  for (const invalid of invalids) assert.equal(parseDrumSave(JSON.stringify(invalid)).recording, null);
  assert.equal(parseDrumSave("{").recording, null);
  assert.equal(appendDrumEvent(Array(RECORDING_LIMIT).fill(take.events[0]), 0, 22, "kick", .75), false);
});

function drumStorage(value = null) {
  return {
    value,
    writes: 0,
    getItem(key) { assert.equal(key, DRUM_STORAGE); return this.value; },
    setItem(key, serialized) { assert.equal(key, DRUM_STORAGE); this.value = serialized; this.writes += 1; },
  };
}

test("drum settings merge with the latest take and stale take actions preserve the newer performance", () => {
  const oldTake = { duration: 90, events: [{ instrument: "kick", at: 20, velocity: .8 }] };
  const newTake = { duration: 140, events: [{ instrument: "ride", at: 12, velocity: .7 }] };
  const storage = drumStorage(JSON.stringify({ version: 1, settings: { bpm: 90, master: .5 }, recording: oldTake }));
  assert.equal(persistDrumPatch(storage, { recording: newTake }, oldTake), true);
  assert.equal(persistDrumPatch(storage, { settings: { bpm: 128 } }, null), true);
  assert.equal(persistDrumPatch(storage, { settings: { master: .7 } }, null), true);
  assert.equal(persistDrumPatch(storage, { settings: { master: .7 } }, null), true);
  assert.equal(persistDrumPatch(storage, { recording: null }, oldTake), false);
  assert.equal(persistDrumPatch(storage, { recording: oldTake }, oldTake), false);
  assert.equal(storage.writes, 3);
  assert.deepEqual(JSON.parse(storage.value), { version: 1, settings: { bpm: 128, master: .7 }, recording: newTake });
  assert.equal(persistDrumPatch(storage, { recording: null }, newTake), true);
  assert.deepEqual(JSON.parse(storage.value), { version: 1, settings: { bpm: 128, master: .7 }, recording: null });
});

test("drum recording generations protect identical and empty slots across replacements, deletions and retries", () => {
  const first = { duration: 100, events: [{ instrument: "kick", at: 20, velocity: .8 }] };
  const second = { duration: 120, events: [{ instrument: "ride", at: 19, velocity: .6 }, { instrument: "snare", at: 19, velocity: .7 }] };
  const legacy = JSON.stringify({ version: 1, recording: first, settings: { master: .3 } });
  const expected = readDrumRecordingState(legacy);
  const identical = { recording: first, expected, revision: "a".repeat(32) };
  const firstSave = editDrumRecording(legacy, identical);
  assert.equal(firstSave.value, "saved");
  assert.deepEqual(editDrumRecording(firstSave.raw, identical), { value: "saved" });
  assert.deepEqual(editDrumRecording(firstSave.raw, { ...identical, recording: second }), { value: "failed" });
  assert.deepEqual(editDrumRecording(firstSave.raw, { recording: second, expected, revision: "b".repeat(32) }), { value: "conflict" });
  const beforeDelete = readDrumRecordingState(firstSave.raw);
  const deletion = { recording: null, expected: beforeDelete, revision: "c".repeat(32) };
  const deleted = editDrumRecording(firstSave.raw, deletion);
  assert.equal(deleted.value, "saved");
  assert.equal(parseDrumSave(deleted.raw).recording, null);
  assert.equal(parseDrumSave(deleted.raw).settings.master, .3);
  const afterDelete = readDrumRecordingState(deleted.raw);
  const replacement = editDrumRecording(deleted.raw, { recording: second, expected: afterDelete, revision: "d".repeat(32) });
  assert.equal(replacement.value, "saved");
  assert.deepEqual(parseDrumSave(replacement.raw).recording, second);
  assert.deepEqual(editDrumRecording(replacement.raw, deletion), { value: "conflict" });
  assert.deepEqual(editDrumRecording(deleted.raw, { ...identical, expected: readDrumRecordingState(null) }), { value: "conflict" });
});

test("drum settings recovery preserves unrelated damaged fields and never overwrites an unknown root", () => {
  const damagedRecording = { duration: 9, events: [{ instrument: "invalid" }] };
  const storage = drumStorage(JSON.stringify({ version: 1, settings: { bpm: "bad", master: 2, guide: false }, recording: damagedRecording }));
  assert.equal(parseDrumSave(storage.value).settings.bpm, 108);
  assert.equal(parseDrumSave(storage.value).settings.master, .82);
  assert.equal(parseDrumSave(storage.value).recording, null);
  assert.equal(persistDrumPatch(storage, { settings: { bpm: 130 } }, null), true);
  assert.deepEqual(JSON.parse(storage.value), { version: 1, settings: { bpm: 130, master: 2, guide: false }, recording: damagedRecording });
  for (const raw of ["", "{", "null", "[]", '{"version":2}', "x".repeat(220_001)]) {
    const protectedStorage = drumStorage(raw);
    assert.equal(persistDrumPatch(protectedStorage, { settings: { bpm: 180 } }, null), false);
    assert.equal(protectedStorage.value, raw);
  }
});

test("drum read failure and quota failure preserve existing values", () => {
  const raw = '{"version":1,"settings":{"bpm":120},"recording":null}';
  const storage = drumStorage(raw);
  const unreadable = { ...storage, getItem() { throw new DOMException("Unavailable", "SecurityError"); } };
  const full = { ...storage, setItem() { throw new DOMException("Full", "QuotaExceededError"); } };
  for (const affected of [unreadable, full]) {
    assert.equal(persistDrumPatch(affected, { settings: { bpm: 180 } }, null), false);
    assert.equal(affected.value, raw);
    assert.equal(affected.writes, 0);
  }
});

test("audio-clock metronome preserves accent phase, recovers overdue ticks and calculates tap tempo", () => {
  const start = planMetronome({ at: 7, index: 0 }, 6.9, 120);
  assert.deepEqual(start.beats, [{ at: 7, index: 0 }]);
  assert.deepEqual(start.cursor, { at: 7.5, index: 1 });
  const delayed = planMetronome(start.cursor, 8.43, 120);
  assert.deepEqual(delayed.beats, [{ at: 8.5, index: 3 }]);
  assert.deepEqual(delayed.cursor, { at: 9, index: 0 });
  assert.equal(tapTempo([0]), null);
  assert.equal(tapTempo([0, 500, 1000]), 120);
  assert.equal(tapTempo([0, 120]), 240);
  assert.equal(tapTempo([0, 3000]), null);
});

class Param {
  value = 1;
  changes = [];
  cancelScheduledValues(time) { this.changes.push(["cancel", time]); }
  setTargetAtTime(value, time, delay) { this.changes.push(["target", value, time, delay]); }
  setValueAtTime(value, time) { this.changes.push(["set", value, time]); }
  linearRampToValueAtTime(value, time) { this.changes.push(["ramp", value, time]); }
}

class Node {
  gain = new Param();
  playbackRate = new Param();
  connected = [];
  connect(node) { this.connected.push(node); return node; }
  disconnect() { this.connected.length = 0; }
  start(time) { this.started = time; }
  stop(time) { this.stopped = time; }
}

function fakeContext() {
  const sources = [];
  const context = {
    currentTime: 12,
    sampleRate: 32000,
    state: "running",
    destination: new Node(),
    createGain: () => new Node(),
    createDynamicsCompressor: () => Object.assign(new Node(), {
      threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param(),
    }),
    createBuffer: (channels, length, rate) => {
      assert.equal(channels, 1);
      const sample = new Float32Array(length);
      return { duration: length / rate, getChannelData: () => sample };
    },
    createBufferSource: () => {
      const source = new Node();
      sources.push(source);
      return source;
    },
  };
  return { context, sources };
}

test("the shared audio engine schedules simultaneous distinct voices and chokes only matching owner hats", () => {
  const { context, sources } = fakeContext();
  const mixer = new PlayAudio(context);
  for (const instrument of DRUM_INSTRUMENTS) mixer.hit("kit", instrument, .83, 12.02);
  assert.equal(sources.length, 9);
  assert.ok(sources.every(source => source.started === 12.02));
  const voices = new Set(sources.map(source => createHash("sha256").update(Buffer.from(source.buffer.getChannelData(0).buffer)).digest("hex")));
  assert.equal(voices.size, DRUM_INSTRUMENTS.length);
  mixer.hit("song", "open-hat", .66, 12.08);
  mixer.hit("kit", "closed-hat", .95, 12.11);
  assert.equal(sources[3].stopped, 12.11 + .042);
  assert.equal(sources[9].stopped, undefined);
  context.currentTime = 12.04;
  mixer.stop("kit");
  assert.equal(sources[3].stopped, 12.04 + .025);
  assert.equal(sources[10].stopped, 12.04, "cancel future playback on the stopped owner");
  assert.equal(sources[9].stopped, undefined, "another owner is untouched");
});

test("sound cleanup and the dense voice cap release owner nodes", () => {
  const { context, sources } = fakeContext();
  const mixer = new PlayAudio(context);
  for (let i = 0; i < 60; i++) mixer.hit("kit", "ride", .9, 12 + i / 1000);
  assert.equal(sources.filter(source => source.stopped === undefined).length, 48);
  const last = sources.at(-1);
  const gain = last.connected[0];
  mixer.stop("kit");
  last.onended();
  assert.equal(last.connected.length, 0);
  assert.equal(gain.connected.length, 0);
});

test("every bundled drum recording matches the upstream sample manifest and license", async () => {
  const dir = new URL("../public/assets/play/drums/", import.meta.url);
  const provenance = JSON.parse(await readFile(new URL("sources.json", dir), "utf8"));
  assert.equal(provenance.license, "CC0-1.0");
  assert.equal(provenance.files.length, 18);
  const license = await readFile(new URL("CC0-1.0.txt", dir), "utf8");
  assert.match(license, /CC0 1\.0 Universal/);
  for (const instrument of DRUM_INSTRUMENTS) for (const take of [0, 1]) {
    const name = drumSampleUrl(instrument, take).split("/").at(-1);
    const detail = provenance.files.find(file => file.file === name);
    const bytes = await readFile(new URL(name, dir));
    assert.ok(detail.path.startsWith("Samples/mid/"));
    assert.equal(bytes.length, detail.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), detail.sha256);
  }
});
