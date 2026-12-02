import { DRUM_INSTRUMENTS, getDrumSample, type DrumInstrument, type PlayInstrument } from "./drumSamples.ts";

export type { PlayInstrument } from "./drumSamples.ts";

const MAX_VOICES = 48;
const HIT_GAIN: Record<PlayInstrument, number> = {
  kick: .78,
  snare: .60,
  "closed-hat": .30,
  "open-hat": .35,
  "high-tom": .57,
  "mid-tom": .57,
  "floor-tom": .63,
  crash: .39,
  ride: .38,
  click: .30,
  accent: .38,
};

type Voice = {
  instrument: PlayInstrument | "tone";
  at: number;
  until: number;
  strength: number;
  releaseAt: number;
  source: AudioScheduledSourceNode;
  gain: GainNode;
};

type Channel = {
  gain: GainNode;
  voices: Set<Voice>;
};

type AcousticBuffer = { buffer: AudioBuffer; rate: number };

const BODY: Partial<Record<PlayInstrument, [pitch: number, decay: number, overtones: number]>> = {
  kick: [52, .48, .24],
  snare: [177, .23, .25],
  "high-tom": [172, .43, .43],
  "mid-tom": [126, .59, .36],
  "floor-tom": [84, .76, .29],
  click: [790, .047, .3],
  accent: [1230, .063, .32],
};
const METAL: Partial<Record<PlayInstrument, [duration: number, decay: number, pingHz: number, ping: number]>> = {
  "closed-hat": [.09, 45, 816, .10],
  "open-hat": [.80, 8, 780, .09],
  crash: [1.85, 3.6, 581, .07],
  ride: [1.28, 4.5, 1033, .26],
};

function between(value: number, min: number, max: number, fallback = min) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function isAcoustic(instrument: PlayInstrument): instrument is DrumInstrument {
  return instrument !== "click" && instrument !== "accent";
}

/** Immediate acoustic fallback during download or when a decoder is unavailable. */
function synthesize(context: AudioContext, instrument: PlayInstrument) {
  const metal = METAL[instrument];
  const body = BODY[instrument];
  const length = Math.round(context.sampleRate * (metal?.[0] ?? body?.[1] ?? .1));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  const tau = 2 * Math.PI;
  let phase = 0;
  let filtered = 0;
  let previous = 0;
  let seed = instrument.split("").reduce((sum, character) => sum * 31 + character.charCodeAt(0), 37);
  for (let i = 0; i < length; i++) {
    const t = i / context.sampleRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    filtered += (noise - filtered) * .12;
    const attack = Math.min(1, t * 950);
    const tail = Math.min(1, (length - i) / (context.sampleRate * .020));
    let signal: number;
    if (metal) {
      const [, decay, pingHz, ping] = metal;
      const metallic =
        Math.sin(tau * pingHz * t)
        * (Math.sin(tau * 3.179 * pingHz * t) + .41 * Math.sin(tau * 4.516 * pingHz * t));
      signal = (.44 * (noise - filtered) + ping * metallic + ping * .42 * Math.sin(tau * pingHz * t)) * Math.exp(-t * decay);
    } else {
      const [pitch, duration, overtone] = body!;
      const sweep = instrument === "kick" ? 174 : pitch * .20;
      phase += tau * (pitch + sweep * Math.exp(-t * 62)) / context.sampleRate;
      const fundamental = (Math.sin(phase) + overtone * Math.sin(phase * 1.61)) * Math.exp(-t * 6.4 / duration);
      const texture = instrument === "snare"
        ? (noise - .6 * filtered) * .65 * Math.exp(-t * 22)
        : (noise - previous) * .13 * Math.exp(-t * 167);
      signal = fundamental * (instrument === "snare" ? .32 : .76) + texture;
    }
    samples[i] = Math.tanh(signal * 1.25) * attack * tail;
    previous = noise;
  }
  return buffer;
}

function toneBuffer(context: AudioContext, frequency: number, duration: number, style: "bass" | "bell") {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
  const samples = buffer.getChannelData(0);
  const step = 2 * Math.PI * frequency / context.sampleRate;
  for (let i = 0; i < samples.length; i++) {
    const t = i / context.sampleRate;
    const attack = Math.min(1, t * 120);
    const release = Math.pow(1 - i / samples.length, style === "bell" ? 3 : 1.8);
    const phase = i * step;
    const modulation = style === "bell"
      ? .7 * Math.sin(phase * 2.76) * release
      : .19 * Math.sin(phase * 2);
    samples[i] = Math.sin(phase + modulation) * attack * release * .5;
  }
  return buffer;
}

export class PlayAudio {
  readonly context: AudioContext;
  private limiter: DynamicsCompressorNode;
  private output: GainNode;
  private channels = new Map<string, Channel>();
  private acoustic = new Map<string, AcousticBuffer>();
  private decoding = new Map<string, Promise<void>>();
  private sampleCounts = new Map<PlayInstrument, number>();
  private synthesized = new Map<PlayInstrument, AudioBuffer>();
  private tones = new Map<string, AudioBuffer>();
  private resumePromise: Promise<boolean> | null = null;

  constructor(context: AudioContext) {
    this.context = context;
    this.limiter = context.createDynamicsCompressor();
    this.limiter.threshold.value = -18;
    this.limiter.knee.value = 16;
    this.limiter.ratio.value = 8;
    this.limiter.attack.value = .004;
    this.limiter.release.value = .11;
    this.output = context.createGain();
    this.output.gain.value = .76;
    this.limiter.connect(this.output).connect(context.destination);
  }

  resume(): Promise<boolean> {
    if (this.context.state === "running") return Promise.resolve(true);
    if (this.context.state === "closed") return Promise.resolve(false);
    if (!this.resumePromise) {
      this.resumePromise = this.context.resume()
        .then(() => this.context.state === "running", () => false)
        .finally(() => { this.resumePromise = null; });
    }
    return this.resumePromise;
  }

  prepare(takes: 1 | 2 = 2) {
    for (const instrument of DRUM_INSTRUMENTS) {
      for (let take = 0; take < takes; take++) {
        const key = `${instrument}:${take}`;
        if (this.decoding.has(key) || this.acoustic.has(key)) continue;
        const decode = getDrumSample(instrument, take)
          // decodeAudioData detaches its argument. Preserve shared download bytes.
          .then(bytes => this.context.decodeAudioData(bytes.slice(0)))
          .then(buffer => {
            this.acoustic.set(key, {
              buffer,
              // Upstream kit has two toms. The off-center high tom is tuned down for the middle voice.
              rate: instrument === "mid-tom" ? .84 : 1,
            });
          }, () => undefined)
          .finally(() => this.decoding.delete(key));
        this.decoding.set(key, decode);
      }
    }
  }

  private channel(owner: string) {
    const existing = this.channels.get(owner);
    if (existing) return existing;
    const gain = this.context.createGain();
    gain.connect(this.limiter);
    const channel = { gain, voices: new Set<Voice>() };
    this.channels.set(owner, channel);
    return channel;
  }

  setVolume(owner: string, volume: number) {
    const gain = this.channel(owner).gain.gain;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(between(volume, 0, 1), now, .012);
  }

  private release(voice: Voice, at: number, fade: number) {
    if (voice.releaseAt <= at || voice.until <= at) return;
    voice.releaseAt = at;
    if (voice.at >= at) {
      voice.gain.gain.cancelScheduledValues(at);
      voice.gain.gain.setValueAtTime(0, at);
      voice.source.stop(at);
      return;
    }
    voice.gain.gain.cancelScheduledValues(at);
    voice.gain.gain.setValueAtTime(voice.strength, at);
    voice.gain.gain.linearRampToValueAtTime(0, at + fade);
    voice.source.stop(at + fade);
  }

  private startVoice(owner: string, instrument: Voice["instrument"], buffer: AudioBuffer, rate: number, strength: number, time: number) {
    const channel = this.channel(owner);
    const at = Math.max(this.context.currentTime, time);
    const until = at + buffer.duration / rate;
    if (channel.voices.size >= MAX_VOICES) {
      // This is the hard cap for unusually dense playback. Silence the oldest source.
      const oldest = channel.voices.values().next().value;
      if (oldest) {
        oldest.source.stop(this.context.currentTime);
        oldest.gain.disconnect();
        channel.voices.delete(oldest);
      }
    }
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.setValueAtTime(strength, at);
    source.connect(gain).connect(channel.gain);
    const voice = { instrument, at, until, strength, releaseAt: Infinity, source, gain };
    channel.voices.add(voice);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      channel.voices.delete(voice);
    };
    source.start(at);
    return voice;
  }

  hit(owner: string, instrument: PlayInstrument, velocity = .84, at = this.context.currentTime) {
    if (this.context.state === "closed") return;
    const time = Math.max(this.context.currentTime, Number.isFinite(at) ? at : this.context.currentTime);
    const count = this.sampleCounts.get(instrument) ?? 0;
    this.sampleCounts.set(instrument, count + 1);
    const acoustic = isAcoustic(instrument)
      ? this.acoustic.get(`${instrument}:${count % 2}`) ?? this.acoustic.get(`${instrument}:0`)
      : undefined;
    let buffer = acoustic?.buffer ?? this.synthesized.get(instrument);
    if (!buffer) {
      buffer = synthesize(this.context, instrument);
      this.synthesized.set(instrument, buffer);
    }
    if (instrument === "closed-hat") {
      for (const voice of this.channel(owner).voices) {
        if (voice.instrument === "open-hat" && voice.at <= time) this.release(voice, time, .042);
      }
    }
    // A subtle ±9-cent variation complements the alternate acoustic take.
    const rate = (acoustic?.rate ?? 1) * (isAcoustic(instrument) ? Math.pow(2, ((count % 5) - 2) * .00375) : 1);
    const strength = HIT_GAIN[instrument] * between(velocity, .12, 1, .84);
    this.startVoice(owner, instrument, buffer, rate, strength, time);
  }

  tone(owner: string, frequency: number, duration: number, velocity: number, at: number, style: "bass" | "bell" = "bass") {
    if (this.context.state === "closed") return;
    const hz = between(Math.round(frequency), 36, 2200, 220);
    const seconds = between(Math.round(duration * 1000) / 1000, .03, 2, .2);
    const key = `${hz}:${seconds}:${style}`;
    let buffer = this.tones.get(key);
    if (!buffer) {
      buffer = toneBuffer(this.context, hz, seconds, style);
      if (this.tones.size >= 32) {
        const oldest = this.tones.keys().next().value;
        if (oldest !== undefined) this.tones.delete(oldest);
      }
      this.tones.set(key, buffer);
    }
    this.startVoice(owner, "tone", buffer, 1, between(velocity, 0, .70), Number.isFinite(at) ? at : this.context.currentTime);
  }

  stop(owner: string) {
    const channel = this.channels.get(owner);
    if (!channel || this.context.state === "closed") return;
    const now = this.context.currentTime;
    for (const voice of channel.voices) this.release(voice, now, .025);
  }
}

let sharedAudio: PlayAudio | null = null;

/** Call from a trusted action handler. Imports and window mounts are silent. */
export function getPlayAudio(): PlayAudio | null {
  if (sharedAudio && sharedAudio.context.state !== "closed") return sharedAudio;
  if (typeof window === "undefined") return null;
  const Context = window.AudioContext
    ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return null;
  try {
    sharedAudio = new PlayAudio(new Context({ latencyHint: "interactive" }));
    return sharedAudio;
  } catch {
    return null;
  }
}
