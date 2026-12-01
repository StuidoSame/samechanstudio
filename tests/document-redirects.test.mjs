import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createDocumentRedirectHandler, documentRedirects } from "../build/document-redirects.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const handler = createDocumentRedirectHandler(root);
function invoke(url, callback = handler) {
  const result = { status: null, headers: null, ended: false, next: false };
  callback({ url }, {
    writeHead(status, headers) { result.status = status; result.headers = headers; },
    end() { result.ended = true; },
  }, () => { result.next = true; });
  return result;
}

test("all three deployed document aliases redirect directly with their actual 301 rules", () => {
  const rules = readFileSync(new URL("../public/_redirects", import.meta.url), "utf8").trim().split(/\r?\n/);
  assert.equal(rules.length, 3);
  for (const rule of rules) {
    const [from, to, status] = rule.trim().split(/\s+/);
    for (const suffix of ["", "/"]) {
      const result = invoke(from + suffix);
      assert.equal(result.status, Number(status));
      assert.equal(result.headers.Location, to);
      assert.equal(result.ended, true);
      assert.equal(result.next, false);
    }
  }
});

test("alias redirects preserve raw percent encoding, plus signs, repeated keys and empty queries", () => {
  for (const query of ["?app=runtronome&lang=zh-TW&x=%E6%B8%AC%E8%A9%A6&x=2&q=a+b", "?", "?next=https%3A%2F%2Fexample.test%2F%3Fx%3D1"]) {
    assert.equal(invoke("/privacy.html" + query).headers.Location, "/privacy/" + query);
  }
});

test("unrelated, traversal-shaped, encoded and external paths remain untouched", () => {
  for (const path of [undefined, "/", "/support/", "/privacy/", "/terms/", "/delete-account/", "/privacy.html.evil", "/privacy.html/extra", "/support.html//", "/foo/../privacy.html", "/%70rivacy.html", "//evil.test/privacy.html", "https://evil.test/privacy.html"]) {
    assert.deepEqual(invoke(path), { status: null, headers: null, ended: false, next: true }, String(path));
  }
});

test("both local dev and preview install the same handler using the resolved portable root", () => {
  const plugin = documentRedirects();
  plugin.configResolved({ root });
  for (const hook of ["configureServer", "configurePreviewServer"]) {
    let registered;
    plugin[hook]({ middlewares: { use(handler) { registered = handler; } } });
    assert.equal(invoke("/terms.html?x=1", registered).headers.Location, "/terms/?x=1");
  }
});
