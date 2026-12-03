import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync } from "node:fs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundledBrowsers = resolve(repoRoot, "outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(bundledBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH = bundledBrowsers;
const dockSelector = ".studio-desktop__dock";
const dockIds = ["mapary", "pulto", "zestoc", "drum", "game", "apps", "about", "contact"];
const fullViewports = [
  [320, 568], [360, 800], [375, 812], [390, 844], [430, 932], [844, 390], [360, 840],
  [720, 900], [600, 960], [768, 1024], [1024, 1366], [1024, 768], [1280, 720], [1366, 768],
  [1440, 900], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160],
];
const quickViewports = [[1280, 720], [320, 568], [844, 390], [1440, 900]];

function parseArgs(argv) {
  const options = { quick: false, screenshots: true, engine: "webkit", output: "outputs/dock-browser" };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--quick") options.quick = true;
    else if (arg === "--no-screenshots") options.screenshots = false;
    else if (["--url", "--module", "--engine", "--output"].includes(arg)) {
      const value = argv[++index];
      if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value`);
      options[arg.slice(2)] = value;
    } else throw new Error(`Unknown option: ${arg}`);
  }
  if (!options.help && !options.url) throw new Error("Pass an explicit local URL with --url");
  if (!["webkit", "msedge"].includes(options.engine)) throw new Error("Use --engine webkit or --engine msedge");
  return options;
}

function usage() { return [
  "Usage: npm run test:dock:browser -- --url http://127.0.0.1:3000 [--engine webkit|msedge] [--quick] [--no-screenshots] [--module path] [--output dir]",
  "Runs 19 viewport checks by default. Use --quick for four representative sizes.",
  "Playwright must already be available locally. This script never installs packages or downloads browsers.",
].join("\n"); }

function safeUrl(value) { try { const url = new URL(value); return `${url.protocol}//${url.host}${url.pathname}`; } catch { return "[unavailable]"; } }

function safeMessage(value) { return String(value).replace(/https?:\/\/[^\s)]+/g, match => safeUrl(match)); }
function isCompact(width, height) { return width < 768 || height < 600 || (width < 1200 && height > width); }
function rectInside(inner, outer, tolerance = 1) { return inner.left >= outer.left - tolerance && inner.right <= outer.right + tolerance; }

function intersects(a, b) { return a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5; }

async function loadPlaywright(modulePath) {
  if (modulePath) return import(pathToFileURL(resolve(modulePath)).href);
  try { return await import("playwright"); }
  catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(resolve(repoRoot, "outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
  }
}

async function settleDock(page) {
  await page.waitForFunction(selector => {
    const dock = document.querySelector(selector);
    return Boolean(dock?.getBoundingClientRect().width && !dock.getAnimations().some(animation => animation.playState === "running")
      && Number.parseFloat(getComputedStyle(dock).opacity) >= 0.99);
  }, dockSelector, { timeout: 15_000 });
}

async function resetMagnification(page) {
  await page.mouse.move(2, 2);
  await page.waitForFunction(selector => [...document.querySelectorAll(`${selector} .studio-desktop__dock-icon`)]
    .every(icon => Math.abs((Number.parseFloat(getComputedStyle(icon).getPropertyValue("--dock-scale")) || 1) - 1) < 0.01),
  dockSelector, { timeout: 5_000 });
}

async function readGeometry(page) {
  return page.locator(dockSelector).evaluate(dock => {
    const rect = node => { const { left, top, right, bottom, width, height } = node.getBoundingClientRect(); return { left, top, right, bottom, width, height }; };
    const style = node => { const css = getComputedStyle(node); return { display: css.display, overflowX: css.overflowX,
      overflowY: css.overflowY, margin: css.margin, padding: css.padding, gap: css.gap, transform: css.transform,
      objectFit: css.objectFit, alignItems: css.alignItems, justifyContent: css.justifyContent }; };
    const box = rect(dock);
    const buttons = [...dock.querySelectorAll("button[data-dock-id]")].map(button => {
      const icon = button.querySelector(".studio-desktop__dock-icon");
      const label = button.querySelector(".studio-desktop__dock-label");
      const image = icon?.querySelector("img");
      return { id: button.dataset.dockId, ariaLabel: button.getAttribute("aria-label"), button: rect(button),
        icon: icon ? rect(icon) : null, label: label ? rect(label) : null, buttonStyle: style(button), iconStyle: icon ? style(icon) : null,
        scale: icon ? Number.parseFloat(getComputedStyle(icon).getPropertyValue("--dock-scale")) || 1 : 1,
        image: image ? { complete: image.complete, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
          rendered: rect(image), objectFit: getComputedStyle(image).objectFit } : null };
    });
    const root = document.documentElement;
    return {
      viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
      document: { clientWidth: root.clientWidth, scrollWidth: root.scrollWidth, bodyScrollWidth: document.body?.scrollWidth ?? 0 },
      layout: document.querySelector(".studio-desktop")?.dataset.desktopLayout ?? null,
      input: { hoverFine: matchMedia("(hover: hover) and (pointer: fine)").matches,
        coarsePointer: matchMedia("(any-pointer: coarse)").matches, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches },
      dock: box, dockStyle: style(dock), buttons,
    };
  });
}

async function clippedAncestors(page, itemId) {
  return page.locator(`${dockSelector} [data-dock-id="${itemId}"] .studio-desktop__dock-icon`).evaluate((icon, selector) => {
    const target = icon.getBoundingClientRect();
    const clipped = [];
    for (let ancestor = icon.parentElement; ancestor; ancestor = ancestor.parentElement) {
      const css = getComputedStyle(ancestor), box = ancestor.getBoundingClientRect();
      if (["hidden", "clip"].includes(css.overflowX) && (target.left < box.left - 1 || target.right > box.right + 1)) clipped.push(ancestor.className || ancestor.tagName);
      if (["hidden", "clip"].includes(css.overflowY) && (target.top < box.top - 1 || target.bottom > box.bottom + 1)) clipped.push(ancestor.className || ancestor.tagName);
      if (ancestor.matches(selector)) break;
    }
    return clipped;
  }, dockSelector);
}

function addCheck(report, viewportResult, name, passed, details = {}) {
  const check = { name, passed: Boolean(passed), ...details };
  viewportResult.checks.push(check);
  if (!check.passed) report.failures.push({ viewport: viewportResult.viewport, ...check });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) { process.stdout.write(`${usage()}\n`); return; }
  const outputDir = resolve(process.cwd(), options.output);
  const screenshotsDir = resolve(outputDir, "screenshots");
  await mkdir(screenshotsDir, { recursive: true });
  const reportPath = resolve(outputDir, "result.json");
  const viewports = options.quick ? quickViewports : fullViewports;
  const report = {
    status: "RUNNING", startedAt: new Date().toISOString(), engine: options.engine === "webkit" ? "WebKit" : "Edge",
    platform: process.platform,
    target: safeUrl(options.url), mode: options.quick ? "quick" : "full",
    input: { locale: "ko-KR", deviceScaleFactor: 1, touchEnabled: false, reducedMotion: "no-preference" }, viewportCount: viewports.length,
    results: [], consoleErrors: [], pageErrors: [], failedRequests: [], failures: [],
    output: relative(repoRoot, outputDir).split(sep).join("/"),
  };
  let browser;
  try {
    const { chromium, webkit } = await loadPlaywright(options.module);
    browser = options.engine === "msedge" ? await chromium.launch({ channel: "msedge" }) : await webkit.launch();
    report.browserVersion = browser.version();
    const context = await browser.newContext({
      locale: report.input.locale,
      deviceScaleFactor: report.input.deviceScaleFactor,
      reducedMotion: report.input.reducedMotion,
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();
    page.on("console", message => {
      if (message.type() !== "error") return;
      const value = safeMessage(message.text());
      report.consoleErrors.push({ message: value, knownHydration418: /(?:#|error\s*)418\b/i.test(value) });
    });
    page.on("pageerror", error => report.pageErrors.push(safeMessage(error.message)));
    page.on("requestfailed", request => report.failedRequests.push({ url: safeUrl(request.url()), error: safeMessage(request.failure()?.errorText ?? "request failed") }));
    await page.goto(options.url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForFunction(selector => {
      const dock = document.querySelector(selector), desktop = dock?.closest(".cinematic-desktop"), rect = dock?.getBoundingClientRect();
      return dock && desktop && !desktop.hasAttribute("inert") && !document.querySelector(".cinematic-layer")
        && !document.documentElement.hasAttribute("data-cinematic-intro") && rect.width > 0 && rect.height > 0;
    }, dockSelector, { timeout: 120_000 });
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.locator(`${dockSelector} img`).evaluateAll(images => Promise.all(images.map(image => image.decode().catch(() => undefined))));

    for (const [width, height] of viewports) {
      await page.mouse.move(2, 2);
      await page.setViewportSize({ width, height });
      const compact = isCompact(width, height);
      await page.waitForFunction(expected => document.querySelector(".studio-desktop")?.dataset.desktopLayout === expected,
        compact ? "single" : "floating", { timeout: 10_000 });
      await settleDock(page);
      await resetMagnification(page);
      const result = { viewport: `${width}x${height}`, compact, checks: [] };
      if (options.screenshots) {
        const filename = `dock-${width}x${height}.png`;
        await page.screenshot({ path: resolve(screenshotsDir, filename), fullPage: false });
        result.screenshot = `screenshots/${filename}`;
      }
      const base = await readGeometry(page);
      result.geometry = base;
      report.results.push(result);

      addCheck(report, result, "dock-id-order", JSON.stringify(base.buttons.map(button => button.id)) === JSON.stringify(dockIds), { actual: base.buttons.map(button => button.id) });
      addCheck(report, result, "dock-centered", Math.abs((base.dock.left + base.dock.right) / 2 - base.viewport.width / 2) <= 1.5);
      addCheck(report, result, "no-document-horizontal-overflow", base.document.scrollWidth <= base.document.clientWidth + 1 && base.document.bodyScrollWidth <= base.document.clientWidth + 1, { document: base.document });
      addCheck(report, result, "dock-inside-viewport", rectInside(base.dock, { left: 0, right: base.viewport.width }));
      const buttonBoundsOk = base.buttons.every(item => rectInside(item.button, base.dock) && rectInside(item.button, { left: 0, right: base.viewport.width }));
      addCheck(report, result, "buttons-inside-dock-and-viewport", buttonBoundsOk);
      const artworkBoundsOk = base.buttons.every(item => item.icon && item.label && rectInside(item.icon, base.dock)
        && rectInside(item.icon, { left: 0, right: base.viewport.width }) && rectInside(item.label, base.dock)
        && rectInside(item.label, { left: 0, right: base.viewport.width }));
      addCheck(report, result, "icons-and-labels-inside-dock-and-viewport", artworkBoundsOk);
      addCheck(report, result, "all-images-decoded", base.buttons.filter(item => item.image).every(item => item.image.complete && item.image.naturalWidth > 0 && item.image.naturalHeight > 0));
      const imagesKeepRatio = base.buttons.filter(item => item.image).every(item => item.image.objectFit !== "fill"
        || Math.abs(item.image.rendered.width / item.image.rendered.height - item.image.naturalWidth / item.image.naturalHeight) < 0.02);
      addCheck(report, result, "images-preserve-natural-ratio", imagesKeepRatio);
      const labelsOverlap = base.buttons.some((item, index) => base.buttons.slice(index + 1).some(other => intersects(item.label, other.label)));
      addCheck(report, result, "labels-do-not-overlap", !labelsOverlap);
      if (compact) {
        addCheck(report, result, "compact-targets-at-least-44px", base.buttons.every(item => item.button.width >= 44 && item.button.height >= 44));
        addCheck(report, result, "compact-buttons-do-not-overlap", base.buttons.every((item, index) => base.buttons.slice(index + 1).every(other => !intersects(item.button, other.button))));
        addCheck(report, result, "compact-no-forced-magnification", base.buttons.every(item => Math.abs(item.scale - 1) < 0.01), { scales: base.buttons.map(item => item.scale) });
      } else {
        addCheck(report, result, "floating-layout-supports-fine-hover", base.input.hoverFine);
        const hoverResults = [];
        for (const button of base.buttons) {
          await resetMagnification(page);
          await page.mouse.move(button.button.left + button.button.width / 2, button.button.top + button.button.height / 2);
          const target = { selector: dockSelector, id: button.id };
          await page.waitForFunction(({ selector, id }) => {
            const icon = document.querySelector(`${selector} [data-dock-id="${id}"] .studio-desktop__dock-icon`);
            return icon && Number.parseFloat(getComputedStyle(icon).getPropertyValue("--dock-scale")) > 1.2;
          }, target, { timeout: 3_000 });
          await page.waitForFunction(({ selector, id }) => {
            const icon = document.querySelector(`${selector} [data-dock-id="${id}"] .studio-desktop__dock-icon`);
            return icon && Math.abs(Number.parseFloat(getComputedStyle(icon).getPropertyValue("--dock-scale")) - 1.5) <= 0.01;
          }, target, { timeout: 3_000 });
          const hover = await readGeometry(page);
          const selected = hover.buttons.find(item => item.id === button.id);
          const unchanged = hover.buttons.every((item, index) => ["left", "top", "width", "height"]
            .every(key => Math.abs(item.button[key] - base.buttons[index].button[key]) <= 0.5));
          const artInViewport = selected.icon.left >= -1 && selected.icon.right <= hover.viewport.width + 1
            && selected.icon.top >= -1 && selected.icon.bottom <= hover.viewport.height + 1;
          const artInsideDock = rectInside(selected.icon, hover.dock);
          const clipped = await clippedAncestors(page, button.id);
          const iconsOverlap = hover.buttons.some((item, index) => hover.buttons.slice(index + 1).some(other => intersects(item.icon, other.icon)));
          const selectedIndex = hover.buttons.findIndex(item => item.id === button.id);
          const neighborScales = [hover.buttons[selectedIndex - 1], hover.buttons[selectedIndex + 1]].filter(Boolean).map(item => item.scale);
          const neighborFalloff = neighborScales.every(scale => scale >= 1 && scale < selected.scale);
          hoverResults.push({ id: button.id, scale: selected.scale, neighborScales, neighborFalloff, icon: selected.icon,
            unchangedButtonBoxes: unchanged, artInViewport, artInsideDock, clipped, iconsOverlap });
          addCheck(report, result, `hover-${button.id}-magnifies-and-settles`, selected.scale >= 1.49);
          addCheck(report, result, `hover-${button.id}-neighbor-falloff`, neighborFalloff, { neighborScales });
          addCheck(report, result, `hover-${button.id}-keeps-button-boxes`, unchanged);
          addCheck(report, result, `hover-${button.id}-art-visible-in-viewport`, artInViewport && clipped.length === 0, { clipped });
          addCheck(report, result, `hover-${button.id}-art-inside-dock-horizontally`, artInsideDock);
          addCheck(report, result, `hover-${button.id}-icons-do-not-overlap`, !iconsOverlap);
        }
        result.hover = hoverResults;
      }
      await resetMagnification(page);
      if (!compact) {
        const reset = await readGeometry(page);
        const scalesReset = reset.buttons.every(item => Math.abs(item.scale - 1) < 0.01);
        result.hoverResetScales = reset.buttons.map(item => item.scale);
        addCheck(report, result, "hover-reset-returns-all-scales-to-one", scalesReset, { scales: result.hoverResetScales });
      }
      await settleDock(page);
    }
    await context.close();
  } catch (error) {
    report.failures.push({ name: "runner-error", message: safeMessage(error?.stack ?? error) });
  } finally {
    await browser?.close().catch(error => report.failures.push({ name: "browser-close-error", message: safeMessage(error.message) }));
    report.finishedAt = new Date().toISOString();
    report.status = report.failures.length ? "FAIL" : "PASS";
    await mkdir(outputDir, { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    process.stdout.write(`${report.status}: ${report.failures.length} failure(s); ${report.results.length}/${report.viewportCount} viewport(s).\n${relative(repoRoot, reportPath).split(sep).join("/")}\n`);
    if (report.failures.length) process.exitCode = 1;
  }
}

main().catch(error => { process.stderr.write(`${safeMessage(error?.stack ?? error)}\n${usage()}\n`); process.exitCode = 2; });
