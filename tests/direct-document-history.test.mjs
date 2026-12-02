import assert from "node:assert/strict";
import test from "node:test";
import { readDirectDocumentPosition, writeDirectDocumentPosition, directDocumentAnchor, installDirectDocumentHistory } from "../app/components/documents/directDocumentHistory.ts";

function entry(state = null) {
  return { state, calls: [], replaceState(...args) { this.calls.push(args); this.state = args[0]; } };
}

test("position snapshots merge into the exact history entry without changing router data or the URL", () => {
  const router = { __NA: true, tree: ["", { children: ["privacy"] }], custom: { value: 7 } };
  const history = entry(router);
  assert.equal(writeDirectDocumentPosition(history, "privacy", { appId: "studio", scrollTop: 660, query: "private support text" }), true);
  assert.strictEqual(history.state.tree, router.tree);
  assert.strictEqual(history.state.custom, router.custom);
  assert.equal(history.calls[0].length, 2, "no replacement URL/query/hash is supplied");
  assert.equal(JSON.stringify(history.state).includes("private support text"), false);
  assert.deepEqual(readDirectDocumentPosition(history, "privacy"), { appId: "studio", scrollTop: 660 });
  assert.equal(readDirectDocumentPosition(history, "terms"), null);
});

test("separate history entries restore independent selected apps and positions", () => {
  const first = entry(), second = entry();
  writeDirectDocumentPosition(first, "privacy", { appId: "runtronome", scrollTop: 660 });
  writeDirectDocumentPosition(second, "privacy", { appId: "mapary", scrollTop: 112 });
  assert.deepEqual(readDirectDocumentPosition(first, "privacy"), { appId: "runtronome", scrollTop: 660 });
  assert.deepEqual(readDirectDocumentPosition(second, "privacy"), { appId: "mapary", scrollTop: 112 });
});

test("invalid snapshots, unavailable history access, and router-owned primitive states fail without mutation", () => {
  for (const state of ["router-owned", ["router-owned"], 7]) {
    const history = entry(state);
    assert.equal(writeDirectDocumentPosition(history, "privacy", { appId: "studio", scrollTop: 10 }), false);
    assert.strictEqual(history.state, state);
    assert.equal(history.calls.length, 0);
  }
  for (const position of [{ appId: "studio", scrollTop: Infinity }, { appId: "studio", scrollTop: -1 }, { appId: "<script>", scrollTop: 1 }]) {
    const history = entry();
    assert.equal(writeDirectDocumentPosition(history, "privacy", position), false);
    assert.equal(history.calls.length, 0);
  }
  const failing = { get state() { throw new Error("fixture history is unavailable"); }, replaceState() { throw new Error("fixture history is unavailable"); } };
  assert.equal(readDirectDocumentPosition(failing, "privacy"), null);
  assert.equal(writeDirectDocumentPosition(failing, "privacy", { appId: "studio", scrollTop: 10 }), false);
});

test("fresh document anchors decode safely and never require a selector string", () => {
  assert.equal(directDocumentAnchor("#rights"), "rights");
  assert.equal(directDocumentAnchor("#%70ulto"), "pulto");
  assert.equal(directDocumentAnchor("#%E0%A4%A"), null);
  assert.equal(directDocumentAnchor(""), null);
  assert.equal(directDocumentAnchor("#"), null);
});

function lifecycleHost(history, navigation = "navigate") {
  const events = new Map();
  return { history, performance: { getEntriesByType: () => [{ type: navigation }] },
    addEventListener(type, fn) { if (!events.has(type)) events.set(type, new Set()); events.get(type).add(fn); },
    removeEventListener(type, fn) { events.get(type)?.delete(fn); },
    emit(type, detail = {}) { for (const fn of [...(events.get(type) ?? [])]) fn({ type, ...detail }); },
    get listenerCount() { return [...events.values()].reduce((sum, handlers) => sum + handlers.size, 0); },
  };
}

test("WebKit pagehide cannot poison the incoming entry after the outgoing beforeunload snapshot", () => {
  for (const incomingType of ["privacy", "terms"]) {
    const history = entry();
    const host = lifecycleHost(history);
    const cleanup = installDirectDocumentHistory(host, "privacy", () => ({ appId: "runtronome", scrollTop: 660 }), () => {});
    let prevented = false;
    host.emit("beforeunload", { preventDefault() { prevented = true; } });
    const outgoing = history.state;
    assert.deepEqual(readDirectDocumentPosition(history, "privacy"), { appId: "runtronome", scrollTop: 660 });
    assert.equal(prevented, false);
    const incoming = entry();
    writeDirectDocumentPosition(incoming, incomingType, { appId: "mapary", scrollTop: 120 });
    history.state = incoming.state; // WebKit exposes the destination by pagehide.
    const destination = history.state;
    host.emit("pagehide");
    assert.strictEqual(history.state, destination);
    assert.deepEqual(readDirectDocumentPosition(history, incomingType), { appId: "mapary", scrollTop: 120 });
    history.state = outgoing;
    assert.deepEqual(readDirectDocumentPosition(history, "privacy"), { appId: "runtronome", scrollTop: 660 });
    cleanup();
    assert.equal(host.listenerCount, 0);
  }
});

test("history reconstruction, BFCache pageshow and popstate restore the owned snapshot and clean up", () => {
  const history = entry();
  writeDirectDocumentPosition(history, "privacy", { appId: "runtronome", scrollTop: 660 });
  const host = lifecycleHost(history, "back_forward");
  const restored = [];
  const cleanup = installDirectDocumentHistory(host, "privacy", () => ({ appId: "studio", scrollTop: 0 }), saved => restored.push(saved));
  assert.deepEqual(restored, [{ appId: "runtronome", scrollTop: 660 }]);
  host.emit("pageshow", { persisted: true });
  host.emit("popstate");
  assert.equal(restored.length, 3);
  assert.ok(restored.every(saved => saved.appId === "runtronome" && saved.scrollTop === 660));
  cleanup();
  assert.equal(host.listenerCount, 0);
});
