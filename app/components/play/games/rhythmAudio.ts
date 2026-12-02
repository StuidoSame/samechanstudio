import { getPlayAudio } from "../audio";
import type { Judgment, Lane } from "./rhythmEngine";
import type { RhythmAudioAnchor } from "./rhythmTimeline";
import type { RhythmSettings } from "./rhythmRecords";
import { composeRhythmSong, type RhythmMusicEvent, type RhythmSong, type RhythmSongId } from "./rhythmSongs";

export const RHYTHM_SAMPLE_RATE = 32_000;
export const RHYTHM_MUSIC_PEAK = .72;
const STRIKE_LIMIT = 8;
const STRIKE_PEAK = .032;
const TAU = Math.PI * 2;
const db = (value: number) => Math.pow(10, value / 20);
const noteFrequency = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const profiles = {
  "candy-rush": { kick: 51, snare: 188, hat: .48, drive: 1.35, width: .36, space: .20 },
  "neon-drive": { kick: 46, snare: 166, hat: .34, drive: 1.65, width: .57, space: .28 },
  "pixel-party": { kick: 59, snare: 225, hat: .42, drive: 1.18, width: .30, space: .14 },
  hypernova: { kick: 54, snare: 199, hat: .60, drive: 1.85, width: .50, space: .27 },
} satisfies Record<RhythmSongId, { kick: number; snare: number; hat: number; drive: number; width: number; space: number }>;

function whiteNoise(seed: number) {
  let state = seed;
  return () => {
    state = Math.imul(state, 1_664_525) + 1_013_904_223 | 0;
    return (state >>> 0) / 2_147_483_648 - 1;
  };
}

function chipPulse(phase: number, width: number) {
  return (.64 * Math.sin(phase) + .23 * Math.sin(2 * phase) * Math.cos(TAU * width)
    + .13 * Math.sin(3 * phase) * Math.cos(2 * TAU * width));
}

function smoothSaw(phase: number) {
  return .61 * Math.sin(phase) - .25 * Math.sin(phase * 2) + .14 * Math.sin(phase * 3);
}

function voiceSample(context: BaseAudioContext, song: RhythmSong, event: RhythmMusicEvent) {
  const profile = profiles[song.id];
  const { voice } = event;
  const length = event.steps * song.step;
  const sampleRate = context.sampleRate;
  const isPitch = event.midi !== undefined;
  const minDrumLength = voice === "kick" ? .26 : voice === "snare" ? .17 : 0;
  const sampleLength = isPitch ? length + .07 : Math.max(length, minDrumLength);
  const buffer = context.createBuffer(1, Math.ceil(sampleLength * sampleRate), sampleRate);
  const channel = buffer.getChannelData(0);
  const noise = whiteNoise(Math.round(profile.kick * 1_283 + (event.midi ?? 1) * 97));
  const frequency = noteFrequency(event.midi ?? 60);
  let lowpass = 0;
  let filteredNoise = 0;
  for (let index = 0; index < channel.length; index++) {
    const t = index / sampleRate;
    const rawNoise = noise();
    lowpass += .082 * (rawNoise - lowpass);
    const high = rawNoise - lowpass;
    let value: number;
    if (voice === "kick") {
      const phase = TAU * (profile.kick * t + (136 - profile.kick) * .021 * (1 - Math.exp(-t / .021)));
      value = .74 * Math.sin(phase) * Math.exp(-t * 15) + .09 * Math.sin(2 * phase) * Math.exp(-t * 29) + .08 * high * Math.exp(-t * 115);
    } else if (voice === "snare") {
      filteredNoise += .29 * (high - filteredNoise);
      const snap = .28 * high + .49 * filteredNoise;
      value = snap * Math.exp(-t * (song.id === "neon-drive" ? 15 : 21)) + .32 * Math.sin(TAU * profile.snare * t) * Math.exp(-t * 36);
    } else if (voice === "hat" || voice === "openHat") {
      const decay = voice === "hat" ? 68 : 23;
      value = profile.hat * high * Math.exp(-t * decay) + .07 * chipPulse(TAU * 4873 * t, .28) * Math.exp(-t * decay * 1.4);
    } else if (voice === "riser") {
      const amount = t / length;
      filteredNoise += (.025 + amount * .28) * (high - filteredNoise);
      value = .25 * filteredNoise * amount * amount * (.65 + .35 * Math.sin(TAU * (4 * t + 1.5 * t * t)));
    } else {
      const phase = TAU * frequency * t;
      const attack = voice === "chord" ? .035 : voice === "bass" ? .008 : .005;
      const envelope = Math.min(1, t / attack) * Math.min(1, Math.max(0, sampleLength - t) / .07);
      if (voice === "bass") {
        const reese = smoothSaw(phase * .997) * .53 + smoothSaw(phase * 1.004) * .47;
        const body = song.id === "hypernova" ? reese * .59 : song.id === "pixel-party" ? chipPulse(phase, .21) * .42 : smoothSaw(phase * 2) * .28;
        const movement = .68 + .32 * Math.cos(TAU * (1.4 + profile.drive) * t);
        value = .48 * Math.tanh(profile.drive * (.77 * Math.sin(phase) + body * movement)) * envelope;
      } else if (voice === "chord") {
        const spread = song.id === "neon-drive" ? .0055 : .0023;
        const chord = .50 * smoothSaw(phase * (1 - spread)) + .50 * smoothSaw(phase * (1 + spread));
        const swell = song.id === "neon-drive" ? .74 + .26 * Math.sin(TAU * 2.5 * t) : 1;
        value = .215 * (chord + .32 * Math.sin(phase * .5)) * envelope * swell;
      } else {
        const layer = song.id === "pixel-party" ? chipPulse(phase, .25 + .18 * Math.sin(TAU * 5 * t))
          : song.id === "candy-rush" ? Math.sin(phase + .55 * Math.exp(-t * 9) * Math.sin(2 * phase)) + .2 * smoothSaw(phase * 1.003)
            : song.id === "neon-drive" ? smoothSaw(phase * .997) + .47 * chipPulse(phase * 1.006, .37)
              : .71 * smoothSaw(phase + .7 * Math.sin(phase * .5)) + .28 * Math.sin(phase * 2.001);
        const articulation = voice === "counter" ? Math.exp(-t * 8.8) : .60 + .40 * Math.exp(-t * 8);
        value = .30 * layer * envelope * articulation;
      }
    }

    const edge = Math.min(1, t / .0018, (sampleLength - t) / .008);
    channel[index] = value * Math.max(0, edge);
  }
  return buffer;
}

const voiceGain: Record<RhythmMusicEvent["voice"], number> = {
  kick: db(-3.5), snare: db(-7), hat: db(-16), openHat: db(-12), riser: db(-13),
  bass: db(-6), chord: db(-12), lead: db(-5.5), counter: db(-12),
};

/**
 * Render an original score to PCM at the exact tempo. Chart times and PCM
 * source starts share one sixteenth-note grid. No external samples or media.
 */
export async function renderRhythmAudio(song: RhythmSong): Promise<AudioBuffer> {
  const Offline = window.OfflineAudioContext
    ?? (window as typeof window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Offline) throw new Error("Offline audio unavailable");
  const render = new Offline(2, Math.ceil(song.duration * RHYTHM_SAMPLE_RATE), RHYTHM_SAMPLE_RATE);
  const samples = new Map<string, AudioBuffer>();
  const profile = profiles[song.id];
  const leadBus = render.createGain();
  leadBus.connect(render.destination);
  const echo = render.createDelay();
  const echoGain = render.createGain();
  const echoPan = render.createStereoPanner();
  echo.delayTime.value = song.step * 3;
  echoGain.gain.value = profile.space;
  echoPan.pan.value = -.36;
  leadBus.connect(echo).connect(echoGain).connect(echoPan).connect(render.destination);

  for (const [index, event] of composeRhythmSong(song.id).entries()) {
    const key = `${event.voice}:${event.midi ?? ""}:${event.steps}`;
    let buffer = samples.get(key);
    if (!buffer) {
      buffer = voiceSample(render, song, event);
      samples.set(key, buffer);
    }
    const source = render.createBufferSource();
    const level = render.createGain();
    source.buffer = buffer;
    level.gain.value = voiceGain[event.voice] * event.velocity;
    source.connect(level);
    const melodic = event.voice === "lead" || event.voice === "counter";
    const spread = melodic || event.voice === "chord" || event.voice === "hat" || event.voice === "openHat";
    if (spread) {
      const pan = render.createStereoPanner();
      const panStep = ((event.midi ?? index) % 7 - 3) / 3;
      pan.pan.value = panStep * profile.width;
      level.connect(pan).connect(melodic ? leadBus : render.destination);
    } else level.connect(render.destination);
    source.start(event.step * song.step);
  }

  const buffer = await render.startRendering();
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  let peak = 0;
  for (const channel of channels) for (const value of channel) peak = Math.max(peak, Math.abs(value));
  if (!Number.isFinite(peak) || peak <= 0) throw new Error("Invalid synthesized song");
  // Leave room for the maximum eight simultaneous input effects at full volume.
  const gain = Math.min(1.2, RHYTHM_MUSIC_PEAK / peak);
  const fadeFrames = Math.round(buffer.sampleRate * .22);
  for (const channel of channels) {
    for (let index = 0; index < channel.length; index++) {
      const fade = Math.min(1, (channel.length - 1 - index) / fadeFrames);
      channel[index] *= gain * fade;
    }
  }
  return buffer;
}

type Voice = { source: AudioBufferSourceNode; envelope: GainNode };
const PLAY_LEAD = .035;
const STOP_FADE = .014;

export class RhythmAudio {
  readonly context: AudioContext;
  private readonly unlock: () => Promise<boolean>;
  private readonly music: GainNode;
  private readonly hits: GainNode;
  private active: Voice | null = null;
  private readonly effects = new Set<Voice>();
  private readonly strikeBuffers = new Map<Lane, AudioBuffer>();
  private cached: { id: RhythmSongId; buffer: AudioBuffer } | null = null;
  private pending: { id: RhythmSongId; promise: Promise<AudioBuffer> } | null = null;
  private disposed = false;

  constructor(audio: NonNullable<ReturnType<typeof getPlayAudio>>) {
    this.context = audio.context;
    this.unlock = () => audio.resume();
    this.music = this.context.createGain();
    this.hits = this.context.createGain();
    this.music.connect(this.context.destination);
    this.hits.connect(this.context.destination);
  }

  resume() { return this.unlock(); }

  async prepare(song: RhythmSong, stillCurrent: () => boolean): Promise<AudioBuffer> {
    if (this.disposed || !stillCurrent()) throw new Error("Rhythm render cancelled");
    if (this.cached?.id === song.id) return this.cached.buffer;
    if (this.pending?.id === song.id) {
      const buffer = await this.pending.promise;
      if (!this.disposed && stillCurrent()) this.cached = { id: song.id, buffer };
      return buffer;
    }
    // A preview-to-song switch may happen during render. Serialize offline work
    // so repeated song changes never allocate concurrent render buffers.
    if (this.pending) {
      await this.pending.promise.catch(() => undefined);
      return this.prepare(song, stillCurrent);
    }
    this.cached = null;
    const promise = renderRhythmAudio(song);
    this.pending = { id: song.id, promise };
    try {
      const buffer = await promise;
      if (!this.disposed && stillCurrent()) this.cached = { id: song.id, buffer };
      return buffer;
    } finally {
      if (this.pending?.promise === promise) this.pending = null;
    }
  }

  setVolumes(settings: RhythmSettings) {
    const now = this.context.currentTime;
    const master = settings.muted ? 0 : settings.volume / 100;
    for (const [node, volume] of [[this.music, settings.music], [this.hits, settings.hits]] as const) {
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(master * volume / 100, now, .014);
    }
  }

  play(buffer: AudioBuffer, offset: number, delay: number, duration: number, previewEnded?: () => void): RhythmAudioAnchor {
    this.stop();
    const source = this.context.createBufferSource();
    const envelope = this.context.createGain();
    const start = this.context.currentTime + delay + PLAY_LEAD;
    const voice = { source, envelope };
    source.buffer = buffer;
    source.connect(envelope).connect(this.music);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(1, start + .012);
    if (previewEnded) {
      envelope.gain.setValueAtTime(1, start + duration - .22);
      envelope.gain.linearRampToValueAtTime(0, start + duration);
    }
    source.onended = () => {
      this.disconnect(voice);
      if (this.active !== voice) return;
      this.active = null;
      previewEnded?.();
    };
    this.active = voice;
    source.start(start, offset, duration);
    return { start, offset };
  }

  strike(lane: Lane, kind: Judgment) {
    if (kind === "miss" || this.context.state !== "running") return;
    const source = this.context.createBufferSource();
    if (!this.strikeBuffers.has(lane)) {
      const buffer = this.context.createBuffer(1, Math.ceil(this.context.sampleRate * .074), this.context.sampleRate);
      const channel = buffer.getChannelData(0);
      const fundamental = [880, 987.77, 1174.66, 1318.51][lane];
      for (let index = 0; index < channel.length; index++) {
        const t = index / buffer.sampleRate;
        const phase = TAU * fundamental * t;
        const fade = Math.min(1, t / .003, (channel.length - 1 - index) / (buffer.sampleRate * .008));
        channel[index] = (.72 * Math.sin(phase) + .28 * Math.sin(phase * 1.5)) * Math.exp(-t * 42) * fade;
      }
      this.strikeBuffers.set(lane, buffer);
    }
    const envelope = this.context.createGain();
    envelope.gain.value = kind === "perfect" ? STRIKE_PEAK : STRIKE_PEAK * .78;
    source.buffer = this.strikeBuffers.get(lane) ?? null;
    source.connect(envelope).connect(this.hits);
    const voice = { source, envelope };
    if (this.effects.size >= STRIKE_LIMIT) {
      const oldest = this.effects.values().next().value;
      if (oldest) {
        this.effects.delete(oldest);
        this.disconnect(oldest);
        oldest.source.stop();
      }
    }
    this.effects.add(voice);
    source.onended = () => {
      this.effects.delete(voice);
      this.disconnect(voice);
    };
    source.start();
  }

  private disconnect(voice: Voice) {
    voice.source.disconnect();
    voice.envelope.disconnect();
  }

  private stopVoice(voice: Voice) {
    const now = this.context.currentTime;
    const { gain } = voice.envelope;
    if (this.context.state !== "running") {
      this.disconnect(voice);
      voice.source.stop();
      return;
    }
    if (typeof gain.cancelAndHoldAtTime === "function") gain.cancelAndHoldAtTime(now);
    else {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
    }
    gain.linearRampToValueAtTime(0, now + STOP_FADE);
    voice.source.stop(now + STOP_FADE);
  }

  stop() {
    const current = this.active;
    this.active = null;
    if (current) this.stopVoice(current);
    for (const voice of this.effects) this.stopVoice(voice);
    this.effects.clear();
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.music.disconnect();
    this.hits.disconnect();
    this.cached = null;
    this.strikeBuffers.clear();
  }
}

export function createRhythmAudio(): RhythmAudio | null {
  const audio = getPlayAudio();
  return audio ? new RhythmAudio(audio) : null;
}

