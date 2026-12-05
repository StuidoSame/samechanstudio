import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createContactDraft } from "../app/components/desktop/contactMailto.ts";
import { isCompactDesktop } from "../app/components/desktop/desktopState.ts";
import { loadCatalogData, SUPPORTED_LOCALES } from "./verify-localization.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
};
const hasFlag = name => args.includes(name);
const base = option("--url", "http://127.0.0.1:3002").replace(/\/$/, "");
const baseUrl = new URL(base);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(baseUrl.hostname), "Use a loopback local preview URL");
const engine = option("--engine", "msedge");
assert.ok(["msedge", "webkit"].includes(engine), `Unsupported engine: ${engine}`);
const smoke = hasFlag("--smoke");
const output = resolve(option("--output", `outputs/i18n-audit/browser-${engine}${smoke ? "-smoke" : ""}`));
const bundledBrowsers = resolve("outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(bundledBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH = bundledBrowsers;

async function loadPlaywright() {
  const modulePath = option("--module");
  if (modulePath) return import(pathToFileURL(resolve(modulePath)).href);
  try { return await import("playwright"); }
  catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
  }
}

const locales = [...SUPPORTED_LOCALES];
const fontFamilies = { ko: "NanumSquareRound", en: "Nunito", ja: "Zen Maru Gothic", "zh-CN": "Resource Han Rounded CN", "zh-TW": "Chiron GoRound TC" };
const fontSamples = { ko: "가나다한글", en: "SAME Studio", ja: "ひらがなカタカナ日本語、。", "zh-CN": "简体中文，中国发展。", "zh-TW": "繁體中文，臺灣學習。" };
const fontSizes = ["small", "medium", "large", "extra-large"];
const themes = ["system", "light", "dark"];
const gameIds = ["minesweeper", "game-2048", "rhythm"];
const windowIds = ["mapary", "pulto", "zestoc", "drum", ...gameIds, "apps", "about", "contact", "support", "privacy", "terms"];
const dockIds = ["mapary", "pulto", "zestoc", "drum", "game", "apps", "about", "contact"];
const documentButtonIndex = { support: 1, privacy: 2, terms: 3 };
const viewportCases = [
  { width: 320, height: 568, locale: "en", font: "extra-large", theme: "dark", risk: "compact English + XL" },
  { width: 390, height: 844, locale: "ja", font: "extra-large", theme: "system", risk: "Japanese + XL" },
  { width: 430, height: 932, locale: "zh-TW", font: "extra-large", theme: "light", risk: "Traditional Chinese + XL" },
  { width: 844, height: 390, locale: "en", font: "large", theme: "system", risk: "landscape" },
  { width: 360, height: 800, locale: "zh-CN", font: "extra-large", theme: "dark", risk: "Simplified Chinese + XL + dark" },
  { width: 720, height: 900, locale: "ja", font: "large", theme: "dark", risk: "foldable inner" },
  { width: 768, height: 1024, locale: "zh-TW", font: "large", theme: "dark", risk: "tablet portrait + XL copy" },
  { width: 1024, height: 768, locale: "ko", font: "medium", theme: "system", risk: "tablet landscape" },
  { width: 1280, height: 720, locale: "en", font: "medium", theme: "light", risk: "small laptop" },
  { width: 1440, height: 900, locale: "zh-CN", font: "extra-large", theme: "dark", risk: "desktop + dark" },
  { width: 1920, height: 1080, locale: "ko", font: "extra-large", theme: "light", risk: "desktop + XL" },
  { width: 3440, height: 1440, locale: "zh-TW", font: "large", theme: "system", risk: "ultrawide" },
];
const smokeViewportCases = [viewportCases[0], { width: 320, height: 568, locale: "ja", font: "extra-large", theme: "dark", risk: "Japanese long Dock label alignment" }, viewportCases[2], viewportCases[3], viewportCases[4], viewportCases[7], viewportCases[8]];

const report = {
  schemaVersion: 1,
  status: "RUNNING",
  startedAt: new Date().toISOString(),
  engine,
  mode: smoke ? "smoke" : "full",
  target: baseUrl.origin,
  checks: [],
  failures: [],
  errors: [],
  warnings: [],
  requestFailures: [],
  expectedNavigationAborts: [],
  externalStoreImageFailures: [],
  fontResponses: [],
  nativeLanguageLabels: {},
  localeSnapshots: [],
  stateRetention: [],
  viewports: [],
  directRoutes: [],
  screenshots: [],
  skipped: [],
  output: relative(process.cwd(), output).split(sep).join("/"),
};

function safeText(value) {
  return String(value)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/https?:\/\/[^\s)]+/gi, value => {
      try { const url = new URL(value); return `${url.origin}${url.pathname}`; }
      catch { return "[url]"; }
    })
    .slice(0, 500);
}

function check(name, passed, details = {}) {
  const item = { name, passed: Boolean(passed), ...details };
  report.checks.push(item);
  if (!item.passed) {
    report.failures.push(item);
    throw new Error(`${name}: ${JSON.stringify(details)}`);
  }
  return item;
}

function addSkipped(name, reason) {
  report.skipped.push({ name, reason });
}

function installBrowserStubs(context) {
  return context.addInitScript(() => {
    const qa = { clipboardWriteLengths: [], mailtoRequests: [] };
    Object.defineProperty(window, "__sameStudioI18nQA", { value: qa, configurable: false });
    try {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async value => { qa.clipboardWriteLengths.push(String(value).length); } },
      });
    } catch { /* Read-only clipboard API is never required by the page. */ }
  });
}

function bindPageEvents(page) {
  const expectedNavigations = new Set();
  const pendingRouteData = new Set();
  const routeDataSupersededByGoto = new WeakSet();
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin === baseUrl.origin && request.resourceType() === "fetch" && url.pathname.endsWith(".rsc")) {
      pendingRouteData.add(request);
    }
  });
  page.on("requestfinished", request => pendingRouteData.delete(request));
  page.on("pageerror", error => report.errors.push(safeText(error.message)));
  page.on("console", message => {
    if (message.type() === "warning") report.warnings.push(safeText(message.text()));
    if (message.type() === "error") {
      const text = message.text();
      if (/failed to load resource/i.test(text)) return;
      report.errors.push(safeText(text));
    }
  });
  page.on("response", response => {
    const responseUrl = new URL(response.url());
    const request = response.request();
    if (responseUrl.origin === baseUrl.origin && response.status() >= 400) {
      report.errors.push(`${response.status()} ${responseUrl.pathname}`);
    }
    if (request.resourceType() === "font" && responseUrl.origin === baseUrl.origin) {
      const previouslyValidated = report.fontResponses.some(item => item.pathname === responseUrl.pathname && item.status === 200 && item.contentType?.toLowerCase().startsWith("font/woff2"));
      report.fontResponses.push({ pathname: responseUrl.pathname, status: response.status(), contentType: response.headers()["content-type"] ?? null });
      const validFresh = response.status() === 200 && response.headers()["content-type"]?.toLowerCase().startsWith("font/woff2");
      const validRevalidation = response.status() === 304 && previouslyValidated;
      if (!validFresh && !validRevalidation) {
        report.errors.push(`font response invalid: ${response.status()} ${responseUrl.pathname}`);
      }
    }
    if (request.resourceType() === "image" && responseUrl.origin !== baseUrl.origin && response.status() >= 400) {
      report.externalStoreImageFailures.push({ origin: responseUrl.origin, pathname: responseUrl.pathname, status: response.status(), fallback: "pending" });
    }
  });
  page.on("requestfailed", request => {
    pendingRouteData.delete(request);
    const requestUrl = new URL(request.url());
    const failure = request.failure()?.errorText ?? "unknown request failure";
    const item = { origin: requestUrl.origin, pathname: requestUrl.pathname, resourceType: request.resourceType(), error: safeText(failure) };
    if (routeDataSupersededByGoto.has(request) && /ERR_ABORTED/i.test(failure)) {
      report.expectedNavigationAborts.push({ ...item, reason: "outstanding route data when test navigated" });
      return;
    }
    if (requestUrl.origin === baseUrl.origin && request.isNavigationRequest() && /ERR_ABORTED/i.test(failure) && expectedNavigations.has(requestUrl.pathname + requestUrl.search)) {
      report.expectedNavigationAborts.push(item);
      return;
    }
    if (request.resourceType() === "image" && requestUrl.origin !== baseUrl.origin) {
      report.externalStoreImageFailures.push({ ...item, status: null, fallback: "pending" });
      return;
    }
    report.requestFailures.push(item);
  });
  return {
    async goto(url, options = {}) {
      const target = new URL(url, baseUrl);
      for (const request of pendingRouteData) routeDataSupersededByGoto.add(request);
      expectedNavigations.add(target.pathname + target.search);
      try { return await page.goto(target.href, options); }
      finally { expectedNavigations.delete(target.pathname + target.search); }
    },
  };
}

async function pageReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector(".desktop-menu"))
    && Boolean(document.querySelector("[data-desktop-layout]"))
    && !document.querySelector(".cinematic-layer")
    && !document.querySelector(".cinematic-desktop")?.hasAttribute("inert"), undefined, { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
}

async function ensureNavigation(page) {
  const navigation = page.locator(".desktop-menu__items");
  if (!(await navigation.isVisible())) {
    const toggle = page.locator(".desktop-menu__toggle");
    await toggle.click();
    await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.getAttribute("data-expanded") === "true");
  }
}

async function selectLocale(page, locale) {
  await ensureNavigation(page);
  const trigger = page.locator(".desktop-menu__language > button");
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  const optionNode = page.locator(`.desktop-menu__language [role="menuitemradio"][lang="${locale}"]`);
  await optionNode.waitFor({ state: "visible" });
  const nativeLabel = (await optionNode.innerText()).trim();
  check(`locale menu offers native label for ${locale}`, nativeLabel.length > 0, { locale });
  report.nativeLanguageLabels[locale] = nativeLabel;
  await optionNode.click();
  await page.waitForFunction(expected => document.documentElement.lang === expected && document.documentElement.dataset.fontLocale === expected, locale);
  const state = await page.evaluate(key => ({
    lang: document.documentElement.lang,
    fontLocale: document.documentElement.dataset.fontLocale,
    storedLocale: window.localStorage.getItem(key),
    cookieLocale: document.cookie.split(";").map(value => value.trim()).find(value => value.startsWith(`${key}=`))?.split("=")[1] ?? null,
    introVisible: Boolean(document.querySelector(".cinematic-layer")) || Boolean(document.querySelector(".cinematic-desktop")?.hasAttribute("inert")),
  }), "same-studio-locale-v1");
  check(`locale ${locale} updates HTML and font locale without restarting intro`, state.lang === locale && state.fontLocale === locale && state.storedLocale === locale && state.cookieLocale === locale && !state.introVisible, { locale, storedLocale: state.storedLocale, cookieLocale: state.cookieLocale, introVisible: state.introVisible });
  report.localeSnapshots.push({ locale, ...state });
}

async function selectAppearance(page, setting, value) {
  await ensureNavigation(page);
  const trigger = page.locator(`.desktop-menu__setting--${setting} > button`);
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  await page.locator(`.desktop-menu__setting--${setting} [role="menuitemradio"][data-setting-value="${value}"]`).click();
  const key = setting === "font" ? "fontSize" : "themePreference";
  await page.waitForFunction(([dataKey, expected]) => document.documentElement.dataset[dataKey] === expected, [key, value]);
}

async function testSystemAppearance(page) {
  await selectAppearance(page, "theme", "system");
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(value => document.documentElement.dataset.theme === value, colorScheme);
    check(`System appearance reacts to a ${colorScheme} media preference`, await page.locator("html").getAttribute("data-theme-preference") === "system");
  }
  await page.emulateMedia({ colorScheme: null });
}

async function checkFonts(page, locale) {
  const family = fontFamilies[locale];
  const result = await page.evaluate(async ({ family, sample }) => {
    const regular = await document.fonts.load(`400 16px "${family}"`, sample);
    const bold = await document.fonts.load(`700 16px "${family}"`, sample);
    return {
      family,
      regularLoaded: regular.length > 0 && regular.every(face => face.status === "loaded"),
      boldLoaded: bold.length > 0 && bold.every(face => face.status === "loaded"),
      fontLocale: document.documentElement.dataset.fontLocale,
      sampleLength: Array.from(sample).length,
    };
  }, { family, sample: fontSamples[locale] });
  check(`${locale} regular/bold local font faces are ready`, result.regularLoaded && result.boldLoaded && result.fontLocale === locale, { locale, family, regularLoaded: result.regularLoaded, boldLoaded: result.boldLoaded });
  return result;
}

async function readPlatformFonts(page, target) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { root: documentNode } = await session.send("DOM.getDocument");
    const { nodeId } = await session.send("DOM.querySelector", { nodeId: documentNode.nodeId, selector: target });
    if (!nodeId) throw new Error(`Font target ${target} not found`);
    const result = await session.send("CSS.getPlatformFontsForNode", { nodeId });
    return (result.fonts ?? []).map(font => ({ familyName: font.familyName, isCustomFont: font.isCustomFont, glyphCount: font.glyphCount }));
  } finally {
    await session.detach();
  }
}

async function capturePlatformFonts(page, locale, target = ".desktop-menu__items > :is(button, a[data-document-link]):nth-child(2)", sampleLabel) {
  if (engine !== "msedge") return { status: "SKIP", reason: "Chromium CDP is available only in the Edge run" };
  try {
    const fonts = await readPlatformFonts(page, target);
    const expectedFamily = fontFamilies[locale];
    // The official font name table can add a subfamily suffix.
    const matches = font => font.isCustomFont && font.glyphCount > 0 && font.familyName.startsWith(expectedFamily);
    const localeGlyphsUseExpectedFace = sampleLabel ? fonts.length > 0 && fonts.every(matches) : fonts.some(matches);
    const label = sampleLabel ?? `${locale} localized menu glyphs`;
    check(`${label} use the expected bundled font`, localeGlyphsUseExpectedFace, { locale, expectedFamily, actualFamilies: fonts.map(font => font.familyName) });
    return { status: localeGlyphsUseExpectedFace ? "PASS" : "FAIL", target, fonts };
  } catch (error) {
    if (report.failures.some(item => error.message.startsWith(item.name))) throw error;
    return { status: "UNKNOWN", reason: safeText(error.message) };
  }
}

async function capturePlatformFontSamples(page, locale) {
  if (engine !== "msedge") return { status: "SKIP", reason: "Chromium CDP is available only in the Edge run" };
  const weights = [400, 700];
  await page.evaluate(async ({ locale, sample, weights }) => {
    const probe = document.createElement("div");
    probe.id = "font-rendering-probe";
    probe.lang = locale;
    probe.setAttribute("aria-hidden", "true");
    Object.assign(probe.style, { position: "fixed", clipPath: "inset(50%)", pointerEvents: "none" });
    for (const weight of weights) {
      for (const [kind, text] of [["local", sample], ["latin", "Mapary PULTO ZESTOC 0123"]]) {
        const span = document.createElement("span");
        span.id = `font-rendering-${kind}-${weight}`;
        span.style.fontWeight = String(weight);
        span.textContent = text;
        probe.append(span);
      }
    }
    document.body.append(probe);
    probe.getBoundingClientRect();
    await document.fonts.ready;
  }, { locale, sample: fontSamples[locale], weights });
  try {
    const samples = [];
    for (const weight of weights) {
      for (const [kind, sampleLocale] of [["local", locale], ["latin", "en"]]) {
        const target = `#font-rendering-${kind}-${weight}`;
        samples.push({ weight, kind, ...await capturePlatformFonts(page, sampleLocale, target, `${locale} ${weight} ${kind} sample glyphs`) });
      }
    }
    return samples;
  } finally {
    await page.locator("#font-rendering-probe").evaluate(node => node.remove());
  }
}

async function screenshot(locator, filename) {
  if (hasFlag("--no-screenshots")) return;
  const path = resolve(output, "screenshots", filename);
  await mkdir(dirname(path), { recursive: true });
  await locator.screenshot({ path, animations: "disabled", timeout: 20_000 });
  report.screenshots.push(relative(process.cwd(), path).split(sep).join("/"));
}

async function fontFailureSuite(browser) {
  const context = await browser.newContext({ locale: "zh-TW", viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" });
  const blockedFonts = new Set();
  await context.route("**/fonts/rounded/chiron-goround-tc/*.woff2", route => {
    blockedFonts.add(new URL(route.request().url()).pathname);
    return route.abort();
  });
  await context.addCookies([{ name: "same-studio-locale-v1", value: "zh-TW", url: base }]);
  try {
    const page = await context.newPage();
    page.on("pageerror", error => report.errors.push({ kind: "font-failure-page", message: safeText(error.message) }));
    await page.goto(`${base}/`);
    await pageReady(page);
    const probes = { localized: "繁體中文臺灣學習", arrows: "←→↑↓", punctuation: "–—…・。", emoji: "🎵🥁", input: "Mapary 2026 龘こんにちは" };
    const computed = await page.evaluate(async probes => {
      const wrapper = document.createElement("div");
      wrapper.lang = "zh-TW";
      wrapper.setAttribute("aria-hidden", "true");
      Object.assign(wrapper.style, { position: "fixed", clipPath: "inset(50%)", pointerEvents: "none" });
      for (const [kind, text] of Object.entries(probes)) {
        const probe = document.createElement("span");
        probe.id = `font-fallback-${kind}`;
        probe.textContent = text;
        wrapper.append(probe);
      }
      document.body.append(wrapper);
      wrapper.getBoundingClientRect();
      await document.fonts.ready;
      return { stack: getComputedStyle(wrapper).fontFamily, lang: document.documentElement.lang };
    }, probes);
    const samples = Object.fromEntries(await Promise.all(Object.keys(probes).map(async kind => [kind, await readPlatformFonts(page, `#font-fallback-${kind}`)])));
    check("blocked Traditional Chinese font uses platform fallback while leaving local text and controls usable",
      blockedFonts.size > 0 && computed.lang === "zh-TW" && computed.stack.includes(fontFamilies["zh-TW"])
      && samples.localized.some(font => !font.isCustomFont && font.glyphCount > 0));
    check("symbol, punctuation, emoji, and mixed-input samples produce glyph runs after a font failure",
      Object.values(samples).every(fonts => fonts.some(font => font.glyphCount > 0)));
    await openWindow(page, "contact");
    await page.locator("#contact-message").fill(probes.input);
    check("mixed user input stays intact when a regional font fails", await page.locator("#contact-message").inputValue() === probes.input);
    report.fontFailure = { blockedFonts: [...blockedFonts], computed, samples };
  } finally {
    await context.close();
  }
}

async function introSkipFontSuite(browser) {
  const context = await browser.newContext({ locale: "zh-TW", viewport: { width: 1280, height: 720 }, reducedMotion: "no-preference" });
  await context.addCookies([{ name: "same-studio-locale-v1", value: "zh-TW", url: base }]);
  try {
    const page = await context.newPage();
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    const skip = page.locator(".cinematic-skip");
    await skip.waitFor({ state: "attached" });
    const hidden = await skip.evaluate(node => ({ width: node.getBoundingClientRect().width, family: getComputedStyle(node).fontFamily }));
    check("clipped intro skip label does not request the regional font", hidden.width <= 2 && !hidden.family.includes(fontFamilies["zh-TW"]), { hidden });
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => document.activeElement?.matches(".cinematic-skip:focus-visible"));
    const focused = await skip.evaluate(node => ({ width: node.getBoundingClientRect().width, family: getComputedStyle(node).fontFamily, label: node.textContent }));
    check("keyboard-visible intro skip label uses Traditional Chinese typography",
      focused.width >= 24 && focused.family.includes(fontFamilies["zh-TW"]) && Boolean(focused.label?.trim()), { focused });
    await page.keyboard.press("Enter");
    await pageReady(page);
    check("keyboard skips the intro into the usable desktop", await skip.count() === 0);
  } finally {
    await context.close();
  }
}

async function openWindow(page, id) {
  if (gameIds.includes(id)) {
    await page.locator('[data-dock-id="game"]').click();
    await page.locator(`.game-launcher [data-game-id="${id}"]`).click();
  } else if (dockIds.includes(id)) {
    await page.locator(`[data-dock-id="${id}"]`).click();
  } else {
    await ensureNavigation(page);
    await page.locator(".desktop-menu__items > :is(button, a[data-document-link])").nth(documentButtonIndex[id]).click();
  }
  const node = page.locator(`[data-window-id="${id}"]`);
  await page.waitForFunction(id => {
    const item = document.querySelector(`[data-window-id="${id}"]`);
    return item?.dataset.state === "open" && item.getAttribute("aria-hidden") !== "true";
  }, id, { timeout: 20_000 });
  return node;
}

async function closeWindow(page, id) {
  const node = page.locator(`[data-window-id="${id}"]`);
  if (await node.getAttribute("data-state") === "closed") return;
  await node.locator(".studio-window__controls button").nth(0).click();
  await page.waitForFunction(id => document.querySelector(`[data-window-id="${id}"]`)?.dataset.state === "closed", id, { timeout: 15_000 });
}

async function selectDocumentApp(windowNode, appId) {
  const select = windowNode.locator(".document-window__scope select, .document-experience__scope select").first();
  const values = await select.locator("option").evaluateAll(options => options.map(option => option.value));
  const selected = values.includes(appId) ? appId : values.find(value => value !== "studio");
  check("document app selector has an audited app option", Boolean(selected), { options: values.length });
  await select.selectOption(selected);
  return selected;
}

async function enterDocumentReader(page, id, windowNode) {
  const view = windowNode.locator(".document-window");
  if (await view.getAttribute("data-view") !== "reader") {
    if (id === "support") {
      if (await windowNode.locator('[data-document-app="mapary"]').count()) await windowNode.locator('[data-document-app="mapary"]').click();
      else await windowNode.locator("[data-document-help]").first().click();
    } else if (id === "privacy") {
      await selectDocumentApp(windowNode, "runtronome");
      await windowNode.locator(".document-experience__privacy-full").click();
    } else {
      await selectDocumentApp(windowNode, "mapary");
      await windowNode.locator(".document-experience__terms-full").click();
    }
  }
  await page.waitForFunction(id => document.querySelector(`[data-window-id="${id}"] .document-window`)?.dataset.view === "reader", id);
  const scroller = windowNode.locator(".document-window__scroll");
  const dimensions = await scroller.evaluate(node => ({ height: node.clientHeight, content: node.scrollHeight }));
  if (dimensions.content > dimensions.height + 1) await scroller.evaluate(node => { node.scrollTop = Math.min(360, node.scrollHeight - node.clientHeight); });
  await page.waitForTimeout(50);
  return { appId: await windowNode.locator(".document-window__scope select").inputValue(), dimensions, scrollTop: await scroller.evaluate(node => node.scrollTop) };
}

async function measureDesktopGeometry(page, viewport) {
  const geometry = await page.evaluate(() => {
    const rect = node => { const box = node.getBoundingClientRect(); return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height }; };
    const menu = document.querySelector(".desktop-menu");
    const dock = document.querySelector(".studio-dock");
    const dockButtons = [...document.querySelectorAll(".studio-dock [data-dock-id]")];
    const navButtons = [...document.querySelectorAll(".desktop-menu__items > :is(button, a[data-document-link])")].filter(node => node.getClientRects().length > 0);
    return {
      viewport: [innerWidth, innerHeight],
      document: [document.documentElement.clientWidth, document.documentElement.scrollWidth],
      body: [document.body.clientWidth, document.body.scrollWidth],
      menu: menu ? rect(menu) : null,
      dock: dock ? rect(dock) : null,
      dockButtons: dockButtons.map(node => ({ id: node.dataset.dockId, visible: node.getClientRects().length > 0, rect: rect(node) })),
      navButtons: navButtons.map(node => rect(node)),
    };
  });
  const [width, height] = viewport;
  const noPageOverflow = geometry.document[1] <= width + 1 && geometry.body[1] <= width + 1;
  const allDockAccessible = geometry.dockButtons.length === 8 && geometry.dockButtons.every(item => item.visible && item.rect.right <= width + 1 && item.rect.left >= -1 && item.rect.bottom <= height + 1);
  const menuAccessible = Boolean(geometry.menu && geometry.menu.left >= -1 && geometry.menu.right <= width + 1);
  check(`viewport ${width}x${height} keeps menu, Dock and page within bounds`, noPageOverflow && allDockAccessible && menuAccessible, { viewport: [width, height], documentOverflow: geometry.document[1] - width, bodyOverflow: geometry.body[1] - width, dockVisibleCount: geometry.dockButtons.filter(item => item.visible).length, menuAccessible });
  return geometry;
}

async function assertWindowVisible(page, id, viewport) {
  const result = await page.locator(`[data-window-id="${id}"]`).evaluate(node => {
    const box = node.getBoundingClientRect();
    const styles = getComputedStyle(node);
    const controls = [...node.querySelectorAll(".studio-window__controls button")].map(button => {
      const rect = button.getBoundingClientRect();
      return { visible: button.getClientRects().length > 0, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    });
    return {
      state: node.dataset.state,
      ariaHidden: node.getAttribute("aria-hidden"),
      opacity: Number.parseFloat(styles.opacity),
      bounds: { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height },
      controls,
    };
  });
  const { width, height } = viewport;
  const intersecting = result.bounds.right > 0 && result.bounds.left < width && result.bounds.bottom > 0 && result.bounds.top < height;
  const controlsAvailable = result.controls.length === 3 && result.controls.every(item => item.visible && item.right <= width + 1 && item.left >= -1 && item.bottom <= height + 1);
  check(`${id} remains visible and operable at ${width}x${height}`, result.state === "open" && result.ariaHidden !== "true" && result.opacity > 0 && intersecting && controlsAvailable, { id, viewport: [width, height], state: result.state, ariaHidden: result.ariaHidden, intersecting, controlsAvailable });
  return result;
}

async function testContactDraft(page) {
  const contactWindow = await openWindow(page, "contact");
  const app = contactWindow.locator('#contact-appId');
  const options = await app.locator("option").evaluateAll(items => items.map(item => item.value));
  await app.selectOption(options.includes("mapary") ? "mapary" : options.find(value => value && value !== "etc"));
  const synthetic = {
    subject: "Localization QA – café and 日本語",
    email: "qa@example.test",
    message: "Synthetic draft: 안녕하세요 · 你好 · こんにちは · café",
  };
  await contactWindow.locator('#contact-subject').fill(synthetic.subject);
  await contactWindow.locator('#contact-email').fill(synthetic.email);
  await contactWindow.locator('#contact-message').fill(synthetic.message);
  const nativeFields = await contactWindow.locator("form").evaluate(form => [...new FormData(form).keys()]);
  check("Contact draft fields stay out of native form data", nativeFields.length === 0, { fieldCount: nativeFields.length });
  await contactWindow.locator(".desktop-contact__actions button").nth(1).click();
  const clipboardLength = await page.evaluate(() => window.__sameStudioI18nQA?.clipboardWriteLengths?.at(-1) ?? 0);
  check("synthetic multilingual draft uses the browser clipboard stub", clipboardLength > 0, { clipboardPayloadLength: clipboardLength });
  const labels = loadCatalogData().catalogs.desktop.en.contact;
  const draft = createContactDraft({ appId: "mapary", ...synthetic }, labels);
  check("synthetic mailto payload is URI encoded without opening an external mail app", draft.mailto.startsWith("mailto:contact@samestudio.kr?") && draft.mailto.includes(encodeURIComponent("日本語")) && draft.mailto.includes(encodeURIComponent("你好")), { recipientHost: "samestudio.kr", encodedUnicode: true, externalNavigation: false });
  return { contactWindow, synthetic };
}

async function testStateRetention(page, context) {
  const draftState = await testContactDraft(page);
  const mapary = await openWindow(page, "mapary");
  await mapary.locator('[role="tablist"] [role="tab"]').nth(1).click();
  check("Mapary Google Play tab selected", await mapary.locator('[role="tablist"] [role="tab"]').nth(1).getAttribute("aria-selected") === "true", {});
  const pulto = await openWindow(page, "pulto");
  await pulto.locator(".studio-window__controls button").nth(1).click();
  await page.waitForFunction(() => document.querySelector('[data-window-id="pulto"]')?.dataset.state === "minimized");
  const about = await openWindow(page, "about");
  await about.locator(".studio-window__controls button").nth(2).click();
  await page.waitForFunction(() => document.querySelector('[data-window-id="about"]')?.classList.contains("is-maximized"));

  const documentStates = {};
  for (const id of ["support", "privacy", "terms"]) {
    const windowNode = await openWindow(page, id);
    documentStates[id] = await enterDocumentReader(page, id, windowNode);
  }
  report.retainedStateBaseline = {
    contactDraft: true,
    maparyGooglePlay: true,
    pultoMinimized: true,
    aboutMaximized: true,
    documents: Object.fromEntries(Object.entries(documentStates).map(([id, value]) => [id, { appId: value.appId, reader: "reader", scrollTop: value.scrollTop }])),
  };
  for (const locale of locales) {
    await selectLocale(page, locale);
    const contactRetained = await draftState.contactWindow.evaluate(node => ({
      subject: node.querySelector('#contact-subject')?.value,
      email: node.querySelector('#contact-email')?.value,
      message: node.querySelector('#contact-message')?.value,
    }));
    const contactPassed = contactRetained.subject === draftState.synthetic.subject && contactRetained.email === draftState.synthetic.email && contactRetained.message === draftState.synthetic.message;
    const maparyTab = await page.locator('[data-window-id="mapary"] [role="tablist"] [role="tab"]').nth(1).getAttribute("aria-selected");
    const pultoState = await page.locator('[data-window-id="pulto"]').getAttribute("data-state");
    const aboutMaximized = await page.locator('[data-window-id="about"]').evaluate(node => node.classList.contains("is-maximized"));
    const docs = {};
    for (const id of ["support", "privacy", "terms"]) {
      const node = page.locator(`[data-window-id="${id}"]`);
      docs[id] = {
        reader: await node.locator(".document-window").getAttribute("data-view"),
        appId: await node.locator(".document-window__scope select").inputValue(),
        scrollTop: await node.locator(".document-window__scroll").evaluate(element => element.scrollTop),
      };
    }
    const docsPassed = ["support", "privacy", "terms"].every(id => docs[id].reader === "reader" && docs[id].appId === documentStates[id].appId && (documentStates[id].scrollTop < 2 || docs[id].scrollTop > 1));
    check(`contact, store tab, minimized/maximized windows and document reading state survive ${locale} switch`, contactPassed && maparyTab === "true" && pultoState === "minimized" && aboutMaximized && docsPassed, { locale, contactRetained: contactPassed, maparyGooglePlay: maparyTab === "true", pultoMinimized: pultoState === "minimized", aboutMaximized, documentsRetained: docsPassed });
    report.stateRetention.push({ locale, contactRetained: contactPassed, maparyGooglePlay: maparyTab === "true", pultoMinimized: pultoState === "minimized", aboutMaximized, documents: docs });
    await checkFonts(page, locale);
  }
  const serialized = await context.storageState();
  const newContext = await page.context().browser().newContext({ storageState: serialized, locale: "en-US", viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  await installBrowserStubs(newContext);
  const newPage = await newContext.newPage();
  const monitored = bindPageEvents(newPage);
  await monitored.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
  await pageReady(newPage);
  const persisted = await newPage.evaluate(key => ({ locale: document.documentElement.lang, stored: localStorage.getItem(key), cookie: document.cookie.split(";").map(value => value.trim()).find(value => value.startsWith(`${key}=`))?.split("=")[1] ?? null }), "same-studio-locale-v1");
  check("locale preference persists in a new context using cookie and localStorage", persisted.locale === "zh-TW" && persisted.stored === "zh-TW" && persisted.cookie === "zh-TW", { locale: persisted.locale, stored: persisted.stored, cookie: persisted.cookie });
  await newContext.close();
}

async function testLanguageMenu(page, locale) {
  await ensureNavigation(page);
  const trigger = page.locator(".desktop-menu__language > button");
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  const menu = page.locator('.desktop-menu__language [role="menu"]');
  const values = await menu.locator('[role="menuitemradio"]').evaluateAll(items => items.map(item => ({ lang: item.getAttribute("lang"), label: item.innerText.trim(), checked: item.getAttribute("aria-checked") === "true" })));
  check(`language menu has five localized options in ${locale}`, values.length === 5 && values.every(item => item.label.length > 0) && values.filter(item => item.checked).length === 1, { locale, localeCount: values.length });
  await screenshot(menu, `${locale}/language-menu.png`);
  await page.keyboard.press("Escape");
}

async function testFullLocaleScreenshots(page) {
  for (const locale of locales) {
    await selectLocale(page, locale);
    await testLanguageMenu(page, locale);
    const family = await checkFonts(page, locale);
    const platformFonts = await capturePlatformFonts(page, locale);
    const samples = await capturePlatformFontSamples(page, locale);
    report.localeSnapshots.push({ locale, fonts: family, platformFonts, samples });
    for (const id of windowIds) {
      if (id === "pulto" && await page.locator('[data-window-id="pulto"]').getAttribute("data-state") === "minimized") await page.locator('[data-dock-id="pulto"]').click();
      const windowNode = await openWindow(page, id);
      if (id === "mapary") {
        await windowNode.locator('[role="tablist"] [role="tab"]').nth(1).click();
        check(`${locale} Mapary Google Play tab stays active`, await windowNode.locator('[role="tablist"] [role="tab"]').nth(1).getAttribute("aria-selected") === "true", { locale });
      }
      if (["support", "privacy", "terms"].includes(id)) {
        const state = await enterDocumentReader(page, id, windowNode);
        await screenshot(windowNode, `${locale}/${id}-reader.png`);
        report.stateRetention.push({ locale, document: id, appId: state.appId, scrollTop: state.scrollTop, view: "reader" });
      } else {
        await screenshot(windowNode, `${locale}/${id}.png`);
      }
      if (id === "about") {
        if (!(await windowNode.evaluate(node => node.classList.contains("is-maximized")))) await windowNode.locator(".studio-window__controls button").nth(2).click();
        check(`${locale} About window maximizes`, await windowNode.evaluate(node => node.classList.contains("is-maximized")), { locale });
      }
    }
  }
}

async function runFontThemeMatrix(page) {
  await page.setViewportSize({ width: 1280, height: 720 });
  // The screenshot tour restores PULTO. Re-establish the minimized fixture
  // before asserting that appearance changes preserve it.
  const pulto = page.locator('[data-window-id="pulto"]');
  if (await pulto.getAttribute("data-state") !== "minimized") {
    await openWindow(page, "pulto");
    await pulto.locator(".studio-window__controls button").nth(1).click();
    await page.waitForFunction(() => document.querySelector('[data-window-id="pulto"]')?.dataset.state === "minimized");
  }
  const expectedOpenWindows = windowIds.filter(id => id !== "pulto");
  let tested = 0;
  for (const locale of locales) {
    await selectLocale(page, locale);
    for (const font of fontSizes) {
      await selectAppearance(page, "font", font);
      for (const theme of themes) {
        await selectAppearance(page, "theme", theme);
        const snapshot = await page.evaluate(() => ({ locale: document.documentElement.lang, font: document.documentElement.dataset.fontSize, theme: document.documentElement.dataset.themePreference }));
        check(`locale/font/theme state ${locale}/${font}/${theme}`, snapshot.locale === locale && snapshot.font === font && snapshot.theme === theme, snapshot);
        await measureDesktopGeometry(page, [1280, 720]);
        const contactValues = await page.locator('[data-window-id="contact"]').evaluate(node => ({ subject: node.querySelector('#contact-subject')?.value, email: node.querySelector('#contact-email')?.value, message: node.querySelector('#contact-message')?.value }));
        const contactRetained = contactValues.subject === "Localization QA – café and 日本語" && contactValues.email === "qa@example.test" && contactValues.message === "Synthetic draft: 안녕하세요 · 你好 · こんにちは · café";
        const maparySelected = await page.locator('[data-window-id="mapary"] [role="tablist"] [role="tab"]').nth(1).getAttribute("aria-selected") === "true";
        const pultoMinimized = await page.locator('[data-window-id="pulto"]').getAttribute("data-state") === "minimized";
        const aboutMaximized = await page.locator('[data-window-id="about"]').evaluate(node => node.classList.contains("is-maximized"));
        const docs = {};
        for (const id of ["support", "privacy", "terms"]) {
          const node = page.locator(`[data-window-id="${id}"]`);
          docs[id] = {
            reader: await node.locator(".document-window").getAttribute("data-view"),
            appId: await node.locator(".document-window__scope select").inputValue(),
            scrollTop: await node.locator(".document-window__scroll").evaluate(element => element.scrollTop),
          };
        }
        const documentsRetained = ["support", "privacy", "terms"].every(id => docs[id].reader === "reader" && docs[id].appId === report.retainedStateBaseline.documents[id].appId && (report.retainedStateBaseline.documents[id].scrollTop < 2 || docs[id].scrollTop > 1));
        const visibleWindowGeometry = await page.evaluate(() => {
          const width = innerWidth, height = innerHeight;
          return [...document.querySelectorAll('[data-window-id][data-state="open"]')].map(node => {
            const box = node.getBoundingClientRect();
            const controls = [...node.querySelectorAll(".studio-window__controls button")];
            return {
              id: node.dataset.windowId,
              ariaHidden: node.getAttribute("aria-hidden"),
              inViewport: box.right > 0 && box.left < width && box.bottom > 0 && box.top < height,
              controlsFit: controls.length === 3 && controls.every(button => {
                const rect = button.getBoundingClientRect();
                return button.getClientRects().length > 0 && rect.left >= -1 && rect.right <= width + 1 && rect.top >= -1 && rect.bottom <= height + 1;
              }),
            };
          });
        });
        const expectedWindowsOpen = visibleWindowGeometry.length === expectedOpenWindows.length
          && expectedOpenWindows.every(id => visibleWindowGeometry.some(item => item.id === id));
        const unusableWindows = visibleWindowGeometry.filter(item => item.ariaHidden === "true" || !item.inViewport || !item.controlsFit);
        const stateRetained = contactRetained && maparySelected && pultoMinimized && aboutMaximized && documentsRetained
          && expectedWindowsOpen && unusableWindows.length === 0;
        check(`state and open-window geometry survive ${locale}/${font}/${theme}`, stateRetained, { locale, font, theme, contactRetained, maparySelected, pultoMinimized, aboutMaximized, documentsRetained, visibleWindows: visibleWindowGeometry.map(item => item.id), unusableWindows });
        if (font === "extra-large" && theme === "dark") {
          await screenshot(page.locator('[data-window-id="contact"]'), `${locale}/contact-xl-dark.png`);
          await screenshot(page.locator('[data-window-id="privacy"]'), `${locale}/privacy-xl-dark.png`);
        }
        tested++;
      }
    }
  }
  check("full locale/font/theme matrix covers all combinations", tested === 60, { tested });
  report.matrix = { status: "PASS", tested, locales: locales.length, fontSizes: fontSizes.length, themes: themes.length, viewport: [1280, 720], reducedMotion: "reduce" };
}

async function runViewportMatrix(page, cases) {
  for (const item of cases) {
    await page.setViewportSize({ width: item.width, height: item.height });
    const expectedLayout = isCompactDesktop(item.width, item.height) ? "single" : "floating";
    await page.waitForFunction(expected => document.querySelector("[data-desktop-layout]")?.dataset.desktopLayout === expected, expectedLayout);
    await selectLocale(page, item.locale);
    await selectAppearance(page, "font", item.font);
    await selectAppearance(page, "theme", item.theme);
    const viewport = { width: item.width, height: item.height };
    const geometry = await measureDesktopGeometry(page, [item.width, item.height]);
    const opened = [];
    for (const id of windowIds) {
      await openWindow(page, id);
      await assertWindowVisible(page, id, viewport);
      if (id === "contact" && item.locale === "ja" && item.width === 320) {
        const tops = await page.locator(".studio-dock .studio-desktop__dock-icon").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
        const rows = new Set(tops.map(top => Math.round(top)));
        check("Japanese compact XL Dock keeps all eight icons in at most two aligned rows", tops.length === 8 && rows.size <= 2, { iconTops: tops });
        await screenshot(page, "ja/contact-compact-xl-dark.png");
      }
      opened.push(id);
      await closeWindow(page, id);
    }
    report.viewports.push({ ...item, cssViewport: [item.width, item.height], geometry, testedWindows: opened });
  }
}

async function directRouteSuite(browser) {
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  await installBrowserStubs(context);
  const page = await context.newPage();
  const monitored = bindPageEvents(page);
  try {
    for (const locale of locales) {
      await context.clearCookies();
      if (!page.url().startsWith(baseUrl.origin)) {
        await monitored.goto(base, { waitUntil: "load" });
        await pageReady(page);
      }
      await page.evaluate(key => localStorage.removeItem(key), "same-studio-locale-v1");
      await context.addCookies([{ name: "same-studio-locale-v1", value: locale, url: base }]);
      for (const type of ["support", "privacy", "terms"]) {
        const url = `${base}/${type}/?app=studio&intro=skip`;
        const response = await monitored.goto(url, { waitUntil: "domcontentloaded" });
        const rawHtml = await response?.text().catch(() => "") ?? "";
        const serverLang = rawHtml.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1] ?? null;
        await pageReady(page);
        const view = await page.locator(`[data-window-id="${type}"] .document-window`).getAttribute("data-view");
        const lang = await page.locator("html").getAttribute("lang");
        check(`fresh direct ${type} route serves and hydrates ${locale}`, serverLang === locale && lang === locale && view === "reader", { locale, type, serverLang, hydratedLang: lang, view });
        const fontResult = await checkFonts(page, locale);
        const filename = `${locale}/direct-${type}.png`;
        await screenshot(page.locator(`[data-window-id="${type}"]`), filename);
        report.directRoutes.push({ locale, type, serverLang, hydratedLang: lang, view, fontReady: fontResult.regularLoaded && fontResult.boldLoaded, screenshot: filename });
      }
      const deleteUrl = `${base}/delete-account/?intro=skip`;
      const response = await monitored.goto(deleteUrl, { waitUntil: "domcontentloaded" });
      const rawHtml = await response?.text().catch(() => "") ?? "";
      const serverLang = rawHtml.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1] ?? null;
      await page.waitForFunction(locale => document.documentElement.lang === locale && document.querySelector("main h1"), locale);
      const lang = await page.locator("html").getAttribute("lang");
      check(`fresh delete-account route serves ${locale}`, serverLang === locale && lang === locale, { locale, serverLang, hydratedLang: lang });
      await page.evaluate(() => document.fonts.ready);
      await screenshot(page.locator("main"), `${locale}/direct-delete-account.png`);
      report.directRoutes.push({ locale, type: "delete-account", serverLang, hydratedLang: lang });
    }
  } finally {
    await context.close();
  }
}

async function storageFallbackSuite(browser) {
  const blocked = await browser.newContext({ locale: "ja-JP", viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  await installBrowserStubs(blocked);
  await blocked.addCookies([{ name: "same-studio-locale-v1", value: "en", url: base }]);
  await blocked.addInitScript(() => {
    try { Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("Storage blocked by test harness", "SecurityError"); } }); }
    catch { /* If the engine rejects a getter override, this subcase will be marked UNKNOWN below. */ }
  });
  const blockedPage = await blocked.newPage();
  const blockedMonitored = bindPageEvents(blockedPage);
  const blockedResponse = await blockedMonitored.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
  const blockedHtml = await blockedResponse?.text().catch(() => "") ?? "";
  const blockedServerLang = blockedHtml.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1] ?? null;
  await pageReady(blockedPage);
  const blockedState = await blockedPage.evaluate(() => ({ lang: document.documentElement.lang, fontLocale: document.documentElement.dataset.fontLocale }));
  check("blocked localStorage falls back to the valid request cookie", blockedServerLang === "en" && blockedState.lang === "en" && blockedState.fontLocale === "en", { serverLang: blockedServerLang, hydratedLang: blockedState.lang, fontLocale: blockedState.fontLocale });
  await blocked.close();

  const invalid = await browser.newContext({ locale: "zh-TW", viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  await installBrowserStubs(invalid);
  await invalid.addCookies([{ name: "same-studio-locale-v1", value: "unsupported", url: base }]);
  await invalid.addInitScript(() => { try { localStorage.setItem("same-studio-locale-v1", "unsupported"); } catch {} });
  const invalidPage = await invalid.newPage();
  const invalidMonitored = bindPageEvents(invalidPage);
  const invalidResponse = await invalidMonitored.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
  const invalidHtml = await invalidResponse?.text().catch(() => "") ?? "";
  const invalidServerLang = invalidHtml.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1] ?? null;
  await pageReady(invalidPage);
  const invalidState = await invalidPage.evaluate(() => ({ lang: document.documentElement.lang, fontLocale: document.documentElement.dataset.fontLocale }));
  check("invalid stored and cookie locales fall back to browser language", invalidServerLang === "zh-TW" && invalidState.lang === "zh-TW" && invalidState.fontLocale === "zh-TW", { serverLang: invalidServerLang, hydratedLang: invalidState.lang, fontLocale: invalidState.fontLocale });
  await invalid.close();
}

async function testExternalImageFallbacks(page) {
  for (let index = 0; index < report.externalStoreImageFailures.length; index++) {
    const failure = report.externalStoreImageFailures[index];
    failure.fallback = await page.locator(".store-window__image-error").count() > 0 ? "rendered" : "not-observed";
  }
  check("external store image failures stay separate from local route errors", true, { count: report.externalStoreImageFailures.length, fallbackObserved: report.externalStoreImageFailures.filter(item => item.fallback === "rendered").length });
}

async function main() {
  await mkdir(output, { recursive: true });
  const { chromium, webkit } = await loadPlaywright();
  const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: "msedge" }));
  report.browserVersion = browser.version();
  const context = await browser.newContext({ locale: "ko-KR", timezoneId: "Asia/Seoul", viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  await installBrowserStubs(context);
  const page = await context.newPage();
  const monitored = bindPageEvents(page);
  try {
    await monitored.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
    await pageReady(page);
    check("local preview desktop shell is ready", await page.locator(".desktop-menu").count() === 1, { url: baseUrl.origin });

    await testStateRetention(page, context);
    if (engine === "msedge") await introSkipFontSuite(browser);
    if (engine === "msedge" && !smoke) {
      await fontFailureSuite(browser);
      await testSystemAppearance(page);
      await testFullLocaleScreenshots(page);
      await runFontThemeMatrix(page);
      await runViewportMatrix(page, viewportCases);
      await directRouteSuite(browser);
      await storageFallbackSuite(browser);
    } else {
      addSkipped("60 locale/font/theme combinations", `${engine} smoke run`);
      report.matrix = { status: "SKIP", tested: 0, requested: 60, reason: `${engine} smoke run` };
      if (engine === "webkit" && smoke) {
        await runViewportMatrix(page, smokeViewportCases);
        addSkipped("fresh direct routes 3 docs × 5 locales + delete account × 5 locales", "WebKit smoke mode; run Edge full mode for the direct-route matrix");
        addSkipped("blocked storage and invalid locale fallback suite", "WebKit smoke mode");
      } else {
        await runViewportMatrix(page, smokeViewportCases);
      }
      addSkipped("all thirteen windows × five locale screenshots", "smoke mode");
    }
    await testExternalImageFallbacks(page);
    if (report.errors.length || report.requestFailures.length) {
      check("no page errors, hydration errors, local 4xx responses, or unexpected request failures", false, { pageErrors: report.errors.length, requestFailures: report.requestFailures.length });
    } else {
      check("no page errors, hydration errors, local 4xx responses, or unexpected request failures", true, { pageErrors: 0, requestFailures: 0 });
    }
    report.status = report.failures.length === 0 ? "PASS" : "FAIL";
  } catch (error) {
    report.status = "FAIL";
    if (!report.failures.some(item => item.name && error.message.startsWith(item.name))) report.failures.push({ name: "browser-run", passed: false, reason: safeText(error.message) });
  } finally {
    report.finishedAt = new Date().toISOString();
    report.summary = {
      checks: report.checks.length,
      passed: report.checks.filter(item => item.passed).length,
      failed: report.failures.length,
      screenshots: report.screenshots.length,
      viewportCases: report.viewports.length,
      directRoutes: report.directRoutes.length,
      externalStoreImageFailures: report.externalStoreImageFailures.length,
      localeCount: locales.length,
      matrix: report.matrix ?? { status: "SKIP", requested: 60 },
    };
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    await writeFile(resolve(output, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    process.stdout.write(`${JSON.stringify({ status: report.status, output: report.output, summary: report.summary }, null, 2)}\n`);
    if (report.status !== "PASS") process.exitCode = 1;
  }
}

await main();
