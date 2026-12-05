import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

// Exercises an installed browser against a local build or the approved live site. This runner
// never installs packages, downloads browsers, or changes application source.
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
};
const base = option("--url", "http://127.0.0.1:3002").replace(/\/$/, "");
const baseUrl = new URL(base);
const live = args.includes("--live");
assert.ok(live ? base === "https://samestudio.kr" : ["localhost", "127.0.0.1", "[::1]"].includes(baseUrl.hostname),
  "Use a local preview URL or explicitly select --live --url https://samestudio.kr/");
const motion = option("--motion", "no-preference");
assert.ok(["system", "no-preference"].includes(motion), "Use --motion system or --motion no-preference");
const engine = option("--engine", "webkit");
assert.ok(["webkit", "msedge", "chrome", "chromium"].includes(engine), `Unsupported browser engine: ${engine}`);
const output = resolve(option("--output", `outputs/native-window-qa/${engine}`));
const screenshots = !args.includes("--no-screenshots");
const captureVideo = !args.includes("--no-video");
const modulePath = option("--module");
const bundledBrowsers = resolve("outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(bundledBrowsers)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = bundledBrowsers;
}

async function loadPlaywright() {
  if (modulePath) return import(pathToFileURL(resolve(modulePath)).href);
  try { return await import("playwright"); }
  catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
  }
}

const report = {
  status: "RUNNING",
  startedAt: new Date().toISOString(),
  engine,
  platform: process.platform,
  motionProfile: motion,
  systemBaseline: null,
  target: `${baseUrl.origin}/`,
  checks: [],
  failures: [],
  errors: [],
  warnings: [],
  requestFailures: [],
  navigationAborts: [],
  browserFaviconAborts: [],
  routeDataAborts: [],
  assetProbes: [],
  navigationIntents: [],
  motions: [],
  geometry: [],
  appearance: [],
  viewports: [],
  screenshots: [],
  videos: [],
  output: relative(process.cwd(), output).split(sep).join("/"),
};

const windowIds = ["mapary", "pulto", "zestoc", "apps", "about", "contact", "support", "privacy", "terms"];
const dockIds = windowIds.slice(0, 6);
const openRoute = type => `${base}/${type}/`;
const metricFontSizes = ["small", "medium", "large", "extra-large"];
const metricFontScales = { small: 0.92, medium: 1, large: 1.12, "extra-large": 1.3 };
const localeCodes = ["ko", "en", "ja", "zh-CN", "zh-TW"];
const localeAppearanceLabels = {
  ko: { font: "글씨 크기", theme: "화면 모드" },
  en: { font: "Text Size", theme: "Appearance" },
  ja: { font: "文字サイズ", theme: "外観" },
  "zh-CN": { font: "文字大小", theme: "外观" },
  "zh-TW": { font: "文字大小", theme: "外觀" },
};
const labelByLocale = {
  ko: { apps: "앱", support: "고객지원", privacy: "개인정보", terms: "이용약관" },
  en: { apps: "Apps", support: "Support", privacy: "Privacy", terms: "Terms" },
  ja: { apps: "アプリ", support: "サポート", privacy: "プライバシー", terms: "利用規約" },
  "zh-CN": { apps: "应用", support: "帮助与支持", privacy: "隐私政策", terms: "服务条款" },
  "zh-TW": { apps: "應用程式", support: "支援", privacy: "隱私權政策", terms: "服務條款" },
};
const responsiveViewports = [
  [320, 568], [390, 844], [430, 932], [844, 390], [360, 840], [720, 900],
  [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [3440, 1440],
];

function addCheck(name, passed, details = {}) {
  const check = { name, passed: Boolean(passed), ...details };
  report.checks.push(check);
  if (!check.passed) report.failures.push(check);
  assert.ok(check.passed, `${name}: ${JSON.stringify(details)}`);
}

function safeMessage(value) {
  return String(value).replace(/https?:\/\/[^\s)]+/g, text => {
    try { const url = new URL(text); return `${url.origin}${url.pathname}`; }
    catch { return "[unavailable URL]"; }
  });
}

function primaryMotionMetrics(record) {
  const times = record?.frameTimes ?? [];
  const deltas = times.slice(1).map((time, index) => time - times[index]).filter(value => value > 0 && value < 1000);
  const sorted = [...deltas].sort((a, b) => a - b);
  const percentile = ratio => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))] : null;
  return {
    animationId: record?.animationId ?? null,
    animationName: record?.animationName ?? null,
    durationMs: record?.durationMs ?? null,
    observedElapsedMs: record?.createdAt != null && record?.finishedAt != null ? record.finishedAt - record.createdAt : null,
    outcome: record?.outcome ?? null,
    frameSamples: times.length,
    medianFrameMs: percentile(0.5),
    p95FrameMs: percentile(0.95),
  };
}

const browserTypes = await loadPlaywright();
const browser = await (engine === "webkit"
  ? browserTypes.webkit.launch()
  : browserTypes.chromium.launch({ channel: engine === "chromium" ? undefined : engine }));
report.browserVersion = browser.version();

await mkdir(resolve(output, "screenshots"), { recursive: true });
await mkdir(resolve(output, "videos"), { recursive: true });
let context;
let page;
let videoPath;
try {
  context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    viewport: { width: 1440, height: 900 },
    // null tells Playwright to leave the platform media preference in effect.
    reducedMotion: motion === "system" ? null : "no-preference",
    recordVideo: captureVideo ? { dir: resolve(output, "videos"), size: { width: 1440, height: 900 } } : undefined,
  });
  context.setDefaultTimeout(12_000);
  const touchIconResponse = await context.request.get(`${base}/assets/favicon/orbit-v1/apple-touch-icon.png`, { timeout: 10_000 });
  const touchIconBytes = await touchIconResponse.body();
  const touchIconProbe = {
    pathname: "/assets/favicon/orbit-v1/apple-touch-icon.png",
    status: touchIconResponse.status(),
    contentType: touchIconResponse.headers()["content-type"] ?? null,
    bytes: touchIconBytes.byteLength,
  };
  report.assetProbes.push(touchIconProbe);
  assert.equal(touchIconProbe.status, 200, "the Apple touch icon resolves successfully over HTTP");
  assert.ok(touchIconProbe.contentType?.startsWith("image/") && touchIconProbe.bytes > 0, "the Apple touch icon response contains image bytes");
  await context.addInitScript(() => {
    const qa = {
      sources: [],
      motions: [],
      states: [],
      transitions: [],
      environmentEvents: [],
      currentSource: null,
      sourceSequence: 0,
      motionSequence: 0,
      sampling: false,
      snapshot() {
        return {
          sources: this.sources.map(source => source),
          motions: this.motions.map(({ animation, target, ...motion }) => ({
            ...motion,
            animationId: animation?.id || motion.animationId,
            animationName: animation?.id || motion.animationName,
            motionState: target?.dataset.windowMotion ?? motion.motionState,
            targetMotionId: target?.dataset.windowMotionId ?? target?.dataset.motionId ?? null,
            cancelledBox: motion.cancelledBox ?? null,
            cancelledAt: motion.cancelledAt ?? null,
          })),
          states: [...this.states],
          transitions: [...this.transitions],
          environmentEvents: [...this.environmentEvents],
        };
      },
    };
    Object.defineProperty(window, "__sameStudioNativeWindowQA", { value: qa });
    const recordEnvironmentEvent = (type, details = {}) => qa.environmentEvents.push({
      type,
      at: performance.now(),
      visibility: document.visibilityState,
      focused: document.hasFocus(),
      viewport: { width: innerWidth, height: innerHeight },
      fontStatus: document.fonts?.status ?? null,
      ...details,
    });
    for (const type of ["focus", "blur", "resize"]) {
      window.addEventListener(type, () => recordEnvironmentEvent(type), true);
    }
    for (const type of ["focusin", "focusout", "visibilitychange"]) {
      document.addEventListener(type, () => recordEnvironmentEvent(type), true);
    }
    for (const type of ["loading", "loadingdone", "loadingerror"]) {
      document.fonts?.addEventListener(type, event => recordEnvironmentEvent(`fonts:${type}`, {
        faces: [...(event.fontfaces ?? [])].map(face => ({ family: face.family, weight: face.weight, status: face.status })),
      }));
    }
    const box = element => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const minimizeTarget = id => {
      const icon = document.querySelector(`[data-dock-id="${id}"] .studio-desktop__dock-icon`);
      if (icon) return { name: id, bounds: box(icon) };
      const toggle = document.querySelector(".desktop-menu__toggle");
      if (toggle?.getBoundingClientRect().width) return { name: "menu-toggle", bounds: box(toggle) };
      const index = { support: 2, privacy: 3, terms: 4 }[id];
      return { name: id, bounds: box(document.querySelector(`.desktop-menu__items > :is(button, a[data-document-link]):nth-child(${index})`)) };
    };
    document.addEventListener("pointerdown", event => {
      qa.currentSource = null;
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const dockButton = target.closest("[data-dock-id]");
      const menuButton = target.closest(".desktop-menu__items > :is(button, a[data-document-link])");
      const node = dockButton ?? menuButton;
      if (!node) return;
      const source = {
        sequence: ++qa.sourceSequence,
        kind: dockButton ? "dock" : "menu",
        id: dockButton?.dataset.dockId ?? null,
        label: (node.innerText ?? node.textContent ?? "").trim().replace(/\s+/g, " "),
        buttonRect: box(node),
        iconRect: dockButton ? box(dockButton.querySelector(".studio-desktop__dock-icon")) : null,
        pointer: { x: event.clientX, y: event.clientY, pointerType: event.pointerType },
        capturedAt: performance.now(),
        captureEvent: "pointerdown",
      };
      qa.sources.push(source);
      qa.currentSource = source;
    }, true);
    document.addEventListener("click", event => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const dockButton = target.closest("[data-dock-id]");
      const menuButton = target.closest(".desktop-menu__items > :is(button, a[data-document-link])");
      const node = dockButton ?? menuButton;
      if (!node) return;
      const kind = dockButton ? "dock" : "menu";
      const id = dockButton?.dataset.dockId ?? null;
      let source = qa.currentSource;
      if (!source || source.kind !== kind || source.id !== id) {
        source = {
          sequence: ++qa.sourceSequence,
          kind,
          id,
          label: (node.innerText ?? node.textContent ?? "").trim().replace(/\s+/g, " "),
          pointerdown: null,
        };
        qa.sources.push(source);
      } else {
        source.pointerdown = {
          buttonRect: source.buttonRect,
          iconRect: source.iconRect,
          pointer: source.pointer,
          capturedAt: source.capturedAt,
        };
      }
      source.label = (node.innerText ?? node.textContent ?? "").trim().replace(/\s+/g, " ");
      source.buttonRect = box(node);
      source.iconRect = dockButton ? box(dockButton.querySelector(".studio-desktop__dock-icon")) : null;
      source.pointer = { x: event.clientX, y: event.clientY, pointerType: source.pointerdown?.pointer?.pointerType ?? "mouse" };
      source.clickCapturedAt = performance.now();
      source.captureEvent = "click";
      qa.currentSource = source;
    }, true);
    const observer = new MutationObserver(records => {
      for (const record of records) {
        const node = record.target instanceof Element ? record.target : null;
        if (!node?.matches("[data-window-id]")) continue;
        qa.states.push({
          id: node.dataset.windowId,
          state: node.dataset.state ?? null,
          motion: node.dataset.windowMotion ?? null,
          animationId: node.dataset.windowMotionId ?? node.dataset.motionId ?? null,
          at: performance.now(),
        });
      }
    });
    observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-window-id", "data-state", "data-window-motion", "data-window-motion-id", "data-motion-id"] });
    const originalAnimate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, timing) {
      const animation = originalAnimate.call(this, keyframes, timing);
      const target = this.matches?.("[data-window-id]") ? this : this.closest?.("[data-window-id]");
      if (!target) return animation;
      const frames = Array.isArray(keyframes) ? keyframes.map(frame => ({ ...frame })) : keyframes;
      const computedTiming = animation.effect?.getTiming?.() ?? {};
      const isGenie = target === this && target.dataset.windowMotion === "minimizing";
      const record = {
        sequence: ++qa.motionSequence,
        windowId: target.dataset.windowId,
        motionState: target.dataset.windowMotion ?? null,
        animationId: animation.id || null,
        animationName: animation.id || null,
        keyframes: frames,
        timing: { ...computedTiming },
        durationMs: typeof computedTiming.duration === "number" ? computedTiming.duration : null,
        createdAt: performance.now(),
        targetRect: box(target),
        firstFrameBox: null,
        firstFrameTransform: null,
        firstFrameAt: null,
        source: qa.currentSource,
        sourceSelector: target.dataset.windowMotionSource ?? target.dataset.motionSource ?? null,
        destinationSelector: target.dataset.windowMotionDestination ?? target.dataset.motionDestination ?? null,
        frameTimes: [],
        motionFrames: target === this ? [] : null,
        outcome: null,
        cancelledBox: null,
        cancelledAt: null,
        genie: isGenie ? { destinationStart: minimizeTarget(target.dataset.windowId), destinationEnd: null, samples: [] } : null,
        animation,
        target,
      };
      // Freeze one animation at its real first keyframe for a single style
      // flush, record the computed outer-frame geometry, then resume it. This
      // catches a CSS cascade overriding the WAAPI transform on compact layouts.
      try {
        animation.pause();
        animation.currentTime = 0;
        record.firstFrameTransform = getComputedStyle(target).transform;
        record.firstFrameBox = box(target);
        record.firstFrameAt = performance.now();
        record.motionFrames?.push({ checkpoint: 0, capture: "keyframe", currentTime: 0, bounds: record.firstFrameBox,
          transform: record.firstFrameTransform, opacity: +getComputedStyle(target).opacity });
        animation.play();
      } catch { /* The keyframe list remains available if this browser disallows sampling. */ }
      const originalCancel = animation.cancel.bind(animation);
      animation.cancel = (...cancelArgs) => {
        record.cancelledBox = box(target);
        if (record.motionFrames) {
          const style = getComputedStyle(target);
          record.motionFrames.push({ checkpoint: animation.playState === "finished" ? 1 : null, capture: "terminal",
            currentTime: animation.currentTime, bounds: record.cancelledBox,
            transform: style.transform, opacity: +style.opacity, clipPath: style.clipPath });
        }
        if (record.genie) {
          record.genie.destinationEnd = minimizeTarget(target.dataset.windowId);
          const style = getComputedStyle(target);
          record.genie.cancelledPose = { clipPath: style.clipPath, opacity: +style.opacity };
        }
        record.cancelledAt = performance.now();
        record.cancelStack = new Error().stack?.split("\n").slice(0, 8) ?? [];
        return originalCancel(...cancelArgs);
      };
      qa.motions.push(record);
      animation.finished.then(() => {
        record.outcome = "finished";
        record.finishedAt = performance.now();
      }, error => {
        record.outcome = error?.name === "AbortError" ? "cancelled" : "rejected";
        record.finishedAt = performance.now();
      });
      if (!qa.sampling) {
        qa.sampling = true;
        const sample = time => {
          const active = qa.motions.filter(item => item.outcome === null);
          for (const item of active) {
            item.frameTimes.push(time);
            const progress = item.animation.currentTime / item.durationMs;
            const checkpoint = [.25, .5, .75][(item.motionFrames?.length ?? 0) - 1];
            if (item.motionFrames && progress >= checkpoint) {
              const style = getComputedStyle(item.target);
              item.motionFrames.push({ checkpoint, capture: "render-frame", currentTime: item.animation.currentTime, bounds: box(item.target),
                transform: style.transform, opacity: +style.opacity, clipPath: style.clipPath });
            }
            if (!item.genie || !(progress >= [.16, .43, .76][item.genie.samples.length])) continue;
            const style = getComputedStyle(item.target);
            item.genie.samples.push({ progress, clipPath: style.clipPath, opacity: +style.opacity,
              bounds: box(item.target), state: item.target.dataset.state, hidden: item.target.hidden,
              inert: item.target.inert, focusInside: item.target.contains(document.activeElement) });
          }
          if (active.length) requestAnimationFrame(sample);
          else qa.sampling = false;
        };
        requestAnimationFrame(sample);
      }
      return animation;
    };
    document.addEventListener("animationstart", event => {
      const target = event.target instanceof Element ? event.target.closest("[data-window-id]") : null;
      if (target) qa.states.push({ id: target.dataset.windowId, state: target.dataset.state ?? null, motion: event.animationName, at: performance.now() });
    }, true);
    for (const type of ["transitionrun", "transitionend", "transitioncancel"]) {
      document.addEventListener(type, event => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target || !target.matches(".studio-desktop__wallpaper, .studio-desktop__menu, .studio-window, .document-window, .document-experience")) return;
        qa.transitions.push({ type, target: target.className, property: event.propertyName, pseudo: event.pseudoElement ?? "", elapsedTimeMs: event.elapsedTime * 1000, at: performance.now() });
      }, true);
    }
  });

  page = await context.newPage();
  page.setDefaultNavigationTimeout(30_000);
  page.on("pageerror", error => report.errors.push(safeMessage(error.message)));
  page.on("console", message => {
    if (message.type() === "error") report.errors.push(safeMessage(message.text()));
    else if (message.type() === "warning") report.warnings.push(safeMessage(message.text()));
  });
  page.on("response", response => {
    const url = new URL(response.url());
    if (url.origin !== baseUrl.origin) return;
    if (response.status() >= 400) report.errors.push(`${response.status()} ${url.pathname}`);
    if (expectedRouteRsc.has(url.pathname)) expectedRouteRsc.delete(url.pathname);
  });
  const pendingRequests = new Set();
  const expectedAborts = new WeakMap();
  const requestStartedAt = new WeakMap();
  // A user-triggered route change can legitimately abort the prior route's
  // outstanding requests. Associate only outstanding requests at that intent,
  // plus a matching Next route-data request, and still require ERR_ABORTED.
  const expectedRouteRsc = new Map();
  let navigationSequence = 0;
  function markNavigationIntent(destination, source) {
    const target = new URL(destination, baseUrl);
    const intent = { sequence: ++navigationSequence, target: target.pathname, source, at: Date.now() };
    report.navigationIntents.push(intent);
    for (const request of pendingRequests) {
      if (new URL(request.url()).origin === baseUrl.origin) expectedAborts.set(request, intent);
    }
    const rscPath = target.pathname === "/" ? "/.rsc" : `${target.pathname.replace(/\/$/, "")}.rsc`;
    expectedRouteRsc.set(rscPath, intent);
    return intent;
  }
  page.on("request", request => {
    pendingRequests.add(request);
    requestStartedAt.set(request, Date.now());
    const url = new URL(request.url());
    const intent = request.resourceType() === "fetch" ? expectedRouteRsc.get(url.pathname) : null;
    if (intent && url.origin === baseUrl.origin && Date.now() - intent.at <= 15_000) expectedAborts.set(request, intent);
  });
  const removePendingRequest = request => pendingRequests.delete(request);
  page.on("requestfinished", removePendingRequest);
  page.on("requestfailed", request => {
    removePendingRequest(request);
    const url = new URL(request.url());
    if (url.origin !== baseUrl.origin) return;
    const failureText = request.failure()?.errorText ?? "unknown request failure";
    const failedAt = Date.now();
    const startedAt = requestStartedAt.get(request) ?? null;
    const explicitNavigation = report.navigationIntents
      .filter(item => startedAt != null && startedAt >= item.at && startedAt - item.at <= 1_500 && failedAt - item.at <= 2_500 && item.source.startsWith("direct:"))
      .at(-1) ?? null;
    const matchedIntent = expectedAborts.get(request) ?? null;
    const routeDataPaths = new Set(["/.rsc", "/support.rsc", "/privacy.rsc", "/terms.rsc", "/delete-account.rsc"]);
    const isAbortedRouteData = failureText === "net::ERR_ABORTED"
      && request.method() === "GET"
      && request.resourceType() === "fetch"
      && routeDataPaths.has(url.pathname)
      && explicitNavigation !== null;
    // Chromium can independently fetch the OS touch icon around a full
    // document navigation. Keep this exception pinned to that exact asset,
    // browser resource type, abort code and a recently marked direct load.
    const isAbortedBrowserTouchIcon = failureText === "net::ERR_ABORTED"
      && request.method() === "GET"
      && request.resourceType() === "other"
      && url.pathname === "/assets/favicon/orbit-v1/apple-touch-icon.png"
      && explicitNavigation !== null;
    const intent = isAbortedRouteData || isAbortedBrowserTouchIcon
      ? explicitNavigation
      : matchedIntent;
    const abortClassification = isAbortedRouteData
      ? "route-data-request-aborted-after-direct-navigation"
      : isAbortedBrowserTouchIcon
        ? "browser-apple-touch-icon-aborted-after-direct-navigation"
        : matchedIntent ? "request-pending-at-explicit-navigation" : null;
    const detail = {
      at: new Date().toISOString(),
      pathname: url.pathname,
      method: request.method(),
      resourceType: request.resourceType(),
      failureText,
      navigationRequest: request.isNavigationRequest(),
      requestStartedAt: startedAt == null ? null : new Date(startedAt).toISOString(),
      requestDurationMs: startedAt == null ? null : failedAt - startedAt,
      expectedNavigation: intent,
      supersededNavigation: isAbortedRouteData && matchedIntent?.sequence !== explicitNavigation.sequence ? matchedIntent : null,
      abortClassification,
    };
    report.requestFailures.push(detail);
    if (failureText === "net::ERR_ABORTED" && intent) {
      report.navigationAborts.push(detail);
      if (isAbortedRouteData) report.routeDataAborts.push(detail);
      if (isAbortedBrowserTouchIcon) report.browserFaviconAborts.push(detail);
      return;
    }
    report.errors.push(`request failed ${detail.method} ${detail.pathname} (${detail.resourceType}; ${detail.failureText})`);
  });

  const win = id => page.locator(`[data-window-id="${id}"]`);
  const dock = id => page.locator(`[data-dock-id="${id}"]`);
  const setting = id => page.locator(`.desktop-menu__setting--${id}`);
  const settingTrigger = id => setting(id).locator(":scope > button");
  const settingPanel = id => setting(id).locator('[role="menu"]');
  const dockIcon = id => dock(id).locator(".studio-desktop__dock-icon");
  const control = (id, index) => win(id).locator(`.studio-window__controls button:nth-of-type(${index})`);
  const takeScreenshot = async name => {
    if (!screenshots) return;
    const path = resolve(output, "screenshots", name);
    await page.screenshot({ path });
    report.screenshots.push(relative(process.cwd(), path).split(sep).join("/"));
  };
  const checkWindowCount = async () => {
    const count = await page.locator("[data-window-id]").count();
    assert.equal(count, windowIds.length + 4, "the desktop keeps one registered window for every legacy app and four playable apps");
  };

  async function waitForDesktop(type = null) {
    await page.waitForFunction(expected => {
      const desktop = document.querySelector(".studio-desktop");
      const host = document.querySelector("[data-desktop-enhancement]");
      const target = expected ? document.querySelector(`[data-window-id="${expected}"]`) : null;
      const ready = !host || host.getAttribute("data-desktop-enhancement") === "ready";
      return desktop && ready && (!expected || target?.dataset.state === "open");
    }, type, { timeout: 30_000 });
    await page.evaluate(() => document.fonts?.ready ?? Promise.resolve());
  }

  async function waitMotionIdle(id, state = "open") {
    await page.waitForFunction(({ id: expectedId, expectedState }) => {
      const element = document.querySelector(`[data-window-id="${expectedId}"]`);
      return element?.dataset.state === expectedState && element.dataset.windowMotion === "idle";
    }, { id, expectedState: state }, { timeout: 15_000 });
  }

  async function waitMotionPhase(id, phase) {
    await page.locator(`[data-window-id="${id}"][data-window-motion="${phase}"]`).waitFor();
  }

  async function waitForRootClosed() {
    await page.waitForFunction(() => location.pathname === "/"
      && [...document.querySelectorAll("[data-window-id]")].every(element => element.dataset.state === "closed")
      && !document.querySelector(".cinematic-layer")
      && !document.documentElement.hasAttribute("data-cinematic-intro"), undefined, { timeout: 15_000 });
  }

  async function menuButtonFor(id) {
    const locale = await page.locator("html").getAttribute("lang") || "ko";
    const index = ({ apps: 0, support: 1, privacy: 2, terms: 3 })[id];
    const menu = page.locator(".desktop-menu__items");
    if (index === undefined) throw new Error(`${id} has no menu launcher`);
    if (!(await menu.isVisible())) {
      await page.locator(".desktop-menu__toggle").click();
      await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "true");
    }
    const candidate = menu.locator(":scope > :is(button, a[data-document-link])").nth(index);
    const expected = labelByLocale[locale]?.[id];
    if (expected) assert.equal((await candidate.innerText()).trim(), expected, `${locale} ${id} menu order/label`);
    return candidate;
  }

  async function readQa() {
    return page.evaluate(() => window.__sameStudioNativeWindowQA.snapshot());
  }

  async function readBounds(id) {
    return win(id).evaluate(element => {
      const rect = element.getBoundingClientRect();
      const workspace = element.parentElement.getBoundingClientRect();
      return { x: rect.x, y: rect.y, left: rect.left, top: rect.top, width: rect.width, height: rect.height,
        right: rect.right, bottom: rect.bottom, workspace: { x: workspace.x, y: workspace.y, width: workspace.width, height: workspace.height } };
    });
  }

  async function latestMotion(id, sequenceFloor = 0) {
    return page.evaluate(({ expectedId, floor }) => {
      const qa = window.__sameStudioNativeWindowQA;
      const prefix = `native-window:${expectedId}:`;
      const record = [...qa.motions].reverse().find(item => item.windowId === expectedId && item.sequence > floor && (item.animation?.id || item.animationId)?.startsWith(prefix));
      if (!record) return null;
      return {
        sequence: record.sequence,
        windowId: record.windowId,
        motionState: record.motionState,
        animationId: record.animation?.id || record.animationId,
        keyframes: record.keyframes,
        timing: record.timing,
        durationMs: record.durationMs,
        createdAt: record.createdAt,
        finishedAt: record.finishedAt ?? null,
        outcome: record.outcome,
        cancelledBox: record.cancelledBox ?? null,
        cancelledAt: record.cancelledAt ?? null,
        targetRect: record.targetRect,
        firstFrameBox: record.firstFrameBox,
        firstFrameTransform: record.firstFrameTransform,
        firstFrameAt: record.firstFrameAt,
        source: record.source,
        sourceSelector: record.sourceSelector,
        destinationSelector: record.destinationSelector,
        genie: record.genie,
        motionFrames: record.motionFrames,
        frameTimes: [...record.frameTimes],
      };
    }, { expectedId: id, floor: sequenceFloor });
  }

  async function motionCount(id) {
    return page.evaluate(expectedId => window.__sameStudioNativeWindowQA.motions.filter(item => item.windowId === expectedId && (item.animation?.id || item.animationId)?.startsWith(`native-window:${expectedId}:`)).at(-1)?.sequence ?? 0, id);
  }

  async function waitMotionOutcome(id, floor) {
    await page.waitForFunction(({ id: expectedId, after }) => window.__sameStudioNativeWindowQA.motions.some(item =>
      item.windowId === expectedId && item.sequence > after && (item.animation?.id || item.animationId)?.startsWith(`native-window:${expectedId}:`) && item.outcome !== null), { id, after: floor }, { timeout: 5_000 });
    return latestMotion(id, floor);
  }

  async function openFromDock(id, { magnify = true } = {}) {
    const previousState = await win(id).getAttribute("data-state");
    const phase = previousState === "minimized" ? "restoring" : "opening";
    const floor = await motionCount(id);
    const icon = dockIcon(id);
    if (magnify && await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)) {
      const box = await icon.boundingBox();
      assert.ok(box, `${id}: actual Dock icon is visible before hover`);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction(expected => {
        const element = document.querySelector(`[data-dock-id="${expected}"] .studio-desktop__dock-icon`);
        return element && Number.parseFloat(getComputedStyle(element).getPropertyValue("--dock-scale")) > 1.15;
      }, id, { timeout: 4_000 });
    }
    const source = await icon.boundingBox();
    assert.ok(source, `${id}: scaled Dock icon has a visible geometry`);
    await page.mouse.click(source.x + source.width / 2, source.y + source.height / 2);
    await page.waitForFunction(expected => document.querySelector(`[data-window-id="${expected}"]`)?.dataset.state === "open", id);
    await waitMotionIdle(id);
    const motion = await waitMotionOutcome(id, floor);
    assert.ok(motion, `${id}: clicking its Dock item runs a real Web Animations API window effect`);
    return { floor, motion, source, phase };
  }

  async function openFromMenu(id) {
    const previousState = await win(id).getAttribute("data-state");
    const phase = previousState === "minimized" ? "restoring" : "opening";
    const floor = await motionCount(id);
    const source = await menuButtonFor(id);
    const sourceLabel = (await source.innerText()).trim();
    if (["support", "privacy", "terms"].includes(id)) markNavigationIntent(openRoute(id), `menu:${id}`);
    await source.click();
    await page.waitForFunction(expected => document.querySelector(`[data-window-id="${expected}"]`)?.dataset.state === "open", id);
    await waitMotionIdle(id);
    const motion = await waitMotionOutcome(id, floor);
    assert.ok(motion, `${id}: clicking its menu item runs a real Web Animations API window effect`);
    return { floor, motion, sourceLabel, phase };
  }

  async function sourceEvidence(id, motion, expectedKind, expectedPhase, expectedLabel = null, { firstFrameExpected = null, geometryTolerance = 1.5 } = {}) {
    const sampled = primaryMotionMetrics(motion);
    if (motion && !report.motions.some(item => item.sequence === motion.sequence)) {
      report.motions.push({ id, operation: expectedPhase, expectedOrigin: expectedKind, ...motion, metrics: sampled });
    }
    const source = motion.source;
    assert.ok(source, `${id}: motion records the actual UI source`);
    assert.equal(source.captureEvent, "click", `${id}: motion source geometry matches the actual click capture`);
    assert.equal(source.kind, expectedKind, `${id}: launch uses the expected origin type`);
    if (expectedKind === "dock") {
      assert.equal(source.id, id, `${id}: launch starts from its own Dock icon`);
      assert.ok(source.iconRect?.width > 0 && source.iconRect?.height > 0, `${id}: motion captures its actual icon rect`);
      assert.ok(source.pointer.x >= source.iconRect.left - 1 && source.pointer.x <= source.iconRect.right + 1
        && source.pointer.y >= source.iconRect.top - 1 && source.pointer.y <= source.iconRect.bottom + 1,
      `${id}: pointerdown is inside the visually magnified icon rect`);
    } else {
      const currentLocale = await page.locator("html").getAttribute("lang") || "ko";
      assert.equal(source.label, expectedLabel ?? labelByLocale[currentLocale]?.[id], `${id}: menu launch records the clicked menu as its origin`);
      assert.ok(source.buttonRect?.width > 0 && source.buttonRect?.height > 0, `${id}: menu source has a real viewport rect`);
    }
    const expectedAnimationId = `native-window:${id}:${expectedPhase}`;
    assert.equal(motion.animationId, expectedAnimationId, `${id}: native source animation exposes its stable phase id`);
    assert.equal(motion.outcome, "finished", `${id}: normal-speed ${expectedPhase} reaches the real Animation.finished signal`);
    assert.equal(motion.sourceSelector, expectedKind, `${id}: window tags its active source type during the animation`);
    assert.ok(motion.firstFrameBox && motion.firstFrameBox.width > 0 && motion.firstFrameBox.height > 0, `${id}: actual computed first-frame geometry was sampled`);
    const sourceRect = expectedKind === "dock" ? source.iconRect : source.buttonRect;
    const expectedRect = firstFrameExpected ?? sourceRect;
    for (const key of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(motion.firstFrameBox[key] - expectedRect[key]) <= geometryTolerance,
        `${id}: computed WAAPI first frame begins at its ${firstFrameExpected ? "interrupted visual position" : `actual ${expectedKind} source`} (${key}: ${motion.firstFrameBox[key]} vs ${expectedRect[key]})`);
    }
    assert.ok(sampled.observedElapsedMs >= motion.durationMs * 0.75 && sampled.observedElapsedMs <= motion.durationMs + 350,
      `${id}: actual Animation.finished timing is consistent with its normal-speed ${motion.durationMs}ms timeline (${sampled.observedElapsedMs}ms)`);
    addCheck(`${id} ${expectedPhase} uses its own source and actual WAAPI geometry`, motion.durationMs > 0 && motion.keyframes?.length >= 2,
      { origin: expectedKind, source: source.kind, sourceRect, firstFrameBox: motion.firstFrameBox, durationMs: motion.durationMs, observedElapsedMs: sampled.observedElapsedMs, animationId: motion.animationId, sourceSelector: motion.sourceSelector });
    report.geometry.push({ id, operation: "open", origin: source, target: motion.targetRect, firstFrameBox: motion.firstFrameBox, firstFrameTransform: motion.firstFrameTransform, keyframes: motion.keyframes, animationId: motion.animationId });
  }

  async function waitMinimized(id) {
    await page.waitForFunction(expected => {
      const element = document.querySelector(`[data-window-id="${expected}"]`);
      return element?.dataset.state === "minimized" && element.dataset.windowMotion === "idle";
    }, id, { timeout: 15_000 });
  }

  async function openLauncher(id) {
    return dockIds.includes(id) ? dock(id) : menuButtonFor(id);
  }

  async function dismissMenusForWindowAction() {
    const expandedPopup = page.locator(".desktop-menu__setting > button[aria-expanded='true'], .desktop-menu__language > button[aria-expanded='true']");
    if (await expandedPopup.count()) {
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => [...document.querySelectorAll(".desktop-menu__setting > button, .desktop-menu__language > button")]
        .every(button => button.getAttribute("aria-expanded") !== "true"));
    }

    const toggle = page.locator(".desktop-menu__toggle");
    if (await toggle.isVisible() && await toggle.getAttribute("aria-expanded") === "true") {
      await toggle.click();
      await page.waitForFunction(() => document.querySelector(".desktop-menu__toggle")?.getAttribute("aria-expanded") === "false"
        && document.querySelector(".desktop-menu__items")?.dataset.expanded === "false");
    }
    if (await toggle.isVisible()) {
      assert.equal(await toggle.getAttribute("aria-expanded"), "false", "mobile navigation is collapsed before a window control click");
    }
  }

  async function closeWindow(id, { motionExpected = true } = {}) {
    const previous = await Promise.all(windowIds.filter(other => other !== id).map(async other => [other, await win(other).getAttribute("data-state")]));
    const closeFloor = await motionCount(id);
    await dismissMenusForWindowAction();
    if (["support", "privacy", "terms"].includes(id)) markNavigationIntent(`${base}/`, `close:${id}`);
    await control(id, 1).click();
    await page.waitForFunction(expected => document.querySelector(`[data-window-id="${expected}"]`)?.dataset.state === "closed", id, { timeout: 10_000 });
    if (motionExpected) {
      const motion = await waitMotionOutcome(id, closeFloor);
      assert.equal(motion?.animationId, `native-window:${id}:closing`, `${id}: close uses the finite native closing animation`);
      assert.equal(motion?.outcome, "finished", `${id}: close reaches the actual Animation.finished signal`);
      report.motions.push({ id, operation: "closing", ...motion, metrics: primaryMotionMetrics(motion) });
    } else {
      assert.equal(await motionCount(id), closeFloor, `${id}: reduced-motion close creates no WAAPI animation`);
    }
    if (["support", "privacy", "terms"].includes(id)) await page.waitForFunction(() => location.pathname === "/", undefined, { timeout: 10_000 });
    const after = await Promise.all(previous.map(async ([other]) => [other, await win(other).getAttribute("data-state")]));
    assert.deepEqual(after, previous, `${id}: close does not alter sibling window state`);
    await checkWindowCount();
  }

  async function inspectWindowChrome(id) {
    const chrome = await win(id).evaluate(element => {
      const windowBox = element.getBoundingClientRect();
      const title = element.querySelector(".studio-window__title");
      const controls = [...element.querySelectorAll(".studio-window__controls button")].map(button => {
        const buttonBox = button.getBoundingClientRect();
        const visual = button.querySelector("span");
        const visualBox = visual?.getBoundingClientRect();
        return {
          accessibleName: button.getAttribute("aria-label"),
          disabled: button.disabled,
          hitBox: { left: buttonBox.left, top: buttonBox.top, width: buttonBox.width, height: buttonBox.height },
          visualBox: visualBox ? { left: visualBox.left, top: visualBox.top, right: visualBox.right, bottom: visualBox.bottom, width: visualBox.width, height: visualBox.height } : null,
        };
      });
      const titleBox = title?.getBoundingClientRect();
      return {
        window: { left: windowBox.left, top: windowBox.top, width: windowBox.width },
        title: titleBox ? { left: titleBox.left, width: titleBox.width, center: titleBox.left + titleBox.width / 2 } : null,
        controls,
      };
    });
    assert.equal(chrome.controls.length, 3, `${id}: the shared window shell has all three controls`);
    assert.ok(chrome.controls.every(item => item.accessibleName && item.visualBox), `${id}: close, minimize and maximize controls have accessible names and visible marks`);
    const visuals = chrome.controls.map(item => item.visualBox);
    assert.ok(visuals.every(box => box.width >= 11 && box.width <= 14 && box.height >= 11 && box.height <= 14), `${id}: traffic lights keep compact 11–14px artwork`);
    const gaps = visuals.slice(1).map((box, index) => box.left - visuals[index].right);
    assert.ok(gaps.every(gap => gap >= 4 && gap <= 10), `${id}: traffic lights sit in one compact group`);
    assert.ok(visuals[0].left - chrome.window.left >= 8 && visuals[0].left - chrome.window.left <= 16, `${id}: traffic lights remain close to the left edge`);
    assert.ok(chrome.title && Math.abs(chrome.title.center - (chrome.window.left + chrome.window.width / 2)) <= 1.5, `${id}: title remains centered in the window`);
    report.geometry.push({ id, operation: "chrome", ...chrome, gaps });
    addCheck(`${id} shared title bar controls, spacing and centered title`, true, { gaps, titleCenterOffset: chrome.title.center - (chrome.window.left + chrome.window.width / 2) });
    return chrome;
  }

  async function maximizeAndRestore(id, originalBounds) {
    const floor = await motionCount(id);
    await control(id, 3).click();
    await page.waitForFunction(expected => document.querySelector(`[data-window-id="${expected}"]`)?.classList.contains("is-maximized"), id);
    await waitMotionIdle(id);
    const maximized = await readBounds(id);
    const maxMotion = await waitMotionOutcome(id, floor);
    assert.equal(maxMotion?.animationId, `native-window:${id}:maximizing`, `${id}: maximize runs the named WAAPI phase`);
    assert.ok(Math.abs(maximized.left - maximized.workspace.x) <= 1 && Math.abs(maximized.top - maximized.workspace.y) <= 1
      && Math.abs(maximized.width - maximized.workspace.width) <= 1 && Math.abs(maximized.height - maximized.workspace.height) <= 1,
    `${id}: maximize fills the usable desktop workspace without covering the menu or Dock`);
    report.motions.push({ id, operation: "maximizing", ...maxMotion, metrics: primaryMotionMetrics(maxMotion) });
    report.geometry.push({ id, operation: "maximized", bounds: maximized, animationId: maxMotion.animationId });

    const restoreFloor = await motionCount(id);
    await control(id, 3).click();
    await page.waitForFunction(expected => !document.querySelector(`[data-window-id="${expected}"]`)?.classList.contains("is-maximized"), id);
    await waitMotionIdle(id);
    const restored = await readBounds(id);
    const restoreMotion = await waitMotionOutcome(id, restoreFloor);
    assert.equal(restoreMotion?.animationId, `native-window:${id}:maximizing`, `${id}: restore uses the maximize motion controller`);
    for (const key of ["left", "top", "width", "height"]) assert.ok(Math.abs(restored[key] - originalBounds[key]) <= 1.5, `${id}: maximize restore recovers its previous ${key}`);
    report.motions.push({ id, operation: "maximize-restore", ...restoreMotion, metrics: primaryMotionMetrics(restoreMotion) });
    addCheck(`${id} maximize and restore preserve the previous bounds`, ["left", "top", "width", "height"].every(key => Math.abs(restored[key] - originalBounds[key]) <= 1.5), { originalBounds, restored });
  }

  async function minimizeAndRestore(id, launchKind, beforeBounds, verifyRetainedState = async () => ({}), { hoverDuring = false } = {}) {
    const retained = await verifyRetainedState("capture");
    const floor = await motionCount(id);
    if (hoverDuring) {
      await page.mouse.move(4, 48);
      await page.waitForFunction(expected => {
        const icon = document.querySelector(`[data-dock-id="${expected}"] .studio-desktop__dock-icon`);
        return icon && Math.abs((Number.parseFloat(getComputedStyle(icon).getPropertyValue("--dock-scale")) || 1) - 1) < .02;
      }, id);
    }
    const hoverTarget = hoverDuring ? await dockIcon(id).boundingBox() : null;
    await control(id, 2).click();
    if (hoverTarget) await page.mouse.move(hoverTarget.x + hoverTarget.width / 2, hoverTarget.y + hoverTarget.height / 2);
    await waitMinimized(id);
    const minimizeMotion = await waitMotionOutcome(id, floor);
    const expectedTarget = dockIds.includes(id) ? "dock" : "menu";
    assert.equal(minimizeMotion?.animationId, `native-window:${id}:minimizing`, `${id}: minimize runs its named WAAPI phase`);
    assert.equal(minimizeMotion?.outcome, "finished", `${id}: minimize reaches the real Animation.finished signal`);
    assert.equal(minimizeMotion?.sourceSelector, expectedTarget, `${id}: minimize targets its own ${expectedTarget} launcher`);
    const metrics = primaryMotionMetrics(minimizeMotion);
    const { samples, destinationStart, destinationEnd } = minimizeMotion.genie;
    report.motions.push({ id, operation: "minimizing", ...minimizeMotion, metrics, destination: destinationEnd });
    assert.equal(minimizeMotion.durationMs, 560, `${id}: Genie uses its full timeline`);
    assert.ok(metrics.observedElapsedMs >= 480 && metrics.observedElapsedMs <= 900, `${id}: real finish timing matches the 560ms timeline`);
    const compact = await page.locator(".desktop-menu__toggle").isVisible();
    assert.equal(destinationEnd.name, expectedTarget === "menu" && compact ? "menu-toggle" : id);
    const geometryError = {};
    for (const key of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(minimizeMotion.firstFrameBox[key] - beforeBounds[key]) <= 1.5, `${id}: unchanged starting ${key}`);
      geometryError[key] = Math.abs(minimizeMotion.cancelledBox[key] - destinationEnd.bounds[key]);
      assert.ok(geometryError[key] <= 4, `${id}: Genie lands on the painted ${key} of its launcher (${geometryError[key]}px difference)`);
    }
    assert.equal(samples.length, 3, `${id}: sample early, middle and late frames at normal speed`);
    assert.ok(samples.every(sample => sample.state === "open" && !sample.hidden && sample.inert && !sample.focusInside), `${id}: still painted and excluded from input throughout Genie`);
    const middle = samples[1];
    const points = [...middle.clipPath.matchAll(/([\d.]+)% ([\d.]+)%/g)].map(match => [Number(match[1]), Number(match[2])]);
    const edgeWidth = y => { const x = points.filter(point => point[1] === y).map(point => point[0]); return Math.max(...x) - Math.min(...x); };
    const [near, far] = expectedTarget === "dock" ? [edgeWidth(100), edgeWidth(0)] : [edgeWidth(0), edgeWidth(100)];
    assert.ok(points.length > 8 && near < far * .85 && middle.opacity >= .9, `${id}: the destination-facing edge narrows while the frame is still opaque`);
    if (hoverDuring) assert.ok(destinationEnd.bounds.width > destinationStart.bounds.width + 8, `${id}: Dock magnification changed the live target during flight`);
    assert.ok(await win(id).evaluate(element => element.hidden && element.inert && !element.getAnimations().length), `${id}: the minimized window is hidden and all animation effects are released`);
    addCheck(`${id} Genie keeps the live frame through directional compression and reaches its painted launcher`, true, { metrics, geometryError, destination: destinationEnd, hoverDuring });

    const restored = launchKind === "dock" ? await openFromDock(id, { magnify: !compact }) : await openFromMenu(id);
    await sourceEvidence(id, restored.motion, launchKind, "restoring", restored.sourceLabel);
    const afterBounds = await readBounds(id);
    for (const key of ["left", "top", "width", "height"]) assert.ok(Math.abs(afterBounds[key] - beforeBounds[key]) <= 1.5, `${id}: minimize restore recovers ${key}`);
    const restoredState = await verifyRetainedState("verify");
    assert.deepEqual(restoredState, retained, `${id}: content state survives minimize and restore`);
    addCheck(`${id} minimize destination and same-window restoration preserve state/bounds`, true, { destination: expectedTarget, bounds: afterBounds, retained });
    return { minimizeMotion, restoreMotion: restored.motion, retained, afterBounds };
  }

  async function readWindowScroll(id) {
    return win(id).locator(dockIds.includes(id) ? ".studio-window__content" : ".document-window__scroll").evaluate(element => {
      return { top: element.scrollTop, max: element.scrollHeight - element.clientHeight, available: element.scrollHeight > element.clientHeight + 1 };
    });
  }

  async function setWindowScroll(id, top = 160) {
    return win(id).locator(dockIds.includes(id) ? ".studio-window__content" : ".document-window__scroll").evaluate((element, nextTop) => {
      const target = Math.min(nextTop, Math.max(0, element.scrollHeight - element.clientHeight));
      if (target > 0) element.scrollTop = target;
      return { top: element.scrollTop, max: element.scrollHeight - element.clientHeight, available: target > 0 };
    }, top);
  }

  async function moveAndResize(id) {
    const initial = await readBounds(id);
    const titlebar = win(id).locator(".studio-window__titlebar");
    const titleBox = await titlebar.boundingBox();
    assert.ok(titleBox, `${id}: title bar is available for pointer move`);
    const chooseDelta = (positiveRoom, negativeRoom, preferred, minimum, axis) => {
      if (positiveRoom >= preferred + 1) return preferred;
      if (negativeRoom >= preferred + 1) return -preferred;
      if (positiveRoom >= minimum) return Math.floor(positiveRoom - 1);
      if (negativeRoom >= minimum) return -Math.floor(negativeRoom - 1);
      throw new Error(`${id}: ${axis} has no unclamped drag room (positive ${positiveRoom}px, negative ${negativeRoom}px)`);
    };
    const workspaceRight = initial.workspace.x + initial.workspace.width;
    const workspaceBottom = initial.workspace.y + initial.workspace.height;
    const dragX = chooseDelta(workspaceRight - initial.right, initial.left - initial.workspace.x, 56, 26, "horizontal move");
    const dragY = chooseDelta(workspaceBottom - initial.bottom, initial.top - initial.workspace.y, 38, 16, "vertical move");
    const startX = titleBox.x + titleBox.width * 0.68;
    const startY = titleBox.y + titleBox.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dragX, startY + dragY, { steps: 5 });
    await page.mouse.up();
    const moved = await readBounds(id);
    assert.ok(Math.sign(moved.left - initial.left) === Math.sign(dragX) && Math.abs(moved.left - initial.left) > 25
      && Math.sign(moved.top - initial.top) === Math.sign(dragY) && Math.abs(moved.top - initial.top) > 15,
    `${id}: window move commits the requested direction within available workspace room`);

    const resize = win(id).locator(".studio-window__resize");
    const resizeBox = await resize.boundingBox();
    assert.ok(resizeBox, `${id}: resize handle is available after moving`);
    const sizeMinimums = await win(id).evaluate(element => {
      const style = getComputedStyle(element);
      const minWidth = Number.parseFloat(style.minWidth);
      const minHeight = Number.parseFloat(style.minHeight);
      return { width: Number.isFinite(minWidth) && minWidth > 0 ? minWidth : Math.min(320, element.getBoundingClientRect().width),
        height: Number.isFinite(minHeight) && minHeight > 0 ? minHeight : Math.min(240, element.getBoundingClientRect().height) };
    });
    const maxWidth = moved.workspace.x + moved.workspace.width - moved.left;
    const maxHeight = moved.workspace.y + moved.workspace.height - moved.top;
    const resizeX = chooseDelta(maxWidth - moved.width, moved.width - sizeMinimums.width, 72, 46, "horizontal resize");
    const resizeY = chooseDelta(maxHeight - moved.height, moved.height - sizeMinimums.height, 52, 31, "vertical resize");
    await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(resizeBox.x + resizeBox.width / 2 + resizeX, resizeBox.y + resizeBox.height / 2 + resizeY, { steps: 5 });
    await page.mouse.up();
    const resized = await readBounds(id);
    assert.ok(Math.sign(resized.width - moved.width) === Math.sign(resizeX) && Math.abs(resized.width - moved.width) > 45
      && Math.sign(resized.height - moved.height) === Math.sign(resizeY) && Math.abs(resized.height - moved.height) > 30,
    `${id}: window resize commits the requested size change within workspace and minimum bounds`);
    const interaction = { dragDelta: { x: dragX, y: dragY }, resizeDelta: { width: resizeX, height: resizeY }, sizeMinimums };
    report.geometry.push({ id, operation: "move-resize", initial, moved, resized, interaction });
    addCheck(`${id} pointer drag and resize change only the selected window geometry`, true, { moved, resized, interaction });
    return resized;
  }

  async function setLocale(locale) {
    const language = page.locator(".desktop-menu__language > button");
    await language.click();
    const popup = page.locator('.desktop-menu__language .desktop-menu__languages[role="menu"]');
    await page.waitForFunction(() => document.querySelector(".desktop-menu__language .desktop-menu__languages")?.dataset.open === "true");
    const optionButton = popup.locator(`button[lang="${locale}"]`);
    await optionButton.click();
    await page.waitForFunction(expected => document.documentElement.lang === expected, locale);
    assert.equal(await page.locator(".desktop-menu__setting--font > button").getAttribute("aria-label"), localeAppearanceLabels[locale].font);
    assert.equal(await page.locator(".desktop-menu__setting--theme > button").getAttribute("aria-label"), localeAppearanceLabels[locale].theme);
  }

  async function chooseSetting(settingName, value) {
    const trigger = settingTrigger(settingName);
    await trigger.click();
    const panel = settingPanel(settingName);
    await page.waitForFunction(({ type, value: expected }) => {
      const root = document.querySelector(`.desktop-menu__setting--${type} [role="menu"]`);
      return root?.dataset.open === "true" && root.querySelector(`[data-setting-value="${expected}"]`);
    }, { type: settingName, value }, { timeout: 5_000 });
    await panel.locator(`[data-setting-value="${value}"]`).click();
    await page.waitForFunction(({ type, value: expected }) => {
      const attribute = type === "font" ? "fontSize" : "themePreference";
      return document.documentElement.dataset[attribute] === expected;
    }, { type: settingName, value });
    await page.waitForFunction(type => document.querySelector(`.desktop-menu__setting--${type} > button`)?.getAttribute("aria-expanded") === "false", settingName);
  }

  async function countOpenMenus() {
    return page.locator('.desktop-menu__languages[role="menu"][data-open="true"]').count();
  }

  async function exerciseSettingsKeyboard() {
    const font = settingTrigger("font");
    await font.focus();
    await font.press("ArrowDown");
    await page.waitForFunction(() => document.querySelector(".desktop-menu__setting--font [role=menu]")?.dataset.open === "true");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-setting-value")), "medium", "opening a settings menu focuses the selected radio item");
    await page.keyboard.press("End");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-setting-value")), "extra-large", "End moves focus to the final font choice");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.documentElement.dataset.fontSize === "extra-large");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), localeAppearanceLabels[await page.locator("html").getAttribute("lang") || "ko"].font, "selection restores focus to the font trigger");
    const selected = await settingPanel("font").locator('[data-setting-value="extra-large"]').getAttribute("aria-checked");
    assert.equal(selected, "true", "the selected font option exposes a radio check state");
    assert.ok(await settingPanel("font").locator('[data-setting-value="extra-large"] svg').count(), "the selected font option includes its check icon");

    await font.click();
    await page.waitForFunction(() => document.querySelector(".desktop-menu__setting--font [role=menu]")?.dataset.open === "true");
    await settingTrigger("theme").click();
    await page.waitForFunction(() => document.querySelector(".desktop-menu__setting--theme [role=menu]")?.dataset.open === "true");
    assert.equal(await countOpenMenus(), 1, "opening a second settings menu closes the first one");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".desktop-menu__setting--theme > button")?.getAttribute("aria-expanded") === "false");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), localeAppearanceLabels[await page.locator("html").getAttribute("lang") || "ko"].theme, "Escape returns focus to the theme trigger");

    await font.click();
    await page.waitForFunction(() => document.querySelector(".desktop-menu__setting--font [role=menu]")?.dataset.open === "true");
    await page.locator(".desktop-menu__language > button").click();
    await page.waitForFunction(() => document.querySelector(".desktop-menu__language .desktop-menu__languages")?.dataset.open === "true");
    assert.equal(await countOpenMenus(), 1, "opening Language closes the font settings popup");
    assert.equal(await settingTrigger("font").getAttribute("aria-expanded"), "false");
    const languageOptions = page.locator('.desktop-menu__language [role="menu"] button[lang]');
    await languageOptions.first().press("End");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("lang")), "zh-TW", "End reaches the final language radio item");
    await page.keyboard.press("Home");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("lang")), "ko", "Home returns to the first language radio item");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".desktop-menu__language > button")?.getAttribute("aria-expanded") === "false");

    await settingTrigger("theme").click();
    await page.waitForFunction(() => document.querySelector(".desktop-menu__setting--theme [role=menu]")?.dataset.open === "true");
    await page.mouse.click(4, Math.min(100, (await page.evaluate(() => innerHeight)) - 1));
    await page.waitForFunction(() => document.querySelector(".desktop-menu__setting--theme > button")?.getAttribute("aria-expanded") === "false");
    addCheck("settings popovers support arrows, Enter, Escape, outside click, focus return and one-open-at-a-time", true);
  }

  async function readThemeTransitionSnapshot() {
    return page.evaluate(() => ({
      timeOrigin: performance.timeOrigin,
      url: location.href,
      intro: Boolean(document.querySelector(".cinematic-layer") || document.documentElement.hasAttribute("data-cinematic-intro")),
      windows: [...document.querySelectorAll('[data-window-id][data-state="open"]')].map(node => {
        const rect = node.getBoundingClientRect();
        return { id: node.dataset.windowId, state: node.dataset.state, left: rect.left, top: rect.top, width: rect.width, height: rect.height };
      }),
    }));
  }

  async function colorContrast(textSelector, backgroundSelector, pseudo = "") {
    return page.evaluate(({ textSelector: foreground, backgroundSelector: background, pseudo: pseudoElement }) => {
      const parse = value => {
        const match = value.match(/rgba?\(([^)]+)\)/i);
        if (!match) return null;
        const values = match[1].replaceAll("/", " ").split(/[\s,]+/).filter(Boolean).map(Number);
        if (values.length < 3) return null;
        return { r: values[0], g: values[1], b: values[2], a: values[3] ?? 1 };
      };
      const luminance = ({ r, g, b }) => {
        const linear = value => { const channel = value / 255; return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      };
      const text = document.querySelector(foreground);
      const surface = document.querySelector(background);
      if (!text || !surface) return { measurable: false, reason: "missing target", textSelector: foreground, backgroundSelector: background };
      const textColor = parse(getComputedStyle(text, pseudoElement || null).color);
      const backgroundColor = parse(getComputedStyle(surface).backgroundColor);
      if (!textColor || !backgroundColor || textColor.a < 0.99 || backgroundColor.a < 0.99) return {
        measurable: false,
        reason: "foreground or background is not opaque",
        color: getComputedStyle(text, pseudoElement || null).color,
        backgroundColor: getComputedStyle(surface).backgroundColor,
        textSelector: foreground,
        backgroundSelector: background,
      };
      const l1 = luminance(textColor), l2 = luminance(backgroundColor);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      return { measurable: true, ratio, pass: ratio >= 4.5, color: getComputedStyle(text, pseudoElement || null).color,
        backgroundColor: getComputedStyle(surface).backgroundColor, textSelector: foreground, backgroundSelector: background, pseudo: pseudoElement };
    }, { textSelector, backgroundSelector, pseudo });
  }

  async function waitForAppearanceMotion() {
    const settled = await page.evaluate(async () => {
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const isActiveDesktopMotion = animation => {
        const target = animation.effect?.target;
        const element = target instanceof Element ? target : target?.element;
        return element instanceof Element
          && Boolean(element.closest(".studio-desktop"))
          && (animation.playState === "running" || animation.playState === "pending")
          && animation.effect?.getTiming?.().iterations !== Infinity;
      };
      const describe = animation => {
        const target = animation.effect?.target;
        const element = target instanceof Element ? target : target?.element;
        return {
          type: animation.constructor.name,
          target: element?.className?.baseVal ?? element?.className ?? element?.tagName ?? null,
          pseudo: target?.pseudoElement ?? "",
          property: animation.transitionProperty ?? null,
          durationMs: animation.effect?.getComputedTiming?.().duration ?? null,
        };
      };
      // Let the committed theme attribute produce its CSS transitions, then
      // await their actual finite Web Animations API completion signals.
      await nextFrame();
      await nextFrame();
      const active = document.getAnimations({ subtree: true }).filter(isActiveDesktopMotion);
      const observed = active.map(describe);
      await Promise.all(active.map(animation => animation.finished.catch(() => undefined)));
      await nextFrame();
      const stillActive = document.getAnimations({ subtree: true }).filter(isActiveDesktopMotion).map(describe);
      return { observed, stillActive };
    });
    report.appearance.push({ label: "desktop appearance motion settled before contrast sampling", ...settled });
    assert.equal(settled.stillActive.length, 0, "finite desktop appearance transitions finish before contrast sampling");
    return settled;
  }

  async function recordDarkContrast() {
    const tests = [
      await colorContrast('[data-window-id="contact"] #contact-message', '[data-window-id="contact"] #contact-message'),
      await colorContrast('[data-window-id="contact"] #contact-message', '[data-window-id="contact"] #contact-message', "::placeholder"),
      await colorContrast('[data-window-id="support"] .document-experience__search input', '[data-window-id="support"] .document-experience__search', "::placeholder"),
      await colorContrast('[data-window-id="terms"] .document-experience--terms h1', '[data-window-id="terms"] .document-experience--terms'),
    ];
    for (const result of tests.filter(item => item.measurable)) assert.ok(result.pass, `opaque color pair should meet AA contrast: ${JSON.stringify(result)}`);
    report.appearance.push({ label: "dark opaque AA contrast samples", contrast: tests });
    addCheck("dark theme records WCAG AA checks only for reliable opaque foreground/background pairs", true, { measured: tests.filter(item => item.measurable).length, skipped: tests.filter(item => !item.measurable).length });
  }

  async function captureComputedAppearance(label) {
    const metrics = await page.evaluate(() => {
      const selectors = [
        ["menu", ".desktop-menu__items > :is(button, a[data-document-link])"],
        ["dock", ".studio-desktop__dock-label"],
        ["windowTitle", '[data-window-id="contact"] .studio-window__title'],
        ["contactInput", '[data-window-id="contact"] .desktop-contact textarea'],
        ["appCard", '[data-window-id="apps"] .desktop-app-list button'],
        ["storeTab", '[data-window-id="mapary"] [role="tab"]'],
        ["documentHeading", '[data-window-id="support"] .document-window h1'],
        ["privacyHeading", '[data-window-id="privacy"] .document-window h1'],
        ["termsHeading", '[data-window-id="terms"] .document-window h1'],
        ["deleteAccountHeading", ".deletion-hero h1"],
      ];
      const fonts = {};
      for (const [key, selector] of selectors) {
        const element = document.querySelector(selector);
        if (!element) { fonts[key] = null; continue; }
        const style = getComputedStyle(element);
        fonts[key] = { selector, fontSize: Number.parseFloat(style.fontSize), lineHeight: style.lineHeight, color: style.color, backgroundColor: style.backgroundColor };
      }
      const root = document.documentElement;
      return { locale: root.lang, fontSize: root.dataset.fontSize ?? null, fontScale: getComputedStyle(root).getPropertyValue("--font-scale").trim(), themePreference: root.dataset.themePreference ?? null, theme: root.dataset.theme ?? null, fonts };
    });
    report.appearance.push({ label, ...metrics });
    return metrics;
  }

  async function ensureNoOverflow(width, height) {
    const measurement = await page.evaluate(() => {
      const rect = node => {
        const box = node.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
      };
      const root = document.documentElement;
      const desktop = document.querySelector(".studio-desktop");
      const dockNode = document.querySelector(".studio-desktop__dock");
      const items = [...(dockNode?.querySelectorAll("[data-dock-id]") ?? [])].map(node => ({ id: node.dataset.dockId, box: rect(node), width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height }));
      const nav = document.querySelector(".desktop-menu__items");
      const visibleNav = nav && getComputedStyle(nav).display !== "none";
      const settings = [...document.querySelectorAll(".desktop-menu__setting > button, .desktop-menu__language > button")].map(node => ({ label: node.getAttribute("aria-label"), box: rect(node), visible: node.getClientRects().length > 0 && getComputedStyle(node).visibility !== "hidden" }));
      const windows = [...document.querySelectorAll('[data-window-id][data-state="open"]')].filter(node => node.getClientRects().length > 0).map(node => ({ id: node.dataset.windowId, box: rect(node) }));
      return { viewport: { width: innerWidth, height: innerHeight }, root: { clientWidth: root.clientWidth, scrollWidth: root.scrollWidth }, bodyScrollWidth: document.body.scrollWidth, layout: desktop?.dataset.desktopLayout, dock: dockNode ? rect(dockNode) : null, items, navExpanded: nav?.dataset.expanded ?? null, visibleNav, settings, windows };
    });
    assert.equal(measurement.viewport.width, width);
    assert.equal(measurement.viewport.height, height);
    addCheck(`viewport ${width}x${height} has no page-level horizontal overflow`, measurement.root.scrollWidth <= measurement.root.clientWidth + 1 && measurement.bodyScrollWidth <= width + 1, measurement);
    addCheck(`viewport ${width}x${height} keeps eight Dock targets visible and reachable`, measurement.items.length === 8 && measurement.items.every(item => item.box.left >= -1 && item.box.right <= width + 1 && item.box.top >= -1 && item.box.bottom <= height + 1 && (measurement.layout !== "single" || (item.width >= 44 && item.height >= 44))), { items: measurement.items, layout: measurement.layout });
    if (measurement.visibleNav) addCheck(`viewport ${width}x${height} keeps navigation inside viewport`, measurement.settings.filter(item => item.visible).every(item => item.box.left >= -1 && item.box.right <= width + 1 && item.box.top >= -1 && item.box.bottom <= height + 1), { settings: measurement.settings });
    for (const item of measurement.windows) addCheck(`viewport ${width}x${height} keeps ${item.id} fully inside the usable viewport`, item.box.left >= -1 && item.box.right <= width + 1 && item.box.top >= -1 && item.box.bottom <= height + 1, item);
    report.viewports.push(measurement);
    return measurement;
  }

  async function checkMenuPopoverBounds(settingName, width, height) {
    const nav = page.locator(".desktop-menu__items");
    if (!(await nav.isVisible())) {
      await page.locator(".desktop-menu__toggle").click();
      await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "true");
    }
    await settingTrigger(settingName).click();
    await page.waitForFunction(type => document.querySelector(`.desktop-menu__setting--${type} [role="menu"]`)?.dataset.open === "true", settingName);
    const details = await settingPanel(settingName).evaluate(panel => {
      const rect = panel.getBoundingClientRect();
      const style = getComputedStyle(panel);
      return { box: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }, display: style.display, visibility: style.visibility, itemCount: panel.querySelectorAll("[data-setting-value]").length };
    });
    addCheck(`${settingName} settings popover stays fully in ${width}x${height}`, details.display !== "none" && details.visibility !== "hidden" && details.itemCount > 0 && details.box.left >= 0 && details.box.right <= width + 1 && details.box.top >= 0 && details.box.bottom <= height + 1, details);
    await page.keyboard.press("Escape");
    await page.waitForFunction(type => document.querySelector(`.desktop-menu__setting--${type} > button`)?.getAttribute("aria-expanded") === "false", settingName);
  }

  // Start with a direct document URL (which skips the intro), close it back to
  // the root, and perform all subsequent actions as real pointer/keyboard input.
  markNavigationIntent(openRoute("support"), "direct:support");
  await page.goto(openRoute("support"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("support");
  assert.equal(await win("support").getAttribute("data-state"), "open");
  markNavigationIntent(`${base}/`, "close:initial-support");
  await control("support", 1).click();
  await waitForRootClosed();
  addCheck("direct route gives a stable desktop test entry and internal close returns to root without replaying intro", true);
  await checkWindowCount();

  async function verifyReducedLifecycle(id) {
    const launch = async () => {
      if (!dockIds.includes(id)) markNavigationIntent(openRoute(id), "menu:" + id);
      await (await openLauncher(id)).click();
      await waitMotionIdle(id);
    };
    const floor = await motionCount(id);
    await launch();
    const originalBounds = await readBounds(id);
    assert.equal(await motionCount(id), floor, id + ": reduced-motion open creates no travel animation");

    await control(id, 2).click();
    await waitMinimized(id);
    const minimized = await waitMotionOutcome(id, floor);
    assert.equal(minimized.animationId, "native-window:" + id + ":minimizing");
    assert.equal(minimized.outcome, "finished");
    assert.equal(minimized.durationMs, 100);
    assert.deepEqual(minimized.keyframes, [{ opacity: 1 }, { opacity: 0 }]);
    assert.equal(await win(id).evaluate(node => node.hidden && node.inert), true);

    await launch();
    assert.equal(await motionCount(id), minimized.sequence, id + ": reduced-motion restore creates no travel animation");
    assert.deepEqual(await readBounds(id), originalBounds, id + ": reduced-motion restore retains window bounds");
    await closeWindow(id, { motionExpected: false });
    addCheck(id + " respects the reduced-motion lifecycle", true, { metrics: primaryMotionMetrics(minimized) });
    return { id, opening: "immediate", minimizing: { ...primaryMotionMetrics(minimized), frames: minimized.motionFrames },
      restoring: "immediate", closing: "immediate" };
  }

  if (motion === "system") {
    const observed = await page.evaluate(() => ({
      reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
      noPreference: matchMedia("(prefers-reduced-motion: no-preference)").matches,
      width: innerWidth,
      height: innerHeight,
      dpr: devicePixelRatio,
      visibility: document.visibilityState,
    }));
    report.systemBaseline = { ...observed, windows: [] };
    assert.notEqual(observed.reduced, observed.noPreference, "system context must expose one motion preference");
    if (observed.reduced) {
      for (const id of windowIds) report.systemBaseline.windows.push(await verifyReducedLifecycle(id));
      // Record the native result before explicitly enabling the full QA matrix.
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
    report.normalMatrixMotion = observed.reduced ? "explicit-no-preference" : "system-no-preference";
    addCheck("system motion preference was observed before the normal matrix", true, { reduced: observed.reduced, normalMatrixMotion: report.normalMatrixMotion });
  } else report.normalMatrixMotion = "explicit-no-preference";

  const rootAppearance = await captureComputedAppearance("fresh system-mode baseline");
  assert.equal(rootAppearance.fontSize, "medium", "normal text size is the fresh-user default");
  assert.equal(rootAppearance.themePreference, "system", "new users follow the system appearance by default");
  assert.ok(rootAppearance.theme === "light" || rootAppearance.theme === "dark", "system choice resolves to a real color scheme");
  addCheck("fresh preference defaults are system mode and normal text", true, { theme: rootAppearance.theme, fontSize: rootAppearance.fontSize });

  const routeIds = ["support", "privacy", "terms"];
  for (const id of windowIds) {
    const launchKind = dockIds.includes(id) ? "dock" : "menu";
    const launched = launchKind === "dock" ? await openFromDock(id) : await openFromMenu(id);
    await sourceEvidence(id, launched.motion, launchKind, launched.phase, launched.sourceLabel);
    await checkWindowCount();
    assert.equal(await page.locator(`[data-window-id="${id}"]`).count(), 1, `${id}: only one actual window instance exists`);
    assert.equal(await win(id).getAttribute("data-state"), "open", `${id}: launch opens its registered window`);
    assert.equal(await win(id).getAttribute("data-window-motion"), "idle", `${id}: opening settles into an idle state`);
    assert.ok(await win(id).evaluate(element => element.classList.contains("is-active")), `${id}: newly opened window becomes active`);
    await inspectWindowChrome(id);
    let originalBounds = await readBounds(id);

    let verifyState = async () => ({});
    if (id === "contact") {
      originalBounds = await moveAndResize(id);
      verifyState = async stage => {
        const message = win(id).locator("#contact-message");
        if (stage === "capture") await message.fill("QA draft: preserve this Contact text during window motion.");
        return { message: await message.inputValue(), scroll: stage === "capture" ? await setWindowScroll(id, 120) : await readWindowScroll(id) };
      };
    } else if (id === "mapary") {
      verifyState = async stage => {
        const tabs = win(id).locator('.store-window__tabs [role="tab"]');
        if (stage === "capture") {
          await tabs.nth(1).click();
          await page.waitForFunction(() => document.querySelector('[data-window-id="mapary"] [role="tab"]:nth-child(2)')?.getAttribute("aria-selected") === "true");
          await setWindowScroll(id, 140);
        }
        return { selectedTab: await tabs.nth(1).getAttribute("aria-selected"), scroll: await readWindowScroll(id) };
      };
    } else if (id === "apps") {
      verifyState = async stage => {
        if (stage === "capture") await win(id).locator(".desktop-app-list button").filter({ hasText: "EVRUNE" }).click();
        const title = await win(id).locator(".store-window__identity h2").innerText();
        return { title, selectedAppView: await win(id).locator(".desktop-back").isVisible() };
      };
    } else if (routeIds.includes(id)) {
      verifyState = async stage => {
        const search = win(id).locator(".document-experience__search input").first();
        if (id === "support" && stage === "capture" && await search.count()) await search.fill("purchase restoration");
        if (stage === "capture" && id === "privacy") await win(id).locator(".document-experience__scope select").selectOption("mapary");
        if (stage === "capture" && id === "terms") await win(id).locator(".document-experience__terms-list > button").first().click();
        const scope = win(id).locator(".document-experience__scope select, .document-window__scope select");
        const scroll = stage === "capture" ? await setWindowScroll(id, 130) : await readWindowScroll(id);
        return { search: id === "support" && await search.count() ? await search.inputValue() : null,
          scope: await scope.count() ? await scope.inputValue() : null,
          view: await win(id).locator(".document-window").getAttribute("data-view"),
          scrollTop: scroll.top };
      };
    }

    await maximizeAndRestore(id, originalBounds);
    const lifecycle = await minimizeAndRestore(id, launchKind, originalBounds, verifyState);
    assert.ok(lifecycle.minimizeMotion.outcome === "finished", `${id}: minimize reaches its actual WAAPI completion signal`);
    assert.ok(lifecycle.restoreMotion.outcome === "finished", `${id}: restore reaches its actual WAAPI completion signal`);

    const animationCount = await motionCount(id);
    const launcher = await openLauncher(id);
    await launcher.click();
    await page.waitForFunction(expected => document.querySelector(`[data-window-id="${expected}"]`)?.classList.contains("is-active"), id);
    assert.equal(await motionCount(id), animationCount, `${id}: clicking an already-open launcher only focuses it`);
    if (id === "apps") await win(id).locator(".desktop-back").click();
    if (id === "privacy") await win(id).locator(".document-experience__scope select").selectOption("studio");
    if (id === "terms") await win(id).locator(".document-window__back").click();
    await closeWindow(id);
    if (routeIds.includes(id)) await waitForRootClosed();
    addCheck(`${id} opening/minimize/restore/maximize/close lifecycle has no duplicate window`, await win(id).getAttribute("data-state") === "closed", { launchKind, bounds: lifecycle.afterBounds });
  }

  // Stress duplicate launches and interrupted motion: the final user action
  // wins, while the registry continues to own one window for the app.
  {
    const id = "about";
    const icon = await dockIcon(id).boundingBox();
    assert.ok(icon);
    await page.mouse.click(icon.x + icon.width / 2, icon.y + icon.height / 2);
    await page.mouse.click(icon.x + icon.width / 2, icon.y + icon.height / 2);
    await waitMotionIdle(id);
    await checkWindowCount();
    assert.equal(await page.locator(`[data-window-id="${id}"]`).count(), 1);
    const dockIconBox = await dockIcon(id).boundingBox();
    assert.ok(dockIconBox);
    const interruptedFloor = await motionCount(id);
    await control(id, 2).click();
    await page.waitForFunction(expected => document.querySelector(`[data-window-id="${expected}"]`)?.dataset.windowMotion === "minimizing", id);
    await page.mouse.click(dockIconBox.x + dockIconBox.width / 2, dockIconBox.y + dockIconBox.height / 2);
    await waitMotionIdle(id);
    assert.equal(await win(id).getAttribute("data-state"), "open", "restoring is the final action after a minimize interruption");
    await page.waitForFunction(({ id: expectedId, floor }) => window.__sameStudioNativeWindowQA.motions.some(item => {
      const animationId = item.animation?.id || item.animationId;
      return item.windowId === expectedId && item.sequence > floor && animationId === `native-window:${expectedId}:restoring` && item.outcome !== null;
    }), { id, floor: interruptedFloor });
    const restoreMotion = await latestMotion(id, interruptedFloor);
    const interruptedMotions = await page.evaluate(({ id, floor }) => window.__sameStudioNativeWindowQA.motions
      .filter(item => {
        const animationId = item.animation?.id || item.animationId;
        return item.windowId === id && item.sequence > floor && animationId?.startsWith(`native-window:${id}:`);
      })
      .map(item => ({ animationId: item.animation?.id || item.animationId, outcome: item.outcome, motionState: item.motionState, createdAt: item.createdAt, finishedAt: item.finishedAt, cancelledBox: item.cancelledBox ?? null, cancelledAt: item.cancelledAt ?? null, cancelledPose: item.genie?.cancelledPose ?? null })), { id, floor: interruptedFloor });
    const cancelledMinimize = interruptedMotions.find(item => item.animationId === `native-window:${id}:minimizing`);
    const restoreFirstFrame = restoreMotion?.firstFrameBox;
    assert.ok(cancelledMinimize?.cancelledBox, "the harness captured the live element rectangle immediately before cancel() reset its animation effect");
    assert.ok(restoreFirstFrame, "the restoration animation has a sampled computed first frame");
    for (const key of ["left", "top", "width", "height"]) assert.ok(Math.abs(restoreFirstFrame[key] - cancelledMinimize.cancelledBox[key]) <= 1.5,
      `restoration first frame continues from the exact interrupted visual ${key} (${restoreFirstFrame[key]} vs ${cancelledMinimize.cancelledBox[key]})`);
    assert.equal(restoreMotion.keyframes[0].clipPath, cancelledMinimize.cancelledPose.clipPath, "interrupted restore continues from the live curved outline");
    assert.equal(+restoreMotion.keyframes[0].opacity, cancelledMinimize.cancelledPose.opacity, "interrupted restore continues from the live opacity");
    await sourceEvidence(id, restoreMotion, "dock", "restoring", null, { firstFrameExpected: cancelledMinimize.cancelledBox, geometryTolerance: 1.5 });
    assert.equal(interruptedMotions.find(item => item.animationId === `native-window:${id}:minimizing`)?.outcome, "cancelled", "the in-flight minimize is actually cancelled by the Dock restore input");
    assert.equal(interruptedMotions.find(item => item.animationId === `native-window:${id}:restoring`)?.outcome, "finished", "the interrupted window then completes its restoring animation");
    report.motions.push({ id, operation: "rapid-interruption", events: interruptedMotions });
    addCheck("rapid duplicate launch and minimize/restore interruption cancel the minimize, finish restore, and retain one About window", interruptedMotions.length >= 2 && await page.locator('[data-window-id="about"]').count() === 1, { interruptedMotions });
    await closeWindow(id);
  }

  {
    const id = "about";
    const floor = await motionCount(id);
    await dock(id).press("Enter");
    await waitMotionPhase(id, "opening");
    // The launcher hands focus to the title bar on the next frame. Wait for
    // that handoff so it cannot steal the focus of the close key press.
    await page.waitForFunction(expected => document.activeElement?.matches(
      `[data-window-id="${expected}"] .studio-window__titlebar`), id);
    const opening = await latestMotion(id, floor);
    await control(id, 1).press("Enter");
    await waitMotionIdle(id, "closed");
    const closing = await waitMotionOutcome(id, opening.sequence);
    const interruptedOpening = await page.evaluate(sequence => {
      const record = window.__sameStudioNativeWindowQA.motions.find(item => item.sequence === sequence);
      return { outcome: record.outcome, cancelledBox: record.cancelledBox };
    }, opening.sequence);
    assert.equal(interruptedOpening.outcome, "cancelled", "closing during entry cancels the opening animation");
    assert.equal(closing.animationId, `native-window:${id}:closing`);
    assert.equal(closing.outcome, "finished");
    for (const key of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(closing.firstFrameBox[key] - interruptedOpening.cancelledBox[key]) <= 2,
        `closing continues from the interrupted opening's painted ${key}`);
    }
    await checkWindowCount();
    addCheck("keyboard close interrupts opening from its painted bounds and returns the Window to closed", true, {
      interruptedOpening, closing: primaryMotionMetrics(closing),
    });
  }

  {
    const id = "about";
    await openFromDock(id);
    const original = await readBounds(id);
    const resize = win(id).locator(".studio-window__resize");
    const handle = await resize.boundingBox();
    assert.ok(handle, "floating Window has a pointer resize handle");
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    let resized;
    let minimized;
    try {
      await page.mouse.move(x + 54, y + 44, { steps: 4 });
      await page.waitForFunction(({ id: expectedId, width, height }) => {
        const element = document.querySelector(`[data-window-id="${expectedId}"][data-dragging="true"]`);
        const bounds = element?.getBoundingClientRect();
        return bounds && bounds.width >= width + 25 && bounds.height >= height + 20;
      }, { id, width: original.width, height: original.height });
      resized = await readBounds(id);
      const floor = await motionCount(id);
      await control(id, 2).press("Enter");
      await waitMinimized(id);
      minimized = await waitMotionOutcome(id, floor);
      assert.equal(minimized.animationId, `native-window:${id}:minimizing`);
      assert.equal(minimized.outcome, "finished");
      assert.notEqual(await win(id).getAttribute("data-dragging"), "true");
      for (const key of ["left", "top", "width", "height"]) {
        assert.ok(Math.abs(minimized.firstFrameBox[key] - resized[key]) <= 1.5,
          `resize interruption starts Genie at the visible ${key} (${minimized.firstFrameBox[key]} vs ${resized[key]})`);
      }
    } finally {
      await page.mouse.up();
    }
    await openFromDock(id);
    const restored = await readBounds(id);
    for (const key of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(restored[key] - original[key]) <= 1.5, `restore returns to the last committed ${key}`);
    }
    await closeWindow(id);
    addCheck("keyboard minimize begins at the visible resize preview and restores the last committed bounds", true, {
      original, resized, restored, minimizing: primaryMotionMetrics(minimized),
    });
  }

  {
    const first = "mapary";
    const second = "pulto";
    const firstFloor = await motionCount(first);
    const secondFloor = await motionCount(second);
    await dock(first).press("Enter");
    await waitMotionPhase(first, "opening");
    await dock(second).press("Enter");
    await waitMotionPhase(second, "opening");
    await waitMotionIdle(first);
    await waitMotionIdle(second);
    const firstOpening = await waitMotionOutcome(first, firstFloor);
    const secondOpening = await waitMotionOutcome(second, secondFloor);
    assert.equal(firstOpening.outcome, "finished");
    assert.equal(secondOpening.outcome, "finished");
    assert.ok(firstOpening.createdAt < secondOpening.createdAt && secondOpening.createdAt < firstOpening.finishedAt,
      "two Window opening animations really overlap");
    assert.ok(await win(second).evaluate(element => element.classList.contains("is-active")), "latest launcher activates the top Window");
    await dock(first).press("Enter");
    await page.waitForFunction(expected => document.querySelector(`[data-window-id="${expected}"]`)?.classList.contains("is-active"), first);
    assert.equal(await motionCount(first), firstOpening.sequence, "activating an existing Window creates no extra entry animation");
    await closeWindow(first);
    await closeWindow(second);
    addCheck("overlapping Window openings settle independently and activation reuses the existing Window", true, {
      first: { createdAt: firstOpening.createdAt, finishedAt: firstOpening.finishedAt },
      second: { createdAt: secondOpening.createdAt, finishedAt: secondOpening.finishedAt },
    });
  }

  // Multiple actual windows can coexist. A sibling remains open at the same
  // bounds while another is minimized, restored and closed.
  {
    const first = await openFromDock("mapary");
    await sourceEvidence("mapary", first.motion, "dock", first.phase);
    const firstBounds = await readBounds("mapary");
    const second = await openFromDock("pulto");
    await sourceEvidence("pulto", second.motion, "dock", second.phase);
    assert.equal(await win("mapary").getAttribute("data-state"), "open");
    for (const key of ["left", "top", "width", "height"]) assert.ok(Math.abs((await readBounds("mapary"))[key] - firstBounds[key]) <= 1.5, `Mapary remains unchanged while PULTO opens (${key})`);
    const pultoBounds = await readBounds("pulto");
    await minimizeAndRestore("pulto", "dock", pultoBounds, undefined, { hoverDuring: true });
    assert.equal(await win("mapary").getAttribute("data-state"), "open", "PULTO motion does not hide Mapary");
    await closeWindow("pulto");
    assert.equal(await win("mapary").getAttribute("data-state"), "open", "closing PULTO does not close Mapary");
    await closeWindow("mapary");
    addCheck("two floating app windows keep independent state and bounds", true);
  }

  {
    const id = "about";
    await openFromDock(id);
    await control(id, 3).click();
    await waitMotionIdle(id);
    await minimizeAndRestore(id, "dock", await readBounds(id));
    assert.ok(await win(id).evaluate(element => element.classList.contains("is-maximized")), "minimizing preserves maximize/restore state");
    await control(id, 3).click();
    await waitMotionIdle(id);
    await closeWindow(id);
    addCheck("a maximized window returns maximized at the same bounds after Genie", true);

    await openFromDock(id);
    await control(id, 3).click();
    await waitMotionIdle(id);
    assert.ok(await win(id).evaluate(element => element.classList.contains("is-maximized")));
    await closeWindow(id);
    await openFromDock(id);
    assert.ok(await win(id).evaluate(element => element.classList.contains("is-maximized")), "closing and reopening preserve the maximize bookmark");
    await control(id, 3).click();
    await waitMotionIdle(id);
    await closeWindow(id);
    addCheck("closing a maximized Window completes its motion and reopening preserves its maximize bookmark", true);
  }

  // A real viewport change and an appearance preference update interrupt
  // motions without leaving a stale transform or losing the selected state.
  {
    const id = "about";
    const openingFloor = await motionCount(id);
    const icon = await dockIcon(id).boundingBox();
    assert.ok(icon);
    await page.mouse.click(icon.x + icon.width / 2, icon.y + icon.height / 2);
    await page.waitForFunction(expected => {
      const node = document.querySelector(`[data-window-id="${expected}"]`);
      return node?.dataset.state === "open" && node.dataset.windowMotion === "opening";
    }, id);
    await page.setViewportSize({ width: 1410, height: 870 });
    await page.waitForFunction(() => innerWidth === 1410 && innerHeight === 870);
    await waitMotionIdle(id);
    const resizedOpening = await waitMotionOutcome(id, openingFloor);
    assert.equal(resizedOpening.outcome, "cancelled", "viewport geometry change cancels the in-flight opening animation");
    assert.equal(await win(id).getAttribute("data-state"), "open", "resizing preserves the selected open state");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForFunction(() => innerWidth === 1440 && innerHeight === 900);
    await waitMotionIdle(id);

    const minimizeFloor = await motionCount(id);
    await control(id, 2).click();
    // Keyboard input reaches the font option during its popover entrance.
    // Mouse actionability would wait for that separate animation to settle.
    await settingTrigger("font").press("Enter");
    await settingPanel("font").locator('[data-setting-value="extra-large"]').press("Enter");
    await page.waitForFunction(() => document.documentElement.dataset.fontSize === "extra-large");
    await page.waitForFunction(expected => {
      const node = document.querySelector(`[data-window-id="${expected}"]`);
      return node?.dataset.state === "minimized" && node.dataset.windowMotion === "idle";
    }, id);
    const preferenceInterrupted = await waitMotionOutcome(id, minimizeFloor);
    assert.equal(preferenceInterrupted.animationId, `native-window:${id}:minimizing`);
    assert.equal(preferenceInterrupted.outcome, "cancelled", "font preference update cancels the in-flight minimize animation cleanly");
    assert.equal(await win(id).getAttribute("data-state"), "minimized", "preference update still commits the requested minimize state");

    const restored = await openFromDock(id);
    await sourceEvidence(id, restored.motion, "dock", "restoring");
    await closeWindow(id);
    await chooseSetting("font", "medium");
    report.motions.push({ id, operation: "viewport-cancel", ...resizedOpening, metrics: primaryMotionMetrics(resizedOpening) });
    report.motions.push({ id, operation: "preference-cancel", ...preferenceInterrupted, metrics: primaryMotionMetrics(preferenceInterrupted) });
    addCheck("viewport resize and font preference cancel native motion without stale state; restore remains usable", true, { viewportCancel: resizedOpening.outcome, preferenceCancel: preferenceInterrupted.outcome });
  }

  await exerciseSettingsKeyboard();

  // Keep all nine registered windows mounted and open at once. This also
  // makes the font checks cover real menu, Dock, app, store, contact, and
  // document content rather than only the settings labels.
  for (const id of windowIds) {
    const kind = dockIds.includes(id) ? "dock" : "menu";
    const launched = kind === "dock" ? await openFromDock(id) : await openFromMenu(id);
    await sourceEvidence(id, launched.motion, kind, launched.phase, launched.sourceLabel);
  }
  await checkWindowCount();
  const allOpen = await page.locator('[data-window-id][data-state="open"]').count();
  addCheck("all nine unique native windows can coexist without duplicate DOM instances", allOpen === 9, { count: allOpen });
  await closeWindow("apps");
  const appsFromMenu = await openFromMenu("apps");
  await sourceEvidence("apps", appsFromMenu.motion, "menu", "opening", appsFromMenu.sourceLabel);
  await checkWindowCount();
  addCheck("Apps opens from both its actual Dock icon and its separate desktop-menu item", true, { dockOrigin: "dock", menuOrigin: appsFromMenu.motion.source });
  await takeScreenshot("all-nine-windows.png");

  const sizeSamples = {};
  for (const size of metricFontSizes) {
    await chooseSetting("font", size);
    const sample = await captureComputedAppearance(`font ${size}`);
    const actualScale = Number.parseFloat(sample.fontScale);
    assert.equal(sample.fontSize, size, `${size}: selected font preference is reflected on the document root`);
    assert.ok(Math.abs(actualScale - metricFontScales[size]) < 0.015, `${size}: root scale is ${metricFontScales[size]} (observed ${actualScale})`);
    sizeSamples[size] = sample;
  }
  const scaledTargets = ["menu", "dock", "windowTitle", "contactInput", "appCard", "storeTab", "documentHeading", "privacyHeading", "termsHeading"];
  const fontComparison = Object.fromEntries(scaledTargets.map(key => {
    const medium = sizeSamples.medium.fonts[key]?.fontSize;
    const extraLarge = sizeSamples["extra-large"].fonts[key]?.fontSize;
    return [key, { medium, extraLarge, grows: Number.isFinite(medium) && Number.isFinite(extraLarge) && extraLarge > medium }];
  }));
  for (const key of scaledTargets) assert.ok(fontComparison[key].grows, `${key} computed text grows from Medium to Extra Large: ${JSON.stringify(fontComparison[key])}`);
  addCheck("four text sizes change computed typography across menu, Dock, window, app, store and three document windows", true, { fontScales: metricFontScales, fontComparison });

  let deletionXL;
  const deletionProbeContext = await browser.newContext({ colorScheme: "light", locale: "zh-TW", viewport: { width: 1440, height: 900 } });
  await deletionProbeContext.addInitScript(font => {
    try {
      if (localStorage.getItem("same-studio-font-size") === null) localStorage.setItem("same-studio-font-size", font);
    } catch { /* The direct page still renders at its fallback size. */ }
  }, "medium");
  const deletionProbePage = await deletionProbeContext.newPage();
  await deletionProbePage.goto(`${base}/delete-account/`, { waitUntil: "domcontentloaded" });
  await deletionProbePage.waitForFunction(() => document.documentElement.dataset.fontSize === "medium");
  await deletionProbePage.locator(".deletion-hero h1").waitFor({ state: "visible" });
  await deletionProbePage.evaluate(async () => { await document.fonts.ready; return true; });
  const deletionMedium = await deletionProbePage.locator(".deletion-hero h1").evaluate(element => Number.parseFloat(getComputedStyle(element).fontSize));
  await deletionProbePage.evaluate(() => localStorage.setItem("same-studio-font-size", "extra-large"));
  await deletionProbePage.reload({ waitUntil: "domcontentloaded" });
  await deletionProbePage.waitForFunction(() => document.documentElement.dataset.fontSize === "extra-large");
  await deletionProbePage.evaluate(async () => { await document.fonts.ready; return true; });
  deletionXL = await deletionProbePage.locator(".deletion-hero h1").evaluate(element => Number.parseFloat(getComputedStyle(element).fontSize));
  assert.ok(deletionXL > deletionMedium, `delete-account title grows at Extra Large (${deletionMedium}px → ${deletionXL}px)`);
  report.appearance.push({ label: "delete account title scaling", medium: deletionMedium, extraLarge: deletionXL });
  addCheck("delete-account title uses the selected text-size preference", true, { medium: deletionMedium, extraLarge: deletionXL });
  await deletionProbeContext.close();

  // Language changes are live state updates. Keep the window manager busy
  // with real retained data so a locale transition cannot silently rebuild it.
  const retainedContact = await win("contact").locator("#contact-message").inputValue();
  const retainedMaparyTab = await win("mapary").locator('.store-window__tabs [role="tab"]').nth(1).getAttribute("aria-selected");
  const localeGeometry = await readBounds("contact");
  for (const locale of localeCodes) {
    await setLocale(locale);
    const sample = await captureComputedAppearance(`locale ${locale}`);
    assert.equal(sample.locale, locale, `${locale}: selected locale is applied to the document`);
    assert.equal((await (await menuButtonFor("support")).innerText()).trim(), labelByLocale[locale].support);
    assert.equal(await win("contact").locator("#contact-message").inputValue(), retainedContact, `${locale}: Contact draft is retained`);
    assert.equal(await win("mapary").locator('.store-window__tabs [role="tab"]').nth(1).getAttribute("aria-selected"), retainedMaparyTab, `${locale}: selected Mapary tab is retained`);
    const bounds = await readBounds("contact");
    for (const key of ["left", "top", "width", "height"]) assert.ok(Math.abs(bounds[key] - localeGeometry[key]) <= 1.5, `${locale}: Contact bounds remain unchanged (${key})`);
    assert.equal(await page.locator('[data-window-id][data-state="open"]').count(), 9, `${locale}: all nine open windows remain mounted`);
  }
  addCheck("all five locales update labels live while preserving Contact and Mapary state", true, { locales: localeCodes, contactDraftLength: retainedContact.length, selectedMaparyTab: retainedMaparyTab });

  // Exercise system-following and explicit light/dark overrides, with an
  // observed CSS transition on the actual desktop wallpaper layer.
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await chooseSetting("theme", "light");
  const transitionBase = await readThemeTransitionSnapshot();
  const transitionFloor = (await readQa()).transitions.length;
  await chooseSetting("theme", "dark");
  await page.waitForFunction(floor => window.__sameStudioNativeWindowQA.transitions.some((item, index) => index >= floor && item.type === "transitionend" && item.property === "opacity" && item.pseudo === "::after" && item.target.includes("studio-desktop__wallpaper")), transitionFloor, { timeout: 5_000 });
  let themeState = await page.evaluate(() => ({ preference: document.documentElement.dataset.themePreference, theme: document.documentElement.dataset.theme }));
  assert.deepEqual(themeState, { preference: "dark", theme: "dark" }, "explicit Dark overrides a light system preference");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await chooseSetting("theme", "light");
  themeState = await page.evaluate(() => ({ preference: document.documentElement.dataset.themePreference, theme: document.documentElement.dataset.theme }));
  assert.deepEqual(themeState, { preference: "light", theme: "light" }, "explicit Light overrides a dark system preference");
  await chooseSetting("theme", "system");
  themeState = await page.evaluate(() => ({ preference: document.documentElement.dataset.themePreference, theme: document.documentElement.dataset.theme }));
  assert.deepEqual(themeState, { preference: "system", theme: "dark" }, "System resolves against the currently emulated dark scheme");
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  themeState = await page.evaluate(() => ({ preference: document.documentElement.dataset.themePreference, theme: document.documentElement.dataset.theme }));
  assert.deepEqual(themeState, { preference: "system", theme: "light" }, "System follows a live color-scheme change");
  const transitionEnd = await readThemeTransitionSnapshot();
  const themeTransitions = (await readQa()).transitions.slice(transitionFloor).filter(item => item.target.includes("studio-desktop__wallpaper") && item.property === "opacity");
  for (const key of ["timeOrigin", "url", "intro"]) assert.equal(transitionEnd[key], transitionBase[key], `theme changes preserve ${key}`);
  assert.deepEqual(transitionEnd.windows, transitionBase.windows, "theme changes preserve every open window geometry");
  assert.ok(themeTransitions.some(item => item.type === "transitionrun") && themeTransitions.some(item => item.type === "transitionend"), "light/dark changes produced a real wallpaper opacity transition");
  report.appearance.push({ label: "theme transition trace", transitions: themeTransitions });
  addCheck("System, Light and Dark preferences resolve correctly and switch without reload or window state loss", true, { themesObserved: ["light", "dark", "system"], transitions: themeTransitions });

  await chooseSetting("theme", "dark");
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await waitForAppearanceMotion();
  await recordDarkContrast();
  await takeScreenshot("dark-nine-window-appearance.png");

  // The setting survives a full navigation, including the document-only
  // deletion page, and returns to the same direct support route on reload.
  await chooseSetting("font", "extra-large");
  const storageState = await page.evaluate(() => ({
    theme: localStorage.getItem("same-studio-theme-v1"),
    font: localStorage.getItem("same-studio-font-size"),
    locale: localStorage.getItem("same-studio-locale-v1"),
  }));
  assert.deepEqual(storageState, { theme: "dark", font: "extra-large", locale: "zh-TW" }, "selected appearance and locale preferences are persisted");
  markNavigationIntent(`${base}/delete-account/`, "direct:delete-account");
  await page.goto(`${base}/delete-account/`, { waitUntil: "domcontentloaded" });
  const deletionHeading = page.locator(".deletion-hero h1");
  await deletionHeading.waitFor({ state: "visible" });
  const mainDeletionXL = await deletionHeading.evaluate(element => Number.parseFloat(getComputedStyle(element).fontSize));
  assert.equal(await page.locator("html").getAttribute("data-font-size"), "extra-large", "document-only deletion route starts with the saved size");
  markNavigationIntent(openRoute("support"), "direct:support-after-delete-account");
  await page.goto(openRoute("support"), { waitUntil: "domcontentloaded" });
  await waitForDesktop("support");
  assert.equal(await page.locator("html").getAttribute("data-theme-preference"), "dark");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  assert.equal(await page.locator("html").getAttribute("data-font-size"), "extra-large");
  assert.equal(await page.locator("html").getAttribute("lang"), "zh-TW");
  await takeScreenshot("direct-support-zh-tw-dark-xl.png");
  await control("support", 1).click();
  await waitForRootClosed();
  assert.equal(mainDeletionXL, deletionXL, "main persisted page and isolated deletion typography render the same Extra Large title size");
  addCheck("Dark, Extra Large and Traditional Chinese persist across direct pages, including delete-account", true, { storageState, deletionXL: mainDeletionXL });

  // Storage values are optional and untrusted. Verify bootstrap behavior in
  // isolated real document contexts, before hydration and first content paint.
  async function runBootstrapCase(name, { theme, font, denyStorage = false, expectedTheme = "dark", expectedPreference = "system", expectedFont = "medium" }) {
    const isolated = await browser.newContext({ colorScheme: "dark", locale: "zh-TW", viewport: { width: 1280, height: 720 } });
    await isolated.addInitScript(({ savedTheme, savedFont, deny }) => {
      if (deny) {
        Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("Storage disabled", "SecurityError"); } });
      } else {
        try {
          if (savedTheme !== undefined) window.localStorage.setItem("same-studio-theme-v1", savedTheme);
          if (savedFont !== undefined) window.localStorage.setItem("same-studio-font-size", savedFont);
        } catch { /* The isolated page still verifies its fallback. */ }
      }
      window.__prepaintPreferenceHistory = [];
      const record = () => {
        const root = document.documentElement;
        window.__prepaintPreferenceHistory.push({
          themePreference: root?.dataset.themePreference ?? null,
          theme: root?.dataset.theme ?? null,
          fontSize: root?.dataset.fontSize ?? null,
          at: performance.now(),
        });
      };
      // At document-start documentElement may not exist yet. Observe the
      // Document node so the pre-paint initializer is still captured without
      // throwing or delaying the bootstrap check until hydration.
      const observer = new MutationObserver(records => {
        const root = document.documentElement;
        if (records.some(change => change.target === root
          || (change.type === "childList" && [...change.addedNodes].some(node => node === root)))) record();
      });
      observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-theme", "data-theme-preference", "data-font-size"] });
      record();
    }, { savedTheme: theme, savedFont: font, deny: denyStorage });
    const isolatedPage = await isolated.newPage();
    const errors = [];
    isolatedPage.on("pageerror", error => errors.push(safeMessage(error.message)));
    isolatedPage.on("console", message => {
      if (message.type() === "error") errors.push(safeMessage(message.text()));
    });
    await isolatedPage.goto(openRoute("support"), { waitUntil: "domcontentloaded" });
    await isolatedPage.waitForFunction(() => document.documentElement.dataset.theme && document.documentElement.dataset.fontSize && document.querySelector("[data-desktop-enhancement='ready']"));
    const result = await isolatedPage.evaluate(() => ({
      preference: document.documentElement.dataset.themePreference,
      theme: document.documentElement.dataset.theme,
      fontSize: document.documentElement.dataset.fontSize,
      history: window.__prepaintPreferenceHistory,
      firstPaint: performance.getEntriesByType("paint").map(item => ({ name: item.name, startTime: item.startTime })),
    }));
    report.appearance.push({ label: `prepaint ${name}`, ...result, runtimeErrors: errors });
    report.errors.push(...errors.map(error => `${name}: ${safeMessage(error)}`));
    assert.equal(result.preference, expectedPreference, `${name}: invalid or denied theme storage safely falls back to System`);
    assert.equal(result.theme, expectedTheme, `${name}: System theme resolves before the desktop is ready`);
    assert.equal(result.fontSize, expectedFont, `${name}: font size is validated before the desktop is ready`);
    assert.equal(errors.length, 0, `${name}: storage failure or untrusted values do not create runtime errors`);
    assert.ok(!result.history.some(item => item.theme === (expectedTheme === "dark" ? "light" : "dark")), `${name}: preference history never records an opposite-theme flash`);
    addCheck(`${name} pre-paint initializer resolves theme/font without a light/dark flash`, true, { theme: result.theme, preference: result.preference, fontSize: result.fontSize, history: result.history, firstPaint: result.firstPaint });
    await isolated.close();
  }

  await runBootstrapCase("invalid stored values", { theme: "untrusted", font: "untrusted", expectedTheme: "dark", expectedPreference: "system" });
  await runBootstrapCase("storage denied", { denyStorage: true, expectedTheme: "dark", expectedPreference: "system" });
  await runBootstrapCase("saved explicit dark and Extra Large", { theme: "dark", font: "extra-large", expectedTheme: "dark", expectedPreference: "dark", expectedFont: "extra-large" });

  // Compact-layout smoke checks include actual Dock and hamburger-menu source
  // frames, and then exercise every requested representative viewport while
  // dark, zh-TW and Extra Large are selected.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector(".studio-desktop")?.dataset.desktopLayout === "single");
  await takeScreenshot("mobile-dark-zh-tw-xl.png");
  await page.bringToFront();
  await page.waitForFunction(() => document.visibilityState === "visible" && document.hasFocus());
  await page.evaluate(() => document.fonts?.ready ?? Promise.resolve());
  let mobileDock = await openFromDock("mapary", { magnify: false });
  await sourceEvidence("mapary", mobileDock.motion, "dock", "opening");
  await minimizeAndRestore("mapary", "dock", await readBounds("mapary"));
  await control("mapary", 2).click();
  await dock("about").click();
  assert.ok(await win("mapary").evaluate(element => !element.hidden && element.inert), "opening another compact window keeps the outgoing Genie visible and inert");
  assert.equal(await page.locator('[data-window-id][data-state="open"]:not([inert])').count(), 1, "compact desktop keeps one interactive window");
  await waitMinimized("mapary");
  await waitMotionIdle("about");
  await closeWindow("about");
  await openFromDock("mapary", { magnify: false });
  await closeWindow("mapary");
  await waitForRootClosed();
  let mobileMenu = await openFromMenu("support");
  await sourceEvidence("support", mobileMenu.motion, "menu", "opening", mobileMenu.sourceLabel);
  await minimizeAndRestore("support", "menu", await readBounds("support"));
  const rotationFloor = await motionCount("support");
  await control("support", 2).click();
  await page.setViewportSize({ width: 844, height: 390 });
  await waitMinimized("support");
  const rotatedMinimize = await waitMotionOutcome("support", rotationFloor);
  assert.equal(rotatedMinimize.outcome, "cancelled", "rotation settles a Genie using the previous viewport");
  await openFromMenu("support");
  await closeWindow("support");
  await waitForRootClosed();
  addCheck("compact Dock and hamburger landings preserve one interactive window and settle across rotation", true, { dock: mobileDock.motion.firstFrameBox, menu: mobileMenu.motion.firstFrameBox });

  for (const [width, height] of responsiveViewports) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(({ width: expectedWidth, height: expectedHeight }) => innerWidth === expectedWidth && innerHeight === expectedHeight, { width, height });
    if (width <= 430) {
      await openFromMenu("support");
    } else {
      await openFromDock("mapary", { magnify: false });
    }
    await ensureNoOverflow(width, height);
    await checkMenuPopoverBounds("font", width, height);
    if (width === 320 || width === 390 || width === 768 || width === 3440) {
      await takeScreenshot(`viewport-${width}x${height}.png`);
    }
    const id = width <= 430 ? "support" : "mapary";
    await closeWindow(id);
    if (width <= 430) await waitForRootClosed();
  }
  addCheck("12 mobile, landscape, tablet, laptop and ultrawide viewports keep windows, menu popovers and all eight Dock targets reachable", report.viewports.length === responsiveViewports.length, { viewports: responsiveViewports });

  // Reduced motion uses local opacity without a moving or deforming frame.
  await page.emulateMedia({ reducedMotion: "reduce" });
  report.explicitReducedMotion = await verifyReducedLifecycle("about");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Final clean-state assertions and the persistent browser/video artifacts.
  assert.equal(await page.locator('[data-window-id][data-state="open"]').count(), 0, "all QA windows are closed at the end of the run");
  const quiescenceHandle = await page.waitForFunction(ids => {
    const windows = [...document.querySelectorAll("[data-window-id]")];
    const qa = window.__sameStudioNativeWindowQA;
    const activeRecords = (qa?.motions ?? []).filter(item => {
      const animationId = item.animation?.id || item.animationId;
      return animationId?.startsWith(`native-window:${item.windowId}:`) && item.outcome === null;
    });
    const activeAnimations = document.getAnimations().filter(animation => {
      const animationId = animation.id || "";
      return ids.some(id => animationId.startsWith(`native-window:${id}:`))
        && (animation.playState === "running" || animation.playState === "pending");
    });
    const idle = windows.length === 13
      && windows.every(element => element.dataset.state === "closed"
        && (element.dataset.windowMotion === undefined || element.dataset.windowMotion === "idle")
        && !element.hasAttribute("data-motion-source"))
      && activeRecords.length === 0
      && activeAnimations.length === 0;
    return idle ? { idle, windowCount: windows.length, activeRecords: activeRecords.length, activeAnimationIds: activeAnimations.map(animation => animation.id || null), phases: windows.map(element => ({ id: element.dataset.windowId, state: element.dataset.state, phase: element.dataset.windowMotion ?? null })) } : false;
  }, windowIds, { timeout: 10_000 });
  const finalQuiescence = await quiescenceHandle.jsonValue();
  await quiescenceHandle.dispose();
  addCheck("all native windows finish closed with no active WAAPI and absent-or-idle motion phases", finalQuiescence.idle, finalQuiescence);
  const finalQa = await readQa();
  report.states = finalQa.states;
  report.transitions = finalQa.transitions;
  report.environmentEvents = finalQa.environmentEvents;
  report.motionSummary = report.motions.map(item => ({ id: item.id, operation: item.operation, animationId: item.animationId, durationMs: item.durationMs, observedElapsedMs: item.metrics?.observedElapsedMs ?? null, outcome: item.outcome, frameSamples: item.metrics?.frameSamples ?? 0, medianFrameMs: item.metrics?.medianFrameMs ?? null, p95FrameMs: item.metrics?.p95FrameMs ?? null }));
  assert.equal(report.errors.length, 0, `no unexpected browser, response, or network errors: ${JSON.stringify(report.errors)}`);
  report.status = report.failures.length === 0 ? "PASS" : "FAIL";
} catch (error) {
  report.status = "FAIL";
  report.runnerError = safeMessage(error?.stack ?? error?.message ?? error);
  report.failures.push({ name: "browser runner fatal error", passed: false, error: report.runnerError });
} finally {
  try {
    if (page) {
      const diagnostics = await page.evaluate(() => window.__sameStudioNativeWindowQA?.snapshot?.() ?? null);
      if (diagnostics) {
        report.environmentEvents = diagnostics.environmentEvents;
        report.states ??= diagnostics.states;
        report.transitions ??= diagnostics.transitions;
        report.cancelledMotionDiagnostics = diagnostics.motions.filter(item => item.outcome === "cancelled" || item.outcome === "rejected");
      }
      const video = page.video();
      await page.close();
      if (video) {
        videoPath = await video.path();
        report.videos.push(relative(process.cwd(), videoPath).split(sep).join("/"));
      }
    }
  } catch (error) {
    report.errors.push(`video capture: ${safeMessage(error?.message ?? error)}`);
  }
  try { await context?.close(); } catch { /* The browser may already have shut down. */ }
  await browser.close();
  report.finishedAt = new Date().toISOString();
  await writeFile(resolve(output, "report.json"), JSON.stringify(report, null, 2), "utf8");
}

const summary = {
  status: report.status,
  engine: report.engine,
  browserVersion: report.browserVersion,
  checks: report.checks.filter(item => item.passed).length,
  failures: report.failures.length,
  runtimeErrors: report.errors.length,
  requestFailures: report.requestFailures.length,
  expectedNavigationAborts: report.navigationAborts.length,
  browserFaviconAborts: report.browserFaviconAborts.length,
  routeDataAborts: report.routeDataAborts.length,
  touchIconProbe: report.assetProbes[0] ?? null,
  fatalError: report.runnerError ?? null,
  viewports: report.viewports.length,
  animations: report.motionSummary?.length ?? report.motions.length,
  artifact: `${report.output}/report.json`,
  video: report.videos[0] ?? null,
};
process.stdout.write(`${JSON.stringify(summary)}\n`);
if (report.status !== "PASS") process.exitCode = 1;
