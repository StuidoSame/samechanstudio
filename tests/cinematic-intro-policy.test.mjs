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

test("home entry always runs the intro despite session, history, hash, or production query state", () => {
  for (const seen of [null, "started", "interrupted", "complete"]) {
    assert.equal(shouldPlayCinematicIntro(fixture("/", "", seen), false), true);
  }

  for (const query of ["?intro=skip", "?intro=full"]) {
    assert.equal(shouldPlayCinematicIntro(fixture("/", query, "complete"), false), true);
  }
  assert.equal(shouldPlayCinematicIntro(fixture("/", "?intro=full", "complete"), true), true);
  assert.equal(shouldPlayCinematicIntro(fixture("/", "?intro=skip"), true), false);

  const history = fixture("/", "", "complete");
  history.performance.getEntriesByType = () => [{ type: "back_forward" }];
  assert.equal(shouldPlayCinematicIntro(history, false), true);
  const anchored = fixture("/", "", "started");
  anchored.location.hash = "#apps";
  assert.equal(shouldPlayCinematicIntro(anchored, false), true);

  for (const route of ["/support/", "/terms/", "/privacy/", "/delete-account/"]) {
    assert.equal(shouldPlayCinematicIntro(fixture(route, "?intro=full"), true), false);
  }
});

test("unavailable session storage does not suppress the root intro", () => {
  const view = fixture();
  view.sessionStorage.getItem = () => { throw new Error("unavailable"); };
  assert.equal(shouldPlayCinematicIntro(view, false), true);
});

test("pre-paint script applies the production home policy and releases the page without hydration", () => {
  const root = { dataset: {} };
  const view = fixture("/", "?intro=skip", "complete");
  view.location.hash = "#apps";
  view.performance.getEntriesByType = () => [{ type: "back_forward" }];
  let fallback;
  view.setTimeout = (callback) => { fallback = callback; };
  const document = { documentElement: root, querySelector: () => null };
  vm.runInNewContext(createCinematicIntroInitializationScript(false), { window: view, document, URLSearchParams });
  assert.equal(root.dataset.cinematicIntro, "true");
  fallback();
  assert.equal(root.dataset.cinematicIntro, undefined);
});
