import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { isCompactDesktop } from "../app/components/desktop/desktopState.ts";
import { getDesktopViewportMetrics } from "../app/components/desktop/desktopViewport.ts";

// Run the actual production hook's effect; fixtures supply browser layout/event
// APIs, not another implementation of its measurement or scheduling logic.
const filename = new URL("../app/components/desktop/useDesktopViewport.ts", import.meta.url);
const source = ts.createSourceFile(filename.pathname, readFileSync(filename, "utf8"), ts.ScriptTarget.Latest, true);
const effects = [];
function findEffect(node) {
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "useLayoutEffect") effects.push(node.arguments[0]);
  ts.forEachChild(node, findEffect);
}
findEffect(source);
assert.equal(effects.length, 1);
assert.ok(ts.isArrowFunction(effects[0]) && ts.isBlock(effects[0].body));
const script = ts.transpileModule(effects[0].body.getText(source).slice(1, -1), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText;

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(callback);
    },
    removeEventListener(type, callback) { listeners.get(type)?.delete(callback); },
    emit(type) { for (const callback of [...(listeners.get(type) ?? [])]) callback(); },
    get listenerCount() { return [...listeners.values()].reduce((count, set) => count + set.size, 0); },
  };
}

function mountViewport({ observer = true, visible = true } = {}) {
  const actions = [], frames = new Map(), properties = {};
  let frameId = 0, resizeObserver, dockPaintReads = 0, beforeMeasures = 0;
  const window = Object.assign(eventTarget(), { innerWidth: 1672, innerHeight: 941 });
  const visual = Object.assign(eventTarget(), { height: 941, offsetTop: 0, scale: 1 });
  window.visualViewport = visual;
  class Element {}
  const scroller = { scrollTop: 0, getBoundingClientRect: () => ({ top: 100, bottom: 300 }) };
  const input = Object.assign(new Element(), {
    value: "Preserved Contact draft", matches: () => true, closest: () => scroller,
    getBoundingClientRect: () => ({ top: 350, bottom: 400 }),
  });
  const document = { activeElement: null };
  const element = Object.assign(eventTarget(), {
    visible, dataset: {}, contains: target => target === input,
    style: { setProperty(name, value) { properties[name] = value; } },
  });
  Object.defineProperties(element, {
    clientWidth: { get() { return this.visible ? window.innerWidth : 0; } },
    clientHeight: { get() { return this.visible ? parseFloat(properties["--studio-viewport-height"] ?? window.innerHeight) : 0; } },
  });
  const workspace = {
    get clientWidth() { return element.clientWidth - (element.dataset.desktopLayout === "single" ? 16 : 0); },
    get clientHeight() { return element.clientHeight - parseFloat(properties["--studio-workspace-top"] ?? 38) - parseFloat(properties["--studio-workspace-bottom"] ?? 145); },
  };
  const menu = { offsetTop: 0, offsetHeight: 38 };
  const dock = {
    get offsetTop() { return element.clientHeight - 133; },
    getBoundingClientRect() { dockPaintReads += 1; return { top: element.clientHeight - 133 + 16 }; },
  };
  const context = {
    getDesktopViewportMetrics, isCompactDesktop, window, document, HTMLElement: Element,
    rootRef: { current: element }, workspaceRef: { current: workspace }, menuRef: { current: menu }, dockRef: { current: dock },
    dispatch: action => actions.push(action), beforeMeasure() { beforeMeasures += 1; },
    requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); },
    ResizeObserver: observer ? function MockResizeObserver(callback) {
      resizeObserver = { callback, disconnected: false, observe() {}, disconnect() { this.disconnected = true; } };
      return resizeObserver;
    } : undefined,
  };
  const cleanup = new Function(...Object.keys(context), script)(...Object.values(context));
  return {
    window, visual, document, element, properties, actions, frames, input, scroller, menu,
    get beforeMeasures() { return beforeMeasures; },
    get observer() { return resizeObserver; }, get dockPaintReads() { return dockPaintReads; },
    flush() { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback()); },
    cleanup() {
      cleanup();
      assert.equal(frames.size, 0, "measurement and focus frames are cancelled");
      assert.equal(window.listenerCount + visual.listenerCount + element.listenerCount, 0, "all browser listeners are removed");
      if (resizeObserver) assert.equal(resizeObserver.disconnected, true);
    },
  };
}

test("production workspace uses layout offsets, excluding the dock's entry translation", () => {
  const viewport = mountViewport();
  try {
    assert.deepEqual(viewport.actions[0], { type: "initialize", width: 1672, height: 941, workspace: { width: 1672, height: 758 } });
    assert.equal(viewport.properties["--studio-workspace-top"], "38px");
    assert.equal(viewport.properties["--studio-workspace-bottom"], "145px");
    assert.equal(viewport.dockPaintReads, 0, "painted +16px dock position does not change workspace reserve");
  } finally { viewport.cleanup(); }
});

test("simultaneous resize, visual viewport, and observer signals schedule one measurement frame", () => {
  const viewport = mountViewport();
  try {
    viewport.window.emit("resize");
    viewport.visual.emit("resize");
    viewport.visual.emit("scroll");
    viewport.observer.callback();
    assert.equal(viewport.frames.size, 1);
    viewport.flush();
    assert.equal(viewport.actions.length, 2);
    viewport.window.emit("resize");
    assert.equal(viewport.frames.size, 1, "cleanup also cancels work scheduled after the last measurement");
  } finally { viewport.cleanup(); }
});

test("launcher/title focus and unchanged observer events do not settle an in-flight window motion", () => {
  const viewport = mountViewport();
  try {
    const initialized = viewport.beforeMeasures;
    viewport.element.emit("focusin"); // Dock pointer focus.
    viewport.flush();
    viewport.element.emit("focusin"); // open() title focus in the next frame.
    viewport.observer.callback();
    viewport.window.emit("resize"); // A resize notification without new geometry.
    viewport.visual.emit("resize");
    viewport.flush();
    assert.equal(viewport.beforeMeasures, initialized, "the same real geometry cannot cancel opening");
    assert.equal(viewport.actions.length, 3, "focus measurements still reach the normal reducer path");
    viewport.document.activeElement = viewport.input;
    viewport.element.emit("focusin");
    viewport.flush();
    viewport.flush();
    assert.equal(viewport.scroller.scrollTop, 112, "unchanged geometry still reveals a newly focused input");
    assert.equal(viewport.input.value, "Preserved Contact draft");
    assert.equal(viewport.beforeMeasures, initialized);
  } finally { viewport.cleanup(); }
});

test("real keyboard, visual pan and menu height changes settle motion once per new geometry", () => {
  const viewport = mountViewport();
  try {
    const initial = viewport.beforeMeasures;
    viewport.window.innerWidth = 390;
    viewport.window.innerHeight = 844;
    viewport.visual.height = 380;
    viewport.visual.offsetTop = 120;
    viewport.visual.emit("resize"); viewport.flush();
    assert.equal(viewport.beforeMeasures, initial + 1);
    viewport.visual.offsetTop = 130;
    viewport.visual.emit("scroll"); viewport.flush();
    assert.equal(viewport.beforeMeasures, initial + 2, "real visual panning cancels old source coordinates");
    viewport.menu.offsetHeight = 52;
    viewport.observer.callback(); viewport.flush();
    assert.equal(viewport.beforeMeasures, initial + 3, "menu/font-safe-area layout changes settle old geometry");
    viewport.observer.callback(); viewport.flush();
    assert.equal(viewport.beforeMeasures, initial + 3, "repeated identical measurements are harmless");
  } finally { viewport.cleanup(); }
});

test("keyboard height and pan update the workspace, then scroll only the focused input container", () => {
  const viewport = mountViewport();
  try {
    viewport.window.innerWidth = 390;
    viewport.window.innerHeight = 844;
    viewport.visual.height = 380;
    viewport.visual.offsetTop = 120;
    viewport.document.activeElement = viewport.input;
    viewport.visual.emit("resize");
    viewport.flush();
    assert.equal(viewport.properties["--studio-viewport-height"], "380px");
    assert.equal(viewport.properties["--studio-viewport-top"], "120px");
    assert.equal(viewport.element.dataset.desktopLayout, "single");
    assert.deepEqual(viewport.actions.at(-1).workspace, { width: 374, height: 197 });
    assert.equal(viewport.scroller.scrollTop, 0, "wait for React's committed window size");
    viewport.flush();
    assert.equal(viewport.scroller.scrollTop, 112);
    assert.equal(viewport.document.activeElement, viewport.input);
    assert.equal(viewport.input.value, "Preserved Contact draft");
    viewport.element.emit("focusin");
    viewport.flush();
    assert.equal(viewport.frames.size, 1, "pending post-commit focus work is cleaned up too");
  } finally { viewport.cleanup(); }
});

test("native pinch visual events do not resize the adaptive desktop", () => {
  const viewport = mountViewport();
  try {
    viewport.visual.scale = 2;
    viewport.visual.height = 470;
    viewport.visual.offsetTop = 100;
    viewport.visual.emit("resize");
    viewport.visual.emit("scroll");
    assert.equal(viewport.frames.size, 0);
    assert.equal(viewport.actions.length, 1);
    assert.equal(viewport.properties["--studio-viewport-height"], "941px");
    assert.equal(viewport.properties["--studio-viewport-top"], "0px");
  } finally { viewport.cleanup(); }
});

test("without ResizeObserver, intro completion measures an initially hidden desktop safely", () => {
  const viewport = mountViewport({ observer: false, visible: false });
  try {
    assert.equal(viewport.actions[0].workspace, undefined, "zero hidden boxes do not become usable bounds");
    assert.equal(viewport.properties["--studio-workspace-bottom"], undefined);
    viewport.element.visible = true;
    viewport.window.emit("same-studio:intro-complete");
    viewport.flush();
    assert.deepEqual(viewport.actions.at(-1).workspace, { width: 1672, height: 758 });
    viewport.window.innerHeight = 1080;
    viewport.visual.height = 1080;
    viewport.window.emit("resize");
    viewport.flush();
    assert.equal(viewport.properties["--studio-viewport-height"], "1080px");
  } finally { viewport.cleanup(); }
});
