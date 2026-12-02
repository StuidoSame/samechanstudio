import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const sourceRoots = [resolve(root, "app")];
const audioAssetRoot = resolve(root, "public");
const bannedBackgroundAudioPatterns = [
  /BackgroundAudioProvider/i,
  /useBackgroundAudio/i,
  /BackgroundAudioContext/i,
  /background[\s_-]*music/i,
  /background[\s_-]*audio/i,
  /same-studio-background-audio(?:-muted)?-v1/i,
  /sameStudioBackgroundAudio/i,
  /turnBackgroundMusic(?:On|Off)/i,
  /assets\/mp3\/main\.mp3/i,
];
const expectedDrumAssets = [
  "assets/mp3/hihat.mp3",
  "assets/mp3/kick.mp3",
  "assets/mp3/snare.mp3",
];
const studioInstruments = ["kick", "snare", "closed-hat", "open-hat", "high-tom", "mid-tom", "floor-tom", "crash", "ride"];
const studioDrumAssets = studioInstruments.flatMap(instrument =>
  [1, 2].map(take => `assets/play/drums/${instrument}-${take}.mp3`),
);

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

function repoPath(path) {
  return relative(root, path).split(sep).join("/");
}

test("production app has no background-audio runtime, state, UI, or translation remnants", async () => {
  const appFiles = (await walk(sourceRoots[0])).filter(path => /\.(?:ts|tsx|css)$/.test(path));
  assert.ok(appFiles.length > 0, "app source tree should be present");
  const hits = [];
  for (const path of appFiles) {
    const source = await readFile(path, "utf8");
    for (const pattern of bannedBackgroundAudioPatterns) {
      if (pattern.test(source)) hits.push({ file: repoPath(path), pattern: pattern.source });
    }
  }
  assert.deepEqual(hits, [], "background music provider/state/control/catalog keys must be removed from production app source");
  assert.equal(await stat(resolve(root, "app/audio/BackgroundAudioProvider.tsx")).then(() => true, () => false), false,
    "the background-audio provider file should not exist");
});

test("public audio contains only the original WatchGroup effects and the licensed Drum Studio one-shots", async () => {
  const assetFiles = await walk(audioAssetRoot);
  const audioFiles = assetFiles
    .filter(path => /\.(?:mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(path))
    .map(path => relative(audioAssetRoot, path).split(sep).join("/"))
    .sort();
  assert.deepEqual(audioFiles, [...expectedDrumAssets, ...studioDrumAssets].sort(),
    "public audio assets should contain only the explicitly approved interactive percussion sounds");

  const watchGroupPath = resolve(root, "app/components/device-showcase/WatchGroup.tsx");
  const watchGroup = await readFile(watchGroupPath, "utf8");
  const referenced = [...watchGroup.matchAll(/audioSrc:\s*["']([^"']+)["']/g)]
    .map(([, url]) => url.replace(/^\//, ""))
    .sort();
  assert.deepEqual(referenced, expectedDrumAssets,
    "WatchGroup should continue to reference each preserved drum sample exactly once");
  for (const asset of expectedDrumAssets) {
    await stat(resolve(root, "public", asset));
    assert.ok(watchGroup.includes(asset), `WatchGroup should reference ${asset}`);
  }
  assert.match(watchGroup, /AudioContext/, "WatchGroup should retain its Web Audio effects");
  assert.match(watchGroup, /decodeAudioData/, "WatchGroup should retain sample decoding");
  assert.match(watchGroup, /createBufferSource/, "WatchGroup should retain sample playback");
  assert.match(watchGroup, /playSynthesizedDrum/, "WatchGroup should retain its synthesized fallback effects");
});
