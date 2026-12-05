import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readBrowserGameSave } from "./fixtures/read-browser-game-save.mjs";
import { GAME_STORAGE_DATABASE, GAME_STORAGE_RECORDS, GAME_STORAGE_RECEIPTS } from "../app/components/play/games/transactionalGameStorage.ts";
import { mineReveal, newMineBoard, MINE_SAVE } from "../app/components/play/games/minesEngine.ts";
import { TILE_SAVE } from "../app/components/play/games/tileEngine.ts";

const args = process.argv.slice(2);
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const origin = new URL(option("--url", "http://127.0.0.1:3021/"));
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const engine = option("--engine", "msedge");
assert.ok(["msedge", "webkit", "chrome"].includes(engine));
const file = resolve(option("--output", `outputs/stabilization-phase7-1/game-windows-${engine}.json`));
const bundled = resolve("outputs/tools/dock-playwright");
if (existsSync(resolve(bundled, "browsers"))) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(bundled, "browsers");
const { chromium, webkit } = await import("playwright").catch(error => {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  return import(pathToFileURL(resolve(bundled, "node_modules/playwright/index.mjs")).href);
});
const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: engine }));
const report = { engine, version: browser.version(), port: origin.port, checks: [], errors: [] };
const database = { db: GAME_STORAGE_DATABASE, stores: [GAME_STORAGE_RECORDS, GAME_STORAGE_RECEIPTS] };
const tileSeed = { version: 1, tiles: [{ id: 1, cell: 0, value: 2 }, { id: 2, cell: 3, value: 2 }], nextId: 3, score: 0, best: 0, moves: 0, continued: false };

async function isolated(callback, seed = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US", reducedMotion: "reduce" });
  await context.addInitScript(({ seed, database }) => {
    for (const [key, value] of Object.entries(seed)) if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value));
    window.qaTransactions = 0;
    window.qaAborts = 0;
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (scope, mode, options) {
      if (this.name === database.db && mode === "readwrite") window.qaTransactions++;
      return transaction.call(this, scope, mode, options);
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      const request = put.call(this, value, key);
      if (this.name === database.stores[0] && key === window.qaAbortKey) {
        window.qaAbortKey = null;
        request.addEventListener("success", () => { window.qaAborts++; this.transaction.abort(); }, { once: true });
      }
      return request;
    };
  }, { seed, database });
  try {
    const pages = await Promise.all([context.newPage(), context.newPage()]);
    for (const page of pages) page.on("pageerror", error => report.errors.push(error.message));
    await Promise.all(pages.map(page => page.goto(origin.href, { waitUntil: "domcontentloaded" })));
    return await callback(...pages);
  } finally { await context.close(); }
}

async function open(page, id) {
  const previous = await page.evaluate(() => window.qaTransactions);
  await page.locator('[data-dock-id="game"]').click();
  await page.locator(`[data-game-id="${id}"]`).click();
  const game = page.locator(`[data-arcade="${id}"]`);
  await page.waitForFunction(count => window.qaTransactions >= count + 2, previous);
  await readBrowserGameSave(page, id === "game-2048" ? TILE_SAVE : MINE_SAVE);
  await game.locator("xpath=self::*[@data-save-state='ready' or @data-save-state='legacy']").waitFor();
  await page.locator(`[data-window-id="${id}"][data-window-motion="idle"]`).waitFor();
  return game;
}

async function hold(page) {
  await page.evaluate(({ db, stores }) => new Promise((resolve, reject) => {
    const request = indexedDB.open(db);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const connection = request.result;
      const transaction = connection.transaction(stores, "readwrite");
      transaction.oncomplete = () => connection.close();
      transaction.onabort = () => { connection.close(); reject(transaction.error); };
      window.qaReleaseHold = false;
      const until = performance.now() + 15_000;
      const read = () => {
        const get = transaction.objectStore(stores[0]).get("__browser_window_fixture_hold__");
        get.onsuccess = () => {
          resolve();
          if (!window.qaReleaseHold && performance.now() < until) read();
        };
      };
      read();
    };
  }), database);
}

async function race(a, b, actions, games) {
  await hold(a);
  const pages = [a, b];
  const counts = await Promise.all(pages.map(page => page.evaluate(() => window.qaTransactions)));
  try {
    await Promise.all(actions.map(action => action()));
    await Promise.all(pages.map((page, index) => page.waitForFunction(count => window.qaTransactions > count, counts[index])));
    const pending = await Promise.all(games.map(game => game.getAttribute("data-save-state")));
    assert.deepEqual(pending, ["pending", "pending"], "Both UI writes must queue behind the native transaction");
  } finally { await a.evaluate(() => { window.qaReleaseHold = true; }); }
  await Promise.all(games.map(game => game.locator("xpath=self::*[@data-save-state!='pending']").waitFor()));
}

async function check(name, run) {
  try { report.checks.push({ name, status: "PASS", ...await run() }); }
  catch (error) { report.checks.push({ name, status: "FAIL", error: error.stack }); process.exitCode = 1; }
}

try {
  await check("2048 optimistic input, exact conflicting saves, highest score, old tab notice and reload", () => isolated(async (a, b) => {
    const games = await Promise.all([a, b].map(page => open(page, "game-2048")));
    await race(a, b, games.map((game, index) => () => game.locator(".tile-board").press(index ? "ArrowDown" : "ArrowLeft")), games);
    const committed = await readBrowserGameSave(a, TILE_SAVE);
    assert.equal(committed.best, 4);
    assert.equal(committed.moves, 1);
    const statuses = await Promise.all(games.map(game => game.getAttribute("data-save-state")));
    const losingTab = statuses.indexOf("conflict");
    assert.ok(losingTab >= 0 && statuses[1 - losingTab] === "ready");
    await [a, b][losingTab].evaluate(key => localStorage.setItem(key, JSON.stringify({ version: 88 })), TILE_SAVE);
    await games[1 - losingTab].locator('[data-save-notice="legacy"]').waitFor();
    await Promise.all([a, b].map(page => page.reload({ waitUntil: "domcontentloaded" })));
    const reopened = await Promise.all([a, b].map(page => open(page, "game-2048")));
    assert.ok((await Promise.all(reopened.map(game => game.getAttribute("data-moves")))).every(value => value === "1"));
    assert.deepEqual(await readBrowserGameSave(b, TILE_SAVE), committed);
    return { committedBest: committed.best, committedMoves: committed.moves, originalsIsolated: true };
  }, { [TILE_SAVE]: tileSeed }));

  await check("2048 rejected transaction preserves the prior snapshot and retry commits one real move", () => isolated(async a => {
    const game = await open(a, "game-2048");
    await a.evaluate(key => { window.qaAbortKey = key; }, TILE_SAVE);
    await game.locator(".tile-board").press("ArrowLeft");
    try { await game.locator('[data-save-notice="failed"]').waitFor({ timeout: 7000 }); }
    catch (error) {
      const actual = await a.evaluate(() => ({ aborted: window.qaAborts, moves: document.querySelector('[data-arcade="game-2048"]')?.dataset.moves, status: document.querySelector('[data-arcade="game-2048"]')?.dataset.saveState }));
      throw new Error(`No save failure notice: ${JSON.stringify(actual)}`, { cause: error });
    }
    assert.equal(await a.evaluate(() => window.qaAborts), 1);
    assert.equal((await readBrowserGameSave(a, TILE_SAVE)).moves, 0);
    assert.equal(await game.getAttribute("data-moves"), "1");
    await game.getByRole("button", { name: "Retry saving" }).click();
    await game.locator("xpath=self::*[@data-save-state='ready']").waitFor();
    const committed = await readBrowserGameSave(a, TILE_SAVE);
    assert.equal(committed.moves, 1);
    assert.equal(committed.score, 4);
    assert.equal(committed.tiles.length, 2);
    return { aborted: 1, durableMoves: committed.moves, score: committed.score };
  }, { [TILE_SAVE]: tileSeed }));

  await check("Minesweeper two independently played rounds both count without replacing one another's board", () => isolated(async (a, b) => {
    const pages = [a, b];
    const games = await Promise.all(pages.map(page => open(page, "minesweeper")));
    const draws = [.13, .51];
    const boards = draws.map(draw => mineReveal(newMineBoard("easy"), 0, () => draw));
    assert.ok(boards.every(board => board.status === "playing"));
    await Promise.all(pages.map((page, index) => page.evaluate(draw => { Math.random = () => draw; }, draws[index])));
    await race(a, b, games.map(game => () => game.locator('[data-cell="0"]').press("Enter")), games);
    assert.ok((await Promise.all(games.map(game => game.getAttribute("data-state")))).every(state => state === "playing"));
    await race(a, b, games.map((game, index) => () => game.locator(`[data-cell="${boards[index].mines[0]}"]`).press("Enter")), games);
    assert.ok((await Promise.all(games.map(game => game.getAttribute("data-state")))).every(state => state === "lost"));
    const committed = await readBrowserGameSave(b, MINE_SAVE);
    assert.equal(committed.records.easy.losses, 2);
    assert.equal(committed.boards.easy.status, "lost");
    await Promise.all(pages.map(page => page.reload({ waitUntil: "domcontentloaded" })));
    assert.deepEqual(await readBrowserGameSave(a, MINE_SAVE), committed);
    return { independentLosses: 2, canonicalBoard: committed.boards.easy.status, bothTabsReloaded: true };
  }));
  assert.deepEqual(report.errors, []);
} finally {
  await browser.close();
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
}
