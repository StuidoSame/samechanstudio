import { GAME_LEVELS, type GameLevel } from "./minesEngine.ts";
import type { Lane, RhythmNote } from "./rhythmEngine.ts";

export type RhythmSongId = "candy-rush" | "neon-drive" | "pixel-party" | "hypernova";
type Genre = "electro-pop" | "future-bass" | "chiptune-edm" | "drum-and-bass";
type Section = "intro" | "theme" | "build" | "drop" | "variation" | "outro";
type SectionBars = readonly [Section, number];
type SongDefinition = {
  id: RhythmSongId;
  title: string;
  genre: Genre;
  bpm: number;
  form: readonly SectionBars[];
};

export type RhythmSong = {
  id: RhythmSongId;
  title: string;
  genre: Genre;
  bpm: number;
  step: number;
  duration: number;
  previewStart: number;
  previewDuration: number;
  audioVersion: 1;
};

const DEFINITIONS: readonly SongDefinition[] = [
  { id: "candy-rush", title: "Candy Rush", genre: "electro-pop", bpm: 128, form: [["intro", 4], ["theme", 8], ["build", 4], ["drop", 12], ["variation", 8], ["outro", 4]] },
  { id: "neon-drive", title: "Neon Drive", genre: "future-bass", bpm: 150, form: [["intro", 4], ["theme", 8], ["build", 8], ["drop", 12], ["variation", 12], ["outro", 4]] },
  { id: "pixel-party", title: "Pixel Party", genre: "chiptune-edm", bpm: 160, form: [["intro", 4], ["theme", 12], ["build", 4], ["drop", 16], ["variation", 8], ["outro", 4]] },
  { id: "hypernova", title: "Hypernova", genre: "drum-and-bass", bpm: 174, form: [["intro", 8], ["theme", 8], ["build", 8], ["drop", 16], ["variation", 12], ["outro", 4]] },
];

export const RHYTHM_SONGS: readonly RhythmSong[] = DEFINITIONS.map(({ id, title, genre, bpm, form }) => {
  const step = 60 / bpm / 4;
  const duration = form.reduce((sum, [, bars]) => sum + bars, 0) * 240 / bpm;
  const drop = form.slice(0, form.findIndex(([section]) => section === "drop"));
  const previewStart = drop.reduce((sum, [, bars]) => sum + bars, 0) * 240 / bpm;
  return { id, title, genre, bpm, step, duration, previewStart, previewDuration: 12, audioVersion: 1 };
});

export function getRhythmSong(id: RhythmSongId): RhythmSong {
  return RHYTHM_SONGS.find(song => song.id === id) ?? RHYTHM_SONGS[0];
}

export type RhythmVoice = "kick" | "snare" | "hat" | "openHat" | "riser" | "bass" | "chord" | "lead" | "counter";
export type RhythmMusicEvent = { step: number; voice: RhythmVoice; steps: number; velocity: number; midi?: number };
type MotifNote = readonly [step: number, degree: number, length: number];
type Arrangement = {
  scale: readonly number[];
  roots: readonly number[];
  chords: readonly number[][];
  motifs: readonly (readonly MotifNote[])[];
  answer: readonly (readonly MotifNote[])[];
  kicks: readonly number[][];
  snares: readonly number[];
  bass: readonly number[][];
};

// Original motifs, answers, harmonies and rhythm parts. Motif pitches are scale
// degrees referenced to the song's separate lead register.
const ARRANGEMENTS: Record<RhythmSongId, Arrangement> = {
  "candy-rush": {
    scale: [0, 2, 4, 5, 7, 9, 11],
    roots: [48, 43, 45, 41],
    chords: [[0, 4, 7, 14], [0, 4, 7, 12], [0, 3, 7, 10], [0, 4, 7, 14]],
    motifs: [
      [[0, 2, 2], [3, 4, 1], [4, 5, 2], [7, 4, 1], [8, 7, 3], [12, 5, 2], [14, 4, 1]],
      [[0, 1, 2], [2, 3, 1], [4, 4, 2], [7, 3, 1], [8, 6, 2], [11, 4, 1], [14, 1, 1]],
      [[0, 2, 3], [4, 5, 2], [6, 7, 1], [8, 9, 2], [11, 7, 1], [12, 5, 2], [15, 4, 1]],
      [[0, 3, 2], [3, 2, 1], [4, 0, 2], [8, 5, 2], [10, 4, 1], [12, 2, 2], [14, 0, 2]],
    ],
    answer: [
      [[0, 7, 2], [2, 9, 1], [4, 11, 3], [8, 9, 2], [11, 7, 1], [12, 5, 3]],
      [[0, 6, 3], [4, 8, 2], [7, 6, 1], [8, 4, 3], [13, 3, 1], [15, 4, 1]],
    ],
    kicks: [[0, 4, 8, 12], [0, 4, 8, 11, 12]],
    snares: [4, 12],
    bass: [[0, 2, 6, 8, 10, 14], [0, 3, 6, 8, 11, 14]],
  },
  "neon-drive": {
    scale: [0, 2, 3, 5, 7, 8, 10],
    roots: [49, 45, 52, 47],
    chords: [[0, 3, 7, 14], [0, 4, 7, 11], [0, 4, 7, 14], [0, 4, 7, 12]],
    motifs: [
      [[0, 4, 5], [6, 2, 2], [9, 5, 2], [12, 4, 3]],
      [[0, 2, 4], [5, 0, 2], [8, 5, 3], [13, 4, 2]],
      [[0, 7, 2], [3, 8, 3], [7, 9, 1], [8, 8, 3], [12, 6, 3]],
      [[0, 6, 3], [5, 3, 2], [8, 1, 3], [13, 6, 2]],
    ],
    answer: [
      [[0, 9, 4], [5, 11, 2], [8, 9, 3], [12, 8, 2], [15, 6, 1]],
      [[0, 7, 4], [6, 4, 2], [9, 3, 2], [12, 6, 3]],
    ],
    kicks: [[0, 7, 10], [0, 3, 7, 12, 14]],
    snares: [8],
    bass: [[0, 3, 6, 10, 13], [0, 2, 5, 9, 12, 15]],
  },
  "pixel-party": {
    scale: [0, 2, 4, 5, 7, 9, 11],
    roots: [50, 54, 55, 57],
    chords: [[0, 4, 7, 12], [0, 3, 7, 12], [0, 4, 7, 14], [0, 4, 7, 10]],
    motifs: [
      [[0, 0, 1], [1, 2, 1], [2, 4, 1], [4, 7, 2], [6, 4, 1], [8, 2, 1], [9, 4, 1], [10, 6, 1], [12, 7, 2], [15, 4, 1]],
      [[0, 2, 1], [2, 4, 1], [3, 6, 1], [4, 9, 2], [7, 6, 1], [8, 7, 1], [10, 4, 1], [12, 2, 2], [14, 1, 1]],
      [[0, 3, 1], [1, 5, 1], [2, 7, 1], [4, 10, 2], [7, 9, 1], [8, 7, 1], [9, 5, 1], [10, 3, 1], [12, 7, 2], [14, 5, 1]],
      [[0, 4, 1], [2, 6, 1], [3, 8, 1], [4, 11, 2], [6, 8, 1], [8, 6, 1], [10, 4, 1], [12, 6, 2], [14, 7, 1]],
    ],
    answer: [
      [[0, 7, 2], [3, 5, 1], [4, 4, 1], [5, 2, 1], [6, 0, 2], [9, 2, 1], [10, 4, 1], [12, 5, 2], [15, 6, 1]],
      [[0, 9, 1], [1, 7, 1], [2, 5, 2], [4, 4, 1], [6, 2, 1], [7, 0, 1], [8, 2, 2], [12, 4, 1], [13, 6, 1], [14, 7, 2]],
    ],
    kicks: [[0, 4, 8, 12], [0, 4, 7, 8, 12, 15]],
    snares: [4, 12],
    bass: [[0, 2, 4, 6, 8, 10, 12, 14], [0, 1, 4, 6, 8, 10, 12, 15]],
  },
  hypernova: {
    scale: [0, 2, 3, 5, 7, 8, 11],
    roots: [45, 41, 50, 40],
    chords: [[0, 3, 7, 14], [0, 4, 7, 12], [0, 3, 7, 12], [0, 4, 7, 13]],
    motifs: [
      [[0, 7, 3], [4, 6, 2], [7, 4, 2], [10, 2, 2], [14, 4, 2]],
      [[0, 5, 4], [5, 7, 2], [8, 9, 2], [11, 7, 1], [13, 5, 2]],
      [[0, 8, 2], [3, 7, 2], [6, 5, 2], [9, 3, 2], [12, 5, 3]],
      [[0, 6, 3], [4, 8, 2], [7, 10, 1], [8, 11, 2], [12, 10, 2], [15, 6, 1]],
    ],
    answer: [
      [[0, 4, 2], [3, 7, 1], [4, 9, 2], [7, 8, 1], [8, 7, 3], [12, 5, 2], [15, 4, 1]],
      [[0, 2, 3], [4, 3, 2], [7, 4, 1], [9, 6, 2], [12, 7, 3]],
    ],
    kicks: [[0, 10], [0, 6, 10, 15], [0, 3, 10, 14]],
    snares: [4, 12],
    bass: [[0, 4, 6, 10, 14], [0, 3, 8, 11, 14], [0, 4, 7, 10, 13]],
  },
};

type MusicBar = { index: number; section: Section; local: number; length: number };
function songBars(id: RhythmSongId): MusicBar[] {
  const song = DEFINITIONS.find(def => def.id === id) ?? DEFINITIONS[0];
  const bars: MusicBar[] = [];
  for (const [section, length] of song.form) {
    for (let local = 0; local < length; local++) bars.push({ index: bars.length, section, local, length });
  }
  return bars;
}

function noteForDegree(scale: readonly number[], base: number, degree: number) {
  return base + scale[degree % scale.length] + 12 * Math.floor(degree / scale.length);
}

/** Time in sixteenths, so the audio and charter use the same exact musical onsets. */
export function composeRhythmSong(id: RhythmSongId): RhythmMusicEvent[] {
  const track = ARRANGEMENTS[id];
  const bars = songBars(id);
  const events: RhythmMusicEvent[] = [];
  for (const { index, section, local, length } of bars) {
    const last = index === bars.length - 1;
    const drop = section === "drop";
    const building = section === "build";
    const intro = section === "intro";
    const outro = section === "outro";
    const variation = section === "variation";
    // Resolve to the home chord in the final bar.
    const chordIndex = last ? 0 : index % track.roots.length;
    const root = track.roots[chordIndex];
    const phrase = variation ? track.answer[local % track.answer.length] : track.motifs[chordIndex];
    const start = index * 16;
    const accent = drop ? 1 : outro ? (last ? .54 : .72) : intro ? .6 + local / length * .14 : .84;
    const add = (step: number, voice: RhythmVoice, steps: number, velocity: number, midi?: number) => {
      events.push({ step: start + step, voice, steps, velocity: velocity * accent, midi });
    };

    if (!last && (!intro || local >= 2)) {
      const kicks = building && local === length - 1 ? [0, 4, 8] : track.kicks[local % track.kicks.length];
      for (const step of kicks) add(step, "kick", 2, step % 4 ? .82 : 1);
      for (const step of track.snares) add(step, "snare", 2, .83);
      const hats = drop && (id === "hypernova" || id === "pixel-party") && local % 2
        ? [0, 2, 4, 6, 7, 8, 10, 11, 12, 14, 15] : [0, 2, 4, 6, 8, 10, 12, 14];
      for (const step of hats) add(step, step === 6 || step === 14 ? "openHat" : "hat", 1.6, step % 4 ? .62 : .37);
    }
    if (building) {
      const roll = local >= length - 2 ? [2, 6, 10, 11, 13, 14, 15] : [6, 14];
      for (const step of roll) {
        if (!track.snares.includes(step)) add(step, "snare", .9, .38 + step * .027);
      }
      if (local === length - 2) add(0, "riser", 32, .66);
    }

    const chordStarts = last ? [[0, 13]] : drop && id === "neon-drive" ? [[0, 3], [4, 2], [7, 3], [12, 3]]
      : id === "candy-rush" && drop ? [[0, 3], [6, 2], [10, 3]]
        : id === "pixel-party" && !intro && !building ? [[0, 3], [8, 3]] : [[0, 13.5]];
    for (const [step, span] of chordStarts) {
      for (const [voice, interval] of track.chords[chordIndex].entries()) {
        add(step, "chord", span, voice === 0 ? .65 : .44, root + 12 + interval);
      }
    }

    if (!intro || local > 0) {
      const bass = last ? [0] : building || (intro && local < 2) ? [0, 8] : track.bass[local % track.bass.length];
      for (const [i, step] of bass.entries()) {
        const interval = last || i % 3 === 0 ? 0 : i % 3 === 1 ? 12 : 7;
        const span = (bass[i + 1] ?? 16) - step;
        add(step, "bass", last ? 12 : Math.max(.7, span - .28), i % 3 === 0 ? .94 : .69, root - 12 + interval);
      }
    }
    const leadBase = id === "neon-drive" ? 61 : id === "pixel-party" ? 62 : id === "hypernova" ? 69 : 60;
    if (last) {
      add(0, "lead", 8, .76, leadBase);
      add(4, "counter", 6, .45, leadBase + 12);
    } else {
      for (const [i, [step, degree, span]] of phrase.entries()) {
        if ((intro || outro) && i % 2 !== 0) continue;
        const upper = drop && local >= length / 2 && i % 3 === 0 ? 7 : 0;
        add(step, "lead", span, step % 4 ? .74 : .94, noteForDegree(track.scale, leadBase, degree + upper));
      }
      if (drop || variation) {
        const offsets = id === "candy-rush" ? [2, 5, 9, 13] : id === "neon-drive" ? [2, 6, 11, 15]
          : id === "pixel-party" ? [1, 3, 5, 7, 9, 11, 13, 15] : [1, 5, 7, 11, 13, 15];
        for (const [i, step] of offsets.entries()) add(step, "counter", 1.15, i % 2 ? .49 : .62, root + 24 + track.chords[chordIndex][i % 4]);
      }
    }
  }
  return events.sort((first, second) => first.step - second.step);
}

export type RhythmChart = {
  songId: RhythmSongId;
  level: GameLevel;
  version: 1;
  bpm: number;
  duration: number;
  notes: readonly RhythmNote[];
};

const CHART_VERSION = 1;
const CHARTS = new Map<string, RhythmChart>();
const LANES: readonly Lane[] = [0, 1, 2, 3];
const ROUTES: Record<RhythmSongId, readonly Lane[]> = {
  "candy-rush": [0, 1, 2, 3, 2, 1, 3, 0],
  "neon-drive": [1, 3, 2, 0, 3, 1, 0, 2],
  "pixel-party": [0, 2, 1, 3, 1, 3, 0, 2],
  hypernova: [3, 1, 2, 0, 2, 3, 0, 1],
};

// Select onsets from the composition instead of inventing beats or pitches. Lower
// charts follow the pulse and motif. Higher charts add the backbeat, bass and fills.
export function getRhythmChart(songId: RhythmSongId, level: GameLevel): RhythmChart {
  const key = `${songId}:${level}`;
  const cached = CHARTS.get(key);
  if (cached) return cached;
  const song = getRhythmSong(songId);
  const difficulty = GAME_LEVELS.indexOf(level);
  const route = ROUTES[songId];
  const chartNotes: RhythmNote[] = [];
  const laneAvailable = [0, 0, 0, 0];
  const onsets = new Map<number, RhythmMusicEvent[]>();
  for (const event of composeRhythmSong(songId)) {
    const onset = onsets.get(event.step);
    if (onset) onset.push(event);
    else onsets.set(event.step, [event]);
  }

  for (const [step, events] of onsets) {
    const bar = Math.floor(step / 16);
    const beat = step % 16;
    if (bar < 1 || (step + 10) * song.step > song.duration) continue;
    const lead = events.find(event => event.voice === "lead");
    const chord = events.find(event => event.voice === "chord");
    const snare = events.some(event => event.voice === "snare");
    const kick = events.some(event => event.voice === "kick");
    const bass = events.some(event => event.voice === "bass");
    const counter = events.some(event => event.voice === "counter");
    const hat = events.some(event => event.voice === "hat" || event.voice === "openHat");
    const easy = beat % 8 === 0 && (kick || chord || lead) || beat === 12 && !!lead && bar % 2 === 0;
    const normal = easy || (beat % 4 === 0 && (snare || kick || bass || lead)) || (!!lead && beat % 2 === 0);
    const hard = normal || !!lead || kick || snare || (bass && beat % 2 === 0);
    const expert = hard || counter || bass || (hat && (bar % 4 === 2 || bar % 4 === 3 && beat % 4 === 2));
    if (![easy, normal, hard, expert][difficulty]) continue;

    const pitch = lead?.midi ?? (snare ? 3 : kick ? 0 : beat);
    const wanted = route[(pitch + bar + beat + difficulty) % route.length];
    const lane = [wanted, ...LANES].find(item => step >= laneAvailable[item]);
    if (lane === undefined) continue;

    // Holds follow sustained chord/lead onsets and end at an audible onset.
    const mayHold = difficulty > 0 && beat === 0 && bar % (difficulty === 1 ? 8 : difficulty === 2 ? 4 : 2) === 1;
    const holdSteps = mayHold && (chord || lead) ? [8, 6, 4].find(length => onsets.has(step + length)) : undefined;
    const endTime = holdSteps ? (step + holdSteps) * song.step : undefined;
    chartNotes.push({ id: chartNotes.length, lane, time: step * song.step, ...(endTime === undefined ? {} : { endTime }) });
    // At least two sixteenths between taps, plus a release gap after a hold.
    laneAvailable[lane] = step + (holdSteps ?? 0) + 2;

    if (difficulty > 0 && beat % 4 === 0 && (kick || snare || chord)
        && (difficulty === 3 || difficulty === 2 && bar % 2 === 0 || difficulty === 1 && bar % 4 === 0 && beat === 0)) {
      const partner = LANES.find(item => ((item < 2) !== (lane < 2)) && step >= laneAvailable[item]);
      if (partner !== undefined) {
        chartNotes.push({ id: chartNotes.length, lane: partner, time: step * song.step });
        laneAvailable[partner] = step + 2;
      }
      if (difficulty === 3 && beat === 0 && bar % 8 === 4) {
        const third = LANES.find(item => step >= laneAvailable[item]);
        if (third !== undefined) {
          chartNotes.push({ id: chartNotes.length, lane: third, time: step * song.step });
          laneAvailable[third] = step + 2;
        }
      }
    }
  }
  const chart = { songId, level, version: CHART_VERSION, bpm: song.bpm, duration: song.duration, notes: chartNotes } satisfies RhythmChart;
  CHARTS.set(key, chart);
  return chart;
}
