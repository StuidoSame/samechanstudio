import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { initializeTheme, isThemePreference, THEME_STORAGE_KEY } from "../app/theme/types.ts";
import { FONT_SIZE_STORAGE_KEY, initializeFontSize, isFontSize } from "../app/accessibility/types.ts";

function fixture(stored, dark = false, unavailable = false) {
  const dataset = {}, style = {}, meta = {};
  const values = new Map(Object.entries(stored));
  const view = {
    localStorage: { getItem(key) { if (unavailable) throw Error("storage denied"); return values.get(key) ?? null; }, setItem(key, value) { if (unavailable) throw Error("storage denied"); values.set(key, value); } },
    matchMedia() { return { matches: dark }; },
    document: { documentElement: { dataset, style }, querySelector() { return { setAttribute(name, value) { meta[name] = value; } }; } },
  };
  return { view, values, dataset, style, meta };
}
for (const [saved, systemDark, preference, theme] of [[null, false, "system", "light"], [null, true, "system", "dark"], ["light", true, "light", "light"], ["dark", false, "dark", "dark"], ["system", true, "system", "dark"], ["bad", false, "system", "light"]]) {
  test(`prepaint theme ${saved ?? "absent"} in ${systemDark ? "dark" : "light"} system`, () => {
    const f = fixture(saved === null ? {} : { [THEME_STORAGE_KEY]: saved }, systemDark);
    vm.runInNewContext(`(${initializeTheme.toString()})(view, key)`, { view: f.view, key: THEME_STORAGE_KEY });
    assert.equal(f.dataset.themePreference, preference);
    assert.equal(f.dataset.theme, theme);
    assert.equal(f.style.colorScheme, theme);
  });
}
for (const size of ["small", "medium", "large", "extra-large"]) test(`prepaint preserves ${size} font size`, () => {
  const f = fixture({ [FONT_SIZE_STORAGE_KEY]: size });
  vm.runInNewContext(`(${initializeFontSize.toString()})(view, key)`, { view: f.view, key: FONT_SIZE_STORAGE_KEY });
  assert.equal(f.dataset.fontSize, size);
  assert.ok(isFontSize(size));
});
test("invalid and unavailable preference storage use view defaults without replacing saved values", () => {
  const bad = fixture({ [FONT_SIZE_STORAGE_KEY]: "future-size", [THEME_STORAGE_KEY]: "dark" });
  initializeFontSize(bad.view, FONT_SIZE_STORAGE_KEY);
  initializeTheme(bad.view, THEME_STORAGE_KEY);
  assert.equal(bad.dataset.fontSize, "medium");
  assert.equal(bad.values.get(FONT_SIZE_STORAGE_KEY), "future-size");
  assert.equal(bad.dataset.theme, "dark");
  assert.equal(bad.values.get(THEME_STORAGE_KEY), "dark");
  const denied = fixture({}, true, true);
  initializeTheme(denied.view, THEME_STORAGE_KEY);
  initializeFontSize(denied.view, FONT_SIZE_STORAGE_KEY);
  assert.equal(denied.dataset.theme, "dark");
  assert.equal(denied.dataset.themePreference, "system");
  assert.equal(denied.dataset.fontSize, "medium");
  assert.equal(isThemePreference("invalid"), false);
});
