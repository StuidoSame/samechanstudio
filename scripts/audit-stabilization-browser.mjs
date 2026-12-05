import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readBrowserGameSave } from "./fixtures/read-browser-game-save.mjs";

const options = new Map(process.argv.slice(2).filter((_, i) => i % 2 === 0).map((key, i) => [key, process.argv[3 + i * 2]]));
const base = new URL(options.get("--url") ?? "http://127.0.0.1:3002/");
const local = ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname);
if (!local && base.origin !== "https://samestudio.kr") throw new Error("Use the loopback build or SAME STUDIO public homepage");
const mode = options.get("--mode") ?? "performance";
const engine = options.get("--engine") ?? "msedge";
const profile = options.get("--profile") ?? "desktop";
const locale = options.get("--locale") ?? "ko";
const browserLocales = new Map([["ko", "ko-KR"], ["en", "en-US"], ["ja", "ja-JP"], ["zh-CN", "zh-CN"], ["zh-TW", "zh-TW"]]);
const lowSpecMobile = profile === "mobile";
if (profile !== "desktop" && !lowSpecMobile) throw new Error("Use desktop or mobile profile");
if (lowSpecMobile && (!local || mode !== "performance" || engine === "webkit")) throw new Error("Mobile throttling requires a local Chromium performance run");
if (!browserLocales.has(locale)) throw new Error("Use a supported SAME STUDIO locale");
const runs = Number(options.get("--runs") ?? 3);
if (!Number.isSafeInteger(runs) || runs < 1 || runs > 10) throw new Error("Use 1–10 measurement pairs");
const enduranceMinutes = Number(options.get("--minutes") ?? 20);
const enduranceCycles = Number(options.get("--cycles") ?? 20);
const enduranceRhythmPlay = options.get("--rhythm-play") === "true";
if (mode === "endurance" && (!Number.isSafeInteger(enduranceMinutes) || enduranceMinutes < 1 || enduranceMinutes > 60 || !Number.isSafeInteger(enduranceCycles) || enduranceCycles < 1 || enduranceCycles > 30 || engine === "webkit")) {
  throw new Error("Use Chromium, 1–60 minutes and 1–30 cycles for endurance");
}
if (!local && mode !== "performance") throw new Error("Public comparison is navigation-only");
const output = resolve(options.get("--output") ?? `outputs/stabilization-baseline/${local ? "local" : "public"}-${mode}-${engine}`);
await mkdir(output, { recursive: true });
const packageDirectory = resolve("outputs/tools/dock-playwright");
if (existsSync(resolve(packageDirectory, "browsers"))) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(packageDirectory, "browsers");
let playwright;
try { playwright = await import("playwright"); }
catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  playwright = await import(pathToFileURL(resolve(packageDirectory, "node_modules/playwright/index.mjs")).href);
}
const browser = await (engine === "webkit" ? playwright.webkit.launch() : playwright.chromium.launch({ channel: engine }));
const contextOptions = {
  ...(lowSpecMobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
  locale: browserLocales.get(locale), colorScheme: "dark", reducedMotion: "no-preference",
};
const throttle = lowSpecMobile ? { rate: 4, latency: 120, downloadThroughput: 500_000, uploadThroughput: 125_000 } : null;
const report = { mode, engine, version: browser.version(), base: base.origin, profile, contextOptions, throttle, observations: [], errors: [], cases: [], memory: [], actions: [], lazy: [] };

function performanceProbe() {
  const results = { entries: {}, stages: {}, resources: [], introStart: null, introEnd: null, ready: null };
  window.studioBaseline = results;
  performance.setResourceTimingBufferSize(1000);
  for (const name of ["paint", "largest-contentful-paint", "layout-shift", "longtask", "event"]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(name)) continue;
    results.entries[name] = [];
    new PerformanceObserver(list => {
      for (const item of list.getEntries()) results.entries[name].push({
        name: item.name, start: item.startTime, duration: item.duration, value: item.value, hadRecentInput: item.hadRecentInput,
        interactionId: item.interactionId, processingStart: item.processingStart, processingEnd: item.processingEnd,
        element: item.element?.className?.baseVal ?? item.element?.className,
        sources: item.sources?.map(source => ({ tag: source.node?.nodeName, className: typeof source.node?.className === "string" ? source.node.className : undefined, previous: source.previousRect.toJSON(), current: source.currentRect.toJSON() })),
      });
    }).observe({ type: name, buffered: true });
  }
  window.addEventListener("same-studio:intro-complete", event => {
    results.introEnd = performance.now();
    results.introDuration = event.detail?.durationMs;
  });
  const inspect = () => {
    const intro = document.querySelector(".cinematic-intro");
    if (intro) {
      results.introStart ??= performance.now();
      if (intro.dataset.stage) results.stages[intro.dataset.stage] ??= performance.now();
      if (Number(intro.dataset.visibleCharacters) > 0) results.typed = true;
    }
    const dock = document.querySelector("[data-dock-id]");
    if (!dock || intro || document.documentElement.hasAttribute("data-cinematic-intro") || dock.closest("[inert]")) return;
    const box = dock.getBoundingClientRect();
    if (box.width && box.height && dock.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) {
      results.ready ??= performance.now();
    }
  };
  function sample() {
    inspect();
    if (results.ready === null && performance.now() < 35000) requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}

function lifecycleProbe() {
  const counts = { timeouts: new Set(), intervals: new Set(), frames: new Set(), audioContexts: 0, offlineContexts: 0, audioRefs: [], liveAudioSources: 0, startedAudioSources: 0, visibility: [], rejections: [] };
  window.studioLifecycle = counts;
  document.addEventListener("visibilitychange", () => counts.visibility.push(document.visibilityState));
  window.addEventListener("unhandledrejection", event => counts.rejections.push(String(event.reason)));
  const timeout = window.setTimeout.bind(window);
  const clearTimeout = window.clearTimeout.bind(window);
  const interval = window.setInterval.bind(window);
  const clearInterval = window.clearInterval.bind(window);
  const frame = window.requestAnimationFrame.bind(window);
  const cancelFrame = window.cancelAnimationFrame.bind(window);
  window.setTimeout = (callback, wait, ...args) => {
    if (typeof callback !== "function") return timeout(callback, wait, ...args);
    const id = timeout((...values) => { counts.timeouts.delete(id); callback(...values); }, wait, ...args);
    counts.timeouts.add(id);
    return id;
  };
  window.setInterval = (...args) => { const id = interval(...args); counts.intervals.add(id); return id; };
  window.clearTimeout = id => { counts.timeouts.delete(id); counts.intervals.delete(id); return clearTimeout(id); };
  window.clearInterval = id => { counts.timeouts.delete(id); counts.intervals.delete(id); return clearInterval(id); };
  window.requestAnimationFrame = callback => {
    const id = frame(time => { counts.frames.delete(id); callback(time); });
    counts.frames.add(id);
    return id;
  };
  window.cancelAnimationFrame = id => { counts.frames.delete(id); return cancelFrame(id); };
  for (const [name, metric] of [["AudioContext", "audioContexts"], ["OfflineAudioContext", "offlineContexts"], ["webkitAudioContext", "audioContexts"], ["webkitOfflineAudioContext", "offlineContexts"]]) {
    if (typeof window[name] !== "function") continue;
    window[name] = new Proxy(window[name], { construct(target, args, actual) {
      const context = Reflect.construct(target, args, actual);
      counts[metric]++;
      if (metric === "audioContexts") counts.audioRefs.push(new WeakRef(context));
      return context;
    } });
  }
  const prototype = window.AudioBufferSourceNode?.prototype;
  if (prototype) {
    const start = prototype.start;
    prototype.start = function (...args) {
      if (typeof this.context.startRendering === "function") return start.apply(this, args);
      const result = start.apply(this, args);
      counts.liveAudioSources++;
      counts.startedAudioSources++;
      this.addEventListener("ended", () => { counts.liveAudioSources--; }, { once: true });
      return result;
    };
  }
}

function pathOnly(url) {
  try { const parsed = new URL(url); return `${parsed.origin}${parsed.pathname}`; }
  catch { return "(opaque)"; }
}

async function contextFor(configuration = {}, probeResources = false) {
  const context = await browser.newContext({ ...contextOptions, ...configuration });
  await context.addInitScript(performanceProbe);
  if (probeResources) await context.addInitScript(lifecycleProbe);
  if (local) await context.addCookies([{ name: "same-studio-locale-v1", value: locale, url: base.origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(8500);
  page.on("pageerror", error => report.errors.push({ kind: "pageerror", message: error.message }));
  const cdp = engine === "webkit" ? null : await context.newCDPSession(page);
  const requests = [];
  const pending = new Map();
  if (cdp) {
    await cdp.send("Network.enable");
    if (throttle) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle.rate });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false, latency: throttle.latency,
        downloadThroughput: throttle.downloadThroughput, uploadThroughput: throttle.uploadThroughput,
      });
    }
    cdp.on("Network.requestWillBeSent", event => {
      const row = { path: pathOnly(event.request.url), kind: event.type, encoded: null, status: null, cache: false };
      pending.set(event.requestId, row);
      requests.push(row);
    });
    cdp.on("Network.responseReceived", event => {
      const row = pending.get(event.requestId);
      if (row) Object.assign(row, { status: event.response.status, kind: event.type, cache: row.cache || Boolean(event.response.fromDiskCache), encoding: event.response.headers["content-encoding"] ?? event.response.headers["Content-Encoding"] ?? null });
    });
    cdp.on("Network.requestServedFromCache", event => { const row = pending.get(event.requestId); if (row) row.cache = true; });
    cdp.on("Network.loadingFinished", event => { const row = pending.get(event.requestId); if (row) row.encoded = event.encodedDataLength; });
    cdp.on("Network.loadingFailed", event => { const row = pending.get(event.requestId); if (row) row.failed = event.errorText; });
  }
  return { context, page, cdp, requests };
}

async function ready(page) {
  await page.waitForFunction(() => window.studioBaseline?.ready !== null && window.studioBaseline?.ready !== undefined, undefined, { timeout: 35000 });
}

function networkSummary(requests) {
  const categories = {};
  for (const row of requests) {
    const kind = /\.(mp3|wav|ogg|flac|aac|m4a|opus)$/.test(row.path) ? "Audio" : (row.kind ?? "Other");
    const group = categories[kind] ??= { requests: 0, encodedBytes: 0, unknownTransfers: 0, cacheHits: 0 };
    group.requests++;
    if (row.encoded === null) group.unknownTransfers++;
    else group.encodedBytes += row.encoded;
    if (row.cache) group.cacheHits++;
  }
  return categories;
}

function maxLayoutShift(entries) {
  if (!entries) return null;
  let best = 0, value = 0, first = -Infinity, previous = -Infinity;
  for (const row of entries.filter(entry => !entry.hadRecentInput)) {
    if (row.start - previous > 1000 || row.start - first > 5000) { value = 0; first = row.start; }
    value += row.value;
    best = Math.max(best, value);
    previous = row.start;
  }
  return best;
}

async function measurePerformance() {
  for (let index = 1; index <= runs; index++) {
    const { context, page, requests } = await contextFor();
    try {
      for (const cache of ["cold", "warm"]) {
        const mark = requests.length;
        const response = cache === "cold" ? await page.goto(base.href, { waitUntil: "domcontentloaded", timeout: 35000 }) : await page.reload({ waitUntil: "domcontentloaded", timeout: 35000 });
        await ready(page);
        await page.waitForTimeout(400);
        const state = await page.evaluate(() => {
          const nav = performance.getEntriesByType("navigation")[0];
          return { ...window.studioBaseline, navigation: nav?.toJSON(), fontLocale: document.documentElement.lang, theme: document.documentElement.dataset.theme, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches, viewport: [innerWidth, innerHeight], screen: [screen.width, screen.height], dpr: devicePixelRatio, resources: performance.getEntriesByType("resource").map(item => ({ name: new URL(item.name).pathname, kind: item.initiatorType, transfer: item.transferSize, encoded: item.encodedBodySize })) };
        });
        const fcp = state.entries.paint?.find(row => row.name === "first-contentful-paint")?.start ?? null;
        const tbt = state.entries.longtask && fcp !== null ? state.entries.longtask.reduce((sum, task) => sum + Math.max(0, Math.min(state.ready, task.start + task.duration) - Math.max(fcp, task.start) - 50), 0) : null;
        const actual = requests.slice(mark);
        const observation = { index, cache, status: response?.status(), ttfb: state.navigation?.responseStart ?? null, firstPaint: state.entries.paint?.find(row => row.name === "first-paint")?.start ?? null, fcp, lcp: state.entries["largest-contentful-paint"]?.at(-1)?.start ?? null, cls: maxLayoutShift(state.entries["layout-shift"]), tbtToDesktop: tbt, network: networkSummary(actual), requests: actual, state };
        report.observations.push(observation);
        if (index === 1 && cache === "cold") await page.screenshot({ path: resolve(output, "desktop.png") });
        console.log(JSON.stringify({ index, cache, ttfb: observation.ttfb, fcp, lcp: observation.lcp, ready: state.ready }));
      }
    } finally { await context.close(); }
  }
}

function verify(condition, reason) { if (!condition) throw new Error(reason); }

async function runSmoke() {
  const { context, page, cdp, requests } = await contextFor({}, true);
  const win = id => page.locator(`[data-window-id="${id}"]`);
  const dock = id => page.locator(`[data-dock-id="${id}"]`);
  const state = (id, value) => page.waitForFunction(([id, value]) => {
    const item = document.querySelector(`[data-window-id="${id}"]`);
    return item?.dataset.state === value && item.dataset.windowMotion === "idle";
  }, [id, value]);
  const test = async (name, run) => {
    try { report.cases.push({ name, result: "PASS", evidence: await run() }); }
    catch (error) { report.cases.push({ name, result: "FAIL", error: error.stack ?? String(error) }); }
  };
  const heap = async name => {
    const performance = cdp ? Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(x => [x.name, x.value])) : {};
    const counters = cdp ? await cdp.send("Memory.getDOMCounters") : {};
    const observed = await page.evaluate(() => {
      const probe = window.studioLifecycle;
      probe.audioRefs = probe.audioRefs.filter(reference => reference.deref());
      const audioStates = probe.audioRefs.map(reference => reference.deref()?.state);
      return { liveElements: document.querySelectorAll("*").length, timeouts: probe.timeouts.size, intervals: probe.intervals.size, pendingFrames: probe.frames.size, liveAudioContextsCreated: probe.audioContexts, openAudioContexts: audioStates.filter(state => state !== "closed").length, runningAudioContexts: audioStates.filter(state => state === "running").length, offlineContextsCreated: probe.offlineContexts, liveAudioSources: probe.liveAudioSources, startedAudioSources: probe.startedAudioSources };
    });
    report.memory.push({ name, heapUsedBytes: performance.JSHeapUsedSize ?? null, heapTotalBytes: performance.JSHeapTotalSize ?? null, ...counters, ...observed });
  };
  async function open(id, game = false) {
    if (game) {
      await dock("game").click();
      verify(await page.locator("[data-game-id]").count() === 3, "Game chooser does not have three entries");
      await page.locator(`[data-game-id="${id}"]`).click();
    } else await dock(id).click();
    await state(id, "open");
  }
  async function close(id) { await win(id).locator(".studio-window__controls button").first().click(); await state(id, "closed"); }
  async function runEndurance() {
    const start = performance.now();
    const duration = enduranceMinutes * 60_000;
    report.endurance = { minutes: enduranceMinutes, cycles: enduranceCycles, liveRhythmPlay: enduranceRhythmPlay, samples: [] };
    const observe = async (name, collect = false) => {
      if (collect) await cdp.send("HeapProfiler.collectGarbage");
      await heap(name);
      const runtime = await page.evaluate(() => {
        const { visibility, rejections } = window.studioLifecycle;
        const storage = Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)?.length]);
        return { visibility, rejections, storage };
      });
      report.endurance.samples.push({ name, elapsedMs: Math.round(performance.now() - start), afterGC: collect, ...runtime });
      await writeFile(resolve(output, "progress.json"), JSON.stringify({ endurance: report.endurance, memory: report.memory, cases: report.cases, errors: report.errors }, null, 2) + "\n");
    };
    page.on("console", message => { if (message.type() === "error") report.errors.push({ kind: "console", message: message.text() }); });
    page.on("crash", () => report.errors.push({ kind: "crash" }));
    const background = await context.newPage();
    try {
      await background.goto(new URL("/support/", base).href, { waitUntil: "domcontentloaded" });
      await page.bringToFront();
      await observe("cold closed", true);
      for (let cycle = 0; cycle < enduranceCycles; cycle++) {
        const steps = [];
        await test(`endurance cycle ${cycle + 1}`, async () => {
          const evidence = {};
          steps.push("Mapary move, resize and minimize/restore");
          await open("mapary");
          const initial = await win("mapary").boundingBox();
          const title = await win("mapary").locator(".studio-window__titlebar").boundingBox();
          const x = title.x + title.width / 2;
          const y = title.y + title.height / 2;
          await page.mouse.move(x, y);
          await page.mouse.down();
          const delta = cycle % 2 === 0 ? 1 : -1;
          try { await page.mouse.move(x - delta * 38, y + delta * 22, { steps: 4 }); }
          finally { await page.mouse.up(); }
          await win("mapary").locator(".studio-window__resize").focus();
          await page.keyboard.press(delta > 0 ? "ArrowRight" : "ArrowLeft");
          await page.waitForFunction(({ x, width, delta }) => {
            const rect = document.querySelector('[data-window-id="mapary"]').getBoundingClientRect();
            return Math.abs(rect.x - x) > 20 && (rect.width - width) * delta > 0;
          }, { ...initial, delta });
          await win("mapary").locator(".studio-window__controls button").nth(1).click();
          await state("mapary", "minimized");
          await open("mapary");
          await close("mapary");

          const doc = ["support", "privacy", "terms"][cycle % 3];
          steps.push(`${doc} document`);
          await page.locator(".desktop-menu__items > :is(button, a[data-document-link])").nth(cycle % 3 + 1).click();
          await state(doc, "open");
          await win(doc).locator(".document-experience").waitFor();
          await close(doc);

          steps.push("Drum strike and close");
          await open("drum");
          const sourcesBefore = await page.evaluate(() => window.studioLifecycle.startedAudioSources);
          await win("drum").locator('[data-drum-instrument="kick"]').click();
          await page.waitForFunction(before => window.studioLifecycle.startedAudioSources > before, sourcesBefore);
          evidence.drumSources = await page.evaluate(before => window.studioLifecycle.startedAudioSources - before, sourcesBefore);
          await close("drum");

          steps.push("Minesweeper reveal and 2048 keyboard move");
          await open("minesweeper", true);
          await win("minesweeper").locator(".mine-cell").first().click();
          await open("game-2048", true);
          await win("game-2048").locator(".tile-board").focus();
          await page.keyboard.press(["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][cycle % 4]);
          steps.push("Rhythm and three simultaneous game windows");
          await open("rhythm", true);
          await win("rhythm").locator(".rhythm-play").waitFor();
          verify(await page.locator('[data-window-id][data-state="open"]').count() === 3, "Three independent game windows must stay open");
          if (enduranceRhythmPlay && cycle % 5 === 0) {
            const started = performance.now();
            await win("rhythm").locator(".rhythm-play").click();
            await page.waitForFunction(() => document.querySelector('[data-arcade="rhythm"]')?.dataset.phase === "playing" || document.querySelector(".rhythm-error"), undefined, { timeout: 150_000 });
            verify(await win("rhythm").locator('[data-arcade="rhythm"]').getAttribute("data-phase") === "playing", "Rhythm reported an audio preparation error");
            evidence.rhythmReadyMs = Math.round(performance.now() - started);
            await win("rhythm").locator(".rhythm-board").focus();
            await page.keyboard.press("d");
          } else {
            const rhythm = win("rhythm").locator('[data-arcade="rhythm"]');
            const song = await rhythm.getAttribute("data-song");
            await win("rhythm").locator('[data-rhythm-action="next"]').click();
            await page.waitForFunction(song => document.querySelector('[data-arcade="rhythm"]')?.dataset.song !== song, song);
          }
          if (cycle % 5 === 0) {
            await background.bringToFront();
            await page.waitForTimeout(350);
            await page.bringToFront();
          }
          await win("rhythm").locator(".studio-window__controls button").nth(1).click();
          await state("rhythm", "minimized");
          await open("rhythm", true);
          const phase = await win("rhythm").locator('[data-arcade="rhythm"]').getAttribute("data-phase");
          verify(phase === (enduranceRhythmPlay && cycle % 5 === 0 ? "paused" : "menu"), `Rhythm restored in ${phase}`);
          evidence.rhythm = phase;
          for (const id of ["rhythm", "game-2048", "minesweeper"]) await close(id);

          steps.push("theme and locale switch");
          const theme = cycle % 2 === 0 ? "light" : "dark";
          const lang = cycle % 2 === 0 ? "en" : "ko";
          for (const [menu, choice] of [[".desktop-menu__setting--theme", `[data-setting-value="${theme}"]`], [".desktop-menu__language", `[lang="${lang}"]`]]) {
            await page.locator(`${menu} > button`).click();
            await page.locator(`${menu} ${choice}`).click();
          }
          await page.waitForFunction(([theme, lang]) => document.documentElement.lang === lang && document.documentElement.dataset.theme === theme, [theme, lang]);
          steps.push("widget long press and drag");
          const widget = page.locator('[data-widget="clock"]');
          const box = await widget.boundingBox();
          await page.mouse.move(box.x + 35, box.y + 30);
          await page.mouse.down();
          try {
            await page.waitForFunction(() => document.querySelector('[data-widget="clock"]')?.dataset.widgetPhase === "dragging");
            await page.mouse.move(box.x + (cycle % 2 === 0 ? 95 : -25), box.y + 33, { steps: 4 });
          } finally { await page.mouse.up(); }
          return evidence;
        });
        report.cases.at(-1).steps = steps;
        verify(report.cases.at(-1).result === "PASS", `Endurance failed at cycle ${cycle + 1}`);
        const wait = start + (cycle + 1) * duration / enduranceCycles - performance.now();
        await page.waitForTimeout(Math.max(1200, wait));
        await observe(`closed after cycle ${cycle + 1}`, (cycle + 1) % 5 === 0 || cycle + 1 === enduranceCycles);
        verify(report.memory.at(-1).liveAudioSources === 0, `Audio still scheduled after closing all windows at cycle ${cycle + 1}`);
      }
      const last = report.endurance.samples.at(-1);
      verify(last.elapsedMs >= duration, "Endurance duration not reached");
      verify(last.rejections.length === 0 && report.errors.length === 0, "Browser errors or unhandled rejections during endurance");
      const bad = requests.filter(request => request.status >= 400 || (request.failed && request.failed !== "net::ERR_ABORTED"));
      report.endurance.network = { requests: requests.length, bad };
      verify(bad.length === 0, "Unexpected browser network failures during endurance");
      await page.screenshot({ path: resolve(output, "endurance-final.png") });
    } finally { await background.close(); }
  }
  async function lazy(name, action) {
    const index = requests.length;
    const started = performance.now();
    await action();
    const actionMs = performance.now() - started;
    await page.waitForTimeout(250);
    const actual = requests.slice(index);
    report.lazy.push({ name, actionMs, summary: networkSummary(actual), requests: actual });
  }

  try {
    if (cdp) await cdp.send("Performance.enable");
    await page.goto(base.href, { waitUntil: "domcontentloaded" });
    await ready(page);
    await page.waitForTimeout(650);
    report.initial = { requests: [...requests], network: networkSummary(requests) };
    if (mode === "endurance") {
      await runEndurance();
      return;
    }
    await heap("desktop first usable");
    await test("normal intro typing, zoom and desktop", async () => {
      const intro = await page.evaluate(() => ({ ...window.studioBaseline, entries: undefined }));
      verify(intro.introEnd && intro.typed && "zooming" in intro.stages, "Expected intro event, typing and zoom samples");
      verify(await page.locator(".desktop-home__logo").isVisible(), "Home logo is hidden");
      return intro;
    });
    await test("clock, calendar, placement and reload", async () => {
      verify(await page.locator(".desktop-home__clock time[datetime]").count() === 2, "Clock not hydrated");
      verify(await page.locator('.desktop-home__calendar [aria-current="date"]').count() === 1, "Current day missing");
      const widget = page.locator('[data-widget="clock"]');
      const box = await widget.boundingBox();
      await page.mouse.move(box.x + 35, box.y + 30);
      await page.mouse.down();
      try {
        await page.waitForFunction(() => document.querySelector('[data-widget="clock"]')?.dataset.widgetPhase === "dragging");
        await page.mouse.move(box.x + 435, box.y + 105, { steps: 4 });
      } finally { await page.mouse.up(); }
      const key = "same-studio-widget-positions-v1";
      const placement = () => page.evaluate(key => Object.keys(localStorage)
        .filter(name => name === key || name.startsWith(`${key}:`))
        .sort().map(name => [name, localStorage.getItem(name)]), key);
      const before = await placement();
      verify(before.length > 0, "Placement did not persist");
      await page.reload();
      await ready(page);
      await page.waitForTimeout(700);
      verify(JSON.stringify(await placement()) === JSON.stringify(before) && Math.abs((await widget.boundingBox()).x - box.x) > 350, "Placement did not restore");
    });
    await heap("desktop all closed");
    await test("eight Dock IDs and magnification", async () => {
      const ids = await page.locator("[data-dock-id]").evaluateAll(nodes => nodes.map(node => node.dataset.dockId));
      verify(ids.join(",") === "mapary,pulto,zestoc,drum,game,apps,about,contact", "Incorrect Dock order");
      const icon = dock("about").locator(".studio-desktop__dock-icon");
      const before = await icon.boundingBox();
      await dock("about").hover();
      await page.waitForTimeout(220);
      verify((await icon.boundingBox()).width > before.width, "Dock icon did not grow on hover");
      return ids;
    });
    await test("Mapary app, move, resize, maximize and Genie restore", async () => {
      await lazy("mapary open", async () => { await open("mapary"); await win("mapary").locator(".store-window").waitFor(); });
      const initial = await win("mapary").boundingBox();
      const title = await win("mapary").locator(".studio-window__titlebar").boundingBox();
      await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2);
      await page.mouse.down();
      await page.mouse.move(title.x + title.width / 2 - 65, title.y + title.height / 2 + 45, { steps: 4 });
      await page.mouse.up();
      verify(Math.abs((await win("mapary").boundingBox()).x - initial.x) > 20, "Window move did not apply");
      const grip = win("mapary").locator(".studio-window__resize");
      await grip.focus();
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(270);
      verify((await win("mapary").boundingBox()).width < initial.width, "Window keyboard resize did not apply");
      await win("mapary").locator(".studio-window__controls button").nth(2).click();
      await state("mapary", "open");
      verify((await win("mapary").boundingBox()).width > initial.width, "Window did not maximize");
      await win("mapary").locator(".studio-window__controls button").nth(2).click();
      await state("mapary", "open");
      await win("mapary").locator(".studio-window__controls button").nth(1).click();
      await state("mapary", "minimized");
      await lazy("mapary restore", () => open("mapary"));
      await heap("one representative app");
    });
    await test("independent PULTO, ZESTOC, Apps, About and Contact windows", async () => {
      for (const id of ["pulto", "zestoc", "apps", "about", "contact"]) await open(id);
      verify(await page.locator('[data-window-id][data-state="open"]').count() >= 6, "Open windows not independently retained");
      verify(await win("contact").locator("textarea").isVisible(), "Contact draft field unavailable");
      await heap("six independent apps");
      for (const id of ["contact", "about", "apps", "zestoc", "pulto", "mapary"]) await close(id);
    });
    await test("Drum lazy code, samples and user-initiated strike", async () => {
      await lazy("drum open", async () => { await open("drum"); await page.locator("[data-drum-instrument]").first().waitFor(); });
      await lazy("drum strike", () => page.locator('[data-drum-instrument="kick"]').click());
      const audio = await page.evaluate(() => window.studioLifecycle.startedAudioSources);
      verify(audio > 0 || engine === "webkit", "No audio source started after a Drum hit");
      await heap("drum after hit");
      await close("drum");
      await lazy("drum reopen", async () => { await open("drum"); await page.locator("[data-drum-instrument]").first().waitFor(); });
      await close("drum");
      return { audioSourcesStarted: audio };
    });
    await test("Minesweeper lazy game, difficulty menu and safe reveal", async () => {
      await lazy("minesweeper open", async () => { await open("minesweeper", true); await page.locator(".mine-cell").first().waitFor(); });
      verify(await win("minesweeper").locator("select option").count() >= 4, "Difficulty options missing");
      const first = page.locator(".mine-cell").first();
      await first.click();
      verify(await first.getAttribute("data-count") === "0", "First reveal is not the known safe opening");
    });
    await test("2048 lazy game, keyboard merge and saved state", async () => {
      await page.evaluate(() => localStorage.setItem("same-studio-2048-v1", JSON.stringify({ version: 1, tiles: [{ id: 1, cell: 0, value: 2 }, { id: 2, cell: 3, value: 2 }], nextId: 3, score: 0, best: 0, moves: 0, continued: false })));
      await lazy("2048 open", async () => { await open("game-2048", true); await page.locator('.tile-game[data-save-state="ready"] .tile-board').waitFor(); });
      await page.locator(".tile-board").focus();
      await page.keyboard.press("ArrowLeft");
      await page.locator('.tile-game[data-score="4"][data-save-state="ready"]').waitFor();
      verify((await readBrowserGameSave(page, "same-studio-2048-v1"))?.moves === 1, "Move not saved");
      await heap("two independent game windows");
    });
    await test("Rhythm Pop lazy songs and explicit preview/play", async () => {
      await lazy("rhythm open", async () => { await open("rhythm", true); await page.locator(".rhythm-play").waitFor(); });
      await page.locator('[data-rhythm-action="next"]').click();
      verify(await page.locator('[data-arcade="rhythm"]').getAttribute("data-song") === "neon-drive", "Carousel did not change song");
      const preview = page.locator('[data-rhythm-action="preview"]');
      await lazy("rhythm preview", async () => {
        await preview.click();
        await page.waitForFunction(() => document.querySelector('[data-rhythm-action="preview"]')?.getAttribute("aria-pressed") === "true" || document.querySelector(".rhythm-error"), undefined, { timeout: 45000 });
      });
      verify(await preview.getAttribute("aria-pressed") === "true", "Preview failed or Web Audio unavailable");
      await heap("rhythm preview active");
      await preview.click();
      await page.locator(".rhythm-play").click();
      await page.waitForFunction(() => document.querySelector('[data-arcade="rhythm"]')?.dataset.phase === "playing", undefined, { timeout: 45000 });
      await page.locator(".rhythm-board").focus();
      await page.keyboard.down("d");
      try { verify(await page.locator('.rhythm-columns [data-lane="0"]').getAttribute("data-pressed") === "true", "Physical D did not press lane"); }
      finally { await page.keyboard.up("d"); }
    });
    await test("minimize and close games, then repeat light window lifecycle", async () => {
      await win("rhythm").locator(".studio-window__controls button").nth(1).click();
      await state("rhythm", "minimized");
      for (const id of ["game-2048", "minesweeper"]) {
        await open(id, true);
        await win(id).locator(".studio-window__controls button").nth(1).click();
        await state(id, "minimized");
      }
      await heap("all three game windows minimized");
      await lazy("rhythm restore", () => open("rhythm", true));
      const phase = await page.locator('[data-arcade="rhythm"]').getAttribute("data-phase");
      verify(phase === "paused", `Rhythm restored in ${phase}`);
      await close("rhythm");
      for (const id of ["game-2048", "minesweeper"]) { await lazy(`${id} restore`, () => open(id, true)); await close(id); }
      await page.waitForTimeout(1000);
      await heap("all closed after 1s");
      for (let n = 0; n < 3; n++) { await open("about"); await close("about"); }
      await page.waitForTimeout(1000);
      await heap("all closed after 3 more About cycles and 1s");
    });
    await test("settings menus and a saved appearance/size/locale change", async () => {
      for (const [menu, expected, setting] of [[".desktop-menu__language", 5, '[lang="en"]'], [".desktop-menu__setting--font", 4, '[data-setting-value="large"]'], [".desktop-menu__setting--theme", 3, '[data-setting-value="light"]']]) {
        await page.locator(`${menu} > button`).click();
        const choices = page.locator(`${menu} [role="menuitemradio"]`);
        verify(await choices.count() === expected, `Incorrect option count: ${menu}`);
        await page.locator(`${menu} ${setting}`).click();
      }
      await page.waitForFunction(() => document.documentElement.lang === "en" && document.documentElement.dataset.theme === "light" && document.documentElement.dataset.fontSize === "large");
      await page.evaluate(() => document.fonts.ready);
      verify((await page.locator(".desktop-home__clock-time").evaluate(element => getComputedStyle(element).fontFamily)).includes("Nunito"), "Clock font no longer uses Nunito");
    });
    await test("representative trusted click and keyboard event latency", async () => {
      await page.evaluate(() => {
        window.studioActionTimes = [];
        for (const type of ["click", "keydown"]) window.addEventListener(type, event => {
          if (!event.isTrusted) return;
          const start = performance.now();
          const stamp = event.timeStamp;
          requestAnimationFrame(() => window.studioActionTimes.push({ type, eventToHandler: Math.max(0, start - stamp), eventToNextFrame: performance.now() - stamp }));
        }, { capture: true });
      });
      await open("about");
      await win("about").locator(".studio-window__titlebar").focus();
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(150);
      report.actions = await page.evaluate(() => window.studioActionTimes);
      verify(report.actions.some(item => item.type === "click") && report.actions.some(item => item.type === "keydown"), "Representative input timestamps missing");
      await close("about");
    });
    await test("direct support, privacy, terms and delete-account routes", async () => {
      const read = await context.newPage();
      const results = [];
      try {
        for (const path of ["/support/", "/privacy/", "/terms/", "/delete-account/"]) {
          const response = await read.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
          results.push({ path, status: response?.status(), title: await read.title() });
        }
      } finally { await read.close(); }
      verify(results.every(item => item.status === 200 && item.title), "A document route failed its HTTP/title check");
      return results;
    });
    await page.screenshot({ path: resolve(output, "desktop-final.png") });
  } finally { await context.close(); }
}

async function motionMatrix() {
  for (const reducedMotion of ["native", "no-preference", "reduce"]) {
    const configuration = reducedMotion === "native" ? { reducedMotion: undefined } : { reducedMotion };
    if (reducedMotion === "reduce") configuration.viewport = { width: 390, height: 844 };
    const { context, page } = await contextFor(configuration);
    try {
      const response = await page.goto(base.href, { waitUntil: "domcontentloaded" });
      await ready(page);
      const state = await page.evaluate(() => ({ reduced: matchMedia("(prefers-reduced-motion: reduce)").matches, width: innerWidth, height: innerHeight, ...window.studioBaseline }));
      report.observations.push({ reducedMotion, status: response?.status(), actualReduced: state.reduced, ready: state.ready, introDuration: state.introDuration, stages: state.stages, viewport: [state.width, state.height] });
    } finally { await context.close(); }
  }
}

try {
  if (mode === "performance") await measurePerformance();
  else if (mode === "smoke" || mode === "endurance") await runSmoke();
  else if (mode === "motion") await motionMatrix();
  else throw new Error("Unknown measurement mode");
} catch (error) {
  report.failure = error.stack ?? String(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (report.cases.some(item => item.result === "FAIL")) process.exitCode = 1;
  await writeFile(resolve(output, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ mode, observations: report.observations.length, checks: report.cases.map(item => [item.name, item.result]), errors: report.errors.length, failure: report.failure }));
}
