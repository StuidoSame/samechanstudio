import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { isCompactDesktop } from "../app/components/desktop/desktopState.ts";

const args = process.argv.slice(2);
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const base = option("--url", "http://127.0.0.1:3002").replace(/\/$/, "");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname));
const engine = option("--engine", "msedge");
assert.ok(["msedge", "webkit"].includes(engine));
const baseline = args.includes("--baseline");
const output = resolve(option("--output", `outputs/desktop-home/${baseline ? "before" : engine}`));
const bundled = resolve("outputs/tools/dock-playwright");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(resolve(bundled, "browsers"))) process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(bundled, "browsers");
let playwright;
try { playwright = await import("playwright"); }
catch (error) { if (error.code !== "ERR_MODULE_NOT_FOUND") throw error; playwright = await import(pathToFileURL(resolve(bundled, "node_modules/playwright/index.mjs")).href); }
const report = { status: "RUNNING", engine, platform: process.platform, baseline, checks: [], failures: [], errors: [], requests: [], screenshots: [], viewports: [], startedAt: new Date().toISOString() };
const check = (name, result, detail = {}) => { const item = { name, passed: Boolean(result), ...detail }; report.checks.push(item); if (!item.passed) { report.failures.push(item); throw new Error(name); } };
const browser = await (engine === "webkit" ? playwright.webkit.launch() : playwright.chromium.launch({ channel: "msedge" }));
report.browserVersion = browser.version();
await mkdir(output, { recursive: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ko-KR", timezoneId: "America/Los_Angeles", reducedMotion: "reduce", recordVideo: { dir: resolve(output, "video"), size: { width: 1440, height: 900 } } });
await context.addCookies([{ name: "same-studio-locale-v1", value: "ko", url: base }]);
await context.addInitScript(() => {
  window.__desktopHomePerformance = { cls: 0, longTasks: [] };
  try { new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__desktopHomePerformance.cls += entry.value; }).observe({ type: "layout-shift", buffered: true }); } catch { /* Not all engines expose layout shifts. */ }
  try { new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__desktopHomePerformance.longTasks.push(entry.duration); }).observe({ type: "longtask", buffered: true }); } catch { /* Long-task timing is engine dependent. */ }
});
const page = await context.newPage();
page.on("pageerror", error => report.errors.push(error.message));
page.on("response", response => { if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) report.errors.push(`${response.status()} ${new URL(response.url()).pathname}`); });
async function ready() {
  await page.waitForFunction(() => document.querySelector(".desktop-menu") && !document.documentElement.hasAttribute("data-cinematic-intro") && !document.querySelector(".cinematic-intro") && !document.querySelector(".cinematic-desktop")?.hasAttribute("inert"), undefined, { timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
}
async function shot(name) { const path = resolve(output, `${name}.png`); await page.screenshot({ path }); report.screenshots.push(relative(process.cwd(), path).replaceAll("\\", "/")); }
async function setting(type, value) {
  const holder = type === "locale" ? ".desktop-menu__language" : `.desktop-menu__setting--${type}`;
  const trigger = page.locator(`${holder} > button`);
  if (!await trigger.isVisible()) await page.locator(".desktop-menu__toggle").click();
  await trigger.waitFor({state:"visible"});
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  const target = type === "locale" ? `[lang="${value}"]` : `[data-setting-value="${value}"]`;
  await page.locator(`${holder} [role="menuitemradio"]${target}`).click();
  await page.waitForFunction(([type, value]) => type === "locale" ? document.documentElement.lang === value : document.documentElement.dataset[type === "font" ? "fontSize" : "themePreference"] === value, [type, value]);
  const toggle = page.locator(".desktop-menu__toggle");
  if (await toggle.isVisible() && await toggle.getAttribute("aria-expanded") === "true") await toggle.click();
  await page.evaluate(() => document.fonts.ready);
}
async function geometry() {
  return page.evaluate(() => {
    const rect = selector => { const el = document.querySelector(selector); const r = el?.getBoundingClientRect(); return r ? { x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom } : null; };
    const home = document.querySelector(".desktop-home");
    const selectors = [".desktop-home__brand", ".desktop-home__clock", ".desktop-home__calendar"];
    const clipping = [...document.querySelectorAll(".desktop-home__clock-date,.desktop-home__clock-time,.desktop-home__slogan,.desktop-home__calendar-title,.desktop-home__calendar td,.desktop-home__calendar th")].filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className || el.tagName);
    const rects = selectors.map(rect);
    const intersect = (a,b) => a && b && Math.min(a.right,b.right)-Math.max(a.x,b.x)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1;
    return { viewport:[innerWidth,innerHeight], dpr:devicePixelRatio, bodyOverflow:document.documentElement.scrollWidth>innerWidth+1, home:rect(".desktop-home"), workspace:rect(".studio-desktop__workspace"), dock:rect(".studio-desktop__dock"), brand:rects[0], clock:rects[1], calendar:rects[2], clipping, overlaps:intersect(rects[0],rects[1])||intersect(rects[0],rects[2])||intersect(rects[1],rects[2]), homeScroll:home ? [home.clientHeight,home.scrollHeight,home.clientWidth,home.scrollWidth] : null };
  });
}
async function verifyLayout(name) {
  const g = await geometry(); report.viewports.push({ name, ...g });
  check(`${name}: distinct readable home regions without horizontal clipping`, g.home && g.clock && g.calendar && g.brand && !g.bodyOverflow && !g.overlaps && g.clipping.length === 0 && g.homeScroll[3] <= g.homeScroll[2] + 2, g);
  check(`${name}: home viewport stays above Dock`, g.home.y >= 0 && g.home.bottom <= g.dock.y + 2, g);
  if (g.viewport[0] >= 1200 && g.viewport[1] >= 700) check(`${name}: brand centered in whole desktop workspace`, Math.abs(g.brand.x + g.brand.width / 2 - (g.workspace.x + g.workspace.width / 2)) < 3, g);
}
try {
  await page.goto(`${base}/`, { waitUntil: "networkidle" }); await ready();
  report.initialPerformance = await page.evaluate(()=>({ ...window.__desktopHomePerformance, domNodes:document.querySelectorAll("*").length, paints:performance.getEntriesByType("paint").map(e=>({name:e.name,time:e.startTime})), resourceCount:performance.getEntriesByType("resource").length, encodedBytes:performance.getEntriesByType("resource").reduce((s,e)=>s+e.encodedBodySize,0) }));
  await setting("theme", "light"); await shot("desktop-light");
  await setting("theme", "dark"); await shot("desktop-dark");
  if (!baseline) {
    check("exactly one home and no app showcase added", await page.locator(".desktop-home").count() === 1 && !/OUR APPS/i.test(await page.locator(".desktop-home").innerText()));
    check("home begins with all windows closed", await page.locator('[data-window-id][data-state="open"]').count() === 0);
    const logo = await page.locator(".desktop-home__logo").evaluate(async el => {
      await el.decode();
      const selected = new Image();
      selected.src = el.currentSrc;
      await selected.decode();
      return { width: selected.naturalWidth, height: selected.naturalHeight, src: new URL(el.currentSrc).pathname,
        requiredWidth: Math.ceil(el.clientWidth * devicePixelRatio), requiredHeight: Math.ceil(el.clientHeight * devicePixelRatio) };
    });
    check("official logo loads at sufficient resolution", /^\/assets\/(branding\/same-studio-orbit|display\/v1\/studio-orbit-(240|480))\.webp$/.test(logo.src)
      && logo.width >= logo.requiredWidth && logo.height >= logo.requiredHeight, logo);
    await verifyLayout("desktop-dark");
    const locales = ["ko","en","ja","zh-CN","zh-TW"];
    for (const locale of locales) {
      await setting("locale", locale);
      check(`${locale}: localized widget labels and slogan`, Boolean(await page.locator(".desktop-home__clock").getAttribute("aria-label")) && Boolean(await page.locator(".desktop-home__calendar").getAttribute("aria-label")) && Boolean((await page.locator(".desktop-home__slogan").innerText()).trim()));
      for (const font of ["small","medium","large","extra-large"]) {
        await setting("font",font);
        for (const theme of ["light","dark","system"]) { await setting("theme",theme); await verifyLayout(`${locale}-${font}-${theme}`); }
      }
    }
    for (const [width,height,locale] of [[320,568,"en"],[390,844,"ja"],[430,932,"zh-TW"],[844,390,"zh-CN"],[360,840,"ko"],[720,900,"ja"],[768,1024,"zh-TW"],[1024,768,"zh-CN"],[1280,600,"en"],[1280,720,"ko"],[1920,1080,"ko"],[3440,1440,"zh-TW"]]) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(layout=>document.querySelector('.studio-desktop')?.getAttribute('data-desktop-layout')===layout,isCompactDesktop(width,height)?"single":"floating");
      await page.waitForTimeout(200); await setting("locale",locale); await setting("font","extra-large");
      await page.waitForTimeout(150); await verifyLayout(`${width}x${height}-${locale}-XL`);
      await shot(`viewport-${width}x${height}`);
      if (width === 320) {
        await page.locator('.desktop-home').focus(); await page.keyboard.press('PageDown'); await page.waitForTimeout(150);
        const scroll = await page.locator('.desktop-home').evaluate(el=>({top:el.scrollTop,max:el.scrollHeight-el.clientHeight}));
        check('compact home calendar remains reachable with keyboard scrolling',scroll.max<=1||scroll.top>0,scroll);
        await page.locator('.desktop-home').evaluate(el=>{el.scrollTop=el.scrollHeight;}); await shot('compact-calendar-scrolled');
        await page.locator('.desktop-home').evaluate(el=>{el.scrollTop=0;});
      }
      if (width === 390) { await setting("theme","light"); await shot("mobile-light"); await setting("theme","dark"); await shot("mobile-dark"); }
      if (width === 768) await shot("tablet");
    }
    await page.setViewportSize({width:1440,height:900}); await setting("font","medium"); await setting("locale","en");
    await page.locator('[data-dock-id="about"]').click(); await page.locator('[data-window-id="about"][data-state="open"]').waitFor();
    await page.locator('[data-dock-id="contact"]').click(); await page.locator('[data-window-id="contact"][data-state="open"]').waitFor();
    await page.locator('[data-window-id="contact"] input').first().fill("Home QA draft");
    const before = await page.locator(".desktop-home__brand").boundingBox();
    await setting("locale","ja"); await setting("theme","light");
    check("locale/theme changes preserve open windows and draft", await page.locator('[data-window-id="contact"] input').first().inputValue() === "Home QA draft" && await page.locator('[data-window-id="about"][data-state="open"]').count() === 1);
    check("home never moves when windows open", JSON.stringify(before) === JSON.stringify(await page.locator(".desktop-home__brand").boundingBox()));
    const layering = await page.locator('[data-window-id="contact"]').evaluate(el => {const r=el.getBoundingClientRect(); return document.elementFromPoint(r.x+r.width/2,r.y+16)?.closest('[data-window-id]')?.getAttribute('data-window-id');});
    check("windows receive pointer hits above home",layering==="contact"); await shot("multiple-windows");
    for (const id of ["contact","about"]) await page.locator(`[data-window-id="${id}"] .studio-window__controls button`).first().click();
    const reduced = await page.locator(".studio-desktop").evaluate(el => el.getAnimations({subtree:true}).filter(a=>/wave|float/.test(a.animationName)).map(a=>a.playState));
    check("reduced motion has no running ambient animation", reduced.every(s=>s!=="running"),{states:reduced});
    await page.emulateMedia({reducedMotion:"no-preference"}); await page.waitForTimeout(1000);
    const ambient = await page.locator(".studio-desktop").evaluate(el=>el.getAnimations({subtree:true}).filter(a=>/wave|float/.test(a.animationName)).map(a=>({name:a.animationName,state:a.playState,time:a.currentTime})));
    check("normal motion runs waves and logo", ambient.some(a=>/wave/.test(a.name)&&a.state==="running")&&ambient.some(a=>/float/.test(a.name)&&a.state==="running"),{ambient});
    await page.waitForTimeout(1500); await shot("normal-motion");
    const progressed = await page.locator(".studio-desktop").evaluate(el=>el.getAnimations({subtree:true}).filter(a=>/wave|float/.test(a.animationName)).map(a=>({name:a.animationName,time:a.currentTime})));
    check("ambient timelines progress continuously", progressed.every(a=>a.time > ambient.find(b=>b.name===a.name)?.time),{progressed});
    const syntheticHidden = await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true}); document.dispatchEvent(new Event('visibilitychange'));
      const main=document.querySelector('.studio-desktop');
      const result={paused:main.getAnimations({subtree:true}).filter(a=>/wave|float/.test(a.animationName)).every(a=>a.playState==='paused'),marked:main.hasAttribute('data-home-tab-hidden')};
      delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); return result;
    });
    check('synthetic hidden lifecycle pauses ambient animations',syntheticHidden.marked&&syntheticHidden.paused,syntheticHidden);
    await page.locator('[data-dock-id="about"]').click();
    await page.locator('[data-window-id="about"][data-state="open"]').waitFor();
    await page.locator('[data-window-id="about"] .studio-window__controls button').nth(2).click();
    await page.waitForFunction(()=>document.querySelector('.studio-desktop')?.hasAttribute('data-home-covered'));
    const covered = await page.locator(".studio-desktop").evaluate(el=>el.getAnimations({subtree:true}).filter(a=>/wave|float/.test(a.animationName)).map(a=>a.playState));
    check("maximized window pauses covered ambient motion",covered.length>0&&covered.every(s=>s!=="running"),{covered});
    await page.locator('[data-window-id="about"] .studio-window__controls button').first().click();
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.clock.install({time:new Date("2028-03-01T07:59:30Z")});
    await page.evaluate(()=>window.dispatchEvent(new Event("focus"))); await page.clock.runFor(20);
    const feb = await page.locator(".desktop-home__calendar").innerText();
    check("local Los Angeles leap date shown instead of fixed Korean date", await page.locator('[aria-current="date"]').innerText()==="29" && /29/.test(feb),{calendar:feb});
    const firstTime = await page.locator(".desktop-home__clock-time").innerText();
    await page.clock.runFor(31000);
    check("minute and local midnight roll calendar into next month", await page.locator('[aria-current="date"]').innerText()==="1" && firstTime !== await page.locator(".desktop-home__clock-time").innerText());
    await page.clock.setSystemTime(new Date("2028-12-31T20:45:00Z"));
    await page.bringToFront();
    report.lifecycle = await page.evaluate(()=>{document.dispatchEvent(new Event("visibilitychange")); return {hidden:document.hidden,now:new Date().toISOString()};});
    await page.clock.runFor(1000);
    await page.clock.resume();
    await page.waitForFunction(()=>document.querySelector('[aria-current="date"]')?.textContent==='31',undefined,{timeout:5000});
    check("visibility event resynchronizes changed system clock (synthetic lifecycle)", await page.locator('[aria-current="date"]').innerText()==="31",{...report.lifecycle,clock:await page.locator('.desktop-home__clock-time').innerText(),date:await page.locator('[aria-current="date"]').innerText()});
    for (const route of ["about","support","privacy","terms"]) {
      await page.goto(`${base}/${route}/`,{waitUntil:"networkidle"}); await ready();
      check(`${route}: direct window above shared home without intro`, await page.locator(".desktop-home").count()===1 && await page.locator(`[data-window-id="${route}"][data-state="open"]`).count()===1 && await page.locator(".cinematic-layer").count()===0);
    }
  }
  report.resources = await page.evaluate(()=>performance.getEntriesByType("resource").map(e=>({path:new URL(e.name).pathname,bytes:e.encodedBodySize,duration:e.duration})));
  check("no local HTTP or page errors",report.errors.length===0,{errors:report.errors});
  report.status="PASS";
} catch (error) { report.status="FAIL"; report.error=error.message; if(!report.failures.length)report.failures.push({name:"runner",error:error.message}); }
finally {
  const video=page.video(); await context.close(); if(video)report.video=relative(process.cwd(),await video.path()).replaceAll("\\","/"); await browser.close();
  report.finishedAt=new Date().toISOString(); await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify({status:report.status,checks:report.checks.length,failed:report.failures.length,viewports:report.viewports.length,screenshots:report.screenshots.length,output:relative(process.cwd(),output),error:report.error}));
  if(report.status!=="PASS")process.exitCode=1;
}
