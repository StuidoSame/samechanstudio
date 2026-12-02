export type RhythmClockSource = Pick<AudioContext, "currentTime" | "getOutputTimestamp">;
export type RhythmAudioAnchor = { start: number; offset: number };
const EVENT_MAX_AGE = 1000;

/** Map DOM high-resolution event stamps onto the audio output clock. */
export function rhythmAudioClock(context: RhythmClockSource, now: number, eventStamp = now) {
  // Older WebKit may expose epoch-based event stamps. Normalize them at the edge.
  const stamp = eventStamp > 1e12 ? eventStamp - performance.timeOrigin : eventStamp;
  const eventAt = Number.isFinite(stamp) && stamp > 0 && stamp >= now - EVENT_MAX_AGE && stamp <= now + 1 ? stamp : now;
  const output = context.getOutputTimestamp?.();
  if (output?.contextTime !== undefined && output.performanceTime !== undefined && output.performanceTime > 0
      && Number.isFinite(output.contextTime) && Math.abs(now - output.performanceTime) < EVENT_MAX_AGE) {
    return Math.min(context.currentTime, Math.max(0, output.contextTime + (eventAt - output.performanceTime) / 1000));
  }
  return Math.min(context.currentTime, Math.max(0, context.currentTime + (eventAt - now) / 1000));
}

export function rhythmAudioPosition(anchor: RhythmAudioAnchor, audioTime: number) {
  return anchor.offset + audioTime - anchor.start;
}

export function calibratedRhythmTime(position: number, offsetMs: number) {
  return position + offsetMs / 1000;
}
