import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const base = new URL(option("--url", "http://127.0.0.1:3016/"));
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const destination = resolve(option("--output", "outputs/stabilization-phase5/recovery-browser.json"));
const caseFilter = option("--case", "");
const rhythmStartTimeout = Number(option("--rhythm-start-timeout", "30000"));
assert.ok(Number.isSafeInteger(rhythmStartTimeout) && rhythmStartTimeout > 0);
let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  ({ chromium } = await import(pathToFileURL(resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href));
}

const launch = { channel: "msedge" };
const preferences = { locale: "en-US", viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" };
const theme = "same-studio-theme-v1";
const locale = "same-studio-locale-v1";
const font = "same-studio-font-size";
const drum = "same-studio-drum-studio-v1";
const mine = "same-studio-minesweeper-v1";
const tile = "same-studio-2048-v1";
const rhythm = "same-studio-rhythm-v2";
const widgets = "same-studio-widget-positions-v1";
const browser = await chromium.launch(launch);
const report = { origin: base.origin, browser: browser.version(), cases: [], pageErrors: [] };

async function blockExternalRequests(context) {
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  return context;
}

async function secureContext(context) {
  await blockExternalRequests(context);
  await context.addCookies([{ name: locale, value: "en", url: base.origin }]);
  return context;
}

async function ready(page) {
  await page.waitForFunction(() => document.querySelectorAll("[data-dock-id]").length === 8
    && !document.documentElement.hasAttribute("data-cinematic-intro") && !document.querySelector(".cinematic-desktop[inert]"));
}

async function home(page) {
  const response = await page.goto(base.href);
  assert.equal(response?.status(), 200);
  await ready(page);
}

function monitor(page) {
  page.on("pageerror", error => report.pageErrors.push(error.message));
  page.setDefaultTimeout(12_000);
  return page;
}

async function run(name, check) {
  if (!name.includes(caseFilter)) return;
  try { report.cases.push({ name, status: "PASS", evidence: await check() }); }
  catch (error) {
    report.cases.push({ name, status: "FAIL", error: String(error), stack: error.stack });
    console.error(error.stack);
  }
  console.log(`${report.cases.at(-1).status} ${name}`);
}

async function isolated(check) {
  const context = await secureContext(await browser.newContext(preferences));
  try { return await check(monitor(await context.newPage()), context); }
  finally { await context.close(); }
}

function windowRoot(page, id) { return page.locator(`[data-window-id="${id}"]`); }
function control(page, id, index) { return windowRoot(page, id).locator(".studio-window__controls button").nth(index); }
function action(page, id) { return page.locator(`[data-drum-action="${id}"]`); }
async function openDock(page, id) {
  await page.locator(`[data-dock-id="${id}"]`).click();
  await windowRoot(page, id).waitFor({ state: "visible" });
}
async function openGame(page, id) {
  await page.locator('[data-dock-id="game"]').click();
  await page.locator(`[data-game-id="${id}"]`).click();
  const game = page.locator(`[data-arcade="${id}"]`);
  await game.waitFor();
  return game;
}

async function setting(page, group, value) {
  const holder = group === "locale" ? ".desktop-menu__language" : `.desktop-menu__setting--${group}`;
  const trigger = page.locator(`${holder} > button`);
  if (!await trigger.isVisible()) await page.locator(".desktop-menu__toggle").click();
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  const attribute = group === "locale" ? "lang" : "data-setting-value";
  await page.locator(`${holder} [role="menuitemradio"][${attribute}="${value}"]`).click();
  await page.keyboard.press("Escape");
}

const take = { duration: 120, events: [{ instrument: "snare", at: 35, velocity: .8 }] };
const drumSave = { version: 1, settings: { master: .32, metronome: .35, bpm: 120, muted: false, guide: true }, recording: take };
const tileSave = { version: 1, tiles: [{ id: 1, cell: 0, value: 2 }, { id: 2, cell: 3, value: 2 }], nextId: 3, score: 0, best: 0, moves: 0, continued: false };
const state = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
const seed = (page, key, data) => page.evaluate(({ key, data }) => localStorage.setItem(key, data), { key, data });
const saved = async (page, key) => JSON.parse(await state(page, key));
const widgetSlot = (id, layout = "wide") => `${widgets}:${layout}:${id}`;

async function widgetAction(page, id, action) {
  const widget = page.locator(`[data-widget="${id}"]`);
  await widget.press("Enter");
  await page.locator(`[data-widget-action="${action}"]`).click();
  return widget;
}

async function moveWidget(page, id) {
  const widget = await widgetAction(page, id, "move");
  await widget.press("ArrowDown");
  await widget.press("Enter");
}

function widgetOffset(page, id) {
  return page.locator(`[data-widget="${id}"]`).evaluate(widget => ["--widget-x", "--widget-y"].map(property => Number.parseFloat(widget.style.getPropertyValue(property))));
}

function widgetStorage(page) {
  return page.evaluate(prefix => Object.fromEntries(Object.keys(localStorage)
    .filter(key => key === prefix || key.startsWith(`${prefix}:`))
    .map(key => [key, localStorage.getItem(key)])), widgets);
}

try {
  await run("Widget legacy positions carry forward and independent tabs restore both slots", () => isolated(async (first, context) => {
    await home(first);
    const legacy = JSON.stringify({ version: 1, layouts: { wide: { calendar: { x: .75, y: .45 } } } });
    await seed(first, widgets, legacy);
    await first.reload();
    await ready(first);
    const stale = monitor(await context.newPage());
    await home(stale);
    assert.ok((await widgetOffset(stale, "calendar")).some(offset => Math.abs(offset) > 10));
    await first.bringToFront();
    await moveWidget(first, "clock");
    await stale.bringToFront();
    await moveWidget(stale, "calendar");

    await stale.close();
    const reopened = monitor(await context.newPage());
    await home(reopened);
    const both = await widgetStorage(reopened);
    assert.equal(both[widgets], legacy);
    assert.deepEqual(Object.keys(both).sort(), [widgets, widgetSlot("calendar"), widgetSlot("clock")]);
    assert.ok((await widgetOffset(reopened, "clock")).some(offset => Math.abs(offset) > 10));
    assert.ok((await widgetOffset(reopened, "calendar")).some(offset => Math.abs(offset) > 10));

    await widgetAction(reopened, "clock", "reset");
    await reopened.reload();
    await ready(reopened);
    assert.deepEqual(await widgetOffset(reopened, "clock"), [0, 0]);
    assert.ok((await widgetOffset(reopened, "calendar")).some(offset => Math.abs(offset) > 10));
    await widgetAction(reopened, "calendar", "reset-all");
    await reopened.reload();
    await ready(reopened);
    assert.deepEqual(await widgetOffset(reopened, "clock"), [0, 0]);
    assert.deepEqual(await widgetOffset(reopened, "calendar"), [0, 0]);
    assert.equal(await state(reopened, widgets), legacy);
    return { widgetSlots: Object.keys(both).sort(), legacyUnchanged: true, singleReset: true, resetAll: true };
  }));

  await run("Widget malformed legacy data is preserved during move and reset attempts", () => isolated(async page => {
    const raw = '{"version":2,"layouts":{}}';
    await home(page);
    await seed(page, widgets, raw);
    await page.reload();
    await ready(page);
    await moveWidget(page, "clock");
    await page.getByText(/Widget changes couldn’t be saved/).waitFor();
    assert.deepEqual(await widgetStorage(page), { [widgets]: raw });
    await widgetAction(page, "clock", "reset");
    await widgetAction(page, "calendar", "reset-all");
    assert.deepEqual(await widgetStorage(page), { [widgets]: raw });
    return { preservedLegacyBytes: true, movedLocally: true, resetAttempts: 2 };
  }));

  await run("Widget quota failures keep existing placements after reset attempts and reload", () => isolated(async page => {
    await home(page);
    await moveWidget(page, "calendar");
    const prior = await widgetStorage(page);
    assert.ok(prior[widgetSlot("calendar")]);
    const offset = await widgetOffset(page, "calendar");
    await page.evaluate(prefix => {
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith(`${prefix}:`)) throw new DOMException("Synthetic fixture", "QuotaExceededError");
        return put.call(this, key, value);
      };
    }, widgets);
    await moveWidget(page, "clock");
    await page.getByText(/Widget changes couldn’t be saved/).waitFor();
    await widgetAction(page, "calendar", "reset");
    await widgetAction(page, "clock", "reset-all");
    assert.deepEqual(await widgetStorage(page), prior);
    await page.reload();
    await ready(page);
    assert.deepEqual(await widgetOffset(page, "calendar"), offset);
    assert.deepEqual(await widgetOffset(page, "clock"), [0, 0]);
    return { quotaFailure: true, atomicReset: true, storedPlacementsUnchanged: true };
  }));

  await run("Drum stale settings and destructive actions preserve a newer take", () => isolated(async (first, context) => {
    await home(first);
    await seed(first, drum, JSON.stringify(drumSave));
    const stale = monitor(await context.newPage());
    await home(stale);
    await openDock(stale, "drum");
    await openDock(first, "drum");
    await action(first, "record").click();
    await first.locator(".drum-studio__confirm button").last().click();
    await first.locator('[data-drum-instrument="kick"]').click();
    await action(first, "record").click();
    const before = await saved(first, drum);
    assert.equal(before.recording.events[0].instrument, "kick");
    await action(stale, "mute").click();
    const updated = await saved(stale, drum);
    assert.deepEqual(updated.recording, before.recording);
    assert.equal(updated.settings.muted, true);
    await action(stale, "delete").click();
    await stale.locator(".drum-studio__confirm button").last().click();
    assert.deepEqual(await saved(stale, drum), updated);
    await stale.getByText(/Changes couldn’t be saved/).waitFor();
    await stale.reload();
    await ready(stale);
    await openDock(stale, "drum");
    assert.equal(await action(stale, "play").isEnabled(), true);
    assert.equal(await action(stale, "metronome").getAttribute("aria-pressed"), "false");
    return { key: drum, before: drumSave.recording.events[0].instrument, stored: updated.recording.events[0].instrument, staleDeleteChangedBytes: false };
  }));

  for (const failure of ["QuotaExceededError", "SecurityError"]) {
    await run(`Drum ${failure} keeps the recording available in the open window`, () => isolated(async (page, context) => {
      await context.addInitScript(({ failure, drum, drumSave }) => {
        const write = Storage.prototype.setItem;
        write.call(localStorage, drum, JSON.stringify(drumSave));
        if (failure === "SecurityError") {
          Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Synthetic storage denial", failure); } });
        } else {
          Storage.prototype.setItem = function (key, value) {
            if (key === drum) throw new DOMException("Synthetic storage quota", failure);
            return write.call(this, key, value);
          };
        }
      }, { failure, drum, drumSave });
      await home(page);
      await openDock(page, "drum");
      if (failure === "QuotaExceededError") {
        await action(page, "record").click();
        await page.locator(".drum-studio__confirm button").last().click();
      } else {
        await action(page, "record").click();
      }
      await page.locator('[data-drum-instrument="kick"]').click();
      await action(page, "record").click();
      await page.getByText("Current performance", { exact: false }).waitFor();
      await page.getByText(/Changes couldn’t be saved/).waitFor();
      assert.equal(await action(page, "play").isEnabled(), true);
      if (failure === "QuotaExceededError") assert.deepEqual(await saved(page, drum), drumSave);
      return { key: drum, failure, persisted: false, windowUsable: true };
    }));
  }

  await run("2048 commits during presentation and restores without a duplicate merge", () => isolated(async page => {
    await home(page);
    await seed(page, tile, JSON.stringify(tileSave));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const game = await openGame(page, "game-2048");
    await game.locator(".tile-board").focus();
    const reloaded = page.waitForEvent("framenavigated", { predicate: frame => frame === page.mainFrame() }).catch(() => null);
    const inFlight = await game.locator(".tile-board").evaluate(board => {
      const send = () => board.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", code: "ArrowLeft", bubbles: true, cancelable: true }));
      return new Promise(resolve => {
        const game = board.closest("[data-arcade]");
        const observer = new MutationObserver(() => {
          if (game.dataset.motion !== "sliding") return;
          observer.disconnect();
          const committed = JSON.parse(localStorage.getItem("same-studio-2048-v1"));
          resolve({ committed, phase: game.dataset.motion });
          setTimeout(() => location.reload(), 25);
        });
        observer.observe(game, { attributes: true, attributeFilter: ["data-motion"] });
        setTimeout(() => { observer.disconnect(); resolve(null); }, 3000);
        send();
      });
    });
    assert.equal(inFlight?.phase, "sliding");
    assert.equal(inFlight.committed.score, 4);
    assert.equal(inFlight.committed.moves, 1);
    assert.ok(await reloaded);
    await page.waitForLoadState();
    await ready(page);
    assert.equal(await windowRoot(page, "game-2048").getAttribute("data-state"), "closed");
    const restored = await openGame(page, "game-2048");
    await restored.locator('.tile-piece[data-tile-value="4"][data-coordinate="0"]').waitFor();
    const after = await saved(page, tile);
    for (const field of ["tiles", "score", "best", "moves", "nextId"]) assert.deepEqual(after[field], inFlight.committed[field]);
    return { key: tile, animationPhase: inFlight.phase, before: { moves: 0, score: 0 }, restored: { moves: after.moves, score: after.score, tiles: after.tiles } };
  }));

  await run("2048 switches a stale tab to the current board without replaying its input", () => isolated(async (first, context) => {
    await home(first);
    await seed(first, tile, JSON.stringify(tileSave));
    const stale = monitor(await context.newPage());
    await home(stale);
    const oldGame = await openGame(stale, "game-2048");
    const activeGame = await openGame(first, "game-2048");
    await activeGame.locator(".tile-board").press("ArrowLeft");
    await activeGame.locator(".tile-board").press("ArrowDown");
    const newest = await saved(first, tile);
    assert.equal(newest.moves, 2);
    await oldGame.locator(".tile-board").press("ArrowRight");
    await oldGame.locator(`.tile-piece[data-coordinate="${newest.tiles[0].cell}"][data-tile-value="${newest.tiles[0].value}"]`).waitFor();
    assert.equal(await oldGame.getAttribute("data-moves"), "2");
    assert.deepEqual(await saved(stale, tile), newest);
    return { key: tile, staleMoves: 0, preservedMoves: newest.moves, preservedScore: newest.score };
  }));

  await run("Direct URLs, window bounds and same-document history remain recoverable", () => isolated(async page => {
    for (const path of ["/", "/about", "/support", "/privacy", "/terms", "/delete-account"]) {
      assert.equal((await page.request.get(new URL(path, base).href)).status(), 200);
    }
    for (const type of ["support", "privacy", "terms"]) {
      const query = "?app=studio&x=a+b&x=2";
      const alias = await page.request.get(new URL(`/${type}.html${query}`, base).href, { maxRedirects: 0 });
      assert.equal(alias.status(), 301);
      assert.equal(alias.headers().location, `/${type}/${query}`);
    }
    const direct = new URL("/privacy/?app=studio&source=fixture", base);
    assert.equal((await page.goto(direct.href))?.status(), 200);
    await ready(page);
    const privacy = windowRoot(page, "privacy");
    const menu = title => page.locator(".desktop-menu__items").getByRole("button", { name: title, exact: true });
    const box = async () => {
      const result = await privacy.boundingBox();
      assert.ok(result);
      return result;
    };
    const drag = async (target, dx, dy) => {
      const bounds = await target.boundingBox();
      assert.ok(bounds);
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 8 });
      await page.mouse.up();
    };
    await privacy.waitFor();
    assert.equal(await page.locator('[data-window-id][data-state="open"]').count(), 1);
    const initial = await box();
    await drag(privacy.locator(".studio-window__titlebar"), 36, 28);
    const moved = await box();
    assert.ok(Math.abs(moved.x - initial.x) >= 20 && Math.abs(moved.y - initial.y) >= 12);
    await drag(privacy.locator(".studio-window__resize"), -100, -60);
    const resized = await box();
    assert.ok(resized.width <= moved.width - 60 && resized.height <= moved.height - 30);
    await control(page, "privacy", 1).click();
    await privacy.and(page.locator('[data-state="minimized"]')).waitFor({ state: "attached" });
    assert.equal(page.url(), direct.href);
    await menu("Privacy").click();
    await privacy.waitFor();
    assert.deepEqual(await box(), resized);
    await control(page, "privacy", 2).click();
    await privacy.and(page.locator(".is-maximized")).waitFor();
    await control(page, "privacy", 2).click();
    await privacy.and(page.locator(":not(.is-maximized)")).waitFor();
    assert.deepEqual(await box(), resized);
    await openDock(page, "contact");
    await page.locator("#contact-message").fill("Synthetic history draft");
    assert.ok(await windowRoot(page, "contact").and(page.locator(".is-active")).isVisible());
    await menu("Support").click();
    await windowRoot(page, "support").and(page.locator(".is-active")).waitFor();
    await page.goBack();
    await page.waitForURL(direct.href);
    assert.equal(await page.locator("#contact-message").inputValue(), "Synthetic history draft");
    assert.ok(await windowRoot(page, "contact").and(page.locator(".is-active")).isVisible());
    await page.goForward();
    await windowRoot(page, "support").and(page.locator(".is-active")).waitFor();
    assert.equal(await page.locator("#contact-message").inputValue(), "Synthetic history draft");
    assert.equal(await page.locator(".cinematic-layer:visible").count(), 0);
    return { directRoutes: 6, aliases: 3, resized, stateRestored: true, inMemoryContactHistory: true };
  }));

  await run("Contact draft stays in the current document only", () => isolated(async page => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.__syntheticCopy = text; } } });
    });
    await home(page);
    const fontTrigger = page.locator(".desktop-menu__setting--font > button");
    await fontTrigger.focus();
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitemradio");
    await page.keyboard.press("Tab");
    assert.equal(await fontTrigger.getAttribute("aria-expanded"), "false");
    assert.ok(await page.locator(".desktop-menu__setting--theme > button").evaluate(node => node === document.activeElement));
    await openDock(page, "contact");
    await page.locator(".desktop-contact form").evaluate(form => {
      form.addEventListener("focusin", event => {
        if (event.target.id !== "contact-appId") return;
        const descriptionId = event.target.getAttribute("aria-describedby");
        window.__syntheticErrorFocus = event.target.getAttribute("aria-invalid") === "true" && Boolean(document.getElementById(descriptionId)?.textContent);
      });
    });
    await page.locator(".desktop-contact button[type='submit']").click();
    assert.equal(await page.evaluate(() => window.__syntheticErrorFocus), true);
    const paragraph = "SYNTHETIC_CONTACT_PAYLOAD\n".repeat(140).trim();
    await page.locator("#contact-appId").selectOption("etc");
    await page.locator("#contact-subject").fill("Synthetic recovery test");
    await page.locator("#contact-email").fill("fixture@example.invalid");
    await page.locator("#contact-message").fill(paragraph);
    await setting(page, "theme", "dark");
    await setting(page, "locale", "ja");
    await control(page, "contact", 1).click();
    await windowRoot(page, "contact").and(page.locator('[data-state="minimized"]')).waitFor({ state: "attached" });
    await openDock(page, "contact");
    assert.equal(await page.locator("#contact-message").inputValue(), paragraph);
    assert.equal(await page.locator(".desktop-contact form :is(input,select,textarea)[name]").count(), 0);
    const copiedFull = await page.evaluate(async text => {
      document.querySelectorAll(".desktop-contact__actions button")[1].click();
      return window.__syntheticCopy?.includes(text) ?? false;
    }, paragraph);
    assert.ok(copiedFull);
    await control(page, "contact", 0).click();
    await windowRoot(page, "contact").and(page.locator('[data-state="closed"]')).waitFor({ state: "attached" });
    await openDock(page, "contact");
    assert.equal(await page.locator("#contact-message").inputValue() === paragraph, true);
    const leaked = await page.evaluate(() => [localStorage, sessionStorage].some(storage => Object.values(storage).some(value => value.includes("SYNTHETIC_CONTACT_PAYLOAD"))) || document.cookie.includes("SYNTHETIC_CONTACT_PAYLOAD"));
    assert.equal(leaked, false);
    await page.reload();
    await ready(page);
    await openDock(page, "contact");
    assert.equal(await page.locator("#contact-message").inputValue(), "");
    return { submenuClosesOnTab: true, errorDescriptionAtFocus: true, fullCopyCharacters: paragraph.length, serializedFormFieldCount: 0, returnsAfterCloseWithinDocument: true, persisted: false };
  }));

  await run("Preferences and an exact Minesweeper board survive browser restart", async () => {
    const temp = await realpath(tmpdir());
    const profile = await mkdtemp(join(temp, "same-studio-persistence-"));
    let context;
    try {
      context = await secureContext(await chromium.launchPersistentContext(profile, { ...launch, ...preferences }));
      let page = monitor(context.pages()[0] ?? await context.newPage());
      await home(page);
      await setting(page, "locale", "zh-TW");
      await setting(page, "theme", "system");
      await setting(page, "font", "extra-large");
      await page.emulateMedia({ colorScheme: "dark" });
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await page.emulateMedia({ colorScheme: "light" });
      await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
      let game = await openGame(page, "minesweeper");
      await game.locator(".mine-cell").first().click();
      await game.locator('.mine-cell[data-state="hidden"]').first().press("f");
      const before = (await saved(page, mine)).boards.easy;
      assert.equal(before.mines.length, 10);
      assert.equal(await game.locator('.mine-cell[data-state="flag"]').count(), 1);
      await context.close();
      context = await blockExternalRequests(await chromium.launchPersistentContext(profile, { ...launch, ...preferences, colorScheme: "dark" }));
      page = monitor(context.pages()[0] ?? await context.newPage());
      await home(page);
      await page.waitForFunction(() => document.documentElement.lang === "zh-TW" && document.documentElement.dataset.theme === "dark"
        && document.documentElement.dataset.fontSize === "extra-large");
      assert.deepEqual(await Promise.all([state(page, locale), state(page, theme), state(page, font)]), ["zh-TW", "system", "extra-large"]);
      assert.equal(await windowRoot(page, "minesweeper").getAttribute("data-state"), "closed");
      game = await openGame(page, "minesweeper");
      assert.equal(await game.locator('.mine-cell[data-state="flag"]').count(), 1);
      const after = (await saved(page, mine)).boards.easy;
      for (const field of ["mines", "cells", "status"]) assert.deepEqual(after[field], before[field]);
      assert.ok(after.elapsed >= before.elapsed);
      return { keys: [locale, theme, font, mine], mines: after.mines.length, flagCount: 1, browserRestart: true };
    } finally {
      await context?.close();
      const verifiedProfile = await realpath(profile);
      assert.equal(dirname(verifiedProfile), temp);
      await rm(verifiedProfile, { recursive: true, force: true, maxRetries: 3 });
    }
  });

  await run("A completed Rhythm chart restores one result for its exact song and level", () => isolated(async page => {
    await page.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...arguments_) {
        if (this.buffer?.duration > 60) window.__syntheticSong = { node: this, when: arguments_[0], offset: arguments_[1] };
        return start.apply(this, arguments_);
      };
    });
    await home(page);
    let game = await openGame(page, "rhythm");
    await game.locator(".rhythm-levels button").nth(1).click();
    const selected = await saved(page, rhythm);
    assert.equal(selected.songId, "candy-rush");
    assert.equal(selected.level, "normal");
    assert.deepEqual(selected.records, {});
    const start = performance.now();
    await game.locator(".rhythm-play").click();
    try {
      await page.waitForFunction(() => document.querySelector('[data-arcade="rhythm"]')?.dataset.phase === "playing", undefined, { timeout: rhythmStartTimeout });
    } catch (error) {
      const details = await game.evaluate(root => ({ phase: root.dataset.phase, nativePlaybackStarted: !!window.__syntheticSong }));
      throw new Error(`Rhythm startup reached ${details.phase} after ${rhythmStartTimeout}ms (native playback started: ${details.nativePlaybackStarted})`, { cause: error });
    }
    const startToPlayingMs = Math.round(performance.now() - start);
    await game.locator(".rhythm-board").focus();
    const judge = await game.locator(".rhythm-board").evaluate(board => new Promise(resolve => {
      const root = board.closest("[data-arcade]");
      const beat = window.__syntheticSong;
      const keys = ["d", "f", "j", "k"];
      const attempted = new Set();
      const until = performance.now() + 14_000;
      function strike() {
        const time = beat.offset + beat.node.context.currentTime - beat.when;
        for (const note of root.querySelectorAll('.rhythm-note[data-hold="false"]')) {
          const target = Number(note.dataset.noteTime);
          const id = `${note.dataset.lane}:${target}`;
          if (Math.abs(target - time) > .022 || attempted.has(id)) continue;
          attempted.add(id);
          const key = keys[Number(note.dataset.lane)];
          const options = { key, code: `Key${key.toUpperCase()}`, bubbles: true, cancelable: true };
          board.dispatchEvent(new KeyboardEvent("keydown", options));
          board.dispatchEvent(new KeyboardEvent("keyup", options));
        }
        if (Number(root.dataset.score) > 0 || performance.now() >= until) resolve(Number(root.dataset.score));
        else requestAnimationFrame(strike);
      }
      strike();
    }));
    assert.ok(judge > 0);
    await game.locator(".rhythm-results").waitFor({ timeout: 95_000 });
    const completed = await saved(page, rhythm);
    const entries = Object.entries(completed.records);
    assert.equal(entries.length, 1);
    const [[chart, record]] = entries;
    assert.match(chart, /^candy-rush.*normal/);
    assert.equal(record.plays, 1);
    assert.ok(record.points > 0 && record.accuracy > 0 && record.combo > 0);
    await control(page, "rhythm", 0).click();
    await page.reload();
    await ready(page);
    game = await openGame(page, "rhythm");
    assert.equal(await game.getAttribute("data-song"), selected.songId);
    assert.equal(await game.getAttribute("data-level"), selected.level);
    assert.equal(await game.getAttribute("data-phase"), "menu");
    assert.equal(await page.evaluate(() => window.__syntheticSong), undefined);
    assert.deepEqual(await saved(page, rhythm), completed);
    return { key: rhythm, chart, before: selected.records, restored: record, autoplayAfterReload: false, startToPlayingMs };
  }));
} finally {
  await browser.close();
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, JSON.stringify(report, null, 2) + "\n");
  if (!report.cases.length || report.pageErrors.length || report.cases.some(result => result.status !== "PASS")) process.exitCode = 1;
}
