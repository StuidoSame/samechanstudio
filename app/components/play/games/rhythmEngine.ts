export type Lane = 0 | 1 | 2 | 3;
export type RhythmNote = { id: number; lane: Lane; time: number; endTime?: number };
export type Judgment = "perfect" | "great" | "good" | "miss";
type Hit = Exclude<Judgment, "miss">;
export type RhythmGrade = "S" | "A" | "B" | "C" | "D";
export type RhythmScore = { points: number; combo: number; best: number; counts: Record<Judgment, number> };
export type RhythmJudgmentEvent = { kind: Judgment; lane: Lane; noteId: number; stage: "tap" | "hold-start" | "hold-end" };
export type VisibleRhythmNote = RhythmNote & { holding: boolean };

export const RHYTHM_POINTS: Readonly<Record<Judgment, number>> = { perfect: 100, great: 75, good: 40, miss: 0 };
export const RHYTHM_WINDOWS = { perfect: .045, great: .09, good: .14 };
export const RHYTHM_HOLD_RELEASE = .075;
export const RHYTHM_REGRIP = .18;
export const RHYTHM_SCORING_VERSION = 1;
const EPSILON = 1e-7;

export function rhythmJudgment(delta: number): Judgment {
  const absolute = Math.abs(delta);
  if (absolute <= RHYTHM_WINDOWS.perfect + EPSILON) return "perfect";
  if (absolute <= RHYTHM_WINDOWS.great + EPSILON) return "great";
  return absolute <= RHYTHM_WINDOWS.good + EPSILON ? "good" : "miss";
}

export function rhythmGrade(percentage: number): RhythmGrade {
  if (percentage >= 95) return "S";
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  return percentage >= 70 ? "C" : "D";
}

export function rhythmTravel(speed: number) {
  return 1.92 / speed;
}

export function emptyRhythmScore(): RhythmScore {
  return { points: 0, combo: 0, best: 0, counts: { perfect: 0, great: 0, good: 0, miss: 0 } };
}

type Hold = { note: RhythmNote & { endTime: number }; kind: Hit; regripUntil: number | null };
const resolveAt = (note: RhythmNote) => note.endTime ?? note.time;

function lowerBound(notes: readonly RhythmNote[], time: number) {
  let low = 0;
  let high = notes.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (notes[mid].time < time) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** A hold gets one score and combo judgment on completion, using its head grade. */
export class RhythmRun {
  private readonly notes: readonly RhythmNote[];
  private readonly comboOrder: readonly RhythmNote[];
  private readonly outcomes = new Map<number, Judgment>();
  private readonly holds = new Map<Lane, Hold>();
  private expire = 0;
  private comboCursor = 0;
  private weighted = 0;
  score = emptyRhythmScore();

  constructor(notes: readonly RhythmNote[]) {
    this.notes = notes;
    this.comboOrder = [...notes].sort((left, right) => resolveAt(left) - resolveAt(right) || left.id - right.id);
  }

  get complete() { return this.outcomes.size === this.notes.length; }
  get accuracy() { return this.outcomes.size ? this.weighted / this.outcomes.size : 100; }

  private resolve(note: RhythmNote, kind: Judgment, stage: RhythmJudgmentEvent["stage"]): RhythmJudgmentEvent {
    this.outcomes.set(note.id, kind);
    this.weighted += RHYTHM_POINTS[kind];
    let { combo, best } = this.score;
    // Resolve in musical order even if keys in a chord arrive in the opposite
    // order. A chord contributes its successful hits before applying its miss.
    while (this.comboCursor < this.comboOrder.length) {
      const time = resolveAt(this.comboOrder[this.comboCursor]);
      let end = this.comboCursor;
      let hits = 0;
      let misses = 0;
      for (; end < this.comboOrder.length && resolveAt(this.comboOrder[end]) === time; end++) {
        const outcome = this.outcomes.get(this.comboOrder[end].id);
        if (outcome === undefined) break;
        if (outcome === "miss") misses++;
        else hits++;
      }
      if (end < this.comboOrder.length && resolveAt(this.comboOrder[end]) === time) break;
      combo += hits;
      best = Math.max(best, combo);
      if (misses) combo = 0;
      this.comboCursor = end;
    }
    this.score = {
      points: Math.round(1000 * this.weighted / this.notes.length),
      counts: { ...this.score.counts, [kind]: this.score.counts[kind] + 1 },
      combo,
      best,
    };
    return { kind, lane: note.lane, noteId: note.id, stage };
  }

  private resolveHold(hold: Hold, kind: Judgment) {
    this.holds.delete(hold.note.lane);
    return this.resolve(hold.note, kind, "hold-end");
  }

  advance(time: number): RhythmJudgmentEvent[] {
    const events: RhythmJudgmentEvent[] = [];
    for (const hold of this.holds.values()) {
      if (hold.regripUntil !== null) {
        if (time > hold.regripUntil + EPSILON) events.push(this.resolveHold(hold, "miss"));
      } else if (time + EPSILON >= hold.note.endTime) events.push(this.resolveHold(hold, hold.kind));
    }
    const earliest = time - RHYTHM_WINDOWS.good - EPSILON;
    while (this.expire < this.notes.length && this.notes[this.expire].time < earliest) {
      const note = this.notes[this.expire++];
      if (this.outcomes.has(note.id) || this.holds.get(note.lane)?.note.id === note.id) continue;
      events.push(this.resolve(note, "miss", note.endTime === undefined ? "tap" : "hold-end"));
    }
    return events;
  }

  press(lane: Lane, time: number): RhythmJudgmentEvent[] {
    const events = this.advance(time);
    const hold = this.holds.get(lane);
    if (hold) {
      if (hold.regripUntil !== null) {
        hold.regripUntil = null;
        events.push(...this.advance(time));
      }
      return events;
    }
    const window = RHYTHM_WINDOWS.good + EPSILON;
    let match: RhythmNote | undefined;
    let nearest = Infinity;
    for (let i = lowerBound(this.notes, time - window); i < this.notes.length; i++) {
      const note = this.notes[i];
      if (note.time > time + window) break;
      const distance = Math.abs(note.time - time);
      if (note.lane === lane && !this.outcomes.has(note.id) && distance < nearest) {
        match = note;
        nearest = distance;
      }
    }
    if (!match) return events;
    const kind = rhythmJudgment(time - match.time);
    if (kind === "miss") return events;
    if (match.endTime === undefined) events.push(this.resolve(match, kind, "tap"));
    else {
      this.holds.set(lane, { note: { ...match, endTime: match.endTime }, kind, regripUntil: null });
      events.push({ kind, lane, noteId: match.id, stage: "hold-start" });
    }
    return events;
  }

  release(lane: Lane, time: number, cancelled = false): RhythmJudgmentEvent[] {
    const events = this.advance(time);
    const hold = this.holds.get(lane);
    if (hold && hold.regripUntil === null) {
      const complete = !cancelled && time + RHYTHM_HOLD_RELEASE + EPSILON >= hold.note.endTime;
      events.push(this.resolveHold(hold, complete ? hold.kind : "miss"));
    }
    return events;
  }

  suspend() {
    for (const hold of this.holds.values()) hold.regripUntil = Infinity;
  }

  resume(time: number) {
    for (const hold of this.holds.values()) {
      if (hold.regripUntil !== null) hold.regripUntil = time + RHYTHM_REGRIP;
    }
  }

  visible(time: number, travel: number): VisibleRhythmNote[] {
    const notes: VisibleRhythmNote[] = [];
    // A held tail can outlive the ordinary visible head range.
    for (const { note } of this.holds.values()) notes.push({ ...note, holding: true });
    for (let i = this.expire; i < this.notes.length; i++) {
      const note = this.notes[i];
      if (note.time > time + travel + .06) break;
      if (!this.outcomes.has(note.id) && this.holds.get(note.lane)?.note.id !== note.id) {
        notes.push({ ...note, holding: false });
      }
    }
    return notes;
  }
}
