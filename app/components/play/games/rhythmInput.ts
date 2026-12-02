import type { Lane } from "./rhythmEngine.ts";

/** Multiple keyboard and pointer sources can own separate lanes or share one. */
export class RhythmInputState {
  private readonly sources = new Map<string, Lane>();
  private readonly counts = [0, 0, 0, 0];

  get pressed(): readonly boolean[] { return this.counts.map(count => count > 0); }

  press(source: string, lane: Lane) {
    if (this.sources.has(source)) return false;
    this.sources.set(source, lane);
    this.counts[lane]++;
    return this.counts[lane] === 1;
  }

  release(source: string): Lane | undefined {
    const lane = this.sources.get(source);
    if (lane === undefined) return undefined;
    this.sources.delete(source);
    this.counts[lane]--;
    return this.counts[lane] === 0 ? lane : undefined;
  }

  clear(): Lane[] {
    const lanes = ([0, 1, 2, 3] as const).filter(lane => this.counts[lane]);
    this.sources.clear();
    this.counts.fill(0);
    return lanes;
  }
}
