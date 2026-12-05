import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { launchInstalledFirefox } from "./firefox-bidi-storage-fixture.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const engine = option("--engine", "msedge");
const rounds = Number(option("--rounds", "100"));
const reopenProfile = args.includes("--reopen-profile");
const gameModels = args.includes("--game-models");
const output = resolve(option("--output", `outputs/stabilization-phase7-1/transaction-core-${engine}.json`));
assert.ok(["msedge", "webkit", "chrome", "firefox"].includes(engine));
assert.ok(Number.isSafeInteger(rounds) && rounds >= 1 && rounds <= 500);

const tools = resolve("outputs/tools/dock-playwright");
if (existsSync(resolve(tools, "browsers"))) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(tools, "browsers");
const { chromium, webkit } = await import("playwright").catch(error => {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  return import(pathToFileURL(resolve(tools, "node_modules/playwright/index.mjs")).href);
});
const browserType = engine === "webkit" ? webkit : chromium;
const launchOptions = engine === "webkit" ? {} : { channel: engine };
const source = await readFile("app/components/play/games/transactionalGameStorage.ts", "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const modelSource = gameModels ? (await (await import("esbuild")).build({
  entryPoints: ["scripts/fixtures/game-storage-models.ts"], bundle: true, format: "esm", platform: "browser", write: false,
})).outputFiles[0].text : null;
const server = createServer((request, response) => {
  if (request.url === "/storage.js") response.writeHead(200, { "Content-Type": "text/javascript" }).end(outputText);
  else if (request.url === "/models.js" && modelSource) response.writeHead(200, { "Content-Type": "text/javascript" }).end(modelSource);
  else response.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html><title>Isolated IndexedDB fixture</title>");
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const report = { engine, rounds, checks: [], errors: [] };
let browser;

async function setup(context) {
  const page = await context.newPage();
  page.on("pageerror", error => report.errors.push(error.message));
  await page.goto(origin);
  await page.evaluate(async gameModels => {
    window.storageApi = await import("/storage.js");
    if (gameModels) window.storageModels = await import("/models.js");
    window.txCount = 0;
    window.storageDurability = null;
    const nativeTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      window.txCount++;
      const transaction = nativeTransaction.apply(this, args);
      if (args[2]?.durability === "strict") window.storageDurability = transaction.durability ?? null;
      return transaction;
    };
  }, gameModels);
  return page;
}

const read = (page, key) => page.evaluate(key => window.storageApi.readGameStorage(key), key);
async function hold(page) {
  await page.evaluate(() => new Promise((resolve, reject) => {
    const { GAME_STORAGE_DATABASE, GAME_STORAGE_RECORDS, GAME_STORAGE_RECEIPTS } = window.storageApi;
    const open = indexedDB.open(GAME_STORAGE_DATABASE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const transaction = database.transaction([GAME_STORAGE_RECORDS, GAME_STORAGE_RECEIPTS], "readwrite");
      transaction.oncomplete = () => database.close();
      transaction.onabort = () => { database.close(); reject(transaction.error); };
      window.releaseStorageHold = false;
      const deadline = performance.now() + 15_000;
      const store = transaction.objectStore(GAME_STORAGE_RECORDS);
      function step() {
        const request = store.get("__fixture_hold__");
        request.onsuccess = () => {
          resolve();
          if (!window.releaseStorageHold && performance.now() < deadline) step();
        };
      }
      step();
    };
  }));
}

const release = page => page.evaluate(() => { window.releaseStorageHold = true; });

async function queue(page, operations) {
  return page.evaluate(operations => {
    const before = window.txCount;
    window.edits = 0;
    window.timings = [];
    window.ops = operations.map(({ key, amount, id, model, index, side, variant }) => {
      const submitted = performance.now();
      let admitted;
      return window.storageApi.transactGameStorage(key, raw => {
        admitted = performance.now();
        window.edits++;
        if (model) return window.storageModels.modelOperation(model, index, side, variant, raw);
        const value = raw === null ? 0 : Number(raw);
        return { raw: String(value + amount), value };
      }, id).then(result => {
        if (result.status === "committed" && admitted !== undefined) {
          window.timings.push({ wait: admitted - submitted, commit: performance.now() - admitted });
        }
        return result;
      });
    });
    return before + operations.length;
  }, operations);
}

async function orderedRace(a, b, left, right) {
  await hold(a);
  try {
    const before = await Promise.all([queue(a, left), queue(b, right)]);
    for (const [index, page] of [a, b].entries()) {
      await page.waitForFunction(count => window.txCount >= count, before[index], { polling: 20 });
      assert.equal(await page.evaluate(() => window.edits), 0, "Queued transaction must not enter its edit while another tab holds the store");
    }
  } finally { await release(a); }
  return Promise.all([a, b].map(page => page.evaluate(() => Promise.all(window.ops))));
}

async function test(name, run) {
  try { report.checks.push({ name, status: "PASS", ...(await run()) }); }
  catch (error) { report.checks.push({ name, status: "FAIL", error: error.stack ?? String(error) }); process.exitCode = 1; }
}

function timingStats(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return {
    p50: Math.round(sorted[Math.floor(sorted.length * .5)]),
    p95: Math.round(sorted[Math.floor(sorted.length * .95)]),
    max: Math.round(sorted.at(-1)),
  };
}

try {
  await mkdir(dirname(output), { recursive: true });
  browser = engine === "firefox" ? await launchInstalledFirefox(await mkdtemp(resolve(dirname(output), "firefox-core-profile-")))
    : await browserType.launch(launchOptions);
  report.version = browser.version();
  const context = await browser.newContext();
  let [a, b] = await Promise.all([setup(context), setup(context)]);

  const key = "phase-7.1-fixture";
  await test("simultaneous migration imports the legacy value once and retains both writes", async () => {
    await a.evaluate(key => localStorage.setItem(key, "10"), key);
    await b.waitForFunction(key => localStorage.getItem(key) === "10", key, { polling: 20 });
    // Open the initial database without importing the key under test.
    assert.deepEqual(await read(a, "__seed_database__"), { status: "committed", value: null });
    const results = (await orderedRace(a, b, [{ key, amount: 1 }], [{ key, amount: 2 }])).flat();
    assert.ok(results.every(result => result.status === "committed"));
    const observed = results.map(result => result.value).sort((x, y) => x - y);
    assert.equal(observed[0], 10);
    assert.ok([11, 12].includes(observed[1]));
    assert.deepEqual(await read(b, key), { status: "committed", value: "13" });
    assert.equal(await a.evaluate(key => localStorage.getItem(key), key), "10");
    return { observed };
  });

  await test("old-tab writes stay legacy-only and are detected after both tabs reopen", async () => {
    await a.evaluate(key => localStorage.setItem(key, "999"), key);
    await b.waitForFunction(key => localStorage.getItem(key) === "999", key, { polling: 20 });
    await Promise.all([a.close(), b.close()]);
    [a, b] = await Promise.all([setup(context), setup(context)]);
    for (const page of [a, b]) {
      assert.deepEqual(await read(page, key), { status: "committed", value: "13" });
      assert.equal(await page.evaluate(key => window.storageApi.hasGameLegacyChanges(key), key), true);
    }
  });

  await test("native overlapping transactions serialize all queued edits", async () => {
    const increments = Array.from({ length: rounds }, () => ({ key, amount: 1 }));
    const results = (await orderedRace(a, b, increments, increments)).flat();
    assert.ok(results.every(result => result.status === "committed"));
    assert.deepEqual(results.map(result => result.value).sort((x, y) => x - y), Array.from({ length: 2 * rounds }, (_, n) => n + 13));
    assert.deepEqual(await read(b, key), { status: "committed", value: String(13 + 2 * rounds) });
    const timings = (await Promise.all([a, b].map(page => page.evaluate(() => window.timings)))).flat();
    assert.equal(timings.length, 2 * rounds);
    return { overlappingRequests: 2 * rounds, queueMsIncludingHold: timingStats(timings.map(x => x.wait)), commitCallbackMs: timingStats(timings.map(x => x.commit)) };
  });

  await test("the same completed event applies once and another event survives", async () => {
    const one = await a.evaluate(() => window.storageApi.newGameOperationId());
    const two = await b.evaluate(() => window.storageApi.newGameOperationId());
    const records = "fixture-completions";
    const results = (await orderedRace(a, b, [{ key: records, amount: 1, id: one }], [{ key: records, amount: 1, id: one }, { key: records, amount: 1, id: two }])).flat();
    assert.deepEqual(results.map(result => result.status).sort(), ["committed", "committed", "duplicate"]);
    assert.deepEqual(await read(a, records), { status: "committed", value: "2" });
    await b.close();
    b = await setup(context);
    await queue(b, [{ key: records, amount: 1, id: one }]);
    assert.deepEqual(await b.evaluate(() => Promise.all(window.ops)), [{ status: "duplicate" }]);
    assert.deepEqual(await read(b, records), { status: "committed", value: "2" });
  });

  await test("forced abort after a successful request retains the previous payload and allows retry", async () => {
    const key = "fixture-abort";
    const result = await a.evaluate(async key => {
      const api = window.storageApi;
      await api.transactGameStorage(key, () => ({ raw: "5", value: null }));
      const put = IDBObjectStore.prototype.put;
      const id = api.newGameOperationId();
      IDBObjectStore.prototype.put = function (...args) {
        const request = put.apply(this, args);
        request.addEventListener("success", () => this.transaction.abort(), { once: true });
        return request;
      };
      try { return { id, failed: await api.transactGameStorage(key, () => ({ raw: "6", value: true }), id) }; }
      finally { IDBObjectStore.prototype.put = put; }
    }, key);
    assert.deepEqual(result.failed, { status: "failed" });
    assert.deepEqual(await read(b, key), { status: "committed", value: "5" });
    await queue(b, [{ key, amount: 1, id: result.id }]);
    assert.deepEqual(await b.evaluate(() => Promise.all(window.ops)), [{ status: "committed", value: 5 }]);
    assert.deepEqual(await read(a, key), { status: "committed", value: "6" });
  });

  await test("a declined mutation leaves its event ID available for a later valid retry", async () => {
    const key = "fixture-declined-event";
    const id = await a.evaluate(async key => {
      const api = window.storageApi;
      const id = api.newGameOperationId();
      const first = await api.transactGameStorage(key, () => ({ value: "declined" }), id);
      const second = await api.transactGameStorage(key, () => ({ raw: "0", value: "still declined", receipt: false }), id);
      if (first.status !== "committed" || second.status !== "committed") throw new Error("Declined edit was already classified as a duplicate");
      return id;
    }, key);
    await queue(b, [{ key, amount: 2, id }]);
    assert.deepEqual(await b.evaluate(() => Promise.all(window.ops)), [{ status: "committed", value: 0 }]);
    assert.deepEqual(await read(a, key), { status: "committed", value: "2" });
  });

  await test("closing a tab while another tab holds a queued write preserves confirmed data", async () => {
    const key = "fixture-close";
    await a.evaluate(key => window.storageApi.transactGameStorage(key, () => ({ raw: "7", value: null })), key);
    await hold(a);
    try {
      const count = await queue(b, [{ key, amount: 8 }]);
      await b.waitForFunction(count => window.txCount >= count, count, { polling: 20 });
      assert.equal(await b.evaluate(() => window.edits), 0);
      await b.close();
    } finally { await release(a); }
    b = await setup(context);
    assert.deepEqual(await read(b, key), { status: "committed", value: "7" });
  });

  await test("denied first migration leaves legacy intact and allows a later retry", async () => {
    const key = "fixture-denied";
    const denied = await b.evaluate(async key => {
      localStorage.setItem(key, "34");
      const original = Object.getOwnPropertyDescriptor(window, "localStorage");
      Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } });
      try { return await window.storageApi.transactGameStorage(key, () => ({ raw: "88", value: true })); }
      finally {
        if (original) Object.defineProperty(window, "localStorage", original);
        else delete window.localStorage;
      }
    }, key);
    assert.deepEqual(denied, { status: "failed" });
    assert.deepEqual(await read(b, key), { status: "committed", value: "34" });
    assert.equal(await b.evaluate(key => localStorage.getItem(key), key), "34");
  });

  await test("missing IndexedDB refuses durable writes in an independent profile", async () => {
    const isolated = await browser.newContext();
    try {
      const page = await setup(isolated);
      assert.deepEqual(await read(page, key), { status: "committed", value: null });
      await page.close();
      const denied = await setup(isolated);
      assert.deepEqual(await denied.evaluate(async key => {
        localStorage.setItem(key, "55");
        Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true });
        const result = await window.storageApi.transactGameStorage(key, () => ({ raw: "99", value: true }));
        return { result, legacy: localStorage.getItem(key) };
      }, key), { result: { status: "failed" }, legacy: "55" });
    } finally { await isolated.close(); }
  });

  await test("future schema fails closed and stays untouched", async () => {
    const key = "fixture-future";
    const newer = await b.evaluate(async key => {
      const api = window.storageApi;
      localStorage.setItem(key, "legacy");
      const result = await new Promise((resolve, reject) => {
        const request = indexedDB.open(api.GAME_STORAGE_DATABASE);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const tx = database.transaction(api.GAME_STORAGE_RECORDS, "readwrite");
          tx.objectStore(api.GAME_STORAGE_RECORDS).put({ version: 999, raw: "new" }, key);
          tx.oncomplete = () => { database.close(); resolve(true); };
          tx.onabort = () => { database.close(); reject(tx.error); };
        };
      });
      return result;
    }, key);
    assert.equal(newer, true);
    assert.deepEqual(await read(b, key), { status: "failed" });
    const outcome = await b.evaluate(key => window.storageApi.transactGameStorage(key, () => ({ raw: "replaced", value: true })), key);
    assert.deepEqual(outcome, { status: "failed" });
    assert.equal(await b.evaluate(key => localStorage.getItem(key), key), "legacy");
  });

  if (gameModels) for (const model of ["tile", "mines", "rhythm", "drum"]) {
    await test(`production ${model} model under ${rounds} exact overlaps`, async () => {
      const key = await a.evaluate(model => window.storageModels.modelKeys[model], model);
      const slots = Array.from({ length: rounds }, (_, index) => `${key}:fixture:${index}`);
      await a.evaluate(async ({ model, slots }) => {
        const seed = JSON.stringify(window.storageModels.modelSeeds[model]);
        for (const key of slots) localStorage.setItem(key, seed);
        const loaded = await Promise.all(slots.map(key => window.storageApi.readGameStorage(key)));
        if (!loaded.every(result => result.status === "committed" && result.value === seed)) throw new Error("Fixture migration did not commit");
      }, { model, slots });
      const variants = { tile: ["play", "play"], mines: ["loss", "progress", "win", "progress"], rhythm: ["same", "separate"], drum: ["patch", "take"] };
      const operations = side => slots.map((key, index) => {
        const variant = variants[model][index % variants[model].length];
        const action = (index % 4 < 2) ? side : 1 - side;
        const id = model === "rhythm" || variant === "loss" || variant === "win" ? (index * 2 + action + 1).toString(16).padStart(32, "0") : undefined;
        return { key, id, model, index, side: action, variant };
      });
      const left = operations(0);
      const right = operations(1);
      const saved = await orderedRace(a, b, left, right);
      assert.equal(saved.flat().filter(result => result.status === "committed").length, rounds * 2);
      if (model === "rhythm" || model === "mines") {
        const replay = left.find(operation => operation.id);
        await queue(a, [replay, replay]);
        const retried = await a.evaluate(() => Promise.all(window.ops));
        assert.ok(retried.every(result => result.status === "duplicate"));
      }
      await a.goto(origin);
      await b.goto(origin);
      await Promise.all([a, b].map(page => page.evaluate(async () => {
        window.storageApi = await import("/storage.js");
        window.storageModels = await import("/models.js");
      })));
      const postReload = (page, keys) => page.evaluate(async keys => Promise.all(keys.map(async key => {
        const result = await window.storageApi.readGameStorage(key);
        if (result.status !== "committed" || !result.value) throw new Error("Missing committed game snapshot");
        return JSON.parse(result.value);
      })), keys);
      const states = await postReload(a, slots);
      assert.deepEqual(await postReload(b, slots), states);
      for (const [index, state] of states.entries()) {
        switch (model) {
          case "tile":
            assert.equal(state.best, 4);
            assert.equal(state.moves, 1);
            assert.equal(Number(state.score === 4) + Number(state.score === 0), 1);
            assert.equal(saved.filter(tab => tab[index].value.conflicted).length, 1);
            break;
          case "mines":
            if (index % 4 === 0) { assert.equal(state.records.easy.losses, 2); assert.equal(state.boards.easy.status, "ready"); }
            else if (index % 4 === 2) { assert.equal(state.records.easy.wins, 2); assert.equal(state.records.easy.best, 123); assert.equal(state.boards.easy.status, "ready"); }
            else { assert.equal(state.boards.easy.status, "playing"); assert.equal(state.boards.normal.status, "playing"); }
            break;
          case "rhythm": {
            const records = Object.values(state.records);
            assert.equal(records.length, index % 2 === 0 ? 1 : 2);
            assert.equal(records.reduce((plays, record) => plays + record.plays, 0), 2);
            assert.equal(Math.max(...records.map(record => record.points)), 100000);
            break;
          }
          case "drum":
            if (index % 2 === 0) { assert.equal(state.settings.master, .31); assert.equal(state.settings.bpm, 146); }
            else {
              assert.equal(state.recording.events.length, 1);
              assert.deepEqual(saved.map(tab => tab[index].value).sort(), ["conflict", "saved"]);
            }
            break;
        }
      }
      return { rounds, writes: rounds * 2, reloads: 2, losses: 0 };
    });
    await Promise.all([a, b].map(page => page.close()));
    [a, b] = await Promise.all([setup(context), setup(context)]);
  }

  if (reopenProfile) await test("confirmed IDB state and receipt survive browser restart", async () => {
    const profile = await mkdtemp(resolve(dirname(output), "browser-reopen-profile-"));
    const key = "fixture-restart";
    async function launchPersistent() {
      if (engine !== "firefox") {
        const context = await browserType.launchPersistentContext(profile, launchOptions);
        return { context, stop: () => context.close() };
      }
      const fresh = await launchInstalledFirefox(profile);
      return { context: fresh.persistentContext(), stop: () => fresh.close() };
    }
    let original = await launchPersistent();
    let id;
    try {
      const page = await setup(original.context);
      id = await page.evaluate(async key => {
        const api = window.storageApi;
        const id = api.newGameOperationId();
        const result = await api.transactGameStorage(key, () => ({ raw: "77", value: true }), id);
        if (result.status !== "committed") throw new Error("Initial durable save was not acknowledged");
        return id;
      }, key);
    } finally { await original.stop(); }
    original = await launchPersistent();
    try {
      const page = await setup(original.context);
      assert.deepEqual(await read(page, key), { status: "committed", value: "77" });
      await queue(page, [{ key, amount: 1, id }]);
      assert.deepEqual(await page.evaluate(() => Promise.all(window.ops)), [{ status: "duplicate" }]);
    } finally { await original.stop(); }
  });

  report.strictDurability = await b.evaluate(() => window.storageDurability);
  assert.deepEqual(report.errors, []);
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  await mkdir(resolve(output, ".."), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
}
