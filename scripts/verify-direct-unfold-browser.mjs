import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const url = option("--url", "http://127.0.0.1:3002").replace(/\/$/, "");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname), "Use a local preview");
const engine = option("--engine", "webkit");
const output = resolve(option("--output", `outputs/direct-unfold/${engine}`));
const localBrowsers = resolve("outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(localBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
async function loadPlaywright() {
  if (option("--module")) return import(pathToFileURL(resolve(option("--module"))).href);
  try { return await import("playwright"); }
  catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return import(pathToFileURL(resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
  }
}
const { webkit, chromium } = await loadPlaywright();
const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: engine }));
const report = { status: "RUNNING", engine, version: browser.version(), checks: [], timelines: [], errors: [], warnings: [], media: [] };
const contexts = [];
let mainVideo;
await mkdir(output, { recursive: true });
const check = (name, detail = {}) => report.checks.push({ name, passed: true, ...detail });
async function context(options = {}) {
  const result = await browser.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 800 }, reducedMotion: "no-preference", ...options });
  contexts.push(result);
  return result;
}
function watch(page) {
  page.on("pageerror", error => report.errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") report.errors.push(message.text()); if (message.type() === "warning") report.warnings.push(message.text()); });
  page.on("response", response => { if (response.status() >= 400 && response.url().startsWith(url)) report.errors.push(`${response.status()} ${new URL(response.url()).pathname}`); });
}
async function record(page) {
  await page.addInitScript(() => {
    const evidence = { starts: [], samples: [], completed: false };
    window.__unfoldEvidence = evidence;
    document.addEventListener("animationstart", event => {
      if (event.animationName.startsWith("direct-page-")) evidence.starts.push({ name: event.animationName, time: performance.now() });
    }, true);
    let started;
    function sample() {
      const root = document.querySelector(".direct-page-transition");
      const reveal = root?.querySelector(".direct-page-transition__reveal");
      if (reveal) {
        started ??= performance.now();
        const style = getComputedStyle(reveal);
        const rect = reveal.getBoundingClientRect();
        const chromeNode = root.querySelector(".direct-page-transition__chrome");
        const chrome = chromeNode?.getBoundingClientRect();
        const animation = reveal.getAnimations().find(item => item.animationName === "direct-page-unfold");
        const frameAnimation = chromeNode?.getAnimations().find(item => item.animationName === "direct-page-window-frame");
        evidence.samples.push({ time: performance.now() - started, phase: document.documentElement.dataset.directUnfold, clip: style.clipPath, opacity: style.opacity, transform: style.transform, rect: [rect.x,rect.y,rect.width,rect.height], chrome: chrome && [chrome.x,chrome.y,chrome.width,chrome.height], animationTime: animation?.currentTime, frameAnimationTime: frameAnimation?.currentTime, duration: animation?.effect?.getTiming().duration });
      }
      const elapsed = started === undefined ? 0 : performance.now() - started;
      const settled = ["completed", "skipped"].includes(document.documentElement.dataset.directUnfold);
      if (started === undefined || (elapsed < 2500 && (!settled || elapsed < 1200))) requestAnimationFrame(sample);
      else evidence.completed = true;
    }
    requestAnimationFrame(sample);
  });
}
async function finalGeometry(page) {
  return page.locator(".direct-page-transition__reveal").evaluate(node => {
    const rect = node.getBoundingClientRect();
    const chrome = document.querySelector(".direct-page-transition__chrome");
    return { width: innerWidth, height: innerHeight, rect: [rect.x,rect.y,rect.width,rect.height], clip: getComputedStyle(node).clipPath, transform: getComputedStyle(node).transform, pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, chromeVisible: Boolean(chrome && getComputedStyle(chrome).display !== "none" && getComputedStyle(chrome).visibility !== "hidden" && Number(getComputedStyle(chrome).opacity) > .01), phase: document.documentElement.dataset.directUnfold };
  });
}
function assertGeometry(g) {
  assert.ok(Math.abs(g.rect[0]) <= 1 && Math.abs(g.rect[1]) <= 1);
  assert.ok(Math.abs(g.rect[2] - g.width) <= 1 && Math.abs(g.rect[3] - g.height) <= 1, JSON.stringify(g));
  assert.equal(g.transform, "none");
  assert.equal(g.clip, "none");
  assert.ok(g.pageOverflow <= 1);
  assert.equal(g.chromeVisible, false);
}
try {
  const videoContext = await context({ recordVideo: { dir: resolve(output,"video"), size: { width: 1280, height: 800 } } });
  const page = await videoContext.newPage();
  mainVideo = page.video();
  watch(page); await record(page);
  for (const type of ["privacy", "support", "terms"]) {
    const response = await page.goto(`${url}/${type}/`, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(),200);
    await page.locator(".direct-page-transition__reveal").waitFor();
    await page.waitForFunction(() => window.__unfoldEvidence?.completed === true);
    const evidence = await page.evaluate(() => window.__unfoldEvidence);
    report.timelines.push({ type, evidence, entry: await page.evaluate(() => ({ status: window.__sameStudioDirectUnfold?.status, reason: window.__sameStudioDirectUnfold?.reason })) });
    assert.equal(report.timelines.at(-1).entry.reason,"animationend",`${type}: normal playback finishes at its actual animation end`);
    const clips = new Set(evidence.samples.map(sample => sample.clip));
    assert.ok(clips.size > 3, `${type}: needs continuous real clipping, got ${clips.size}`);
    const active = evidence.samples.filter(sample => typeof sample.duration === "number");
    assert.ok(active.length > 3);
    assert.ok(active.every(sample => sample.duration >= 800 && sample.duration <= 1200));
    assert.ok(active.every(sample => typeof sample.frameAnimationTime === "number" && Math.abs(sample.animationTime - sample.frameAnimationTime) <= 25), "content and window frame share the same animation clock");
    assert.ok(evidence.samples.every(sample => sample.transform === "none"));
    assert.ok(evidence.samples.every(sample => sample.rect[0] === 0 && sample.rect[1] === 0 && sample.rect[2] === 1280 && sample.rect[3] === 800), "actual content keeps its final layout throughout the unfold");
    const paintedFrame = active.filter(sample => sample.chrome && sample.chrome[2] > 2 && sample.chrome[3] > 2);
    assert.ok(paintedFrame.some(sample => sample.chrome[2] < 1000 && sample.chrome[3] < 700), "a genuinely smaller application window appears");
    assert.ok(paintedFrame.some(sample => sample.chrome[2] > 1200 && sample.chrome[3] > 700), "both window boundaries reach the viewport");
    const g = await finalGeometry(page); assertGeometry(g);
    assert.equal(await page.locator(".cinematic-layer").count(),0);
    assert.equal(await page.locator(".document-article").count(),1);
    const screenshot = resolve(output,`${type}-arrived.png`);
    await page.screenshot({ path: screenshot }); report.media.push(screenshot);
    check(`${type} normal-speed continuous unfold and final full viewport`,g);
  }
  await page.reload({ waitUntil:"domcontentloaded" });
  await page.waitForFunction(() => window.__unfoldEvidence?.completed);
  assert.ok((await page.evaluate(() => window.__unfoldEvidence.starts)).some(e=>e.name === "direct-page-unfold"));
  check("refresh replays a fresh document entry");
  const starts = await page.evaluate(() => window.__unfoldEvidence.starts.length);
  await page.locator(".document-page__header select").selectOption("en");
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(() => window.__unfoldEvidence.starts.length),starts);
  check("locale does not replay");

  for (const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1280,720],[1920,1080],[3440,1440]]) {
    await page.setViewportSize({ width,height });
    await page.goto(`${url}/privacy/`,{ waitUntil:"domcontentloaded" });
    await page.waitForFunction(() => window.__unfoldEvidence?.completed);
    const g = await finalGeometry(page); assertGeometry(g);
    check(`${width}x${height} final bounds`,g);
  }
  await page.setViewportSize({ width:1280,height:800 });
  for (const action of ["keyboard","pointer","resize","error","animationcancel"]) {
    await page.goto(`${url}/privacy/`,{ waitUntil:"domcontentloaded" });
    await page.locator(".direct-page-transition").waitFor();
    if (action === "keyboard") await page.keyboard.press("Tab");
    if (action === "pointer") await page.mouse.click(15,15);
    if (action === "resize") await page.setViewportSize({ width:390,height:844 });
    if (action === "error") await page.evaluate(() => window.dispatchEvent(new Event("error")));
    if (action === "animationcancel") await page.locator(".direct-page-transition__reveal").evaluate(node => node.dispatchEvent(new AnimationEvent("animationcancel",{ bubbles:true, animationName:"direct-page-unfold" })));
    await page.waitForTimeout(80);
    assertGeometry(await finalGeometry(page));
    check(`${action} cancels and immediately opens content`);
    await page.waitForLoadState("networkidle");
    if (action === "resize") await page.setViewportSize({ width:1280,height:800 });
  }
  await page.goto(`${url}/terms/#using-service`,{ waitUntil:"domcontentloaded" });
  await page.goto(`${url}/privacy/#rights`,{ waitUntil:"domcontentloaded" });
  await page.waitForTimeout(100);
  assertGeometry(await finalGeometry(page));
  assert.equal((await page.evaluate(() => window.__unfoldEvidence.starts)).length,0);
  await page.waitForFunction(() => document.querySelector(".document-window__scroll")?.scrollTop > 0);
  check("hash skips motion and reaches original section");
  await page.locator(".document-window__scope select").selectOption("runtronome");
  await page.waitForFunction(() => document.querySelector(".document-article__app-name")?.textContent?.includes("PULTO"));
  const before = await page.locator(".document-window__scroll").evaluate(node=>{ node.scrollTop=660; return node.scrollTop; });
  await page.goto(`${url}/terms/`);
  await page.waitForLoadState("networkidle");
  const restoreStarted = Date.now();
  await page.goBack({ waitUntil:"domcontentloaded" });
  await page.waitForFunction(expected => Math.abs((document.querySelector(".document-window__scroll")?.scrollTop ?? -1) - expected) < 2 && document.querySelector(".document-window__scope select")?.value === "runtronome", before, { timeout:5000 });
  const after = await page.locator(".document-window__scroll").evaluate(node=>node.scrollTop);
  assert.ok(Math.abs(after-before)<2,`history reader scroll ${before} -> ${after}`);
  assert.equal(await page.locator(".document-window__scope select").inputValue(),"runtronome");
  assertGeometry(await finalGeometry(page));
  check("history preserves reader scroll and selected application",{ before,after,restoreMs:Date.now()-restoreStarted });

  const reduced = await context({ reducedMotion:"reduce" });
  const reducedPage = await reduced.newPage(); await record(reducedPage);
  await reducedPage.goto(`${url}/privacy/`);
  assertGeometry(await finalGeometry(reducedPage));
  assert.equal((await reducedPage.evaluate(() => window.__unfoldEvidence.starts)).length,0);
  check("reduced motion opens immediately");
  const noJs = await context({ javaScriptEnabled:false });
  const noJsPage = await noJs.newPage();
  for (const type of ["privacy","support","terms"]) {
    await noJsPage.goto(`${url}/${type}/`);
    assertGeometry(await finalGeometry(noJsPage));
    assert.ok((await noJsPage.locator(".document-article").innerText()).length > 500);
  }
  await noJsPage.goto(`${url}/privacy/#rights`);
  assert.ok(await noJsPage.locator(".document-window__scroll").evaluate(node=>node.scrollTop > 0));
  check("all three complete SSR documents readable without JavaScript");
  const broken = await context();
  await broken.route("**/assets/*.js",route=>route.abort());
  const brokenPage = await broken.newPage();
  await brokenPage.goto(`${url}/privacy/`);
  await brokenPage.waitForTimeout(1400);
  assertGeometry(await finalGeometry(brokenPage));
  assert.ok((await brokenPage.locator(".document-article").innerText()).length > 1000);
  check("hydration failure leaves finite CSS animation fully open");
  await page.goto(`${url}/`);
  await page.waitForFunction(() => document.querySelector(".desktop-menu") && !document.querySelector(".cinematic-layer"),undefined,{ timeout:120000 });
  assert.equal(await page.locator(".direct-page-transition").count(),0);
  for (const i of [1,2,3]) {
    await page.locator(".desktop-menu__items > button").nth(i).click();
    await page.locator(".document-experience").first().waitFor();
    assert.equal(await page.locator(".direct-page-transition").count(),0);
  }
  check("root intro and internal document windows do not use direct unfold");
  assert.equal(report.errors.length,0,JSON.stringify(report.errors));
  report.status="PASS";
} catch(error) {
  report.status="FAIL"; report.failure=error.stack; process.exitCode=1;
} finally {
  for (const item of contexts) await item.close();
  if (mainVideo) {
    const videoPath = resolve(output,"unfold-normal-speed.webm");
    await mainVideo.saveAs(videoPath);
    report.media.push(videoPath);
  }
  await browser.close();
  await writeFile(resolve(output,"result.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify({ status:report.status,engine,version:report.version,checks:report.checks.length,errors:report.errors.length,failure:report.failure,output }));
}
