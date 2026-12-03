import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const engine = option("--engine", "msedge");
const url = option("--url", "http://127.0.0.1:3002/");
const output = resolve(option("--output", `outputs/desktop-widgets/${engine}`));
const tools = resolve("outputs/tools/dock-playwright");
assert.ok(["msedge", "webkit"].includes(engine));
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname));
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(resolve(tools, "browsers"))) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(tools, "browsers");
}
let playwright;
try { playwright = await import("playwright"); }
catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  playwright = await import(pathToFileURL(resolve(tools, "node_modules/playwright/index.mjs")).href);
}

await mkdir(output, { recursive: true });
const browser = await (engine === "webkit" ? playwright.webkit.launch() : playwright.chromium.launch({ channel: "msedge" }));
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "America/Los_Angeles", reducedMotion: "no-preference" });
await context.addCookies([{ name: "same-studio-locale-v1", value: "en", url }]);
const page = await context.newPage();
const key = "same-studio-widget-positions-v1";
const report = { engine, version: browser.version(), checks: [], layouts: [], errors: [] };
const widget = id => page.locator(`[data-widget="${id}"]`);
const actions = page.locator("[data-widget-actions]");
page.on("pageerror", error => report.errors.push(error.message));
page.on("response", response => {
  if (new URL(response.url()).origin === new URL(url).origin && response.status() >= 400) report.errors.push(`${response.status()} ${response.url()}`);
});
const check = (name, passed, evidence) => {
  report.checks.push({ name, passed: Boolean(passed), evidence });
  assert.ok(passed, name);
};
const saved = () => page.evaluate(key => {
  const keys = Object.keys(localStorage).filter(candidate => candidate === key || candidate.startsWith(`${key}:`)).sort();
  return keys.length ? JSON.stringify(Object.fromEntries(keys.map(candidate => [candidate, localStorage.getItem(candidate)]))) : null;
}, key);
const snapshot = () => page.evaluate(() => {
  const rect = selector => {
    const { x, y, width, height, right, bottom } = document.querySelector(selector).getBoundingClientRect();
    return { x, y, width, height, right, bottom };
  };
  const home = document.querySelector(".desktop-home");
  return {
    viewport: [innerWidth, innerHeight],
    workspace: rect(".desktop-home"),
    dock: rect(".studio-desktop__dock"),
    brand: rect(".desktop-home__brand"),
    clock: rect('[data-widget="clock"]'),
    calendar: rect('[data-widget="calendar"]'),
    clockAnchor: rect(".desktop-home__clock-anchor"),
    calendarAnchor: rect(".desktop-home__calendar-anchor"),
    scroll: [home.scrollTop, home.scrollHeight, home.clientHeight],
  };
});
const close = (a, b, tolerance = 2) => Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;
const overlaps = (a, b) => Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1;
const inside = (rect, area) => rect.x >= area.x - 1 && rect.y >= area.y - 1 && rect.right <= area.right + 1 && rect.bottom <= area.bottom + 1;
async function ready() {
  await widget("clock").waitFor();
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-cinematic-intro") && !document.querySelector(".cinematic-intro"));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(770);
}
async function idle() {
  await page.waitForFunction(() => {
    if (document.querySelector('[data-widget-phase]')) return false;
    return [...document.querySelectorAll("[data-widget]")].every(widget => {
      const box = widget.getBoundingClientRect();
      const anchor = widget.parentElement.getBoundingClientRect();
      const offset = axis => parseFloat(widget.style.getPropertyValue(`--widget-${axis}`)) || 0;
      return Math.abs(box.x - anchor.x - offset("x")) < .5 && Math.abs(box.y - anchor.y - offset("y")) < .5;
    });
  });
}
async function pointer(id) {
  const box = await widget(id).boundingBox();
  return { x: box.x + box.width * .32, y: box.y + box.height * .35 };
}
async function drag(id, x, y, { cancel = false } = {}) {
  const storedBefore = await saved();
  const point = await pointer(id);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await widget(id).locator('xpath=self::*[@data-widget-phase="dragging"]').waitFor({ timeout: 2000 });
  await page.mouse.move(x, y, { steps: 7 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const during = await snapshot();
  check(`${id} drag writes nothing before release`, await saved() === storedBefore);
  if (cancel) await page.keyboard.press("Escape");
  await page.mouse.up();
  await idle();
  return during;
}
async function openActions(id) {
  await widget(id).focus();
  await page.keyboard.press("Enter");
  await actions.waitFor();
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-widget-action"));
}
async function changeSetting(type, value) {
  const holder = type === "locale" ? ".desktop-menu__language" : `.desktop-menu__setting--${type}`;
  await page.locator(`${holder} > button`).click();
  const target = type === "locale" ? `[lang="${value}"]` : `[data-setting-value="${value}"]`;
  await page.locator(`${holder} [role="menuitemradio"]${target}`).click();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
}
async function touch() {
  if (engine !== "msedge") return;
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(260);
  const narrow = await snapshot();
  const panning = { ...await pointer("clock"), id: 0 };
  const priorPan = await saved();
  await send("touchStart", [panning]);
  await send("touchMove", [{ ...panning, y: panning.y - 24 }]);
  await send("touchMove", [{ ...panning, y: panning.y - 70 }]);
  await send("touchEnd", []);
  await idle();
  await page.waitForFunction(() => document.querySelector(".desktop-home").scrollTop > 0);
  const panned = await snapshot();
  check("swiping before the hold still scrolls the compact home", panned.scroll[0] > narrow.scroll[0] && await saved() === priorPan, panned.scroll);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const initial = await snapshot();
  await page.evaluate(() => {
    window.widgetTouchEvents = [];
    for (const type of ["pointerdown", "pointerup", "pointercancel", "lostpointercapture", "contextmenu", "click", "focusin", "focusout"]) {
      document.addEventListener(type, event => window.widgetTouchEvents.push({
        type, at: Math.round(performance.now()), target: event.target.className, pointer: event.pointerType,
        phase: document.querySelector('[data-widget="clock"]').dataset.widgetPhase,
        actions: Boolean(document.querySelector("[data-widget-actions]")),
      }), true);
    }
  });
  const p = { ...await pointer("clock"), id: 0 };
  await send("touchStart", [p]);
  await send("touchEnd", []);
  check("tap leaves clock in place", close(initial.clock, (await snapshot()).clock));
  await send("touchStart", [p]);
  await page.waitForTimeout(620);
  await send("touchMove", [{ ...p, x: p.x + 44, y: p.y + 75 }]);
  await send("touchMove", [{ ...p, x: p.x + 47, y: p.y + 100 }]);
  await send("touchEnd", []);
  await idle();
  const placed = await snapshot();
  check("trusted touch drag moves only the clock", !close(initial.clock, placed.clock) && close(initial.calendar, placed.calendar), { initial, placed });
  check("touch release keeps both widgets reachable", inside(placed.clock, placed.workspace) && !overlaps(placed.clock, placed.calendar), placed);
  check("touch drag produces no text selection", await page.evaluate(() => getSelection().toString() === ""));
  const touchSave = await saved();
  const next = { ...await pointer("clock"), id: 0 };
  await send("touchStart", [next]);
  await page.waitForTimeout(620);
  await send("touchMove", [{ ...next, x: next.x - 30, y: next.y + 36 }]);
  await send("touchCancel", []);
  await idle();
  check("touch cancellation rolls back without a write", close(placed.clock, (await snapshot()).clock) && await saved() === touchSave);
  await send("touchStart", [next]);
  await page.waitForTimeout(620);
  await send("touchStart", [next, { x: next.x - 20, y: next.y + 25, id: 1 }]);
  await send("touchEnd", []);
  await idle();
  check("secondary touch cancels the hold without changing placement", close(placed.clock, (await snapshot()).clock) && await saved() === touchSave);
  await send("touchStart", [next]);
  await page.waitForTimeout(620);
  check("stationary touch reaches the held phase", await widget("clock").getAttribute("data-widget-phase") === "dragging", await page.evaluate(() => window.widgetTouchEvents.slice(-12)));
  await send("touchEnd", []);
  await actions.waitFor({ timeout: 2000 });
  check("touch hold without movement opens actions", await actions.isVisible());
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-widget-action"));
  const resetButton = await actions.locator('[data-widget-action="reset"]').boundingBox();
  await send("touchStart", [{ x: resetButton.x + resetButton.width / 2, y: resetButton.y + resetButton.height / 2, id: 0 }]);
  await send("touchEnd", []);
  await actions.waitFor({ state: "hidden" });
  await idle();
  const reset = await snapshot();
  check("touch action resets the widget to its original adaptive anchor", close(reset.clock, reset.clockAnchor));
  await cdp.detach();
}

try {
  await page.goto(url);
  await ready();
  const initial = await snapshot();
  check("default layout matches the existing grid anchors", close(initial.clock, initial.clockAnchor) && close(initial.calendar, initial.calendarAnchor));
  check("clock and calendar keep live semantic dates", await page.locator('.desktop-home__clock time[datetime]').count() === 2 && await page.locator('.desktop-home__calendar [aria-current="date"]').count() === 1);
  await page.evaluate(() => {
    window.widgetHoldMs = [];
    const el = document.querySelector('[data-widget="clock"]');
    let start = 0;
    el.addEventListener("pointerdown", () => { start = performance.now(); });
    new MutationObserver(() => {
      if (el.dataset.widgetPhase === "dragging" && start) {
        window.widgetHoldMs.push(performance.now() - start);
        start = 0;
      }
    }).observe(el, { attributes: true, attributeFilter: ["data-widget-phase"] });
  });
  const p = await pointer("clock");
  await page.mouse.click(p.x, p.y);
  check("short click does not move or store a widget", close(initial.clock, (await snapshot()).clock) && await saved() === null);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 24, p.y + 24);
  await page.waitForTimeout(570);
  check("movement before hold cancels activation", await widget("clock").getAttribute("data-widget-phase") !== "dragging");
  await page.mouse.up();
  const during = await drag("clock", 940, 340);
  const afterClock = await snapshot();
  check("clock follows the exact mouse delta after hold", close(during.clock, { x: initial.clock.x + 940 - p.x, y: initial.clock.y + 340 - p.y }), during.clock);
  check("clock drag leaves calendar and logo in place", !close(initial.clock, afterClock.clock) && close(initial.calendar, afterClock.calendar) && close(initial.brand, afterClock.brand));
  const hold = await page.evaluate(() => window.widgetHoldMs.at(-1));
  check("hold activates after about 500ms", hold >= 480 && hold < 850, { milliseconds: hold });
  await drag("calendar", 1400, 860);
  const afterCalendar = await snapshot();
  check("calendar moves independently and clamps above Dock", !close(initial.calendar, afterCalendar.calendar) && close(afterClock.clock, afterCalendar.clock) && inside(afterCalendar.calendar, afterCalendar.workspace), afterCalendar);
  await page.screenshot({ path: resolve(output, "arranged.png") });
  const oldSave = await saved();
  const slots = JSON.parse(oldSave);
  check("completed moves persist in independent versioned slots", ["clock", "calendar"].every(id => JSON.parse(slots[`${key}:wide:${id}`]).version === 1));
  await drag("clock", 610, 260, { cancel: true });
  check("Escape restores previous position and storage", close(afterCalendar.clock, (await snapshot()).clock) && await saved() === oldSave);
  const calendarPoint = await pointer("calendar");
  await drag("clock", calendarPoint.x, calendarPoint.y);
  const placed = await snapshot();
  check("collision preserves the other widget and ends without overlap", close(placed.calendar, afterCalendar.calendar) && !overlaps(placed.clock, placed.calendar), placed);
  const beforeReload = await saved();
  await page.reload();
  await ready();
  const restored = await snapshot();
  const afterReload = await saved();
  check("reload restores both placed widgets", close(placed.clock, restored.clock) && close(placed.calendar, restored.calendar) && afterReload === beforeReload, { placed, restored, beforeReload, afterReload });
  for (const [name, value] of [["theme", "dark"], ["locale", "ko"], ["font", "extra-large"], ["locale", "ja"], ["locale", "zh-CN"], ["locale", "zh-TW"]]) {
    await changeSetting(name, value);
    const state = await snapshot();
    check(`${name} ${value} keeps valid positions and original preferences`, inside(state.clock, state.workspace) && inside(state.calendar, state.workspace) && !overlaps(state.clock, state.calendar) && await saved() === beforeReload);
    if (name === "locale") {
      await openActions("clock");
      check(`${value} widget dialog is named and focuses its first button`, await actions.getAttribute("aria-label") && await page.evaluate(() => document.activeElement?.hasAttribute("data-widget-action")));
      await page.keyboard.press("Escape");
    }
  }
  await changeSetting("font", "medium");
  for (const [width, height] of [[720, 900], [844, 390], [390, 844], [320, 568], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(260);
    const state = await snapshot();
    report.layouts.push(state);
    check(`${width}×${height} retains separate anchors above the Dock`, state.workspace.bottom <= state.dock.y + 2 && !overlaps(state.clock, state.calendar));
    check(`${width}×${height} recovery does not rewrite stored preferences`, await saved() === beforeReload);
  }
  check("desktop positions recover after rotation/fold size changes", close(placed.clock, (await snapshot()).clock) && close(placed.calendar, (await snapshot()).calendar));
  await openActions("clock");
  await actions.locator('[data-widget-action="move"]').click();
  const beforeKeys = await snapshot();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await idle();
  check("keyboard actions move and save the focused widget", !close(beforeKeys.clock, (await snapshot()).clock) && await saved() !== beforeReload);
  await openActions("clock");
  const calendarBeforeReset = (await snapshot()).calendar;
  await actions.locator('[data-widget-action="reset"]').click();
  await idle();
  const single = await snapshot();
  check("reset this widget restores only the clock", close(single.clock, single.clockAnchor) && close(single.calendar, calendarBeforeReset));
  await openActions("calendar");
  await actions.locator('[data-widget-action="reset-all"]').click();
  await idle();
  const reset = await snapshot();
  check("reset all returns both widgets to their adaptive defaults", close(reset.clock, reset.clockAnchor) && close(reset.calendar, reset.calendarAnchor));
  await page.locator('[data-dock-id="about"]').click();
  const app = page.locator('[data-window-id="about"]');
  await app.waitFor();
  await page.waitForFunction(() => document.querySelector('[data-window-id="about"]')?.dataset.windowMotion === "idle");
  const appStart = await app.boundingBox();
  const title = await app.locator(".studio-window__titlebar").boundingBox();
  await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2);
  await page.mouse.down();
  await page.mouse.move(title.x + title.width / 2 - 100, title.y + title.height / 2 + 60, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  check("existing window drag leaves both widgets untouched", !close(appStart, await app.boundingBox()) && close(reset.clock, (await snapshot()).clock) && close(reset.calendar, (await snapshot()).calendar));
  await app.locator(".studio-window__controls button").nth(1).click();
  await page.waitForFunction(() => document.querySelector('[data-window-id="about"]')?.dataset.state === "minimized");
  await page.locator('[data-dock-id="about"]').click();
  await page.waitForFunction(() => document.querySelector('[data-window-id="about"]')?.dataset.windowMotion === "idle");
  check("Dock restores the minimized About window", await app.isVisible());
  await app.locator(".studio-window__controls button").first().click();
  await page.waitForFunction(() => {
    const about = document.querySelector('[data-window-id="about"]');
    return about?.dataset.state === "closed" && about.dataset.windowMotion === "idle";
  });
  await touch();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openActions("clock");
  await actions.locator('[data-widget-action="move"]').click();
  const motion = await widget("clock").locator(".desktop-home__widget-lift").evaluate(el => getComputedStyle(el).transform);
  check("reduced motion keeps keyboard move while skipping lift scale", motion === "none");
  await page.keyboard.press("Escape");
  await idle();
  const priorToMidnight = await saved();
  await page.clock.install({ time: new Date("2028-03-01T07:59:30Z") });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.clock.runFor(20);
  const previousMinute = await page.locator(".desktop-home__clock-time").innerText();
  const previousDate = await page.locator('.desktop-home__calendar [aria-current="date"] time').getAttribute("datetime");
  await page.clock.runFor(31000);
  const newDate = await page.locator('.desktop-home__calendar [aria-current="date"] time').getAttribute("datetime");
  check("clock and highlighted calendar date roll over at local midnight", previousDate === "2028-02-29" && newDate === "2028-03-01" && previousMinute !== await page.locator(".desktop-home__clock-time").innerText() && await saved() === priorToMidnight);
  check("no page runtime or local HTTP errors", report.errors.length === 0, report.errors);
  report.status = "PASS";
} catch (error) {
  report.status = "FAIL";
  report.failure = error.stack;
  report.touchEvents = await page.evaluate(() => window.widgetTouchEvents).catch(() => undefined);
  await page.screenshot({ path: resolve(output, "failed.png") }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(resolve(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, engine, checks: report.checks.length, failure: report.failure }));
}
