import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { shouldPlayCinematicIntro, createCinematicIntroInitializationScript } from "../app/components/cinematic-intro/introPolicy.ts";

function fixture(pathname = "/", search = "", seen = null) {
  return {
    location: { pathname, search, hash: "" },
    sessionStorage: { getItem: () => seen },
    performance: { getEntriesByType: () => [{ type: "navigate" }] },
  };
}

test("intro policy only claims a first home visit, with development-only replay", () => {
  assert.equal(shouldPlayCinematicIntro(fixture(), false), true);
  for (const route of ["/support/", "/terms/", "/privacy/", "/delete-account/"]) {
    assert.equal(shouldPlayCinematicIntro(fixture(route, "?intro=full"), true), false);
  }
  assert.equal(shouldPlayCinematicIntro(fixture("/", "", "started"), false), false);
  assert.equal(shouldPlayCinematicIntro(fixture("/", "?intro=full", "complete"), true), true);
  assert.equal(shouldPlayCinematicIntro(fixture("/", "?intro=full", "complete"), false), false);
  assert.equal(shouldPlayCinematicIntro(fixture("/", "?intro=skip"), true), false);
  const history = fixture();
  history.performance.getEntriesByType = () => [{ type: "back_forward" }];
  assert.equal(shouldPlayCinematicIntro(history, false), false);
  const anchored = fixture();
  anchored.location.hash = "#apps";
  assert.equal(shouldPlayCinematicIntro(anchored, false), false);
});

test("unavailable storage fails open to legacy content", () => {
  const view = fixture();
  view.sessionStorage.getItem = () => { throw new Error("unavailable"); };
  assert.equal(shouldPlayCinematicIntro(view, false), false);
});

test("pre-paint script releases the page if hydration never mounts the scene", () => {
  const root = { dataset: {} };
  const view = fixture();
  let fallback;
  view.setTimeout = (callback) => { fallback = callback; };
  const document = { documentElement: root, querySelector: () => null };
  vm.runInNewContext(createCinematicIntroInitializationScript(false), { window: view, document, URLSearchParams });
  assert.equal(root.dataset.cinematicIntro, "true");
  fallback();
  assert.equal(root.dataset.cinematicIntro, undefined);
});
