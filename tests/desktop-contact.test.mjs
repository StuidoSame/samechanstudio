import assert from "node:assert/strict";
import test from "node:test";
import { createContactMailto } from "../app/components/desktop/contactMailto.ts";

test("contact composes a fixed official recipient and preserves Unicode and message line breaks", () => {
  const url = new URL(createContactMailto("테스트", "qa@example.invalid", "Hello & support?\n다음 줄"));
  assert.equal(url.protocol, "mailto:");
  assert.equal(url.pathname, "contact@samestudio.kr");
  assert.equal(url.searchParams.get("subject"), "[SAME STUDIO] 테스트");
  assert.equal(url.searchParams.get("body"), "이름 테스트\n이메일 qa@example.invalid\n\nHello & support?\n다음 줄");
  assert.deepEqual([...url.searchParams.keys()], ["subject", "body"]);
});

test("query-like user input cannot introduce another recipient or mail header", () => {
  const url = new URL(createContactMailto("Name\r\nbcc=other@example.invalid", "qa@example.invalid", "&cc=other@example.invalid"));
  assert.equal(url.pathname, "contact@samestudio.kr");
  assert.equal(url.searchParams.has("bcc"), false);
  assert.equal(url.searchParams.has("cc"), false);
  assert.doesNotMatch(url.searchParams.get("subject"), /[\r\n]/);
});
