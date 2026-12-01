import assert from "node:assert/strict";
import test from "node:test";
import { desktopMessages, getDesktopMessages } from "../app/i18n/desktopMessages.ts";
import { SUPPORTED_LOCALES } from "../app/i18n/types.ts";

const expectedLocales = ["ko", "en", "ja", "zh-CN", "zh-TW"];

function flattenStrings(value, path = []) {
  if (typeof value === "string") return [[path.join("."), value]];
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${path.join(".")} must be a catalog object`);
  return Object.entries(value).flatMap(([key, child]) => flattenStrings(child, [...path, key]));
}

function placeholders(value) {
  return [...value.matchAll(/\{([^{}]+)\}/g)].map(([, name]) => name).sort();
}

test("desktop messages cover exactly the five supported locales", () => {
  assert.deepEqual([...SUPPORTED_LOCALES], expectedLocales);
  assert.deepEqual(Object.keys(desktopMessages), expectedLocales);
  for (const locale of expectedLocales) assert.equal(getDesktopMessages(locale), desktopMessages[locale]);
});

test("desktop catalogs have matching fields, non-empty copy, and consistent interpolation placeholders", () => {
  const reference = flattenStrings(desktopMessages.ko);
  const paths = reference.map(([path]) => path).sort();
  const referencePlaceholders = new Map(reference.map(([path, value]) => [path, placeholders(value)]));

  for (const locale of expectedLocales) {
    const catalog = flattenStrings(desktopMessages[locale]);
    assert.deepEqual(catalog.map(([path]) => path).sort(), paths, `${locale} catalog shape`);
    for (const [path, value] of catalog) {
      assert.ok(value.trim(), `${locale}.${path} should have localized text`);
      assert.deepEqual(placeholders(value), referencePlaceholders.get(path), `${locale}.${path} placeholders`);
    }
  }
});
