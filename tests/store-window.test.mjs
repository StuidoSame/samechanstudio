import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToPipeableStream, renderToStaticMarkup } from "react-dom/server";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { getStoreListing } from "../app/lib/storeCatalog.ts";
import { getStoreMessages, STORE_MESSAGES } from "../app/i18n/storeMessages.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const locales = ["ko", "en", "ja", "zh-CN", "zh-TW"];
const vite = await createServer({
  configFile: false,
  root,
  appType: "custom",
  logLevel: "error",
  plugins: [react()],
  server: { middlewareMode: true, hmr: false },
});

const [{ StoreWindow }, { I18nProvider }, { DesktopWindowContent }] = await Promise.all([
  vite.ssrLoadModule("/app/components/store/StoreWindow.tsx"),
  vite.ssrLoadModule("/app/i18n/I18nProvider.tsx"),
  vite.ssrLoadModule("/app/components/desktop/DesktopWindowContent.tsx"),
]);

test.after(async () => {
  await vite.close();
});

function render(element) {
  return renderToStaticMarkup(React.createElement(I18nProvider, null, element));
}

function renderDesktopApp(id, open = true) {
  const window = React.createElement(DesktopWindowContent, { id, open, onOpen() {} });
  const desktop = React.createElement(I18nProvider, null, window);
  return new Promise((resolve, reject) => {
    const output = new PassThrough();
    let html = "";
    output.setEncoding("utf8");
    output.on("data", chunk => { html += chunk; });
    output.on("end", () => resolve(html));
    output.on("error", reject);
    const stream = renderToPipeableStream(desktop, { onAllReady: () => stream.pipe(output), onError: reject });
  });
}

test("closed store windows do not render storefront data or a loading announcement", () => {
  for (const id of ["mapary", "pulto", "zestoc"]) {
    const html = render(React.createElement(DesktopWindowContent, { id, open: false, onOpen() {} }));
    assert.equal(html, "", `${id} should wait for a window open`);
  }
});

test("store window renders both accessible platform tabs in the shared app windows", async () => {
  for (const id of ["mapary", "pulto", "zestoc"]) {
    const html = await renderDesktopApp(id);
    assert.match(html, /class="store-window"/, `${id} should use the shared store window`);
    assert.match(html, /App Store/);
    assert.match(html, /Google Play/);
    assert.equal((html.match(/role="tab"/g) ?? []).length, 2);
    assert.equal((html.match(/role="tabpanel"/g) ?? []).length, 2);
    assert.equal((html.match(/aria-selected="true"/g) ?? []).length, 1);
  }
});

test("store copy preserves the provider language and tags explicitly named languages", () => {
  const html = render(React.createElement(StoreWindow, { appId: "mapary" }));
  assert.match(html, /class="store-window__text" lang="ko" data-source-locale="ko"/);
  assert.match(html, /한국어, <span lang="en">English<\/span>, <span lang="ja">日本語<\/span>, <span lang="zh-CN">简体中文<\/span>, <span lang="zh-TW">繁體中文<\/span> 지원/);
});

test("download links use the official URL in the current browsing context", async () => {
  const listing = getStoreListing("mapary", "apple", "ko");
  const html = await renderDesktopApp("mapary");
  const link = html.match(/<a class="store-window__download" href="([^"]+)"[^>]*>/);
  assert.ok(listing?.url);
  assert.ok(link, "a published listing should show its download link");
  assert.equal(link[1], listing.url);
  assert.doesNotMatch(link[0], /\btarget=/, "the download link must not force a new tab or window");
});

test("unverified and coming-soon listings show status without a download link", async () => {
  const unverified = getStoreListing("waesseum", "apple", "ko");
  const statusHtml = render(React.createElement(StoreWindow, { appId: "waesseum" }));
  const comingSoonHtml = await renderDesktopApp("zestoc");

  assert.equal(unverified?.status, "unverified");
  assert.doesNotMatch(statusHtml, /class="store-window__download"/);
  assert.match(statusHtml, /확인되지 않음/);
  assert.doesNotMatch(comingSoonHtml, /class="store-window__download"/);
  assert.match(comingSoonHtml, /출시 예정/);
});

test("store control labels are complete in all five supported locales", () => {
  const expectedKeys = Object.keys(STORE_MESSAGES.en).sort();
  for (const locale of locales) {
    const copy = getStoreMessages(locale);
    assert.deepEqual(Object.keys(copy).sort(), expectedKeys, `${locale} has the complete store label set`);
    for (const [key, value] of Object.entries(copy)) {
      assert.equal(typeof value, "string", `${locale}.${key} is a string`);
      assert.notEqual(value.trim(), "", `${locale}.${key} is not blank`);
    }
  }
  assert.notEqual(STORE_MESSAGES.ko.download, STORE_MESSAGES.en.download);
  assert.notEqual(STORE_MESSAGES.ja.unavailable, STORE_MESSAGES.en.unavailable);
  assert.notEqual(STORE_MESSAGES["zh-CN"].comingSoon, STORE_MESSAGES["zh-TW"].comingSoon);
});

test("store motion respects the reduced-motion preference", async () => {
  const css = await readFile(resolve(root, "app/components/store/store-window.css"), "utf8");
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\.store-window__content\s*\{\s*animation:\s*none;\s*\}[^}]*\.store-window__gallery\s*\{\s*scroll-behavior:\s*auto;\s*\}[^}]*\}/s);
});
