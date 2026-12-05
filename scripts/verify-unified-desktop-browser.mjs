import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// This runner exercises the already installed browser/runtime. It never installs
// a browser or changes the target application.
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
};
const base = option("--url", "http://127.0.0.1:3002").replace(/\/$/, "");
const baseUrl = new URL(base);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(baseUrl.hostname), "Use a local preview URL");
const engine = option("--engine", "webkit");
assert.ok(["webkit", "msedge", "chrome", "chromium"].includes(engine), `Unsupported --engine: ${engine}`);
const output = resolve(option("--output", `outputs/unified-desktop/${engine}`));
const screenshots = !args.includes("--no-screenshots");
const bundledBrowsers = resolve("outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(bundledBrowsers)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = bundledBrowsers;
}

async function loadPlaywright() {
  const modulePath = option("--module");
  if (modulePath) return import(pathToFileURL(resolve(modulePath)).href);
  try {
    return await import("playwright");
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
  }
}

const { webkit, chromium } = await loadPlaywright();
const report = {
  status: "RUNNING",
  engine,
  platform: process.platform,
  base,
  checks: [],
  errors: [],
  warnings: [],
  screenshots: [],
  viewportResults: [],
  parityComparisons: [],
  entryAnimations: [],
  fallback: [],
};
await mkdir(output, { recursive: true });
const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: engine === "chromium" ? undefined : engine }));
report.version = browser.version();
const context = await browser.newContext({
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
  viewport: { width: 1440, height: 900 },
  reducedMotion: "no-preference",
});
context.setDefaultTimeout(12_000);
await context.addInitScript(() => {
  window.__sameStudioWindowEntries = [];
  window.__sameStudioAlertCalls = [];
  window.alert = (...args) => { window.__sameStudioAlertCalls.push(args.map(String)); };
  const entries = window.__sameStudioWindowEntries;
  document.addEventListener("animationstart", event => {
    const target = event.target instanceof Element ? event.target.closest("[data-window-id]") : null;
    if (event.animationName === "studio-window-in" && target?.dataset.state === "open") {
      entries.push({ id: target.dataset.windowId, animation: event.animationName, startedAt: performance.now(), endedAt: null, durationMs: null, elapsedTimeMs: null });
    }
  });
  document.addEventListener("animationend", event => {
    const target = event.target instanceof Element ? event.target.closest("[data-window-id]") : null;
    if (event.animationName !== "studio-window-in" || !target) return;
    const entry = [...entries].reverse().find(item => item.id === target.dataset.windowId && item.animation === event.animationName && item.endedAt === null);
    if (entry) {
      entry.endedAt = performance.now();
      entry.durationMs = entry.endedAt - entry.startedAt;
      entry.elapsedTimeMs = event.elapsedTime * 1000;
    }
  });
});
const page = await context.newPage();
page.setDefaultNavigationTimeout(30_000);
page.on("pageerror", error => report.errors.push(error.message));
page.on("console", message => {
  if (message.type() === "error") report.errors.push(message.text());
  if (message.type() === "warning") report.warnings.push(message.text());
});
page.on("response", response => {
  if (response.status() >= 400 && response.url().startsWith(base)) {
    report.errors.push(`${response.status()} ${new URL(response.url()).pathname}`);
  }
});

const types = ["support", "privacy", "terms"];
const dockIds = ["mapary", "pulto", "zestoc", "drum", "game", "apps", "about", "contact"];
const windowFor = type => page.locator(`[data-window-id="${type}"]`);
const check = (name, detail = {}) => report.checks.push({ name, passed: true, ...detail });
const routeFor = (type, suffix = "") => `${base}/${type}/${suffix}`;
let rootTitle = "";

async function waitForDesktop(type, { landing = true } = {}) {
  await page.waitForFunction(({ requestedType, requiresLanding }) => {
    const desktop = document.querySelector(".studio-desktop");
    const enhancement = document.querySelector("[data-desktop-enhancement]");
    const target = document.querySelector(`[data-window-id="${requestedType}"]`);
    const visible = element => {
      if (!element) return false;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    };
    return desktop
      && (!enhancement || enhancement.getAttribute("data-desktop-enhancement") === "ready")
      && target?.dataset.state === "open"
      && visible(target)
      && (!requiresLanding || visible(target.querySelector(`.document-experience--${requestedType}`)));
  }, { requestedType: type, requiresLanding: landing }, { timeout: 30_000 });
  await page.evaluate(() => document.fonts?.ready ?? Promise.resolve());
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.waitForFunction(() => {
    const pending = document.querySelectorAll(".studio-window, .studio-desktop__menu, .studio-desktop__dock");
    return [...pending].every(element => [...element.getAnimations()].every(animation => {
      if (animation.playState !== "running") return true;
      const timing = animation.effect?.getComputedTiming();
      return timing?.iterations === Infinity;
    }));
  }, undefined, { timeout: 12_000 });
  if (await page.locator(".document-desktop-entry").count()) {
    const enhancement = await page.locator(".document-desktop-entry").evaluate((entry, requestedType) => {
      const fallback = entry.querySelector("[data-document-fallback]");
      const host = entry.querySelector("[data-desktop-host]");
      const desktop = host?.querySelector(".studio-desktop");
      const target = desktop?.querySelector(`[data-window-id="${requestedType}"]`);
      const bounds = desktop?.getBoundingClientRect();
      return {
        state: entry.getAttribute("data-desktop-enhancement"),
        fallbackHidden: fallback?.hasAttribute("hidden") ?? false,
        fallbackInert: fallback?.hasAttribute("inert") ?? false,
        fallbackAriaHidden: fallback?.getAttribute("aria-hidden"),
        hostReady: host?.getAttribute("data-ready"),
        hostVisibility: host ? getComputedStyle(host).visibility : "missing",
        targetState: target?.getAttribute("data-state"),
        viewportWidth: innerWidth,
        desktopBounds: bounds ? { width: bounds.width, height: bounds.height } : null,
      };
    }, type);
    assert.equal(enhancement.state, "ready", `${type}: desktop enhancement is ready`);
    assert.equal(enhancement.fallbackHidden, true, `${type}: fallback hides only after enhancement is ready`);
    assert.equal(enhancement.fallbackInert, true, `${type}: hidden fallback is removed from interaction`);
    assert.equal(enhancement.fallbackAriaHidden, "true", `${type}: hidden fallback is removed from accessibility tree`);
    assert.equal(enhancement.hostReady, "true", `${type}: host has completed layout and target rendering`);
    assert.equal(enhancement.hostVisibility, "visible", `${type}: enhanced desktop host is visible`);
    assert.equal(enhancement.targetState, "open", `${type}: target window is committed before fallback hides`);
    assert.ok(enhancement.desktopBounds?.width >= enhancement.viewportWidth - 1, `${type}: desktop is viewport sized before fallback hides`);
  }
}

async function waitForHome({ expectIntro = false } = {}) {
  await page.waitForFunction(() => document.querySelector(".studio-desktop") && !document.querySelector("[data-desktop-enhancement]:not([data-desktop-enhancement='ready'])"), undefined, { timeout: 15_000 });
  if (expectIntro) {
    await page.waitForFunction(() => {
      const intro = document.querySelector(".cinematic-layer");
      if (!intro) return false;
      const rect = intro.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(intro).display !== "none";
    }, undefined, { timeout: 12_000 });
  } else {
    await page.waitForFunction(() => {
      const intro = document.querySelector(".cinematic-layer");
      return !intro || getComputedStyle(intro).display === "none" || intro.getBoundingClientRect().width === 0;
    }, undefined, { timeout: 12_000 });
  }
}

async function waitForIntroToFinish() {
  await page.waitForFunction(() => {
    const intro = document.querySelector(".cinematic-layer");
    return !intro || getComputedStyle(intro).display === "none" || intro.getBoundingClientRect().width === 0;
  }, undefined, { timeout: 30_000 });
  await page.waitForFunction(() => [...document.querySelectorAll('[data-window-id]')].every(node => node.dataset.state === "closed"));
}

async function openMenu(type) {
  const toggle = page.locator(".desktop-menu__toggle");
  if (await toggle.isVisible() && await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  const index = types.indexOf(type);
  assert.notEqual(index, -1, `Unknown document type ${type}`);
  // Existing menu order is Apps, Support, Privacy, Terms, Language.
  await page.locator(".desktop-menu__items > :is(button, a[data-document-link])").nth(index + 1).click();
  await waitForDesktop(type);
}

async function snapshot(type) {
  return page.evaluate(requestedType => {
    const desktop = document.querySelector(".studio-desktop");
    const target = document.querySelector(`[data-window-id="${requestedType}"]`);
    const experience = target?.querySelector(`.document-experience--${requestedType}`);
    const menu = desktop?.querySelector(".studio-desktop__menu");
    const dock = desktop?.querySelector(".studio-desktop__dock");
    const box = element => {
      if (!element) return null;
      const r = element.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    const style = element => {
      if (!element) return null;
      const computed = getComputedStyle(element);
      return {
        color: computed.color,
        backgroundColor: computed.backgroundColor,
        backgroundImage: computed.backgroundImage,
        borderRadius: computed.borderRadius,
        borderColor: computed.borderColor,
        boxShadow: computed.boxShadow,
        fontFamily: computed.fontFamily,
      };
    };
    const scope = target?.querySelector(".document-window__scope select");
    const openWindows = [...document.querySelectorAll('[data-window-id][data-state="open"]')].map(node => node.getAttribute("data-window-id"));
    const h1 = experience?.querySelector("h1")?.textContent?.trim() ?? "";
    const landingText = experience?.innerText?.replace(/\s+/g, " ").trim() ?? "";
    return {
      viewport: [innerWidth, innerHeight],
      title: document.title,
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
      openWindows,
      dockIds: [...(dock?.querySelectorAll("[data-dock-id]") ?? [])].map(node => node.getAttribute("data-dock-id")),
      menu: { bounds: box(menu), style: style(menu), labels: [...(menu?.querySelectorAll(".desktop-menu__items > :is(button, a[data-document-link])") ?? [])].map(node => node.innerText.trim()) },
      dock: { bounds: box(dock), style: style(dock) },
      wallpaper: style(desktop?.querySelector(".studio-desktop__wallpaper")),
      desktopBackground: style(desktop),
      window: {
        bounds: box(target),
        style: style(target),
        state: target?.dataset.state,
        maximized: target?.classList.contains("is-maximized") ?? false,
        view: target?.querySelector(".document-window")?.getAttribute("data-view") ?? null,
        heading: h1,
        experienceClass: experience?.className ?? null,
        selectedApp: scope?.value ?? null,
        landingText,
      },
    };
  }, type);
}

function compareVisualSignature(internal, direct, type, viewport) {
  assert.deepEqual(direct.viewport, internal.viewport, `${type}: identical viewport`);
  assert.equal(direct.title, internal.title, `${type}: title matches after internal and direct entry`);
  assert.equal(direct.canonical, `https://samestudio.kr/${type}/`, `${type}: direct canonical matches route`);
  assert.equal(internal.canonical, direct.canonical, `${type}: internal menu updates canonical route metadata`);
  assert.deepEqual(direct.openWindows, [type], `${type}: direct route opens exactly one window`);
  assert.deepEqual(internal.openWindows, [type], `${type}: internal route opens exactly one window`);
  assert.deepEqual(direct.dockIds, dockIds, `${type}: direct Dock inventory`);
  assert.deepEqual(direct.dockIds, internal.dockIds, `${type}: identical Dock inventory`);
  assert.deepEqual(direct.menu.labels, internal.menu.labels, `${type}: identical menu labels`);
  assert.equal(direct.window.state, "open", `${type}: direct window is open`);
  assert.equal(direct.window.maximized, false, `${type}: direct window starts restored`);
  assert.equal(direct.window.view, "home", `${type}: plain direct URL starts on themed landing`);
  assert.equal(direct.window.experienceClass, internal.window.experienceClass, `${type}: themed component is shared`);
  assert.equal(direct.window.heading, internal.window.heading, `${type}: heading matches`);
  assert.equal(direct.window.landingText, internal.window.landingText, `${type}: default landing content matches`);
  assert.equal(direct.window.selectedApp, internal.window.selectedApp, `${type}: default app scope matches`);
  for (const key of ["menu", "dock", "desktopBackground", "wallpaper"]) {
    assert.deepEqual(direct[key].style, internal[key].style, `${type}: ${key} CSS matches`);
    if (direct[key].bounds && internal[key].bounds) {
      for (const dimension of ["x", "y", "width", "height"]) {
        assert.ok(Math.abs(direct[key].bounds[dimension] - internal[key].bounds[dimension]) <= 1, `${type}: ${key} ${dimension} matches`);
      }
    }
  }
  assert.deepEqual(direct.window.style, internal.window.style, `${type}: window CSS matches`);
  for (const dimension of ["x", "y", "width", "height"]) {
    assert.ok(Math.abs(direct.window.bounds[dimension] - internal.window.bounds[dimension]) <= 1, `${type}: window ${dimension} matches at ${viewport.join("×")}`);
  }
}

async function screenshot(name, target = page) {
  if (!screenshots) return;
  const path = resolve(output, `${name}.png`);
  await target.screenshot({ path, animations: "disabled" });
  report.screenshots.push(path);
  return path;
}

async function assertSingleDirectWindow(type, { landing = true } = {}) {
  const open = await page.locator('[data-window-id][data-state="open"]').evaluateAll(nodes => nodes.map(node => node.getAttribute("data-window-id")));
  assert.deepEqual(open, [type], `${type}: no unrelated windows are open`);
  assert.equal(await page.locator(".cinematic-layer:visible").count(), 0, `${type}: direct access bypasses the iMac intro`);
  if (landing) assert.equal((await page.locator(`[data-window-id="${type}"] .document-window`).getAttribute("data-view")), "home", `${type}: plain route is the landing, not the forced reader`);
}

async function assertVisibleFallback(fallbackPage, type) {
  const fallback = fallbackPage.locator("[data-document-fallback]");
  await fallback.waitFor({ state: "visible", timeout: 10_000 });
  const details = await fallback.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const article = element.querySelector(".document-article");
    return {
      width: rect.width,
      height: rect.height,
      display: style.display,
      visibility: style.visibility,
      text: element.innerText,
      articleTextLength: article?.innerText?.length ?? 0,
      articleClass: article?.className ?? "",
      sectionIds: [...element.querySelectorAll(".document-article__section[id]")].map(node => node.id),
      faqItems: element.querySelectorAll(".document-article__faq-item").length,
      appLinks: element.querySelectorAll(".document-fallback__applications a[href]").length,
    };
  });
  assert.ok(details.width > 100 && details.height > 100, `${type}: fallback occupies visible page area`);
  assert.notEqual(details.display, "none", `${type}: fallback is not display:none`);
  assert.notEqual(details.visibility, "hidden", `${type}: fallback is not visibility:hidden`);
  assert.ok(details.articleTextLength > 500, `${type}: fallback contains substantive document text`);
  assert.equal(details.appLinks, 11, `${type}: fallback keeps links for all official document scopes`);
  if (type === "privacy") assert.ok(details.sectionIds.includes("information"), "Privacy fallback exposes the real policy sections");
  if (type === "terms") assert.ok(details.sectionIds.includes("using-service"), "Terms fallback exposes the real terms sections");
  if (type === "support") assert.ok(details.faqItems >= 10, "Support fallback exposes native FAQ details");
  report.fallback.push({ type, width: details.width, height: details.height, textLength: details.articleTextLength, sections: details.sectionIds.length, faqItems: details.faqItems, appLinks: details.appLinks });
}

async function exerciseNativeFallback(fallbackPage, type) {
  // Measure native anchor alignment after the request-selected fonts settle.
  await fallbackPage.evaluate(() => document.fonts.ready);
  const fallback = fallbackPage.locator("[data-document-fallback]");
  if (type === "support") {
    const firstFaq = fallback.locator(".document-article__faq-item").first();
    const summary = firstFaq.locator("summary");
    const answer = firstFaq.locator("div");
    assert.equal(await answer.isVisible(), false, "Support fallback FAQ answer begins collapsed");
    await summary.click();
    assert.equal(await firstFaq.evaluate(element => element.open), true, "Support fallback uses native disclosure state");
    assert.ok((await answer.innerText()).trim().length > 0, "opening the FAQ reveals the original answer text");
  }
  if (type === "privacy" || type === "terms") {
    const sectionId = type === "privacy" ? "rights" : "using-service";
    const toc = fallback.locator(`.document-window__contents a[href="#${sectionId}"]`);
    const section = fallback.locator(`.document-article__section#${sectionId}`);
    await toc.click();
    await fallbackPage.waitForURL(url => url.hash === `#${sectionId}`, { timeout: 5_000 });
    await fallbackPage.waitForFunction(id => {
      const container = document.querySelector("[data-document-fallback]");
      const element = container?.querySelector(`.document-article__section#${CSS.escape(id)}`);
      if (!container || !element || container.scrollTop <= 0) return false;
      const target = element.getBoundingClientRect();
      const viewport = container.getBoundingClientRect();
      return target.top >= viewport.top - 2 && target.top < viewport.bottom && target.bottom > viewport.top;
    }, sectionId, { timeout: 5_000 });
    const geometry = await section.evaluate(element => {
      const container = element.closest("[data-document-fallback]");
      const target = element.getBoundingClientRect();
      const viewport = container.getBoundingClientRect();
      return {
        targetTop: target.top,
        targetBottom: target.bottom,
        viewportTop: viewport.top,
        viewportBottom: viewport.bottom,
        scrollTop: container.scrollTop,
      };
    });
    assert.ok(geometry.scrollTop > 0, `${type}: native contents link scrolls the fallback`);
    assert.ok(geometry.targetTop >= geometry.viewportTop - 2 && geometry.targetTop < geometry.viewportBottom && geometry.targetBottom > geometry.viewportTop, `${type}: native contents link reveals the actual section`);
  }
}

async function checkAdaptiveViewports() {
  const matrix = [
    [320, 568], [390, 844], [844, 390], [720, 900], [768, 1024],
    [1024, 768], [1280, 720], [1440, 900], [3440, 1440],
  ];
  for (const [width, height] of matrix) {
    await page.setViewportSize({ width, height });
    for (const type of types) {
      const response = await page.goto(routeFor(type), { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200, `${type}: HTTP 200 at ${width}×${height}`);
      await waitForDesktop(type);
      await assertSingleDirectWindow(type);
      const geometry = await windowFor(type).evaluate(element => {
        const r = element.getBoundingClientRect();
        const controls = [...element.querySelectorAll(".studio-window__controls button")].map(node => {
          const b = node.getBoundingClientRect();
          return { x: b.x, y: b.y, right: b.right, bottom: b.bottom, width: b.width, height: b.height, visible: getComputedStyle(node).display !== "none" };
        });
        const dock = document.querySelector(".studio-desktop__dock");
        const dockRect = dock.getBoundingClientRect();
        const dockItems = [...dock.querySelectorAll("[data-dock-id]")].map(node => {
          const b = node.getBoundingClientRect();
          return { id: node.dataset.dockId, x: b.x, y: b.y, right: b.right, bottom: b.bottom, width: b.width, height: b.height };
        });
        return {
          bounds: { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
          documentOverflow: document.documentElement.scrollWidth - innerWidth,
          bodyOverflow: document.body.scrollWidth - innerWidth,
          layout: document.querySelector(".studio-desktop").dataset.desktopLayout,
          dock: { x: dockRect.x, y: dockRect.y, right: dockRect.right, bottom: dockRect.bottom, width: dockRect.width, height: dockRect.height },
          dockItems,
          controls,
        };
      });
      assert.ok(geometry.documentOverflow <= 1, `${type} ${width}×${height}: no document horizontal overflow`);
      assert.ok(geometry.bodyOverflow <= 1, `${type} ${width}×${height}: no body horizontal overflow`);
      assert.ok(geometry.bounds.x >= -1 && geometry.bounds.y >= -1 && geometry.bounds.right <= width + 1 && geometry.bounds.bottom <= height + 1, `${type} ${width}×${height}: window fits viewport`);
      assert.equal(geometry.dockItems.length, 8, `${type} ${width}×${height}: all eight Dock actions are present`);
      assert.ok(geometry.dock.x >= -1 && geometry.dock.right <= width + 1, `${type} ${width}×${height}: Dock fits viewport`);
      assert.ok(geometry.dockItems.every(item => item.width >= 1 && item.height >= 1 && item.x >= -1 && item.right <= width + 1), `${type} ${width}×${height}: every Dock item is reachable`);
      assert.equal(geometry.controls.length, 3, `${type} ${width}×${height}: all window controls exist`);
      assert.ok(geometry.controls.every(control => control.visible && control.width > 0 && control.height > 0 && control.x >= -1 && control.right <= width + 1), `${type} ${width}×${height}: all window controls remain visible`);
      if (width < 768 || height < 600 || (width < 1200 && height > width)) assert.equal(geometry.layout, "single", `${type} ${width}×${height}: compact layout`);
      report.viewportResults.push({ type, width, height, layout: geometry.layout, bounds: geometry.bounds, dock: geometry.dock, overflow: geometry.documentOverflow });
    }
  }
  check("responsive direct-entry matrix (9 CSS viewports × 3 routes)", { count: report.viewportResults.length, viewports: matrix });
}

async function checkNoJavaScriptFallback(type) {
  const fallbackContext = await browser.newContext({ javaScriptEnabled: false, locale: "ko-KR", viewport: { width: 1280, height: 800 } });
  const fallbackPage = await fallbackContext.newPage();
  try {
    const response = await fallbackPage.goto(routeFor(type), { waitUntil: "domcontentloaded" });
    assert.equal(response?.status(), 200, `${type}: no-JS route responds successfully`);
    await assertVisibleFallback(fallbackPage, type);
    await exerciseNativeFallback(fallbackPage, type);
    assert.ok(new URL(fallbackPage.url()).pathname.startsWith(`/${type}`), `${type}: no-JS URL remains direct`);
    check(`${type} full server-rendered no-JS fallback and native interaction`);
  } finally {
    await fallbackContext.close();
  }
}

async function checkModuleFailureFallback(type) {
  const brokenContext = await browser.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 800 } });
  const brokenPage = await brokenContext.newPage();
  const blocked = [];
  await brokenPage.route(url => url.origin === baseUrl.origin, async route => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    // The shared desktop is progressively imported by DocumentPage. Blocking
    // this one import preserves the fallback bootstrap so its rejection path
    // can prove it recovers from an enhancement-specific failure.
    if (request.resourceType() === "script" && /DesktopExperience/i.test(pathname)) {
      blocked.push(pathname);
      await route.abort("failed");
    } else await route.continue();
  });
  try {
    const started = Date.now();
    const response = await brokenPage.goto(routeFor(type), { waitUntil: "domcontentloaded" });
    assert.equal(response?.status(), 200, `${type}: module-failure route HTML responds successfully`);
    await brokenPage.waitForFunction(() => document.querySelector('[data-desktop-enhancement="failed"]'), undefined, { timeout: 10_000 });
    await assertVisibleFallback(brokenPage, type);
    assert.ok(blocked.length > 0, `${type}: the DesktopExperience module was blocked`);
    assert.ok(Date.now() - started < 12_000, `${type}: module failure reveals fallback in finite time`);
    assert.ok(new URL(brokenPage.url()).pathname.startsWith(`/${type}`), `${type}: failed enhancement preserves the direct URL`);
    check(`${type} blocked module reveals full SSR fallback`, { blocked: blocked.length, elapsedMs: Date.now() - started });
  } finally {
    await brokenContext.close();
  }
}

try {
  // At two matching desktop sizes, compare internal menu entry with direct entry
  // after font/layout/entry animation settlement, and keep both full screenshots.
  // Each internal route begins from a fresh root at the same viewport as its
  // direct-entry counterpart, preserving the window manager's resize contract.
  for (const viewport of [[1280, 720], [1440, 900]]) {
    await page.setViewportSize({ width: viewport[0], height: viewport[1] });
    const rootResponse = await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    assert.equal(rootResponse?.status(), 200, `root HTTP 200 at ${viewport.join("×")}`);
    await waitForHome({ expectIntro: true });
    rootTitle ||= await page.title();
    check(`fresh root displays the existing iMac intro at ${viewport.join("×")}`);
    await waitForIntroToFinish();
    const initiallyOpen = await page.locator('[data-window-id][data-state="open"]').count();
    assert.equal(initiallyOpen, 0, `root ${viewport.join("×")} desktop starts with all windows closed after the intro`);
    check(`root intro completes with all windows closed at ${viewport.join("×")}`);

    for (const type of types) {
      await openMenu(type);
      await assertSingleDirectWindow(type);
      const repeatedHistoryLength = await page.evaluate(() => history.length);
      await openMenu(type);
      assert.equal(await page.evaluate(() => history.length), repeatedHistoryLength, `${type}: repeated menu selection does not grow history`);
      const internal = await snapshot(type);
      await screenshot(`${type}-menu-${viewport[0]}x${viewport[1]}`);

      const directResponse = await page.goto(routeFor(type), { waitUntil: "domcontentloaded" });
      assert.equal(directResponse?.status(), 200, `${type}: direct route HTTP 200`);
      await waitForDesktop(type);
      await assertSingleDirectWindow(type);
      const entry = await page.evaluate(requestedType => window.__sameStudioWindowEntries.find(item => item.id === requestedType), type);
      report.entryAnimations.push({ type, viewport, entry: entry ?? null });
      assert.ok(entry?.startedAt !== undefined && entry.endedAt !== null, `${type}: direct route records window animation start and end`);
      assert.ok(entry.durationMs >= 150 && entry.durationMs <= 1_500, `${type}: normal window entrance runs for a finite duration`);
      assert.ok(entry.elapsedTimeMs >= 150 && entry.elapsedTimeMs <= 1_500, `${type}: animationend reports its actual elapsed duration`);
      const directUrl = new URL(page.url());
      assert.ok(directUrl.pathname === `/${type}` || directUrl.pathname === `/${type}/`, `${type}: direct URL remains on its requested route`);
      const direct = await snapshot(type);
      report.parityComparisons.push({ type, viewport, internal, direct, entryAnimation: entry });
      compareVisualSignature(internal, direct, type, viewport);
      await screenshot(`${type}-direct-${viewport[0]}x${viewport[1]}`);
      check(`${type} internal/direct visual parity at ${viewport.join("×")}`, { viewport, bounds: direct.window.bounds, entryAnimation: entry });

      const reloadResponse = await page.reload({ waitUntil: "domcontentloaded" });
      assert.equal(reloadResponse?.status(), 200, `${type}: direct reload HTTP 200`);
      await waitForDesktop(type);
      await assertSingleDirectWindow(type);
      assert.equal(await page.title(), direct.title, `${type}: reload preserves direct document title`);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), `https://samestudio.kr/${type}/`, `${type}: reload preserves route canonical`);
      check(`${type} reload restores the direct window without intro`);

      await windowFor(type).locator(".studio-window__controls button").nth(0).click();
      await page.waitForFunction(() => new URL(location.href).pathname === "/" || new URL(location.href).pathname === "", undefined, { timeout: 10_000 });
      await waitForHome({ expectIntro: false });
      assert.equal(await page.title(), rootTitle, `${type}: close restores root title`);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://samestudio.kr/", `${type}: close updates canonical to root`);
      assert.equal(await page.locator(".cinematic-layer:visible").count(), 0, `${type}: closing the direct window does not replay intro`);
      assert.equal(await page.locator('[data-window-id][data-state="open"]').count(), 0, `${type}: close returns to empty desktop home state`);
      check(`${type} close replaces the direct route with root without intro`);
    }
  }

  // A genuine root reload is distinct from the in-app close-to-root transition.
  const rootReload = await page.reload({ waitUntil: "domcontentloaded" });
  assert.equal(rootReload?.status(), 200, "fresh root reload HTTP 200");
  await waitForHome({ expectIntro: true });
  await waitForIntroToFinish();
  assert.equal(await page.locator('[data-window-id][data-state="open"]').count(), 0, "fresh root reload leaves all windows closed");
  check("fresh root reload replays intro after close-to-root");

  // Back/forward from internal menu navigation must remain in the shared app and
  // restore the route-owned window without an intro or a second document shell.
  for (const type of types) {
    await openMenu(type);
    const route = new URL(page.url());
    const routeTitle = await page.title();
    assert.ok(route.pathname === `/${type}` || route.pathname === `/${type}/`, `${type}: menu updates the public route`);
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => new URL(location.href).pathname === "/");
    await waitForHome({ expectIntro: false });
    assert.equal(await page.title(), rootTitle, `${type}: browser back restores root title`);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://samestudio.kr/", `${type}: browser back restores root canonical`);
    assert.equal(await page.locator(".cinematic-layer:visible").count(), 0, `${type}: back navigation does not replay intro`);
    await page.goForward({ waitUntil: "domcontentloaded" });
    await waitForDesktop(type);
    await assertSingleDirectWindow(type);
    assert.equal(await page.title(), routeTitle, `${type}: browser forward restores document title`);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), `https://samestudio.kr/${type}/`, `${type}: browser forward restores route canonical`);
    check(`${type} browser back and forward restore route/window state`);
    await windowFor(type).locator(".studio-window__controls button").nth(0).click();
    await page.waitForFunction(() => new URL(location.href).pathname === "/", undefined, { timeout: 10_000 });
    await waitForHome({ expectIntro: false });
  }

  // An unsent Contact draft and the shared desktop survive document-route
  // history traversal. This creates no mailto navigation and sends nothing.
  await page.goto(routeFor("privacy"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("privacy");
  await page.locator('[data-dock-id="contact"]').click();
  const draft = "Local route history draft; do not send";
  const contactDraft = page.locator('[data-window-id="contact"] textarea');
  const privacyTitle = await page.title();
  await contactDraft.fill(draft);
  await openMenu("support");
  const supportTitle = await page.title();
  assert.equal(await contactDraft.inputValue(), draft, "opening Support preserves Contact draft");
  await page.goBack({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => ["/privacy", "/privacy/"].includes(new URL(location.href).pathname));
  await waitForHome({ expectIntro: false });
  assert.equal(await contactDraft.inputValue(), draft, "back navigation preserves Contact draft");
  assert.equal(await page.title(), privacyTitle, "back restores Privacy title");
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://samestudio.kr/privacy/", "back restores Privacy canonical");
  await page.goForward({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => ["/support", "/support/"].includes(new URL(location.href).pathname));
  await waitForDesktop("support");
  assert.equal(await contactDraft.inputValue(), draft, "forward navigation preserves Contact draft");
  assert.equal(await page.title(), supportTitle, "forward restores Support title");
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://samestudio.kr/support/", "forward restores Support canonical");
  assert.equal(await page.locator(".cinematic-layer:visible").count(), 0, "document history traversal does not replay the intro");
  check("Contact draft and desktop state survive back/forward route history");

  // App and section URLs open the real selected reader; hostile scopes stay in
  // the existing honest missing-document state.
  const queryCases = [
    { type: "privacy", path: "/privacy/?app=runtronome#pulto", app: "runtronome", section: "pulto" },
    { type: "privacy", path: "/privacy/?app=studio#rights", app: "studio", section: "rights" },
    { type: "support", path: "/support/?app=mapary", app: "mapary", section: null },
    { type: "terms", path: "/terms/?app=mapary#payments", app: "mapary", section: "payments" },
  ];
  for (const item of queryCases) {
    const response = await page.goto(`${base}${item.path}`, { waitUntil: "domcontentloaded" });
    assert.equal(response?.status(), 200, `${item.path}: HTTP 200`);
    await waitForDesktop(item.type, { landing: false });
    await assertSingleDirectWindow(item.type, { landing: false });
    assert.equal(await page.locator(`[data-window-id="${item.type}"] .document-window`).getAttribute("data-view"), "reader", `${item.path}: explicit intent opens reader`);
    assert.equal(await page.locator(`[data-window-id="${item.type}"] .document-window__scope select`).inputValue(), item.app, `${item.path}: requested app selected`);
    if (item.section) {
      const section = page.locator(`[data-window-id="${item.type}"] .document-article__section[id$="${item.section}"]`);
      await section.waitFor({ state: "visible" });
      const inScroller = await section.evaluate(element => {
        const scroller = element.closest(".document-window__scroll");
        if (!scroller) return false;
        const target = element.getBoundingClientRect();
        const clip = scroller.getBoundingClientRect();
        return target.top >= clip.top - 2 && target.top < clip.bottom && target.bottom > clip.top;
      });
      assert.equal(inScroller, true, `${item.path}: requested section is visible inside the active document scroller`);
      assert.equal(new URL(page.url()).hash, `#${item.section}`, `${item.path}: requested section URL remains intact`);
    }
    if (item.type === "support") await page.locator('[data-window-id="support"] .document-article--support').waitFor();
    check(`explicit ${item.type} app/hash intent opens its actual reader`, { path: item.path });
  }

  const hostilePath = "/privacy/?app=%3Cscript%3Ealert%281%29%3C%2Fscript%3E";
  await page.goto(`${base}${hostilePath}`, { waitUntil: "domcontentloaded" });
  await waitForDesktop("privacy", { landing: false });
  const missingArticle = page.locator('[data-window-id="privacy"] .document-article--missing');
  await missingArticle.waitFor();
  const hostileSafety = await missingArticle.evaluate(article => ({
    alertCalls: window.__sameStudioAlertCalls.length,
    scriptNodes: article.querySelectorAll("script").length,
    inlineHandlerAttributes: [...article.querySelectorAll("*")].reduce((count, element) => count + [...element.attributes].filter(attribute => /^on/i.test(attribute.name)).length, 0),
  }));
  assert.equal(hostileSafety.alertCalls, 0, "hostile app text never executes as JavaScript");
  assert.equal(hostileSafety.scriptNodes, 0, "hostile app text does not create script markup in the missing article");
  assert.equal(hostileSafety.inlineHandlerAttributes, 0, "hostile app text does not create executable event attributes");
  check("unknown hostile app query stays missing without execution or injected markup", hostileSafety);

  // Exercise legal/support landing navigation and full readers inside the same window.
  await page.goto(routeFor("privacy"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("privacy");
  await page.locator('[data-window-id="privacy"] .document-experience__privacy-full').click();
  await page.locator('[data-window-id="privacy"] .document-article--privacy').waitFor();
  assert.ok((await page.locator('[data-window-id="privacy"] .document-article').innerText()).includes("2026.11.11"), "privacy reader preserves its real current date");
  await page.locator('[data-window-id="privacy"] .document-window__back').click();
  await page.locator('[data-window-id="privacy"] .document-experience--privacy').waitFor();
  await page.goto(routeFor("terms"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("terms");
  await page.locator('[data-window-id="terms"] .document-experience__terms-full').click();
  await page.locator('[data-window-id="terms"] .document-article--terms').waitFor();
  assert.ok((await page.locator('[data-window-id="terms"] .document-article').innerText()).includes("2026.07.28"), "terms reader preserves its real current date");
  await page.locator('[data-window-id="terms"] .document-window__back').click();
  await page.locator('[data-window-id="terms"] .document-experience--terms').waitFor();
  await page.goto(routeFor("support"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("support");
  await page.locator('[data-window-id="support"] [data-document-help]').first().click();
  await page.locator('[data-window-id="support"] .document-article--support').waitFor();
  check("privacy, terms and support full readers open inside their existing windows");

  // Five locales must change the current document in place, without creating
  // another window or causing a home intro.
  for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
    const language = page.locator(".desktop-menu__language > button");
    await language.click();
    await page.locator(`.desktop-menu__languages [role="menuitemradio"][lang="${locale}"]`).click();
    await page.waitForFunction(expected => document.documentElement.lang === expected, locale);
    await page.waitForFunction(() => document.querySelector('link[rel="canonical"]')?.getAttribute("href") === "https://samestudio.kr/support/");
    assert.ok((await page.title()).length > 0, `locale ${locale}: document title remains available`);
    assert.ok(new URL(page.url()).pathname.startsWith("/support"), `locale ${locale}: direct support route retained`);
    assert.equal(await page.locator('[data-window-id][data-state="open"]').count(), 1, `locale ${locale}: active window retained`);
    assert.equal(await page.locator(".cinematic-layer:visible").count(), 0, `locale ${locale}: no intro`);
    check(`language ${locale} changes in place`);
  }

  // Opening sibling document windows from a direct route uses the shared menu
  // and keeps the original window alive; each menu activation remains in-route.
  await page.goto(routeFor("privacy"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("privacy");
  for (const type of ["support", "terms"]) {
    await openMenu(type);
    assert.ok(new URL(page.url()).pathname.startsWith(`/${type}`), `${type}: direct menu updates to the selected document URL`);
    assert.equal(await windowFor("privacy").getAttribute("data-state"), "open", `${type}: original Privacy window remains open`);
    assert.equal(await page.locator(`[data-window-id="${type}"]`).count(), 1, `${type}: menu opens one shared window instance`);
    assert.equal(await page.locator(".cinematic-layer:visible").count(), 0, `${type}: menu action does not replay intro`);
  }
  check("sibling document menu routes open shared windows from direct access");

  // All six Dock entries work on a direct route, while the route window stays
  // available and the URL never sends the user through / first.
  await page.goto(routeFor("privacy"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("privacy");
  for (const id of dockIds) {
    await page.locator(`[data-dock-id="${id}"]`).click();
    if (id === "game") {
      await page.locator('.game-launcher [data-game-id="minesweeper"]').click();
      await page.locator('[data-window-id="minesweeper"]').waitFor({ state:"visible" });
      await page.locator('[data-window-id="minesweeper"] .studio-window__controls button').first().click();
      continue;
    }
    await page.locator(`[data-window-id="${id}"]`).waitFor({ state: "visible" });
    assert.ok(new URL(page.url()).pathname.startsWith("/privacy"), `Dock ${id}: direct document URL remains active`);
    assert.equal(await windowFor("privacy").getAttribute("data-state"), "open", `Dock ${id}: direct Privacy window remains open`);
    await page.locator(`[data-window-id="${id}"] .studio-window__controls button`).nth(0).click();
    await windowFor("privacy").waitFor({ state: "visible" });
  }
  check("all six Dock actions work from a direct document route");

  // Native window controls on a direct route: minimize/restore, maximize/restore,
  // pointer move, pointer resize and duplicate prevention.
  const privacy = windowFor("privacy");
  const controls = privacy.locator(".studio-window__controls button");
  await controls.nth(1).click();
  await page.waitForFunction(() => document.querySelector('[data-window-id="privacy"]')?.dataset.state === "minimized");
  assert.ok(new URL(page.url()).pathname.startsWith("/privacy"), "minimize retains the direct URL");
  await openMenu("privacy");
  assert.ok(new URL(page.url()).pathname.startsWith("/privacy"), "menu restore retains the direct route");
  assert.equal(await page.locator('[data-window-id="privacy"]').count(), 1, "restoration reuses the existing window");
  const beforeMax = await privacy.boundingBox();
  assert.ok(beforeMax, "restored Privacy window has measurable bounds");
  await controls.nth(2).click();
  await page.waitForFunction(() => document.querySelector('[data-window-id="privacy"]')?.classList.contains("is-maximized"));
  await controls.nth(2).click();
  await page.waitForFunction(() => !document.querySelector('[data-window-id="privacy"]')?.classList.contains("is-maximized"));
  await page.waitForFunction(({ x, y, width, height }) => {
    const r = document.querySelector('[data-window-id="privacy"]')?.getBoundingClientRect();
    return r && Math.abs(r.x - x) <= 1 && Math.abs(r.y - y) <= 1 && Math.abs(r.width - width) <= 1 && Math.abs(r.height - height) <= 1;
  }, beforeMax);
  const afterRestore = await privacy.boundingBox();
  assert.ok(beforeMax && afterRestore && Math.abs(beforeMax.width - afterRestore.width) <= 1 && Math.abs(beforeMax.height - afterRestore.height) <= 1, "maximize restore returns to the saved window bounds");

  const titlebar = privacy.locator(".studio-window__titlebar");
  const titleBox = await titlebar.boundingBox();
  const beforeMove = await privacy.boundingBox();
  if (titleBox && beforeMove) {
    await page.mouse.move(titleBox.x + titleBox.width / 2, titleBox.y + titleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(titleBox.x + titleBox.width / 2 + 36, titleBox.y + titleBox.height / 2 + 28, { steps: 8 });
    await page.mouse.up();
    await page.waitForFunction(({ x, y }) => {
      const r = document.querySelector('[data-window-id="privacy"]')?.getBoundingClientRect();
      return r && Math.abs(r.x - x) >= 20 && Math.abs(r.y - y) >= 12;
    }, { x: beforeMove.x, y: beforeMove.y });
  } else assert.fail("Privacy titlebar must be reachable for pointer move");
  const resize = privacy.locator(".studio-window__resize");
  const resizeBox = await resize.boundingBox();
  const beforeResize = await privacy.boundingBox();
  if (resizeBox && beforeResize) {
    await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(resizeBox.x + resizeBox.width / 2 - 100, resizeBox.y + resizeBox.height / 2 - 60, { steps: 8 });
    await page.mouse.up();
    await page.waitForFunction(({ width, height }) => {
      const r = document.querySelector('[data-window-id="privacy"]')?.getBoundingClientRect();
      return r && r.width <= width - 60 && r.height <= height - 30;
    }, { width: beforeResize.width, height: beforeResize.height });
  } else assert.fail("Privacy resize handle must be reachable at desktop size");
  check("direct window minimize, restore, maximize, move and resize");

  await checkAdaptiveViewports();

  // Reduced motion uses the same direct routing and immediately usable window.
  const reducedContext = await browser.newContext({ locale: "ko-KR", viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const reducedPage = await reducedContext.newPage();
  try {
    await reducedPage.goto(routeFor("privacy"), { waitUntil: "domcontentloaded" });
    await reducedPage.waitForFunction(() => document.querySelector('[data-desktop-enhancement="ready"]') && document.querySelector('[data-window-id="privacy"]')?.dataset.state === "open", undefined, { timeout: 30_000 });
    const motion = await reducedPage.evaluate(() => {
      const window = document.querySelector('[data-window-id="privacy"]');
      const menu = document.querySelector(".studio-desktop__menu");
      const dock = document.querySelector(".studio-desktop__dock");
      const duration = element => getComputedStyle(element).animationDuration.split(",").map(value => parseFloat(value) * (value.includes("ms") ? 1 : 1000));
      return { media: matchMedia("(prefers-reduced-motion: reduce)").matches, window: duration(window), menu: duration(menu), dock: duration(dock) };
    });
    assert.equal(motion.media, true);
    for (const [name, durations] of Object.entries(motion).filter(([name]) => name !== "media")) {
      assert.ok(durations.every(duration => duration <= 1), `${name}: reduced motion disables long entry animation`);
    }
    check("reduced motion direct entry", motion);
  } finally {
    await reducedContext.close();
  }

  await checkNoJavaScriptFallback("privacy");
  await checkNoJavaScriptFallback("support");
  await checkNoJavaScriptFallback("terms");
  await checkModuleFailureFallback("privacy");
  await checkModuleFailureFallback("support");
  await checkModuleFailureFallback("terms");

  // Existing public aliases remain redirects that carry app query parameters.
  for (const type of types) {
    const response = await context.request.get(`${base}/${type}.html?app=mapary`, { maxRedirects: 0 });
    assert.equal(response.status(), 301, `${type}.html legacy alias remains a 301`);
    assert.ok(response.headers().location?.includes("app=mapary"), `${type}.html alias retains app context`);
  }
  check("existing .html document aliases preserve app query");

  assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
  report.status = "PASS";
} catch (error) {
  report.status = "FAIL";
  report.failure = error.stack;
  await screenshot("failure").catch(() => {});
  process.exitCode = 1;
} finally {
  await writeFile(resolve(output, "result.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    status: report.status,
    engine: report.engine,
    version: report.version,
    checks: report.checks.length,
    viewports: report.viewportResults.length,
    parityComparisons: report.parityComparisons.length,
    screenshots: report.screenshots.length,
    fallbackCases: report.fallback.length,
    errors: report.errors.length,
    failure: report.failure,
    output,
  }));
  await context.close();
  await browser.close();
}
