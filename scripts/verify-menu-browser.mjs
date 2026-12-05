import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const selector = ".desktop-menu";
const languageChevron = `${selector}__language ${selector}__chevron`;
const viewports = [
  [320, 568], [360, 800], [375, 812], [390, 844], [430, 932], [844, 390], [360, 840],
  [720, 900], [600, 960], [768, 1024], [1024, 1366], [1024, 768], [1280, 720], [1366, 768],
  [1440, 900], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160],
];
const quickViewports = [[1280, 720], [320, 568], [844, 390], [1440, 900]];
const locales = ["ko", "en", "ja", "zh-CN", "zh-TW"];

function parseArgs(argv) {
  const options = { output: "outputs/menu-browser", quick: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--quick") options.quick = true;
    else if (arg === "--no-screenshots") options.noScreenshots = true;
    else if (["--url", "--module", "--output"].includes(arg)) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value`);
      options[arg.slice(2)] = value;
    } else throw new Error(`Unknown option: ${arg}`);
  }
  if (!options.help && !options.url) throw new Error("Pass an explicit local URL with --url");
  return options;
}

function usage() {
  return [
    "Usage: npm run test:menu:browser -- --url http://127.0.0.1:3000 [--quick] [--no-screenshots] [--module path] [--output dir]",
    "Checks the desktop menu in WebKit at 19 viewports by default.",
    "Playwright and its browser must already be available; this script never installs or downloads either.",
  ].join("\n");
}

function safeUrl(value) {
  try { const url = new URL(value); return `${url.protocol}//${url.host}${url.pathname}`; }
  catch { return "[unavailable]"; }
}

async function loadPlaywright(modulePath) {
  if (modulePath) return import(pathToFileURL(resolve(modulePath)).href);
  try { return await import("playwright"); }
  catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(resolve(repoRoot, "outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
  }
}

function addCheck(report, name, passed, details = {}) {
  const check = { name, passed: Boolean(passed), ...details };
  report.checks.push(check);
  if (!check.passed) report.failures.push(check);
}

function isCompact(width, height) { return width < 768 || height < 600 || (width < 1200 && height > width); }

function watchPage(page, report, origin) {
  page.on("console", message => {
    if (message.type() === "error") report.consoleErrors.push({ message: message.text(), knownHydration418: /(?:#|error\s*)418\b/i.test(message.text()) });
    else if (message.type() === "warning") report.consoleWarnings.push(message.text());
  });
  page.on("pageerror", error => report.pageErrors.push(error.message));
  page.on("requestfailed", request => report.failedRequests.push({ url: safeUrl(request.url()), error: request.failure()?.errorText ?? "request failed" }));
  page.on("response", response => {
    if (response.status() >= 400 && new URL(response.url()).origin === origin) {
      report.failedResponses.push({ url: safeUrl(response.url()), status: response.status() });
    }
  });
}

async function waitForReady(page) {
  await page.waitForFunction(() => {
    const desktop = document.querySelector(".cinematic-desktop");
    const menu = document.querySelector(".desktop-menu");
    return desktop && menu && !desktop.hasAttribute("inert")
      && !document.querySelector(".cinematic-layer")
      && !document.documentElement.hasAttribute("data-cinematic-intro");
  }, undefined, { timeout: 120_000 });
}

async function waitPopupOpen(page) {
  await page.waitForFunction(() => {
    const popup = document.querySelector(".desktop-menu__languages");
    return popup?.dataset.open === "true" && popup.getAttribute("aria-hidden") === "false" && !popup.hasAttribute("inert");
  });
}

async function waitPopupRemoved(page) {
  await page.waitForFunction(() => !document.querySelector(".desktop-menu__languages"), undefined, { timeout: 2_000 });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) { process.stdout.write(`${usage()}\n`); return; }
  const outputDir = resolve(process.cwd(), options.output);
  const screenshotsDir = resolve(outputDir, "screenshots");
  await mkdir(screenshotsDir, { recursive: true });
  const reportPath = resolve(outputDir, "result.json");
  const matrix = options.quick ? quickViewports : viewports;
  const report = {
    status: "RUNNING", startedAt: new Date().toISOString(), engine: "WebKit", target: safeUrl(options.url),
    mode: options.quick ? "quick" : "full", viewportCount: matrix.length, results: [], checks: [],
    consoleErrors: [], consoleWarnings: [], pageErrors: [], failedRequests: [], failedResponses: [], failures: [],
    output: relative(repoRoot, outputDir).split(sep).join("/"),
  };
  let browser;
  const contexts = [];
  try {
    const { webkit } = await loadPlaywright(options.module);
    browser = await webkit.launch();
    report.browserVersion = browser.version();
    const context = await browser.newContext({ locale: "ko-KR", timezoneId: "Asia/Seoul", viewport: { width: 1280, height: 720 } });
    contexts.push(context);
    const page = await context.newPage();
    const origin = new URL(options.url).origin;
    watchPage(page, report, origin);
    await page.addInitScript(() => {
      const tracker = { starts: 0, active: false };
      const update = () => {
        const active = document.documentElement?.hasAttribute("data-cinematic-intro") || Boolean(document.querySelector(".cinematic-layer"));
        if (active && !tracker.active) tracker.starts += 1;
        tracker.active = Boolean(active);
      };
      Object.defineProperty(window, "__menuIntroTracker", { value: tracker });
      new MutationObserver(update).observe(document, { attributes: true, attributeFilter: ["data-cinematic-intro", "class"], childList: true, subtree: true });
      document.addEventListener("DOMContentLoaded", update);
      update();
    });

    await page.goto(options.url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await waitForReady(page);
    const initialIntroStarts = await page.evaluate(() => window.__menuIntroTracker.starts);
    await page.evaluate(async () => { await document.fonts.ready; });
    const brand = page.locator(`${selector}__brand`);
    const brandInfo = await brand.evaluate(async anchor => {
      const image = anchor.querySelector("img");
      if (image) await image.decode().catch(() => undefined);
      return { href: anchor.getAttribute("href"), text: anchor.innerText.trim(), alt: image?.alt,
        src: image?.getAttribute("src"), complete: image?.complete, naturalWidth: image?.naturalWidth,
        naturalHeight: image?.naturalHeight, width: image?.getBoundingClientRect().width, height: image?.getBoundingClientRect().height };
    });
    addCheck(report, "brand-home-link-and-accessible-text", brandInfo.href === "/" && brandInfo.text === "SAME STUDIO" && brandInfo.alt === "", brandInfo);
    addCheck(report, "24px brand image decodes the approved 96px source", brandInfo.width === 24 && brandInfo.height === 24
      && brandInfo.complete && brandInfo.src === "/assets/favicon/orbit-v1/favicon-96x96.png"
      && brandInfo.naturalWidth === 96 && brandInfo.naturalHeight === 96, brandInfo);
    addCheck(report, "brand-accessible-name", await page.getByRole("link", { name: "SAME STUDIO", exact: true }).count() === 1);
    const languageIcons = await page.locator(`${selector}__language > button`).evaluate(button => {
      const box = button.getBoundingClientRect();
      return ["globe", "chevron"].map(name => {
        const icon = button.querySelector(`.desktop-menu__${name}`);
        const iconBox = icon?.getBoundingClientRect();
        return { name, present: Boolean(icon), ariaHidden: icon?.getAttribute("aria-hidden"), focusable: icon?.getAttribute("focusable"),
          width: iconBox?.width, height: iconBox?.height,
          centered: Boolean(iconBox && Math.abs((iconBox.top + iconBox.height / 2) - (box.top + box.height / 2)) <= 1) };
      });
    });
    addCheck(report, "language-globe-and-chevron-are-centered-decorative-svg", languageIcons.length === 2
      && languageIcons.every(icon => icon.present && icon.ariaHidden === "true" && icon.focusable === "false" && icon.centered), { languageIcons });
    addCheck(report, "language-svg-icons-keep-16px-and-12px-sizes", languageIcons[0]?.width === 16 && languageIcons[0]?.height === 16
      && languageIcons[1]?.width === 12 && languageIcons[1]?.height === 12, { languageIcons });

    const nav = page.locator(`${selector}__items`);
    for (const [width, height] of matrix) {
      await page.setViewportSize({ width, height });
      const compact = isCompact(width, height);
      await page.waitForFunction(expected => document.querySelector(".studio-desktop")?.dataset.desktopLayout === expected,
        compact ? "single" : "floating", { timeout: 10_000 });
      const toggle = page.locator(`${selector}__toggle`);
      const trigger = page.locator(`${selector}__language > button`);
      if (compact) {
        addCheck(report, `${width}x${height}-hamburger-visible`, await toggle.isVisible());
        await toggle.click();
        await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "true");
        addCheck(report, `${width}x${height}-compact-navigation-opens`, await nav.isVisible());
      } else addCheck(report, `${width}x${height}-desktop-navigation-visible`, await nav.isVisible());

      const geometry = await page.evaluate(() => {
        const rect = element => { const { left, top, right, bottom, width, height } = element.getBoundingClientRect(); return { left, top, right, bottom, width, height }; };
        const root = document.documentElement;
        return { viewport: { width: innerWidth, height: innerHeight }, document: { clientWidth: root.clientWidth, scrollWidth: root.scrollWidth, bodyScrollWidth: document.body.scrollWidth },
          header: rect(document.querySelector(".desktop-menu")), nav: rect(document.querySelector(".desktop-menu__items")),
          layout: document.querySelector(".studio-desktop")?.dataset.desktopLayout };
      });
      const result = { viewport: `${width}x${height}`, compact, geometry, animations: [], checks: [] };
      report.results.push(result);
      addCheck(report, `${width}x${height}-layout-mode`, geometry.layout === (compact ? "single" : "floating"), { layout: geometry.layout });
      addCheck(report, `${width}x${height}-no-horizontal-overflow`, geometry.document.scrollWidth <= geometry.document.clientWidth + 1 && geometry.document.bodyScrollWidth <= geometry.document.clientWidth + 1, geometry.document);
      if (width === 1280 && height === 720) addCheck(report, "fine-pointer-header-is-38px", Math.abs(geometry.header.height - 38) <= 1, { height: geometry.header.height });

      const navButtons = page.locator(`${selector}__items > :is(button, a[data-document-link]), ${selector}__language > button`);
      addCheck(report, `${width}x${height}-all-five-navigation-actions`, await navButtons.count() === 5);
      if (compact) {
        const targetSizes = await navButtons.evaluateAll(items => items.map(item => ({ width: item.getBoundingClientRect().width, height: item.getBoundingClientRect().height })));
        addCheck(report, `${width}x${height}-compact-targets-at-least-44px`, targetSizes.every(box => box.width >= 44 && box.height >= 44), { targetSizes });
      }

      await trigger.click();
      await waitPopupOpen(page);
      await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitemradio");
      await page.waitForFunction(css => (document.querySelector(css)?.getAnimations() ?? []).every(animation => animation.playState !== "running"), languageChevron);
      const openChevron = await page.locator(languageChevron).evaluate(icon => getComputedStyle(icon).transform);
      const openMatrix = openChevron.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      addCheck(report, `${width}x${height}-open-chevron-rotates-180-degrees`, openMatrix.length >= 4 && openMatrix[0] < -0.99 && openMatrix[3] < -0.99, { transform: openChevron });
      const popup = page.locator(`${selector}__languages`);
      const popupInfo = await popup.evaluate((element, isCompactLayout) => {
        const box = element.getBoundingClientRect();
        const navBox = element.closest(".desktop-menu__items").getBoundingClientRect();
        return { bounds: { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, scrollHeight: element.scrollHeight,
          clientHeight: element.clientHeight, ariaHidden: element.getAttribute("aria-hidden"), inert: element.hasAttribute("inert"),
          clip: isCompactLayout ? { left: navBox.left, top: navBox.top, right: navBox.right, bottom: navBox.bottom } : { left: 0, top: 0, right: innerWidth, bottom: innerHeight },
          animations: element.getAnimations().map(animation => ({ name: animation.animationName, playState: animation.playState,
            duration: animation.effect?.getTiming().duration ?? null })) };
      }, compact);
      result.animations = popupInfo.animations;
      const clipInside = popupInfo.clip.left >= -1 && popupInfo.clip.right <= width + 1 && popupInfo.clip.top >= -1 && popupInfo.clip.bottom <= height + 1;
      const popupIntersectsClip = popupInfo.bounds.left < popupInfo.clip.right && popupInfo.bounds.right > popupInfo.clip.left
        && popupInfo.bounds.top < popupInfo.clip.bottom && popupInfo.bounds.bottom > popupInfo.clip.top;
      addCheck(report, `${width}x${height}-open-language-popup-and-clip-inside-viewport`, clipInside && popupIntersectsClip, popupInfo);
      addCheck(report, `${width}x${height}-open-popup-animation-is-180ms`, popupInfo.animations.some(animation => animation.name === "desktop-language-open" && Math.abs(animation.duration - 180) <= 1), popupInfo.animations);
      const radios = page.locator(`${selector}__languages [role="menuitemradio"]`);
      addCheck(report, `${width}x${height}-five-language-options`, await radios.count() === 5);
      addCheck(report, `${width}x${height}-single-current-language-check`, await page.locator(`${selector}__languages [role="menuitemradio"][aria-checked="true"]`).count() === 1);
      const reachable = [];
      for (const code of locales) {
        const option = page.locator(`${selector}__languages [role="menuitemradio"][lang="${code}"]`);
        await option.scrollIntoViewIfNeeded();
        reachable.push({ locale: code, ...(await option.evaluate((node, isCompactLayout) => {
          const box = node.getBoundingClientRect(), popupBox = node.closest(".desktop-menu__languages").getBoundingClientRect();
          const navBox = node.closest(".desktop-menu__items").getBoundingClientRect();
          const clip = isCompactLayout ? { left: Math.max(0, popupBox.left, navBox.left), top: Math.max(0, popupBox.top, navBox.top),
            right: Math.min(innerWidth, popupBox.right, navBox.right), bottom: Math.min(innerHeight, popupBox.bottom, navBox.bottom) }
            : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
          return { box: { x: box.x, y: box.y, width: box.width, height: box.height },
            reachable: box.width >= 1 && box.height >= 1 && box.left >= clip.left - 1 && box.right <= clip.right + 1
              && box.top >= clip.top - 1 && box.bottom <= clip.bottom + 1 };
        }, compact)) });
      }
      addCheck(report, `${width}x${height}-all-options-reachable-after-scroll`, reachable.every(option => option.reachable), { reachable });
      if (compact) {
        const touchSizes = await radios.evaluateAll(items => items.map(item => ({ width: item.getBoundingClientRect().width, height: item.getBoundingClientRect().height })));
        addCheck(report, `${width}x${height}-language-options-at-least-44px`, touchSizes.every(box => box.width >= 44 && box.height >= 44), { touchSizes });
      }
      await page.keyboard.press("ArrowDown");
      addCheck(report, `${width}x${height}-arrow-down-roving-focus`, await page.evaluate(() => document.activeElement?.getAttribute("lang")) === "en");
      await page.keyboard.press("ArrowUp");
      addCheck(report, `${width}x${height}-arrow-up-roving-focus`, await page.evaluate(() => document.activeElement?.getAttribute("lang")) === "ko");
      await page.keyboard.press("Home");
      addCheck(report, `${width}x${height}-home-focuses-first-locale`, await page.evaluate(() => document.activeElement?.getAttribute("lang")) === "ko");
      await page.keyboard.press("End");
      addCheck(report, `${width}x${height}-end-focuses-last-locale`, await page.evaluate(() => document.activeElement?.getAttribute("lang")) === "zh-TW");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => {
        const element = document.querySelector(".desktop-menu__languages");
        return element?.dataset.open === "false" && element.getAttribute("aria-hidden") === "true" && element.hasAttribute("inert");
      });
      const closing = await popup.evaluate(element => ({ open: element.dataset.open, ariaHidden: element.getAttribute("aria-hidden"), inert: element.hasAttribute("inert"),
        animations: element.getAnimations().map(animation => ({ name: animation.animationName, playState: animation.playState, duration: animation.effect?.getTiming().duration ?? null })) }));
      addCheck(report, `${width}x${height}-closing-phase-is-inert`, closing.open === "false" && closing.ariaHidden === "true" && closing.inert, closing);
      addCheck(report, `${width}x${height}-close-popup-animation-is-140ms`, closing.animations.some(animation => animation.name === "desktop-language-close" && Math.abs(animation.duration - 140) <= 1), closing.animations);
      result.closing = closing;
      await waitPopupRemoved(page);
      addCheck(report, `${width}x${height}-popup-removed-after-close`, true);
      await page.waitForFunction(css => (document.querySelector(css)?.getAnimations() ?? []).every(animation => animation.playState !== "running"), languageChevron);
      const closedChevron = await page.locator(languageChevron).evaluate(icon => getComputedStyle(icon).transform);
      addCheck(report, `${width}x${height}-closed-chevron-returns-to-neutral`, closedChevron === "none", { transform: closedChevron });
      if (compact) {
        addCheck(report, `${width}x${height}-escape-restores-language-focus`, await page.evaluate(() => document.activeElement?.matches(".desktop-menu__language > button")));
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "false");
        addCheck(report, `${width}x${height}-second-escape-restores-hamburger`, await page.evaluate(() => document.activeElement?.matches(".desktop-menu__toggle")));
      } else addCheck(report, `${width}x${height}-escape-restores-language-trigger`, await page.evaluate(() => document.activeElement?.matches(".desktop-menu__language > button")));
      if (!options.noScreenshots) await page.screenshot({ path: resolve(screenshotsDir, `menu-${width}x${height}.png`) });
    }

    await page.setViewportSize({ width: 320, height: 180 });
    await page.waitForFunction(() => document.querySelector(".studio-desktop")?.dataset.desktopLayout === "single");
    await page.locator(`${selector}__toggle`).click();
    await page.locator(`${selector}__language > button`).click();
    await waitPopupOpen(page);
    const shortPopup = page.locator(`${selector}__languages`);
    const shortInfo = await shortPopup.evaluate(element => ({ scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
    addCheck(report, "short-viewport-language-list-scrolls", shortInfo.scrollHeight > shortInfo.clientHeight, shortInfo);
    const shortReachable = [];
    for (const code of locales) {
      const option = page.locator(`${selector}__languages [role="menuitemradio"][lang="${code}"]`);
      await option.scrollIntoViewIfNeeded();
      shortReachable.push(await option.evaluate(node => {
        const box = node.getBoundingClientRect(), popup = node.closest(".desktop-menu__languages").getBoundingClientRect();
        const navBox = node.closest(".desktop-menu__items").getBoundingClientRect();
        const clip = { left: Math.max(0, popup.left, navBox.left), top: Math.max(0, popup.top, navBox.top),
          right: Math.min(innerWidth, popup.right, navBox.right), bottom: Math.min(innerHeight, popup.bottom, navBox.bottom) };
        return box.width >= 1 && box.height >= 1 && box.left >= clip.left - 1 && box.right <= clip.right + 1
          && box.top >= clip.top - 1 && box.bottom <= clip.bottom + 1;
      }));
    }
    addCheck(report, "short-viewport-all-five-language-options-reachable", shortReachable.every(Boolean), { shortReachable });
    await page.keyboard.press("Escape");
    await waitPopupRemoved(page);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "false");

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForFunction(() => document.querySelector(".studio-desktop")?.dataset.desktopLayout === "floating");
    const trigger = page.locator(`${selector}__language > button`);
    await trigger.click();
    await waitPopupOpen(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.querySelector(".studio-desktop")?.dataset.desktopLayout === "single");
    await waitPopupRemoved(page);
    addCheck(report, "resize-to-compact-restores-hamburger-focus", await page.evaluate(() => document.activeElement?.matches(".desktop-menu__toggle")));

    const toggle = page.locator(`${selector}__toggle`);
    await toggle.click();
    await trigger.click();
    await waitPopupOpen(page);
    await page.keyboard.press("Escape");
    await waitPopupRemoved(page);
    addCheck(report, "first-escape-closes-popup-keeps-compact-nav-open", await nav.evaluate(element => element.dataset.expanded === "true")
      && await page.evaluate(() => document.activeElement?.matches(".desktop-menu__language > button")));
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "false");
    addCheck(report, "second-escape-closes-compact-nav-restores-toggle", await page.evaluate(() => document.activeElement?.matches(".desktop-menu__toggle")));

    await toggle.click();
    await trigger.click();
    await waitPopupOpen(page);
    await trigger.click();
    await page.waitForFunction(() => document.querySelector(".desktop-menu__languages")?.dataset.open === "false");
    await waitPopupRemoved(page);
    addCheck(report, "trigger-reclick-closes-popup-and-restores-trigger-focus", await page.evaluate(() => !document.querySelector(".desktop-menu__languages")
      && document.activeElement?.matches(".desktop-menu__language > button")));
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "false");
    addCheck(report, "escape-after-trigger-reclick-closes-compact-nav", await page.evaluate(() => document.activeElement?.matches(".desktop-menu__toggle")));

    await toggle.click();
    await trigger.click();
    await waitPopupOpen(page);
    await page.mouse.click(2, 842);
    await waitPopupRemoved(page);
    addCheck(report, "outside-pointer-closes-popup-and-nav", await nav.evaluate(element => element.dataset.expanded === "false"));

    await toggle.click();
    await trigger.click();
    await waitPopupOpen(page);
    await page.keyboard.press("Tab");
    await waitPopupRemoved(page);
    addCheck(report, "tab-exit-closes-nav-and-leaves-focus-outside", await nav.evaluate(element => element.dataset.expanded === "false")
      && await page.evaluate(() => !document.querySelector(".desktop-menu__container")?.contains(document.activeElement)));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForFunction(() => document.querySelector(".studio-desktop")?.dataset.desktopLayout === "floating");
    for (let i = 0; i < 40; i += 1) await trigger.click();
    await waitPopupRemoved(page);
    addCheck(report, "twenty-rapid-toggle-cycles-leave-no-popup", await page.evaluate(() => !document.querySelector(".desktop-menu__languages")));

    await page.emulateMedia({ reducedMotion: "reduce" });
    await trigger.click();
    await waitPopupOpen(page);
    const reducedDuration = await page.locator(`${selector}__languages`).evaluate(element => getComputedStyle(element).animationDuration);
    addCheck(report, "reduced-motion-uses-short-popup-animation", Number.parseFloat(reducedDuration) <= 0.002, { duration: reducedDuration });
    await page.keyboard.press("Escape");
    await waitPopupRemoved(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });

    const contactButton = page.locator('[data-dock-id="contact"]');
    await contactButton.click();
    await page.waitForFunction(() => document.querySelector('[data-window-id="contact"]')?.dataset.state === "open");
    await page.locator("#contact-appId").selectOption("mapary");
    await page.locator("#contact-subject").fill("Menu QA draft");
    await page.locator("#contact-email").fill("qa@example.invalid");
    await page.locator("#contact-message").fill("Preserve this draft across locale changes.");
    const expectedDraft = { appId: "mapary", subject: "Menu QA draft", email: "qa@example.invalid", message: "Preserve this draft across locale changes." };
    for (const locale of ["en", "ja", "zh-CN", "zh-TW", "ko"]) {
      await trigger.click();
      await waitPopupOpen(page);
      await page.locator(`${selector}__languages [role="menuitemradio"][lang="${locale}"]`).click();
      await page.waitForFunction(code => document.documentElement.lang === code, locale);
      await waitPopupRemoved(page);
      const state = await page.evaluate(() => ({ draft: { appId: document.querySelector("#contact-appId")?.value,
        subject: document.querySelector("#contact-subject")?.value, email: document.querySelector("#contact-email")?.value,
        message: document.querySelector("#contact-message")?.value }, windowState: document.querySelector('[data-window-id="contact"]')?.dataset.state,
        hidden: document.querySelector('[data-window-id="contact"]')?.hasAttribute("hidden"), ariaHidden: document.querySelector('[data-window-id="contact"]')?.getAttribute("aria-hidden"),
        inert: document.querySelector('[data-window-id="contact"]')?.hasAttribute("inert"), visible: Boolean(document.querySelector('[data-window-id="contact"]')?.getBoundingClientRect().width),
        lang: document.documentElement.lang, introActive: document.documentElement.hasAttribute("data-cinematic-intro") || Boolean(document.querySelector(".cinematic-layer")),
        introStarts: window.__menuIntroTracker.starts }));
      addCheck(report, `locale-${locale}-preserves-open-contact-draft`, JSON.stringify(state.draft) === JSON.stringify(expectedDraft)
        && state.windowState === "open" && !state.hidden && !state.inert && state.visible && (state.ariaHidden === null || state.ariaHidden === "false") && state.lang === locale
        && !state.introActive && state.introStarts === initialIntroStarts, state);
    }

    const touchContext = await browser.newContext({ locale: "ko-KR", viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    contexts.push(touchContext);
    const touchPage = await touchContext.newPage();
    watchPage(touchPage, report, origin);
    await touchPage.goto(options.url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await waitForReady(touchPage);
    const input = await touchPage.evaluate(() => ({ coarse: matchMedia("(pointer: coarse)").matches, anyCoarse: matchMedia("(any-pointer: coarse)").matches,
      headerHeight: document.querySelector(".desktop-menu").getBoundingClientRect().height }));
    addCheck(report, "touch-context-emulates-coarse-pointer", input.coarse || input.anyCoarse, input);
    addCheck(report, "coarse-pointer-menu-header-at-least-44px", input.headerHeight >= 44, input);
    await touchPage.locator(`${selector}__toggle`).tap();
    await touchPage.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "true");
    const touchTargets = await touchPage.locator(`${selector}__items > :is(button, a[data-document-link]), ${selector}__language > button`).evaluateAll(items => items.map(item => ({ width: item.getBoundingClientRect().width, height: item.getBoundingClientRect().height })));
    addCheck(report, "touch-menu-actions-at-least-44px", touchTargets.every(box => box.width >= 44 && box.height >= 44), { touchTargets });
    await touchPage.locator(`${selector}__language > button`).tap();
    await waitPopupOpen(touchPage);
    await touchPage.waitForFunction(() => (document.querySelector(".desktop-menu__languages")?.getAnimations() ?? []).every(animation => animation.playState !== "running"));
    await touchPage.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitemradio");
    const focusBeforeTouchHamburger = await touchPage.evaluate(() => ({ tag: document.activeElement?.tagName, className: document.activeElement?.className,
      role: document.activeElement?.getAttribute("role"), lang: document.activeElement?.getAttribute("lang"),
      isRadio: document.activeElement?.matches('[role="menuitemradio"]'), navExpanded: document.querySelector(".desktop-menu__items")?.dataset.expanded }));
    const touchLanguages = await touchPage.locator(`${selector}__languages [role="menuitemradio"]`).evaluateAll(items => items.map(item => ({ width: item.getBoundingClientRect().width, height: item.getBoundingClientRect().height })));
    addCheck(report, "touch-language-options-at-least-44px", touchLanguages.length === 5 && touchLanguages.every(box => box.width >= 44 && box.height >= 44), { touchLanguages });
    await touchPage.locator(`${selector}__toggle`).tap();
    await waitPopupRemoved(touchPage);
    await touchPage.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "false");
    const focusAfterTouchHamburger = await touchPage.evaluate(() => ({ tag: document.activeElement?.tagName, className: document.activeElement?.className,
      role: document.activeElement?.getAttribute("role"), lang: document.activeElement?.getAttribute("lang"),
      isToggle: document.activeElement?.matches(".desktop-menu__toggle"), navExpanded: document.querySelector(".desktop-menu__items")?.dataset.expanded }));
    addCheck(report, "touch-hamburger-closes-language-popup-and-restores-focus", focusAfterTouchHamburger.isToggle,
      { before: focusBeforeTouchHamburger, after: focusAfterTouchHamburger });
    await touchPage.locator(`${selector}__toggle`).tap();
    await touchPage.locator(`${selector}__language > button`).tap();
    await waitPopupOpen(touchPage);
    await touchPage.waitForFunction(() => (document.querySelector(".desktop-menu__languages")?.getAnimations() ?? []).every(animation => animation.playState !== "running"));
    await touchPage.locator(`${selector}__languages [role="menuitemradio"][lang="en"]`).tap();
    await touchPage.waitForFunction(() => document.documentElement.lang === "en");
    await waitPopupRemoved(touchPage);
    await touchPage.locator(`${selector}__language > button`).tap();
    await waitPopupOpen(touchPage);
    const touchSelectedLocale = await touchPage.locator(`${selector}__languages [role="menuitemradio"][aria-checked="true"]`).getAttribute("lang");
    addCheck(report, "touch-language-selection-checks-current-locale", touchSelectedLocale === "en", { selectedLocale: touchSelectedLocale });
    await touchPage.locator(`${selector}__toggle`).tap();
    await waitPopupRemoved(touchPage);
    await touchPage.waitForFunction(() => document.querySelector(".desktop-menu__items")?.dataset.expanded === "false");
    const focusAfterTouchClose = await touchPage.evaluate(() => ({ tag: document.activeElement?.tagName, className: document.activeElement?.className,
      role: document.activeElement?.getAttribute("role"), lang: document.activeElement?.getAttribute("lang"),
      isToggle: document.activeElement?.matches(".desktop-menu__toggle"), navExpanded: document.querySelector(".desktop-menu__items")?.dataset.expanded }));
    addCheck(report, "touch-hamburger-closes-menu-and-restores-focus", focusAfterTouchClose.isToggle, { after: focusAfterTouchClose });
    const navigationPromise = page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 30_000 });
    await brand.click();
    await navigationPromise;
    addCheck(report, "brand-link-replays-home-intro", await page.evaluate(() => window.__menuIntroTracker?.active === true && window.__menuIntroTracker?.starts >= 1));
    await waitForReady(page);

    for (const error of report.consoleErrors) report.failures.push({ name: "console-error", ...error });
    for (const error of report.pageErrors) report.failures.push({ name: "page-error", error });
    for (const request of report.failedRequests) {
      if (!/ERR_ABORTED/i.test(request.error)) report.failures.push({ name: "failed-request", ...request });
    }
    for (const response of report.failedResponses) report.failures.push({ name: "failed-response", ...response });
  } catch (error) {
    report.failures.push({ name: "runner-error", message: error?.stack ?? String(error) });
  } finally {
    for (const context of contexts) await context.close().catch(() => undefined);
    await browser?.close().catch(() => undefined);
    report.finishedAt = new Date().toISOString();
    report.status = report.failures.length ? "FAIL" : "PASS";
    await mkdir(outputDir, { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    process.stdout.write(`${report.status}: ${report.failures.length} failure(s); ${report.results.length}/${report.viewportCount} viewport(s).\n${relative(repoRoot, reportPath).split(sep).join("/")}\n`);
    if (report.failures.length) process.exitCode = 1;
  }
}

main().catch(error => { process.stderr.write(`${error?.stack ?? String(error)}\n${usage()}\n`); process.exitCode = 2; });
