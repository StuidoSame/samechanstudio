import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { isCompactDesktop } from "../app/components/desktop/desktopState.ts";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
};
const base = option("--url", "http://127.0.0.1:3002").replace(/\/$/, "");
const baseUrl = new URL(base);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(baseUrl.hostname), "Use a loopback local preview URL");
const engine = option("--engine", "msedge");
const headed = args.includes("--headed");
assert.ok(["msedge", "webkit"].includes(engine), `Unsupported engine: ${engine}`);
const output = resolve(option("--output", `outputs/bgm-removal/browser-${engine}`));
const bundledPlaywright = resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs");
const bundledBrowsers = resolve("outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(bundledBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH = bundledBrowsers;

async function loadPlaywright() {
  const modulePath = option("--module");
  if (modulePath) return import(pathToFileURL(resolve(modulePath)).href);
  try { return await import("playwright"); }
  catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(bundledPlaywright).href);
  }
}

const report = {
  schemaVersion: 1,
  status: "RUNNING",
  startedAt: new Date().toISOString(),
  engine,
  mode: headed ? "headed" : "headless",
  target: baseUrl.origin,
  checks: [],
  failures: [],
  errors: [],
  warnings: [],
  resourceConsoleErrors: [],
  navigationAborts: [],
  navigationIntents: [],
  externalImageFallbacks: [],
  audioRequests: [],
  audioResponses: [],
  fontResponses: [],
  localeSnapshots: [],
  preferenceSnapshots: [],
  viewportSnapshots: [],
  historySnapshots: [],
  runtimeSnapshots: [],
  screenshots: [],
  visibility: [],
  output: relative(process.cwd(), output).split(sep).join("/"),
};

const locales = ["ko", "en", "ja", "zh-CN", "zh-TW"];
const dockIds = ["mapary", "pulto", "zestoc", "apps", "about", "contact"];
const documentMenuIndex = { support: 1, privacy: 2, terms: 3 };
const allowedDrumPaths = new Set(["/assets/mp3/kick.mp3", "/assets/mp3/snare.mp3", "/assets/mp3/hihat.mp3"]);
const legacyAudioPreferenceKey = "same-studio-background-audio-muted-v1";
const navigationAudit = new WeakMap();

function check(name, passed, details = {}) {
  const item = { name, passed: Boolean(passed), ...details };
  report.checks.push(item);
  if (!item.passed) report.failures.push(item);
  return item;
}

function safePath(urlValue) {
  try { const url = new URL(urlValue); return `${url.origin}${url.pathname}`; }
  catch { return String(urlValue).split("?")[0]; }
}

function isAudioRequest(request) {
  const url = new URL(request.url());
  return request.resourceType() === "media"
    || /\.(?:mp3|wav|ogg|m4a|aac|flac|opus|mp4|webm)(?:$|\/)/i.test(url.pathname)
    || /\/assets\/mp3\//i.test(url.pathname);
}

function installAudioAudit(context) {
  return context.addInitScript(legacyKey => {
    const audit = {
      audioConstructors: [],
      audioInstances: [],
      audioContextConstructors: [],
      playCalls: [],
      bufferSourceStarts: [],
      oscillatorStarts: [],
      storageKeyAccesses: [],
      storageClearCalls: [],
      visibilityStates: [{ state: document.visibilityState, hidden: document.hidden, initial: true, at: Date.now() }],
      introObserved: false,
      sessionId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
      hooks: { audioConstructor: null, audioContextConstructor: null, mediaPlay: null, bufferSourceStart: null, oscillatorStart: null, storage: null },
    };
    Object.defineProperty(window, "__sameStudioAudioAudit", { value: audit, configurable: false });

    const recordIntro = () => {
      if (document.querySelector(".cinematic-layer") || document.documentElement?.hasAttribute("data-cinematic-intro")) {
        audit.introObserved = true;
      }
    };
    recordIntro();
    new MutationObserver(recordIntro).observe(document, { attributes: true, childList: true, subtree: true });
    document.addEventListener("visibilitychange", () => audit.visibilityStates.push({ state: document.visibilityState, hidden: document.hidden, at: Date.now() }));

    const wrapConstructor = (owner, property, bucket) => {
      if (!owner?.[property]) return;
      const original = owner[property];
      try {
        const wrapped = new Proxy(original, {
          construct(target, constructorArgs, newTarget) {
            audit[bucket].push({ args: constructorArgs.map(value => typeof value === "string" ? value : String(value)), stack: new Error().stack?.split("\n").slice(2, 5) ?? [] });
            const instance = Reflect.construct(target, constructorArgs, newTarget);
            if (bucket === "audioConstructors") audit.audioInstances.push(instance);
            return instance;
          },
        });
        owner[property] = wrapped;
        audit.hooks[bucket === "audioConstructors" ? "audioConstructor" : "audioContextConstructor"] = owner[property] === wrapped;
      } catch { /* Some browser engines expose a non-writable native constructor. */ }
    };
    wrapConstructor(window, "Audio", "audioConstructors");
    wrapConstructor(window, "AudioContext", "audioContextConstructors");
    wrapConstructor(window, "webkitAudioContext", "audioContextConstructors");

    const wrapStart = (prototype, bucket) => {
      if (!prototype?.start) return;
      const original = prototype.start;
      try {
        const wrapped = function (...values) {
          audit[bucket].push({ at: Date.now(), stack: new Error().stack?.split("\n").slice(2, 5) ?? [] });
          return original.apply(this, values);
        };
        prototype.start = wrapped;
        audit.hooks[bucket === "bufferSourceStarts" ? "bufferSourceStart" : "oscillatorStart"] = prototype.start === wrapped;
      } catch { /* Keep the browser API intact when a descriptor is read-only. */ }
    };
    wrapStart(window.AudioBufferSourceNode?.prototype, "bufferSourceStarts");
    wrapStart(window.OscillatorNode?.prototype, "oscillatorStarts");

    if (window.HTMLMediaElement?.prototype.play) {
      const originalPlay = window.HTMLMediaElement.prototype.play;
      const wrappedPlay = function (...values) {
        audit.playCalls.push({ tag: this.tagName.toLowerCase(), src: this.currentSrc || this.src || "", at: Date.now() });
        return originalPlay.apply(this, values);
      };
      window.HTMLMediaElement.prototype.play = wrappedPlay;
      audit.hooks.mediaPlay = window.HTMLMediaElement.prototype.play === wrappedPlay;
    }

    const storagePrototype = window.Storage?.prototype;
    if (storagePrototype) {
      try {
        for (const method of ["getItem", "setItem", "removeItem"]) {
          const original = storagePrototype[method];
          storagePrototype[method] = function (key, ...values) {
            if (String(key) === legacyKey) audit.storageKeyAccesses.push({ method, at: Date.now() });
            return original.call(this, key, ...values);
          };
        }
        const originalClear = storagePrototype.clear;
        storagePrototype.clear = function (...values) {
          audit.storageClearCalls.push({ store: this === window.localStorage ? "local" : this === window.sessionStorage ? "session" : "other", at: Date.now() });
          return originalClear.apply(this, values);
        };
        audit.hooks.storage = storagePrototype.clear !== originalClear;
      } catch { audit.hooks.storage = false; }
    }
  }, legacyAudioPreferenceKey);
}

function bindPageEvents(page, pageName) {
  const pending = new Set();
  const started = new WeakMap();
  const expectedAborts = new WeakMap();
  const intents = [];
  const markIntent = (source, destination = page.url()) => {
    const intent = { page: pageName, source, destination: safePath(destination), at: Date.now() };
    intents.push(intent);
    report.navigationIntents.push(intent);
    for (const request of pending) {
      if (new URL(request.url()).origin === baseUrl.origin) expectedAborts.set(request, intent);
    }
  };
  navigationAudit.set(page, markIntent);
  for (const method of ["goto", "goBack", "goForward", "reload"]) {
    const original = page[method].bind(page);
    page[method] = (...values) => {
      markIntent(`test:${method}`, method === "goto" ? values[0] : page.url());
      return original(...values);
    };
  }
  page.on("request", request => { pending.add(request); started.set(request, Date.now()); });
  page.on("requestfinished", request => pending.delete(request));
  page.on("pageerror", error => report.errors.push({ page: pageName, type: "pageerror", message: error.message.slice(0, 500) }));
  page.on("console", message => {
    if (message.type() === "warning") report.warnings.push({ page: pageName, message: message.text().slice(0, 500) });
    if (message.type() === "error") {
      const item = { page: pageName, type: "console", message: message.text().slice(0, 500), location: message.location()?.url ?? "" };
      if (/failed to load resource/i.test(item.message)) report.resourceConsoleErrors.push(item);
      else report.errors.push(item);
    }
  });
  page.on("response", response => {
    const url = new URL(response.url());
    if (url.origin === baseUrl.origin && response.status() >= 400) {
      report.errors.push({ page: pageName, type: "local-http", status: response.status(), path: url.pathname });
    }
    if (response.request().resourceType() === "font" && url.origin === baseUrl.origin) {
      report.fontResponses.push({ page: pageName, path: url.pathname, status: response.status(), contentType: response.headers()["content-type"] ?? null });
    }
    if (url.origin !== baseUrl.origin && response.request().resourceType() === "image" && response.status() >= 400) {
      report.externalImageFallbacks.push({ page: pageName, path: safePath(response.url()), status: response.status(), fallback: "pending" });
    }
    if (isAudioRequest(response.request())) {
      report.audioResponses.push({ page: pageName, path: safePath(response.url()), status: response.status(), resourceType: response.request().resourceType(), contentType: response.headers()["content-type"] ?? null });
    }
  });
  page.on("request", request => {
    if (isAudioRequest(request)) {
      report.audioRequests.push({ page: pageName, path: safePath(request.url()), resourceType: request.resourceType() });
    }
  });
  page.on("requestfailed", request => {
    pending.delete(request);
    const url = new URL(request.url());
    const item = { page: pageName, path: safePath(request.url()), resourceType: request.resourceType(), error: request.failure()?.errorText ?? "unknown" };
    const now = Date.now();
    const recentIntent = intents.findLast(intent => now - intent.at <= 2500
      && (started.get(request) ?? -1) >= intent.at && (started.get(request) ?? Infinity) - intent.at <= 1500);
    const knownRouteData = new Set(["/.rsc", "/support.rsc", "/privacy.rsc", "/terms.rsc", "/delete-account.rsc"]);
    const routeDataIntent = request.method() === "GET" && request.resourceType() === "fetch" && knownRouteData.has(url.pathname) ? recentIntent : null;
    const pendingIntent = expectedAborts.get(request);
    const matchedIntent = pendingIntent && now - pendingIntent.at <= 2500 ? pendingIntent : routeDataIntent;
    if (url.origin === baseUrl.origin && /ERR_ABORTED/i.test(item.error) && matchedIntent) {
      report.navigationAborts.push({ ...item, intent: matchedIntent, classification: pendingIntent ? "pending-at-test-navigation" : "route-data-during-test-navigation" });
      return;
    }
    if (url.origin !== baseUrl.origin && request.resourceType() === "image") {
      report.externalImageFallbacks.push({ ...item, status: null, fallback: "pending" });
      return;
    }
    report.errors.push({ ...item, type: "requestfailed" });
  });
}

async function pageReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector(".desktop-menu"))
    && Boolean(document.querySelector("[data-desktop-layout]"))
    && !document.querySelector(".cinematic-layer")
    && !document.documentElement.hasAttribute("data-cinematic-intro"), undefined, { timeout: 120_000 });
}

async function waitForWindow(page, id, expected = "open") {
  await page.waitForFunction(([windowId, state]) => document.querySelector(`[data-window-id="${windowId}"]`)?.dataset.state === state, [id, expected], { timeout: 20_000 });
}

async function openWindow(page, id) {
  if (dockIds.includes(id)) {
    await page.locator(`[data-dock-id="${id}"]`).click();
  } else {
    const nav = page.locator(".desktop-menu__items");
    if (await nav.getAttribute("data-expanded") === "false" && !(await nav.isVisible())) await page.locator(".desktop-menu__toggle").click();
    await page.locator(".desktop-menu__items > :is(button, a[data-document-link])").nth(documentMenuIndex[id]).click();
  }
  await waitForWindow(page, id);
  return page.locator(`[data-window-id="${id}"]`);
}

async function closeWindow(page, id) {
  const node = page.locator(`[data-window-id="${id}"]`);
  if (await node.getAttribute("data-state") === "closed") return;
  await node.locator(".studio-window__controls button").nth(0).click();
  await waitForWindow(page, id, "closed");
}

async function chooseLocale(page, locale) {
  const trigger = page.locator(".desktop-menu__language > button");
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  await page.locator(`.desktop-menu__language [role="menuitemradio"][lang="${locale}"]`).click();
  await page.waitForFunction(expected => document.documentElement.lang === expected && document.documentElement.dataset.fontLocale === expected, locale);
  const state = await page.evaluate(() => ({ html: document.documentElement.lang, font: document.documentElement.dataset.fontLocale, stored: localStorage.getItem("same-studio-locale-v1") }));
  check(`locale preference ${locale} is applied and stored`, state.html === locale && state.font === locale && state.stored === locale, state);
  report.localeSnapshots.push({ locale, ...state });
}

async function chooseAppearance(page, kind, value) {
  const selector = `.desktop-menu__setting--${kind}`;
  const trigger = page.locator(`${selector} > button`);
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  await page.locator(`${selector} [role="menuitemradio"][data-setting-value="${value}"]`).click();
  const dataKey = kind === "font" ? "fontSize" : "themePreference";
  await page.waitForFunction(([key, expected]) => document.documentElement.dataset[key] === expected, [dataKey, value]);
}

async function captureRuntime(page, pageName, stage) {
  const snapshot = await page.evaluate(() => {
    const audit = window.__sameStudioAudioAudit;
    const media = [...document.querySelectorAll("audio,video")].map(element => ({
      tag: element.tagName.toLowerCase(),
      src: element.currentSrc || element.src || "",
      sourceChildren: [...element.querySelectorAll("source")].map(source => ({ src: source.src, type: source.type })),
      muted: element.muted,
      paused: element.paused,
      loop: element.loop,
      autoplay: element.autoplay,
      preload: element.preload,
      controls: element.controls,
      audioTrackCount: element.audioTracks?.length ?? null,
      decodedAudioBytes: typeof element.webkitAudioDecodedByteCount === "number" ? element.webkitAudioDecodedByteCount : null,
      videoWidth: element instanceof HTMLVideoElement ? element.videoWidth : null,
      videoHeight: element instanceof HTMLVideoElement ? element.videoHeight : null,
    }));
    return {
      url: location.pathname + location.search,
      auditSessionId: audit.sessionId,
      introObserved: audit.introObserved,
      hooks: { ...audit.hooks },
      nativeAudioApis: {
        audioConstructor: typeof window.Audio === "function",
        audioContextConstructor: typeof window.AudioContext === "function" || typeof window.webkitAudioContext === "function",
        mediaPlay: typeof HTMLMediaElement.prototype.play === "function",
        bufferSourceStart: typeof window.AudioBufferSourceNode?.prototype.start === "function",
        oscillatorStart: typeof window.OscillatorNode?.prototype.start === "function",
        storage: typeof window.Storage?.prototype.clear === "function",
      },
      audioConstructors: audit.audioConstructors.length,
      audioInstances: audit.audioInstances.map(audio => ({ src: audio.currentSrc || audio.src || "", paused: audio.paused, loop: audio.loop, connected: audio.isConnected })),
      audioContextConstructors: audit.audioContextConstructors.length,
      playCalls: [...audit.playCalls],
      bufferSourceStarts: [...audit.bufferSourceStarts],
      oscillatorStarts: [...audit.oscillatorStarts],
      storageKeyAccesses: [...audit.storageKeyAccesses],
      storageClearCalls: [...audit.storageClearCalls],
      visibilityStates: [...audit.visibilityStates],
      media,
      preferences: {
        locale: localStorage.getItem("same-studio-locale-v1"),
        font: localStorage.getItem("same-studio-font-size"),
        theme: localStorage.getItem("same-studio-theme-v1"),
        htmlLocale: document.documentElement.lang,
        htmlFont: document.documentElement.dataset.fontSize,
        htmlTheme: document.documentElement.dataset.themePreference,
      },
      viewport: { innerWidth, innerHeight, clientWidth: document.documentElement.clientWidth, clientHeight: document.documentElement.clientHeight, maxTouchPoints: navigator.maxTouchPoints },
    };
  });
  report.runtimeSnapshots.push({ page: pageName, stage, ...snapshot });
  return snapshot;
}

async function takeScreenshot(page, filename) {
  const path = resolve(output, "screenshots", filename);
  await mkdir(dirname(path), { recursive: true });
  await page.screenshot({ path, animations: "disabled", timeout: 30_000 });
  report.screenshots.push(relative(process.cwd(), path).split(sep).join("/"));
}

async function classifyExternalImageFallbacks(page, pageName) {
  const failures = report.externalImageFallbacks.filter(item => item.page === pageName && item.fallback === "pending");
  if (!failures.length) return;
  await page.waitForTimeout(300);
  const rendered = await page.locator(".store-window__image-error").count();
  for (const failure of failures) {
    failure.fallback = rendered > 0 ? "rendered" : "UNKNOWN";
    failure.fallbackNodeCount = rendered;
  }
}

async function auditDesktop(browser) {
  process.stdout.write("[audio-browser] starting fresh intro and desktop interactions\n");
  const context = await browser.newContext({ locale: "ko-KR", timezoneId: "Asia/Seoul", viewport: { width: 1440, height: 960 } });
  await installAudioAudit(context);
  const page = await context.newPage();
  bindPageEvents(page, "desktop");
  try {
    const response = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 });
    check("fresh root navigation returns successfully", Boolean(response && response.status() < 400), { status: response?.status() ?? null });
    await pageReady(page);
    const intro = await page.evaluate(() => window.__sameStudioAudioAudit.introObserved);
    check("fresh session observed the normal intro before desktop", intro, { observed: intro });
    check("desktop shell becomes interactive after intro", await page.locator(".desktop-menu").count() === 1, { url: page.url() });
    await takeScreenshot(page, "desktop.png");
    await captureRuntime(page, "desktop", "intro-to-desktop");

    for (const id of dockIds) {
      await openWindow(page, id);
      await closeWindow(page, id);
    }
    check("all six Dock windows opened and closed", true, { ids: dockIds });
    await classifyExternalImageFallbacks(page, "desktop");
    for (const id of ["support", "privacy", "terms"]) {
      await openWindow(page, id);
      await closeWindow(page, id);
    }
    check("all three policy windows opened and closed from the desktop menu", true, { ids: ["support", "privacy", "terms"] });
    process.stdout.write("[audio-browser] six Dock windows and window controls complete\n");

    const about = await openWindow(page, "about");
    await about.locator(".studio-window__controls button").nth(1).click();
    await waitForWindow(page, "about", "minimized");
    await page.locator('[data-dock-id="about"]').click();
    await waitForWindow(page, "about", "open");
    await about.locator(".studio-window__controls button").nth(2).click();
    await page.waitForFunction(() => document.querySelector('[data-window-id="about"]')?.classList.contains("is-maximized"));
    await about.locator(".studio-window__controls button").nth(2).click();
    await page.waitForFunction(() => !document.querySelector('[data-window-id="about"]')?.classList.contains("is-maximized"));
    await closeWindow(page, "about");
    check("window minimize, Dock restore, maximize, restore, and close completed", true);

    const languageButton = page.locator(".desktop-menu__language > button");
    await languageButton.focus();
    await page.keyboard.press("ArrowDown");
    check("keyboard opens language options", await page.locator('.desktop-menu__language [role="menu"]').getAttribute("aria-hidden") === "false");
    await page.keyboard.press("Escape");
    for (const locale of locales) await chooseLocale(page, locale);
    await chooseAppearance(page, "font", "large");
    await chooseAppearance(page, "theme", "dark");
    const beforeReload = await page.evaluate(() => ({
      locale: localStorage.getItem("same-studio-locale-v1"),
      font: localStorage.getItem("same-studio-font-size"),
      theme: localStorage.getItem("same-studio-theme-v1"),
      html: { locale: document.documentElement.lang, font: document.documentElement.dataset.fontSize, theme: document.documentElement.dataset.themePreference },
    }));
    report.preferenceSnapshots.push({ stage: "before-reload", ...beforeReload });
    await captureRuntime(page, "desktop", "before-preference-reload");
    await page.reload({ waitUntil: "domcontentloaded" });
    await pageReady(page);
    const afterReload = await page.evaluate(() => ({
      locale: localStorage.getItem("same-studio-locale-v1"),
      font: localStorage.getItem("same-studio-font-size"),
      theme: localStorage.getItem("same-studio-theme-v1"),
      html: { locale: document.documentElement.lang, font: document.documentElement.dataset.fontSize, theme: document.documentElement.dataset.themePreference },
    }));
    const preferencesPersisted = afterReload.locale === beforeReload.locale && afterReload.font === beforeReload.font && afterReload.theme === beforeReload.theme
      && afterReload.html.locale === "zh-TW" && afterReload.html.font === "large" && afterReload.html.theme === "dark";
    check("locale, font, and theme preferences survive reload", preferencesPersisted, { beforeReload, afterReload });
    report.preferenceSnapshots.push({ stage: "after-reload", ...afterReload });
    await captureRuntime(page, "desktop", "after-reload-preferences");
    process.stdout.write("[audio-browser] five locales, font/theme changes, and reload complete\n");

    for (const locale of locales) {
      await page.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
      await pageReady(page);
      await chooseLocale(page, locale);
      for (const route of ["support", "privacy", "terms", "delete-account"]) {
        const routeResponse = await page.goto(`${base}/${route}/?app=studio&intro=skip`, { waitUntil: "domcontentloaded", timeout: 60_000 });
        const lang = await page.locator("html").getAttribute("lang");
        if (route === "delete-account") {
          await page.locator("main h1").waitFor({ state: "visible" });
          await page.evaluate(() => document.fonts.ready);
        } else {
          await pageReady(page);
          await page.locator(`[data-window-id="${route}"] .document-window`).waitFor({ state: "attached" });
        }
        check(`direct ${route} route remains audio-free in ${locale}`, Boolean(routeResponse && routeResponse.status() < 400) && lang === locale, { locale, route, status: routeResponse?.status() ?? null, lang });
        await captureRuntime(page, "desktop", `direct-${route}-${locale}`);
      }
    }

    for (const route of ["support", "privacy", "terms"]) {
      const legacyResponse = await page.goto(`${base}/${route}.html?app=studio&intro=skip`, { waitUntil: "domcontentloaded" });
      await pageReady(page);
      await page.locator(`[data-window-id="${route}"] .document-window`).waitFor({ state: "attached" });
      check(`legacy ${route} URL redirects into the live document window`, new URL(page.url()).pathname === `/${route}/` && Boolean(legacyResponse), { status: legacyResponse?.status() ?? null, url: new URL(page.url()).pathname });
    }
    await page.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
    await pageReady(page);
    await openWindow(page, "support");
    const forwardUrl = page.url();
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => new URL(location.href).pathname === "/");
    const backPath = new URL(page.url()).pathname;
    await page.goForward({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => new URL(location.href).pathname === "/support/");
    const forwardPath = new URL(page.url()).pathname;
    check("document route supports browser back and forward history", backPath === "/" && forwardPath === "/support/", { forwardUrl: new URL(forwardUrl).pathname, backPath, forwardPath });
    report.historySnapshots.push({ forwardUrl: new URL(forwardUrl).pathname, backPath, forwardPath });

    await takeScreenshot(page, "desktop-final.png");
    await captureRuntime(page, "desktop", "final-history-state");
    const secondPage = await context.newPage();
    bindPageEvents(secondPage, "second-tab");
    await secondPage.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
    await pageReady(secondPage);
    await page.bringToFront();
    await page.waitForTimeout(150);
    await secondPage.bringToFront();
    await secondPage.waitForTimeout(150);
    await page.bringToFront();
    await page.waitForTimeout(150);
    const firstTabVisibility = await captureRuntime(page, "desktop", "second-tab-return");
    const secondTabVisibility = await captureRuntime(secondPage, "second-tab", "second-tab-visible");
    const observedHidden = firstTabVisibility.visibilityStates.some(item => item.hidden && item.initial !== true);
    report.backgroundVisibility = { status: observedHidden ? "PASS" : "UNKNOWN", firstTabStates: firstTabVisibility.visibilityStates, secondTabStates: secondTabVisibility.visibilityStates };
    report.checks.push({ name: "background tab visibility state is observed on actual tabs", status: report.backgroundVisibility.status, firstTabStates: firstTabVisibility.visibilityStates, secondTabStates: secondTabVisibility.visibilityStates });
    await captureRuntime(page, "desktop", "final");
    const mediaVideos = report.runtimeSnapshots.flatMap(item => item.media).filter(item => item.tag === "video");
    const unknownVideoAudio = mediaVideos.filter(item => item.audioTrackCount === null && item.decodedAudioBytes === null);
    check("document reports whether any video can carry audio", unknownVideoAudio.length === 0, { videoCount: mediaVideos.length, uncertain: unknownVideoAudio });
  } catch (error) {
    report.errors.push({ page: "desktop", type: "runner", message: String(error?.stack ?? error).slice(0, 1200) });
  } finally {
    for (const tab of context.pages()) navigationAudit.get(tab)?.("test:context-close");
    await context.close().catch(() => {});
  }
}

async function auditTouchViewports(browser) {
  process.stdout.write("[audio-browser] starting touch and representative viewport proxies\n");
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await installAudioAudit(context);
  const page = await context.newPage();
  bindPageEvents(page, "touch");
  try {
    await page.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await pageReady(page);
    const sizes = [
      { name: "mobile-portrait", width: 390, height: 844 },
      { name: "tablet-portrait", width: 768, height: 1024 },
      { name: "tablet-landscape-rotation-proxy", width: 1024, height: 768 },
      { name: "mobile-landscape-rotation-proxy", width: 844, height: 390 },
    ];
    for (const size of sizes) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.waitForFunction(expected => document.querySelector("[data-desktop-layout]")?.dataset.desktopLayout === expected,
        isCompactDesktop(size.width, size.height) ? "single" : "floating");
      const viewport = await page.evaluate(() => ({ innerWidth, innerHeight, clientWidth: document.documentElement.clientWidth, clientHeight: document.documentElement.clientHeight, maxTouchPoints: navigator.maxTouchPoints }));
      const exact = viewport.innerWidth === size.width && viewport.innerHeight === size.height;
      check(`${size.name} reports requested CSS viewport`, exact, { ...size, actual: viewport });
      report.viewportSnapshots.push({ ...size, actual: viewport, orientation: "viewport-size proxy; physical device rotation not exercised" });
      if (size.name === "mobile-portrait") await takeScreenshot(page, "mobile-touch.png");
      if (size.name === "tablet-portrait") await takeScreenshot(page, "tablet-touch.png");
    }
    const touchCapability = await page.evaluate(() => ({ maxTouchPoints: navigator.maxTouchPoints, coarsePointer: matchMedia("(pointer: coarse)").matches }));
    check("touch context exposes a touch input capability", touchCapability.maxTouchPoints > 0 || touchCapability.coarsePointer, touchCapability);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.querySelector("[data-desktop-layout]")?.dataset.desktopLayout === "single");
    const dockButton = page.locator('[data-dock-id="apps"]');
    await dockButton.tap();
    await waitForWindow(page, "apps");
    const closeButton = page.locator('[data-window-id="apps"] .studio-window__controls button').nth(0);
    await closeButton.tap();
    await waitForWindow(page, "apps", "closed");
    check("touch input opens and closes a Dock window", true, { id: "apps", maxTouchPoints: touchCapability.maxTouchPoints });
    await captureRuntime(page, "touch", "mobile-tablet-rotation-proxies");
    process.stdout.write("[audio-browser] touch and viewport proxies complete\n");
  } catch (error) {
    report.errors.push({ page: "touch", type: "runner", message: String(error?.stack ?? error).slice(0, 1200) });
  } finally {
    for (const tab of context.pages()) navigationAudit.get(tab)?.("test:context-close");
    await context.close().catch(() => {});
  }
}

function checkGlobalAudioAudit() {
  const snapshots = report.runtimeSnapshots;
  const maximumPerSession = (key, lengthField = false) => {
    const sessions = new Map();
    for (const item of snapshots) {
      const count = lengthField ? item[key].length : item[key];
      sessions.set(item.auditSessionId, Math.max(sessions.get(item.auditSessionId) ?? 0, count));
    }
    return [...sessions.values()].reduce((sum, count) => sum + count, 0);
  };
  const audioConstructors = maximumPerSession("audioConstructors");
  const audioContextConstructors = maximumPerSession("audioContextConstructors");
  const playCalls = maximumPerSession("playCalls", true);
  const bufferSourceStarts = maximumPerSession("bufferSourceStarts", true);
  const oscillatorStarts = maximumPerSession("oscillatorStarts", true);
  const domAudio = snapshots.flatMap(item => item.media).filter(item => item.tag === "audio");
  const oldPreferenceAccesses = maximumPerSession("storageKeyAccesses", true);
  const storageClearCalls = maximumPerSession("storageClearCalls", true);
  const sessionSnapshots = new Map();
  for (const snapshot of snapshots) sessionSnapshots.set(snapshot.auditSessionId, snapshot);
  const uninstrumentedHooks = [...sessionSnapshots.values()].flatMap(snapshot => Object.entries(snapshot.nativeAudioApis)
    .filter(([name, available]) => available && snapshot.hooks[name === "audioContextConstructor" ? "audioContextConstructor" : name === "bufferSourceStart" ? "bufferSourceStart" : name === "oscillatorStart" ? "oscillatorStart" : name === "mediaPlay" ? "mediaPlay" : name === "audioConstructor" ? "audioConstructor" : "storage"] !== true)
    .map(([name]) => ({ page: snapshot.page, name })));
  const backgroundRequests = report.audioRequests.filter(item => /\/main\.mp3(?:$|\?)/i.test(item.path));
  const unexpectedMediaRequests = report.audioRequests.filter(item => {
    const path = new URL(item.path).pathname;
    return !allowedDrumPaths.has(path);
  });
  report.audioCounters = { audioConstructors, audioContextConstructors, playCalls, bufferSourceStarts, oscillatorStarts, domAudioElements: domAudio.length, oldPreferenceAccesses, storageClearCalls };
  check("no HTML Audio object, media play call, or audio DOM node was created", audioConstructors === 0 && playCalls === 0 && domAudio.length === 0, report.audioCounters);
  check("available native audio hooks were instrumented without blocking their behavior", uninstrumentedHooks.length === 0, { uninstrumentedHooks });
  check("no AudioContext was created during the non-drum browser flows", audioContextConstructors === 0, { audioContextConstructors });
  check("no background music URL or unapproved audio/media request was made", backgroundRequests.length === 0 && unexpectedMediaRequests.length === 0, { backgroundRequests, unexpectedMediaRequests, audioRequests: report.audioRequests });
  check("no Web Audio source started during non-drum site flows", bufferSourceStarts === 0 && oscillatorStarts === 0, { bufferSourceStarts, oscillatorStarts });
  check("legacy background-audio preference was not accessed and storage was not cleared", oldPreferenceAccesses === 0 && storageClearCalls === 0, { oldPreferenceAccesses, storageClearCalls });
  check("all local font requests completed successfully", report.fontResponses.every(item => item.status === 200 || item.status === 304), { failures: report.fontResponses.filter(item => item.status !== 200 && item.status !== 304) });
  const unmatchedResourceConsoleErrors = report.resourceConsoleErrors.filter(item => {
    if (!item.location) return report.externalImageFallbacks.length === 0;
    const consolePath = safePath(item.location);
    return !report.externalImageFallbacks.some(failure => failure.path && consolePath === failure.path);
  });
  report.unmatchedResourceConsoleErrors = unmatchedResourceConsoleErrors;
  check("no local HTTP, page, console, or unexpected request errors occurred", report.errors.length === 0 && unmatchedResourceConsoleErrors.length === 0, { errors: report.errors, unmatchedResourceConsoleErrors });
}

async function main() {
  await mkdir(output, { recursive: true });
  const { chromium, webkit } = await loadPlaywright();
  const browser = await (engine === "webkit" ? webkit.launch({ headless: !headed }) : chromium.launch({ channel: "msedge", headless: !headed }));
  report.browserVersion = browser.version();
  try {
    await auditDesktop(browser);
    await auditTouchViewports(browser);
    checkGlobalAudioAudit();
  } catch (error) {
    report.errors.push({ page: "runner", type: "fatal", message: String(error?.stack ?? error).slice(0, 1200) });
  } finally {
    report.finishedAt = new Date().toISOString();
    report.status = report.failures.length > 0 || report.errors.length > 0 ? "FAIL" : report.backgroundVisibility?.status === "UNKNOWN" ? "PARTIAL" : "PASS";
    report.summary = {
      checks: report.checks.length,
      passed: report.checks.filter(item => item.passed).length,
      failed: report.failures.length,
      errors: report.errors.length,
      audioRequests: report.audioRequests.length,
      audioResponses: report.audioResponses.length,
      runtimeSnapshots: report.runtimeSnapshots.length,
      locales: new Set(report.localeSnapshots.map(item => item.locale)).size,
      localeTransitions: report.localeSnapshots.length,
      viewports: report.viewportSnapshots.length,
      screenshots: report.screenshots.length,
      backgroundVisibility: report.backgroundVisibility?.status ?? "NOT_RUN",
      externalImageFallbacks: report.externalImageFallbacks.length,
    };
    await browser.close().catch(() => {});
    await writeFile(resolve(output, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    process.stdout.write(`${JSON.stringify({ status: report.status, output: report.output, summary: report.summary }, null, 2)}\n`);
    if (report.status !== "PASS") process.exitCode = 1;
  }
}

await main();
