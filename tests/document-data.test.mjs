import assert from "node:assert/strict";
import test from "node:test";
import { DOCUMENT_APPS, getDocumentApp, getDocumentAvailability, DOCUMENT_WINDOW_TYPES } from "../app/lib/documentRegistry.ts";
import { resolveDocument } from "../app/lib/documentContentData.ts";
import { PRIVACY_MESSAGES } from "../app/privacy/privacyMessages.ts";
import { PULTO_PRIVACY_MESSAGES } from "../app/privacy/pultoPrivacyMessages.ts";
import { TERMS_MESSAGES } from "../app/terms/termsMessages.ts";
import { DELETE_ACCOUNT_MESSAGES } from "../app/delete-account/deleteAccountMessages.ts";
import { DESKTOP_DOCK_IDS, DESKTOP_WINDOW_IDS, createDesktopState, desktopReducer } from "../app/components/desktop/desktopState.ts";

test("eleven document entries preserve current apps, forthcoming ZESTOC and existing legacy support choices", () => {
  assert.equal(DOCUMENT_APPS.length, 11);
  assert.equal(new Set(DOCUMENT_APPS.map((app) => app.id)).size, DOCUMENT_APPS.length);
  assert.equal(getDocumentApp("pulto")?.id, "runtronome");
  assert.equal(getDocumentApp("etc")?.id, "studio");
  for (const appId of ["pini", "pepesnap", "zestoc"]) {
    assert.equal(getDocumentAvailability("support", appId).available, true);
    for (const type of ["privacy", "terms"]) assert.equal(getDocumentAvailability(type, appId).available, false);
  }
  for (const app of DOCUMENT_APPS) assert.equal(getDocumentAvailability("delete-account", app.id).available, ["studio", "evrune"].includes(app.id));
});

for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
  test(`${locale} document resolution preserves every original policy value and PULTO scope`, () => {
    const common = PRIVACY_MESSAGES[locale];
    const pulto = PULTO_PRIVACY_MESSAGES[locale];
    const studio = resolveDocument("privacy", "studio", locale);
    assert.deepEqual(studio.content, { ...common, hero: { ...common.hero, updated: pulto.updated }, sections: [...common.sections, pulto.section] });
    assert.deepEqual(resolveDocument("privacy", "runtronome", locale).content, studio.content);
    for (const app of DOCUMENT_APPS.filter((entry) => entry.kind === "app" && entry.id !== "runtronome")) {
      const document = resolveDocument("privacy", app.id, locale);
      assert.equal(document.scope, "shared");
      assert.strictEqual(document.content, common);
      assert.ok(!document.content.sections.some((section) => section.id === "pulto"));
    }
    assert.strictEqual(resolveDocument("terms", "studio", locale).content, TERMS_MESSAGES[locale]);
    assert.strictEqual(resolveDocument("delete-account", "evrune", locale).content, DELETE_ACCOUNT_MESSAGES[locale]);
    const missing = resolveDocument("privacy", "zestoc", locale);
    assert.equal(missing.status, "missing");
    assert.equal(missing.content, undefined);
    assert.equal(missing.sourceLocale, null);
    assert.equal(resolveDocument("support", "pini", locale).content.email.subject.length > 0, true);
  });
}

test("document registration is independent from eight Dock launchers and thirteen windows", () => {
  assert.deepEqual(DESKTOP_DOCK_IDS, ["mapary", "pulto", "zestoc", "drum", "game", "apps", "about", "contact"]);
  assert.equal(DESKTOP_WINDOW_IDS.length, 13);
  assert.ok(!DESKTOP_WINDOW_IDS.includes("game"));
  const state = createDesktopState(1672, 941);
  for (const type of DOCUMENT_WINDOW_TYPES) {
    assert.equal(state.windows[type].open, false);
    assert.equal(state.documents[type].appId, "studio");
    assert.deepEqual(state.documents[type].reading, {});
    const bounds = state.windows[type].bounds;
    assert.ok(bounds.width >= 850 && bounds.width <= 1050, "readable initial document width");
    assert.ok(bounds.height >= 600 && bounds.height <= 760, "readable initial document height");
    assert.equal(bounds.x, (state.workspace.width - bounds.width) / 2);
    assert.equal(bounds.y, (state.workspace.height - bounds.height) / 2);
  }
});

test("document open prevents duplicates, preserves other windows and restores minimized selection and reading", () => {
  let state = desktopReducer(createDesktopState(1440, 900), { type: "open", id: "mapary" });
  const appWindow = state.windows.mapary;
  state = desktopReducer(state, { type: "open-document", id: "support", appId: "mapary" });
  state = desktopReducer(state, { type: "document-reading", id: "support", appId: "mapary", reading: { scrollTop: 360, query: "backup", openFaqIndex: 2 } });
  state = desktopReducer(state, { type: "minimize", id: "support" });
  const layout = state.windows.support.bounds;
  state = desktopReducer(state, { type: "open-document", id: "support" });
  assert.equal(state.windows.support.open, true);
  assert.equal(state.windows.support.minimized, false);
  assert.strictEqual(state.windows.support.bounds, layout);
  assert.strictEqual(state.windows.mapary, appWindow);
  assert.equal(state.zOrder.at(-1), "support");
  assert.equal(state.zOrder.filter((id) => id === "support").length, 1);
  assert.equal(state.documents.support.appId, "mapary");
  assert.deepEqual(state.documents.support.reading.mapary, { scrollTop: 360, mobileList: false, view: "reader", query: "backup", openFaqIndex: 2 });
  assert.equal(state.documents.privacy.appId, "studio");
});

test("document reading survives per-app switches, close/reopen, maximize and viewport cycles", () => {
  let state = desktopReducer(createDesktopState(1440, 900), { type: "open-document", id: "privacy", appId: "runtronome" });
  state = desktopReducer(state, { type: "document-reading", id: "privacy", appId: "runtronome", reading: { scrollTop: 900, sectionId: "pulto" } });
  state = desktopReducer(state, { type: "open-document", id: "terms", appId: "mapary" });
  state = desktopReducer(state, { type: "document-select", id: "privacy", appId: "mapary" });
  state = desktopReducer(state, { type: "document-reading", id: "privacy", appId: "mapary", reading: { scrollTop: 120 } });
  state = desktopReducer(state, { type: "document-select", id: "privacy", appId: "runtronome" });
  const documents = state.documents;
  const floating = state.windows.privacy.preferredBounds;
  state = desktopReducer(state, { type: "toggle-maximize", id: "privacy" });
  state = desktopReducer(state, { type: "viewport", width: 320, height: 568 });
  state = desktopReducer(state, { type: "viewport", width: 1440, height: 900 });
  state = desktopReducer(state, { type: "toggle-maximize", id: "privacy" });
  state = desktopReducer(state, { type: "close", id: "privacy" });
  state = desktopReducer(state, { type: "open-document", id: "privacy" });
  assert.strictEqual(state.documents, documents);
  assert.deepEqual(state.windows.privacy.preferredBounds, floating);
  assert.equal(state.documents.privacy.appId, "runtronome");
  assert.equal(state.documents.privacy.reading.runtronome.scrollTop, 900);
  assert.equal(state.documents.privacy.reading.mapary.scrollTop, 120);
  assert.equal(state.documents.terms.appId, "mapary");
  assert.equal(state.windows.terms.open, true);
});

test("reading updates reject malformed window IDs and clamp invalid scroll input", () => {
  const state = createDesktopState(1440, 900);
  assert.strictEqual(desktopReducer(state, { type: "document-select", id: "mapary", appId: "x" }), state);
  assert.strictEqual(desktopReducer(state, { type: "document-select", id: "support", appId: "" }), state);
  const updated = desktopReducer(state, { type: "document-reading", id: "support", appId: "studio", reading: { scrollTop: Infinity } });
  assert.equal(updated.documents.support.reading.studio?.scrollTop ?? 0, 0);
});

test("selecting policy scope can return to its overview without losing article bookmarks or another window", () => {
  let state = desktopReducer(createDesktopState(1440, 900), { type: "open-document", id: "privacy", appId: "mapary" });
  state = desktopReducer(state, { type: "document-reading", id: "privacy", appId: "mapary", reading: { view: "reader", scrollTop: 920, homeScrollTop: 120, sectionId: "rights" } });
  state = desktopReducer(state, { type: "open-document", id: "terms", appId: "mapary" });
  state = desktopReducer(state, { type: "document-reading", id: "terms", appId: "mapary", reading: { view: "reader", scrollTop: 460 } });
  const terms = state.documents.terms;
  state = desktopReducer(state, { type: "document-select", id: "privacy", appId: "runtronome", reading: { view: "home" } });
  state = desktopReducer(state, { type: "document-select", id: "privacy", appId: "mapary", reading: { view: "home" } });
  assert.equal(state.documents.privacy.reading.mapary.view, "home");
  assert.equal(state.documents.privacy.reading.mapary.scrollTop, 920);
  assert.equal(state.documents.privacy.reading.mapary.homeScrollTop, 120);
  assert.equal(state.documents.privacy.reading.mapary.sectionId, "rights");
  assert.strictEqual(state.documents.terms, terms);
  state = desktopReducer(state, { type: "minimize", id: "privacy" });
  state = desktopReducer(state, { type: "open-document", id: "privacy" });
  assert.equal(state.documents.privacy.reading.mapary.view, "home");
  state = desktopReducer(state, { type: "document-reading", id: "privacy", appId: "mapary", reading: { view: "reader" } });
  assert.equal(state.documents.privacy.reading.mapary.scrollTop, 920);
  assert.equal(state.documents.privacy.reading.mapary.homeScrollTop, 120);
  state = desktopReducer(state, { type: "document-reading", id: "privacy", appId: "mapary", reading: { view: "home" } });
  state = desktopReducer(state, { type: "open-document", id: "privacy", appId: "mapary" });
  assert.equal(state.documents.privacy.reading.mapary.view, "reader", "contextual policy links open the full policy");
});
