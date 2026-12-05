import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readBrowserGameSave } from "./fixtures/read-browser-game-save.mjs";

const args = process.argv.slice(2);
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const base = new URL(option("--url", "http://127.0.0.1:3002/"));
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const engine = option("--engine", "msedge");
assert.ok(["msedge", "webkit", "chrome"].includes(engine));
const output = resolve(option("--output", `outputs/drum-browser/${engine}`));
const takeKey = "same-studio-drum-studio-v1";
const bundled = resolve("outputs/tools/dock-playwright");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(resolve(bundled, "browsers"))) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(bundled, "browsers");
}
let playwright;
try {
  playwright = await import("playwright");
} catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  playwright = await import(pathToFileURL(resolve(bundled, "node_modules/playwright/index.mjs")).href);
}
const browser = await (engine === "webkit" ? playwright.webkit.launch() : playwright.chromium.launch({ channel: engine }));
const report = { engine, browserVersion: browser.version(), checks: [], errors: [], samples: [], screenshots: [] };
const context = await browser.newContext({ locale: "en-US", viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", hasTouch: true });
await context.addCookies([{ name: "same-studio-locale-v1", value: "en", url: base.origin }]);
await context.addInitScript(() => {
  const instrumentAudio = { contexts: 0, starts: [], stops: [], input: null, decoded: [] };
  window.__drumQA = instrumentAudio;
  const AudioRuntime = window.AudioContext || window.webkitAudioContext;
  instrumentAudio.supported = typeof AudioRuntime === "function";
  if (!AudioRuntime) return;
  class MeasuredContext extends AudioRuntime {
    constructor(...args) {
      super(...args);
      instrumentAudio.contexts++;
      this.drumAnalyser = super.createAnalyser();
      instrumentAudio.analyser = this.drumAnalyser;
    }
    createGain() {
      const gain = super.createGain();
      const connect = gain.connect.bind(gain);
      gain.connect = (destination, ...args) => {
        const result = connect(destination, ...args);
        if (destination === this.destination) connect(this.drumAnalyser);
        return result;
      };
      return gain;
    }
    decodeAudioData(...args) {
      return super.decodeAudioData(...args).then(buffer => {
        instrumentAudio.decoded.push(buffer);
        return buffer;
      });
    }
    createBufferSource() {
      const source = super.createBufferSource();
      const ordinal = instrumentAudio.sequence = (instrumentAudio.sequence || 0) + 1;
      const start = source.start.bind(source);
      const stop = source.stop.bind(source);
      source.start = (at = 0, ...args) => {
        const input = instrumentAudio.input;
        instrumentAudio.starts.push({
          ordinal, at, contextTime: this.currentTime, duration: source.buffer?.duration,
          acoustic: instrumentAudio.decoded.includes(source.buffer),
          input: input?.label || null, elapsedMs: input ? performance.now() - input.time : null,
        });
        return start(at, ...args);
      };
      source.stop = (at = 0) => {
        instrumentAudio.stops.push({ ordinal, at, contextTime: this.currentTime });
        return stop(at);
      };
      return source;
    }
  }
  window.AudioContext = MeasuredContext;
  if (window.webkitAudioContext) window.webkitAudioContext = MeasuredContext;
  function input(event) {
    if (event.type === "keydown" && !event.target.closest(".drum-kit")) return;
    if (event.type === "pointerdown" && !event.target.closest("[data-drum-instrument]")) return;
    const label = event.code || event.target.closest("[data-drum-instrument]")?.dataset.drumInstrument;
    const current = { label, time: performance.now() };
    instrumentAudio.input = current;
    setTimeout(() => { if (instrumentAudio.input === current) instrumentAudio.input = null; }, 0);
  }
  document.addEventListener("keydown", input, true);
  document.addEventListener("pointerdown", input, true);
});

const page = await context.newPage();
page.on("pageerror", error => report.errors.push(error.message));
page.on("response", response => {
  const url = new URL(response.url());
  if (url.origin === base.origin && response.status() >= 400) report.errors.push(`${response.status()} ${url.pathname}`);
  if (url.pathname.startsWith("/assets/play/drums/")) report.samples.push(url.pathname);
});
const started = () => page.evaluate(() => window.__drumQA.starts.length);
const action = name => page.locator(`[data-drum-action="${name}"]`);
const pad = name => page.locator(`[data-drum-instrument="${name}"]`);
const titleControls = page.locator('[data-window-id="drum"] .studio-window__controls button');
const kit = page.locator(".drum-kit");
async function check(name, run) {
  try {
    const details = await run();
    report.checks.push({ name, passed: true, ...(details || {}) });
  } catch (error) {
    report.checks.push({ name, passed: false, error: error.message });
    throw error;
  }
}
async function shot(name) {
  const path = resolve(output, `${name}.png`);
  await page.screenshot({ path });
  report.screenshots.push(relative(process.cwd(), path));
}
async function key(code) {
  await page.keyboard.down(code);
  await page.keyboard.up(code);
}
async function desktopReady() {
  await page.waitForFunction(() => document.querySelector(".desktop-menu") && !document.documentElement.hasAttribute("data-cinematic-intro") && !document.querySelector(".cinematic-desktop[inert]"), undefined, { timeout: 120000 });
}

try {
  await mkdir(output, { recursive: true });
  await page.goto(base.href, { waitUntil: "networkidle" });
  await desktopReady();
  await check("homepage leaves AudioContext and sample requests idle", async () => {
    assert.equal(await page.evaluate(() => window.__drumQA.contexts), 0);
    assert.deepEqual(report.samples, []);
  });
  await page.locator('[data-dock-id="drum"]').click();
  await kit.waitFor();
  await check("opening Drum only prepares sample bytes", async () => {
    await page.waitForFunction(() => performance.getEntriesByType("resource").filter(entry => entry.name.includes("/assets/play/drums/")).length === 9);
    assert.equal(await page.evaluate(() => window.__drumQA.contexts), 0);
    assert.equal(await started(), 0);
    assert.equal(await kit.locator("[data-drum-instrument]").count(), 9);
    assert.equal(await kit.locator("svg").count(), 10);
  });
  await page.evaluate(() => document.fonts.ready);
  await shot("drum-desktop");
  report.audioSupported = await page.evaluate(() => window.__drumQA.supported);
  if (report.audioSupported) {
    await check("first visual strike schedules sound before samples decode", async () => {
      await pad("kick").click();
      await page.waitForFunction(() => window.__drumQA.starts.length === 1);
      assert.equal(await page.evaluate(() => window.__drumQA.contexts), 1);
      const first = await page.evaluate(() => window.__drumQA.starts[0]);
      assert.equal(first.input, "kick");
      const signal = await page.waitForFunction(() => {
        const analyser = window.__drumQA.analyser;
        const frame = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(frame);
        const peak = frame.reduce((maximum, value) => Math.max(maximum, Math.abs(value)), 0);
        return peak > .004 ? peak : false;
      }, undefined, { timeout: 5_000 });
      const mixedPeak = await signal.jsonValue();
      await signal.dispose();
      return { scheduleMs: first.elapsedMs, acoustic: first.acoustic, mixedPeak };
    });
    await page.waitForFunction(() => window.__drumQA.decoded.length === 18);
    await check("all nine physical keys play one decoded acoustic sample each", async () => {
      await kit.focus();
      const before = await started();
      for (const code of ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon", "Space"]) await key(code);
      const hits = await page.evaluate(before => window.__drumQA.starts.slice(before), before);
      assert.equal(hits.length, 9);
      assert.ok(hits.every(hit => hit.acoustic && hit.elapsedMs >= 0));
      assert.equal(new Set(hits.map(hit => hit.duration)).size, 9);
      return { scheduleMs: hits.map(hit => ({ input: hit.input, ms: hit.elapsedMs })) };
    });
    await check("open hi-hat is released by closed hi-hat", async () => {
      await key("KeyD");
      const open = await page.evaluate(() => window.__drumQA.starts.at(-1));
      await key("KeyS");
      const stops = await page.evaluate(() => window.__drumQA.stops);
      const released = stops.find(stop => stop.ordinal === open.ordinal);
      assert.ok(released);
      assert.ok(released.at - released.contextTime <= .050);
    });
    await check("multi-key strikes work and OS repeat is ignored", async () => {
      const before = await started();
      await page.keyboard.down("KeyF");
      await page.keyboard.down("KeyF");
      await page.keyboard.down("KeyA");
      await page.keyboard.up("KeyF");
      await page.keyboard.up("KeyA");
      assert.equal(await started() - before, 2);
    });
    await check("rapid physical strikes and mouse clicks never double-trigger", async () => {
      const before = await started();
      for (let hit = 0; hit < 12; hit++) await key("KeyF");
      for (const instrument of ["crash", "high-tom", "mid-tom", "floor-tom", "open-hat", "ride"]) await pad(instrument).click();
      assert.equal(await started() - before, 18);
    });
    await check("cymbal, drum head and kick pedal have different normal-motion strikes", async () => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      try {
        await kit.focus();
        await key("KeyA");
        await key("KeyF");
        await key("Space");
        const frames = await kit.evaluate(element => Object.fromEntries(["crash", "snare", "kick"].map(instrument => {
          const piece = element.querySelector(`[data-drum-instrument="${instrument}"]`);
          const animations = piece.getAnimations({ subtree: true });
          return [instrument, animations.map(animation => animation.effect.getKeyframes().map(frame => frame.transform))];
        })));
        assert.ok(frames.crash[0]?.some(transform => transform?.includes("rotate")));
        assert.ok(frames.snare[0]?.some(transform => transform?.includes("scale")));
        assert.ok(frames.kick.length >= 2 && frames.kick.some(animation => animation.some(transform => transform?.includes("rotate"))));
        return { frames };
      } finally {
        await page.emulateMedia({ reducedMotion: "reduce" });
      }
    });
    await check("metronome follows edited BPM and stops without auto restart", async () => {
      const input = page.locator(".drum-studio__tempo input");
      await input.fill("180");
      await input.press("Enter");
      assert.equal(await input.inputValue(), "180");
      const before = await started();
      await action("metronome").click();
      await page.waitForFunction(before => window.__drumQA.starts.length >= before + 4, before);
      const beats = await page.evaluate(before => window.__drumQA.starts.slice(before, before + 4), before);
      for (let i = 1; i < beats.length; i++) assert.ok(Math.abs(beats[i].at - beats[i - 1].at - 1 / 3) < .002);
      await action("metronome").click();
      const after = await started();
      await page.waitForTimeout(450);
      assert.equal(await started(), after);
      return { beatSpacingMs: beats.slice(1).map((beat, index) => 1000 * (beat.at - beats[index].at)) };
    });
    await check("recorded local events replay using the original interval", async () => {
      await action("record").click();
      await kit.focus();
      await key("Space");
      await page.waitForTimeout(215);
      await key("KeyF");
      await action("record").click();
      await page.locator('[data-drum-studio][data-save-status="ready"]').waitFor();
      const take = (await readBrowserGameSave(page, takeKey)).recording;
      assert.deepEqual(take.events.map(event => event.instrument), ["kick", "snare"]);
      const before = await started();
      await action("play").click();
      await page.waitForFunction(before => window.__drumQA.starts.length >= before + 2, before);
      const replayed = await page.evaluate(before => window.__drumQA.starts.slice(before, before + 2), before);
      assert.ok(Math.abs((replayed[1].at - replayed[0].at) * 1000 - (take.events[1].at - take.events[0].at)) < 1);
      return { duration: take.duration, hits: take.events.length, replaySpacingMs: (replayed[1].at - replayed[0].at) * 1000 };
    });
    await check("minimize cancels playback and retains settings and recording", async () => {
      await action("mute").click();
      await action("metronome").click();
      await page.waitForFunction(() => document.querySelector('[data-drum-action="metronome"]').getAttribute("aria-pressed") === "true");
      await titleControls.nth(1).click();
      await page.locator('[data-window-id="drum"][data-state="minimized"]').waitFor({ state: "attached" });
      await page.locator('[data-dock-id="drum"]').click();
      await kit.waitFor();
      assert.equal(await action("metronome").getAttribute("aria-pressed"), "false");
      assert.equal(await action("mute").getAttribute("aria-pressed"), "true");
      assert.equal(await action("play").isEnabled(), true);
      const before = await started();
      await page.waitForTimeout(450);
      assert.equal(await started(), before);
    });
    await check("typing in another window does not trigger drum audio", async () => {
      await page.locator('[data-dock-id="contact"]').click();
      const input = page.locator('[data-window-id="contact"] input').first();
      await input.focus();
      const before = await started();
      await key("KeyD");
      await key("KeyF");
      await key("Space");
      assert.equal(await started(), before);
      await page.locator('[data-dock-id="drum"]').click();
    });
  } else {
    await check("keyboard recording and safe audio feedback remain usable without Web Audio", async () => {
      await action("record").click();
      await kit.focus();
      await key("Space");
      await action("record").click();
      await page.locator('[data-drum-studio][data-save-status="ready"]').waitFor();
      const take = (await readBrowserGameSave(page, takeKey)).recording;
      assert.equal(take.events[0].instrument, "kick");
      assert.equal(await started(), 0);
      await page.locator(".drum-studio__error").waitFor();
      await action("mute").click();
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector(".studio-desktop").dataset.desktopLayout === "single");
  await kit.scrollIntoViewIfNeeded();
  await shot("drum-mobile-390");
  await check("all mobile instrument targets remain reachable", async () => {
    const tiles = await kit.locator("[data-drum-instrument]").evaluateAll(buttons => buttons.map(button => {
      const rect = button.getBoundingClientRect();
      return { instrument: button.dataset.drumInstrument, width: rect.width, height: rect.height, hit: document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest("[data-drum-instrument]") === button };
    }));
    assert.ok(tiles.every(tile => tile.width >= 44 && tile.height >= 44 && tile.hit), JSON.stringify(tiles));
    return { tiles };
  });
  if (engine !== "webkit" && report.audioSupported) {
    await check("two simultaneous mobile touch contacts schedule two notes", async () => {
      const cdp = await context.newCDPSession(page);
      const points = await Promise.all(["snare", "ride"].map(async (instrument, id) => {
        const rect = await pad(instrument).boundingBox();
        return { id, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      }));
      const before = await started();
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      assert.equal(await started() - before, 2);
      await cdp.detach();
      return { mode: "emulated multitouch" };
    });
  }
  await check("320px kit stays inside the window at the largest text setting", async () => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.dataset.fontSize = "extra-large"; });
    await kit.scrollIntoViewIfNeeded();
    const position = await kit.evaluate(element => {
      const studio = element.closest("[data-drum-studio]");
      const stage = element.getBoundingClientRect();
      const room = studio.getBoundingClientRect();
      const style = getComputedStyle(studio);
      return {
        stage: [stage.left, stage.right],
        inside: [room.left + Number.parseFloat(style.paddingLeft), room.right - Number.parseFloat(style.paddingRight)],
      };
    });
    assert.ok(position.stage[0] >= position.inside[0] - 1 && position.stage[1] <= position.inside[1] + 1, JSON.stringify(position));
    await shot("drum-mobile-320-xl");
    return position;
  });
  await check("reload and reopening restores recording without activating audio", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await desktopReady();
    await page.locator('[data-dock-id="drum"]').click();
    await kit.waitFor();
    await page.locator('[data-drum-studio][data-save-status="ready"]').waitFor();
    assert.equal(await action("play").isEnabled(), true);
    assert.equal(await action("mute").getAttribute("aria-pressed"), "true");
    assert.equal(await page.evaluate(() => window.__drumQA.contexts), 0);
    assert.equal(await started(), 0);
  });
  await check("settings and recording deletion are local and confirmation-protected", async () => {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const guide = page.getByRole("checkbox", { name: "Keyboard guide" });
    await guide.uncheck();
    assert.equal(await kit.locator("kbd").count(), 0);
    await guide.check();
    const master = page.locator(".drum-studio__master input");
    await master.focus();
    await master.press("ArrowLeft");
    await page.locator('[data-drum-studio][data-save-status="ready"]').waitFor();
    const afterVolume = await readBrowserGameSave(page, takeKey);
    assert.equal(afterVolume.settings.master, .81);
    await action("delete").click();
    const confirmation = page.locator(".drum-studio__confirm");
    await confirmation.getByRole("button", { name: "Cancel" }).click();
    assert.equal(await action("play").isEnabled(), true);
    await action("delete").click();
    await confirmation.getByRole("button", { name: "Delete" }).click();
    await page.locator('[data-drum-studio][data-save-status="ready"]').waitFor();
    assert.equal(await action("play").isEnabled(), false);
    const final = await readBrowserGameSave(page, takeKey);
    assert.equal(final.recording, null);
    assert.equal(await page.evaluate(() => window.__drumQA.contexts), 0);
  });
  await check("blurring an unedited tempo cannot erase another tab's tempo while saving volume", async () => {
    const peer = await context.newPage();
    const tempoSelector = ".drum-studio__tempo input";
    const readySelector = '[data-drum-studio][data-save-status="ready"]';
    try {
      await peer.goto(base.href, { waitUntil: "domcontentloaded" });
      await peer.locator('[data-dock-id="drum"]').click();
      await peer.locator(readySelector).waitFor();
      const original = await readBrowserGameSave(page, takeKey);
      const tempo = original.settings.bpm === 146 ? 147 : 146;
      await page.locator(tempoSelector).focus();
      assert.ok(await page.evaluate(selector => document.activeElement?.matches(selector), tempoSelector));
      // Change the peer's real React control without switching focus out of the first tab.
      await peer.locator(tempoSelector).evaluate((field, value) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, String(value));
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }, tempo);
      await peer.locator(readySelector).waitFor();
      assert.equal((await readBrowserGameSave(peer, takeKey)).settings.bpm, tempo);
      assert.ok(await page.evaluate(selector => document.activeElement?.matches(selector), tempoSelector));
      await page.locator(".drum-studio__master input").press("ArrowRight");
      await page.locator(readySelector).waitFor();
      const result = await readBrowserGameSave(page, takeKey);
      assert.equal(result.settings.bpm, tempo);
      assert.ok(result.settings.master > original.settings.master);
      return { bpm: result.settings.bpm, master: result.settings.master };
    } finally {
      await peer.close();
    }
  });
  await check("no browser runtime or local HTTP errors", async () => assert.deepEqual(report.errors, []));
  report.status = report.audioSupported ? "PASS" : "PARTIAL";
  if (!report.audioSupported) {
    report.limits = ["AudioContext is unavailable in this browser build. Audio-dependent checks were not run."];
    process.exitCode = 1;
  }
} catch (error) {
  report.status = "FAIL";
  report.failure = error.message;
  process.exitCode = 1;
} finally {
  await context.close();
  await browser.close();
  await writeFile(resolve(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, failure: report.failure, output: relative(process.cwd(), output) }));
}
