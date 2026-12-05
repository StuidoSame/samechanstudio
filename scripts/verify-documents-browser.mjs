import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Reuses an existing local Playwright installation; never installs a browser.
const args = process.argv.slice(2);
const value = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const base = value("--url", "http://127.0.0.1:3001");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname), "Use a local preview URL");
const engine = value("--engine", "webkit");
const output = resolve(value("--output", `outputs/three-documents/${engine}`));
const screenshots = !args.includes("--no-screenshots");
const bundledBrowsers = resolve("outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(bundledBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH = bundledBrowsers;
async function loadPlaywright() {
  const modulePath = value("--module");
  if (modulePath) return import(pathToFileURL(resolve(modulePath)).href);
  try { return await import("playwright"); }
  catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
  }
}
const { webkit, chromium } = await loadPlaywright();
const report = { status: "RUNNING", engine, checks: [], errors: [], warnings: [], screenshots: [], viewports: [] };
await mkdir(output, { recursive: true });
const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: engine }));
report.version = browser.version();
const context = await browser.newContext({ locale: "ko-KR", timezoneId: "Asia/Seoul", viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
const page = await context.newPage();
page.on("pageerror", error => report.errors.push(error.message));
page.on("console", message => { if (message.type() === "error") report.errors.push(message.text()); if (message.type() === "warning") report.warnings.push(message.text()); });
page.on("response", response => { if (response.status() >= 400 && response.url().startsWith(base)) report.errors.push(`${response.status()} ${new URL(response.url()).pathname}`); });
const check = (name, detail = {}) => report.checks.push({ name, passed: true, ...detail });
const win = type => page.locator(`[data-window-id="${type}"]`);
async function ready() {
  await page.waitForFunction(() => document.querySelector(".desktop-menu") && !document.querySelector(".cinematic-layer") && !document.querySelector(".cinematic-desktop")?.hasAttribute("inert"), undefined, { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
}
async function open(type) {
  const toggle = page.locator(".desktop-menu__toggle");
  if (await toggle.isVisible() && await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  await page.locator(".desktop-menu__items > :is(button, a[data-document-link])").nth(["support", "privacy", "terms"].indexOf(type) + 1).click();
  await win(type).locator(".document-window").waitFor({ state: "visible" });
}
async function shot(name, target = page) {
  // WebKit screenshot preparation can insert its own inline style under CSP.
  if (!screenshots) return;
  const path = resolve(output, `${name}.png`);
  await target.screenshot({ path });
  report.screenshots.push(path);
}
async function home(type) {
  const back = win(type).locator(".document-window__back");
  if (await back.isVisible()) await back.click();
  await win(type).locator(`.document-experience--${type}`).waitFor();
}
async function geometry(type) {
  return win(type).evaluate(element => {
    const scroller = element.querySelector(".document-window__scroll");
    const rect = element.getBoundingClientRect();
    const controls = [...element.querySelectorAll(".studio-window__controls button")].map(node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    return { viewport: [innerWidth, innerHeight], bounds: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, horizontalOverflow: scroller.scrollWidth - scroller.clientWidth, bodyOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, controls };
  });
}
try {
  await page.goto(`${base}/?intro=skip`, { waitUntil: "domcontentloaded" });
  await ready();
  assert.equal(await page.locator("[data-window-id]:visible").count(), 0);
  check("initial windows closed");
  for (const type of ["support", "privacy", "terms"]) {
    await open(type);
    await win(type).locator(`.document-experience--${type}`).waitFor();
    await shot(`${type}-desktop`, win(type));
    const g = await geometry(type);
    assert.ok(g.horizontalOverflow <= 1, `${type} desktop overflow`);
    check(`${type} desktop landing`, g);
    await open(type);
    assert.equal(await page.locator(`[data-window-id="${type}"]`).count(), 1);
    check(`${type} duplicate prevention`);
  }
  // Cascade real windows by their existing keyboard move controls.
  for (const [type,direction,steps] of [["support","ArrowLeft",6],["privacy","ArrowRight",5]]) {
    await open(type);
    const title = win(type).locator(".studio-window__titlebar");
    await title.focus();
    for (let i=0;i<steps;i++) await title.press(`Shift+${direction}`);
  }
  await shot("three-windows");
  const theme = await page.locator(".document-experience").evaluateAll(nodes => nodes.map(node => ({ className: node.className, color: getComputedStyle(node).color, background: getComputedStyle(node).backgroundColor })));
  assert.equal(new Set(theme.map(item => item.color)).size, 3);
  check("three isolated themes", { theme });

  await open("support");
  const search = win("support").locator(".document-experience__search input");
  await search.fill("Mapary");
  await page.waitForFunction(() => document.querySelectorAll('[data-window-id="support"] [data-document-app]').length === 1);
  assert.equal(await win("support").locator("[data-document-app]").count(), 1);
  await search.fill("zzzz-no-help-983");
  await win("support").locator('[role="status"]').waitFor();
  await search.fill("");
  await win("support").locator("[data-document-help]").first().click();
  await win("support").locator(".document-article").waitFor();
  assert.equal(await win("support").locator(".document-article__faq-item").count() > 0, true);
  await home("support");
  await search.fill("");
  check("support search, empty result, real help navigation");
  for (const app of ["mapary", "runtronome", "zestoc"]) {
    await win("support").locator(`[data-document-app="${app}"]`).click();
    await win("support").locator(".document-article").waitFor();
    assert.equal(await win("support").locator(".document-window__scope select").inputValue(), app);
    await shot(`support-${app}`, win("support"));
    await home("support");
  }
  check("three featured app support details");
  await win("support").locator(".document-experience__apps button").last().click();
  assert.equal(await win("support").locator("[data-document-app]").count(), 10);
  check("all ten support apps retained");
  await win("support").locator('[data-document-app="mapary"]').click();
  await win("support").locator(".document-article__action").click();
  await win("contact").waitFor({ state: "visible" });
  assert.equal(await win("contact").locator("select").inputValue(), "mapary");
  await win("contact").locator("textarea").fill("Local QA draft");
  await open("support");
  await home("support");
  await win("support").locator('[data-document-app="runtronome"]').click();
  await win("support").locator(".document-article__action").click();
  assert.equal(await win("contact").locator("textarea").inputValue(), "Local QA draft");
  check("contact context and existing draft preserved");

  for (const type of ["privacy", "terms"]) {
    await open(type);
    const cards = win(type).locator(type === "privacy" ? ".document-experience__privacy-grid button" : ".document-experience__terms-list > button:not(.document-experience__terms-full)");
    const count = await cards.count();
    assert.equal(count, type === "privacy" ? 4 : 3);
    for (let i = 0; i < count; i++) {
      await cards.nth(i).click();
      await win(type).locator(".document-article").waitFor();
      const focus = await page.evaluate(() => ({ tag: document.activeElement?.tagName, text: document.activeElement?.textContent }));
      assert.match(focus.tag, /^H[123]$/);
      check(`${type} section ${i + 1} focus`, focus);
      await home(type);
    }
    await win(type).locator(`.document-experience__${type}-full`).click();
    await shot(`${type}-full-reader`, win(type));
    const fullText = await win(type).locator(".document-article").innerText();
    assert.ok(fullText.includes(type === "privacy" ? "2026.11.11" : "2026.07.28"));
    const scroll = win(type).locator(".document-window__scroll");
    await scroll.evaluate(node => { node.scrollTop = 340; });
    await page.waitForTimeout(100);
    const saved = await scroll.evaluate(node => node.scrollTop);
    await win(type).locator(".studio-window__controls button").nth(1).click();
    await open(type);
    await page.waitForTimeout(150);
    assert.ok(Math.abs(await scroll.evaluate(node => node.scrollTop) - saved) < 2);
    check(`${type} reader scroll persists after minimize`);
    await home(type);
    await win(type).locator(".document-experience__scope select").selectOption("runtronome");
    assert.equal(await win(type).locator(".document-experience__scope select").inputValue(), "runtronome");
    await win(type).locator(`.document-experience__${type}-full`).click();
    assert.ok((await win(type).locator(".document-article").innerText()).includes("PULTO"));
    await home(type);
    await win(type).locator(".document-experience__scope select").selectOption("zestoc");
    await win(type).locator(".document-experience__missing").waitFor();
    assert.equal(await win(type).locator(`.document-experience__${type}-full`).count(), 0);
    await win(type).locator(".document-experience__scope select").selectOption("studio");
    check(`${type} real scope switching and missing document honesty`);
  }

  const matrix = [[320,568],[360,800],[390,844],[430,932],[844,390],[720,900],[768,1024],[1024,768],[1280,720],[1440,900],[1920,1080],[3440,1440]];
  for (const [width,height] of matrix) {
    await page.setViewportSize({ width,height });
    const compact = width < 768 || height < 600 || (width < 1200 && height > width);
    await page.waitForFunction(expected => document.querySelector(".studio-desktop")?.dataset.desktopLayout === expected, compact ? "single" : "floating");
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    for (const type of ["support","privacy","terms"]) {
      await open(type);
      await home(type);
      const g = await geometry(type);
      assert.ok(g.horizontalOverflow <= 1, `${type} ${width} horizontal overflow ${g.horizontalOverflow}`);
      assert.ok(g.bodyOverflow <= 1, `${type} ${width} page overflow`);
      assert.ok(g.bounds.x >= -1 && g.bounds.x + g.bounds.width <= width + 1, `${type} ${width} window bounds`);
      report.viewports.push({ type,width,height,...g });
      if (width === 390) await shot(`${type}-mobile`, win(type));
    }
  }
  check("12 viewport matrix × 3 windows", { total: report.viewports.length });

  await page.setViewportSize({ width:1440,height:1000 });
  await page.waitForFunction(() => document.querySelector(".studio-desktop")?.dataset.desktopLayout === "floating");
  await open("privacy");
  const controls = win("privacy").locator(".studio-window__controls button");
  const initialBounds = (await geometry("privacy")).bounds;
  await controls.nth(2).click();
  assert.ok((await geometry("privacy")).bounds.width > initialBounds.width);
  await controls.nth(2).click();
  assert.ok(Math.abs((await geometry("privacy")).bounds.width - initialBounds.width) < 2);
  check("maximize and previous bounds restore");
  const resize = win("privacy").locator(".studio-window__resize");
  const box = await resize.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2,box.y + box.height / 2);
    await page.mouse.down(); await page.mouse.move(box.x - 520,box.y + 40,{ steps:12 }); await page.mouse.up();
    const g = await geometry("privacy");
    assert.ok(g.horizontalOverflow <= 1);
    await shot("privacy-narrow-window",win("privacy"));
    check("narrow desktop window resize",g);
  }
  await controls.nth(0).click();
  assert.equal(await win("privacy").isVisible(),false);
  await open("privacy");
  check("close and reopen");
  for (const locale of ["ko","en","ja","zh-CN","zh-TW"]) {
    const language = page.locator(".desktop-menu__language > button");
    await language.click();
    await page.locator(`[role="menuitemradio"][lang="${locale}"]`).click();
    for (const type of ["support","privacy","terms"]) {
      await open(type);
      await win(type).locator(".document-experience").waitFor();
      assert.ok((await win(type).locator("h1").innerText()).length > 0);
    }
  }
  check("five language UI with open windows retained");
  const routes = ["/support/","/privacy/","/terms/","/delete-account/","/support/?app=mapary","/support/?app=zestoc","/privacy/?app=runtronome#pulto","/privacy/?app=mapary","/terms/?app=mapary","/privacy/?app=zestoc"];
  for (const route of routes) {
    const response = await page.goto(`${base}${route}`,{ waitUntil:"domcontentloaded" });
    assert.equal(response.status(),200,route);
    assert.equal(await page.locator(".cinematic-layer").count(),0);
    if (!route.includes("delete-account")) {
      await page.locator('[data-desktop-enhancement="ready"]').waitFor();
      const type = new URL(route,base).pathname.split("/")[1];
      const target = win(type);
      const reader = new URL(route,base).searchParams.has("app") || new URL(route,base).hash.length > 0;
      await target.locator(reader ? ".document-article" : `.document-experience--${type}`).waitFor();
      assert.equal(await target.locator(".document-window").getAttribute("data-view"),reader ? "reader" : "home");
      assert.equal(await page.locator('[data-window-id][data-state="open"]').count(),1);
    }
  }
  check("10 direct routes share desktop; explicit app links retain reader access without intro");
  for (const type of ["support","privacy","terms"]) {
    const response = await context.request.get(`${base}/${type}.html?app=mapary`,{ maxRedirects:0 });
    assert.equal(response.status(),301);
    assert.ok(response.headers().location.includes("app=mapary"));
  }
  check("3 legacy redirects retain app query");
  assert.equal(report.errors.length,0,JSON.stringify(report.errors));
  report.status="PASS";
} catch (error) {
  report.status="FAIL"; report.failure=error.stack;
  await shot("failure").catch(()=>{});
  process.exitCode=1;
} finally {
  await writeFile(resolve(output,"result.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify({ status:report.status,engine:report.engine,version:report.version,checks:report.checks.length,viewports:report.viewports.length,errors:report.errors.length,failure:report.failure,output }));
  await browser.close();
}
