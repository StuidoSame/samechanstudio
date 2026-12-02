export const DRUM_INSTRUMENTS = [
  "kick", "snare", "closed-hat", "open-hat", "high-tom", "mid-tom", "floor-tom", "crash", "ride",
] as const;

export type DrumInstrument = typeof DRUM_INSTRUMENTS[number];
export type PlayInstrument = DrumInstrument | "click" | "accent";

export function drumSampleUrl(instrument: DrumInstrument, take: number) {
  return `/assets/play/drums/${instrument}-${take + 1}.mp3`;
}

const downloads = new Map<string, Promise<ArrayBuffer>>();

export function getDrumSample(instrument: DrumInstrument, take: number) {
  const url = drumSampleUrl(instrument, take);
  const cached = downloads.get(url);
  if (cached) return cached;
  const download = fetch(url)
    .then(response => {
      if (!response.ok) throw new Error("Drum sample unavailable");
      return response.arrayBuffer();
    })
    .catch(error => {
      downloads.delete(url);
      throw error;
    });
  downloads.set(url, download);
  return download;
}

export function preparePlaySamples() {
  for (const instrument of DRUM_INSTRUMENTS) {
    void getDrumSample(instrument, 0).catch(() => undefined);
  }
}
