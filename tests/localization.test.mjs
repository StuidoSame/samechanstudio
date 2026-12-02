import assert from "node:assert/strict";
import test from "node:test";
import {
  SUPPORTED_LOCALES,
  auditCatalogs,
  candidatesFromTsx,
  duplicateObjectKeys,
  inspectCatalog,
  loadCatalogData,
} from "../scripts/verify-localization.mjs";

function fixtureCatalogs(transform = () => ({
  label: "Hello {name}",
  detail: { caption: "Visible" },
  examples: ["First", "Second"],
})) {
  return Object.fromEntries(SUPPORTED_LOCALES.map(locale => [locale, transform(locale)]));
}

test("raw catalog loading reads the five source locales without Korean fallback merging", () => {
  const loaded = loadCatalogData();
  assert.deepEqual(loaded.localeRegistry, SUPPORTED_LOCALES);
  assert.deepEqual(Object.keys(loaded.catalogs["shared-ui"]).sort(), [...SUPPORTED_LOCALES].sort());
  assert.ok(loaded.sourceFiles.includes("app/i18n/locales/en.ts"));
  assert.ok(loaded.catalogs["shared-ui"].en.navigation.skipIntroduction);
  assert.equal(loaded.catalogs["shared-ui"].ko.support.hero.title, "SUPPORT");
});

test("array length variation uses one wildcard schema path and is not treated as a missing key", () => {
  const localized = fixtureCatalogs(locale => ({
    label: locale === "ko" ? "Hello {name}" : "Hi {name}",
    detail: { caption: "Visible" },
    examples: locale === "en" ? ["First"] : ["First", "Second", "Third"],
  }));
  const result = auditCatalogs({ catalogs: { sample: localized }, localeRegistry: SUPPORTED_LOCALES });
  assert.equal(result.status, "PASS");
  assert.deepEqual(result.catalogs.sample.en.missingPaths, []);
  assert.equal(result.catalogs.sample.en.uiKeyPaths, 3);
  assert.ok(inspectCatalog(localized.en).schema.has("examples[*]"));
});

test("raw validation catches missing keys, blank strings, type changes, and interpolation token changes", () => {
  const localized = fixtureCatalogs(locale => {
    if (locale === "en") return {
      label: "Hi {person}",
      detail: {},
      examples: ["First"],
      count: 3,
    };
    if (locale === "ja") return {
      label: "   ",
      detail: { caption: "見える" },
      examples: ["最初"],
      count: "many",
    };
    return {
      label: "Hello {name}",
      detail: { caption: "Visible" },
      examples: ["First", "Second"],
      count: "many",
    };
  });
  const result = auditCatalogs({ catalogs: { sample: localized }, localeRegistry: SUPPORTED_LOCALES });
  const issues = result.regressions.map(item => `${item.locale}:${item.kind}:${item.path}`);
  assert.equal(result.status, "FAIL");
  assert.ok(issues.includes("en:missing:detail.caption"));
  assert.ok(issues.includes("en:type:count"));
  assert.ok(issues.includes("en:placeholder:label"));
  assert.ok(issues.includes("ja:blank:label"));
});

test("a baseline documents existing defects but never waives current catalog failures", () => {
  const incomplete = fixtureCatalogs(locale => ({
    label: "Hello {name}",
    detail: locale === "ko" ? { caption: "Visible" } : {},
    examples: ["First"],
  }));
  const result = auditCatalogs(
    { catalogs: { sample: incomplete }, localeRegistry: SUPPORTED_LOCALES },
    { sample: incomplete },
  );
  assert.ok(result.rawIssueCount > 0);
  assert.equal(result.regressions.length, 0);
  assert.equal(result.status, "FAIL");
});

test("duplicate object keys are detected while text inside metadata values is ignored", () => {
  const source = `const metadata = { label: "key key", "title": "Menu", title: "Duplicate" };`;
  const duplicates = duplicateObjectKeys(source, "fixture.ts");
  assert.deepEqual(duplicates.map(item => item.key), ["title"]);
});

test("hardcoded copy scan includes live labels and JSX text but ignores internal metadata attributes", () => {
  const source = `<button className="menu-control" data-testid="nav-trigger" aria-label="Close menu">Open menu</button>`;
  const candidates = candidatesFromTsx(source, "app/components/Example.tsx");
  assert.deepEqual(candidates.map(item => [item.kind, item.text, item.classification]), [
    ["jsx-attribute", "Close menu", "live-candidate"],
    ["jsx-text", "Open menu", "live-candidate"],
  ]);
});

test("hardcoded scan catches non-Latin copy and UI sentences containing a brand", () => {
  const source = `<main aria-label="SAME STUDIO desktop"><h2>사업자 정보</h2><p>日本語の説明</p><p>隱私權政策</p><p>SAME STUDIO</p><span aria-hidden="true">Aa</span></main>`;
  const candidates = candidatesFromTsx(source, "app/components/Example.tsx");
  for (const text of ["SAME STUDIO desktop", "사업자 정보", "日本語の説明", "隱私權政策"]) {
    assert.equal(candidates.find(item => item.text === text)?.classification, "live-candidate");
  }
  assert.equal(candidates.find(item => item.text === "SAME STUDIO")?.classification, "reviewed-brand");
  assert.ok(!candidates.some(item => item.text === "true"));
});
