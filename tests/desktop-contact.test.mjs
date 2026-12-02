import assert from "node:assert/strict";
import test from "node:test";
import { getDesktopMessages } from "../app/i18n/desktopMessages.ts";
import { DOCUMENT_APPS } from "../app/lib/documentRegistry.ts";
import {
  CONTACT_APPS,
  CONTACT_RECIPIENT,
  createContactDraft,
  createContactMailto,
  normalizeContactApp,
} from "../app/components/desktop/contactMailto.ts";

const locales = ["ko", "en", "ja", "zh-CN", "zh-TW"];
const labelsFor = (locale) => {
  const { application, replyEmail, message, subject } = getDesktopMessages(locale).contact;
  return { application, replyEmail, message, subject };
};
const sampleDraft = (overrides = {}) => ({
  appId: "mapary",
  subject: "Crash report",
  email: "qa+contact@example.invalid",
  message: "first line 😀 & 日本語\nsecond line\n\nlast line 🌱",
  ...overrides,
});
const parseMailto = (mailto) => {
  const url = new URL(mailto);
  assert.equal(url.protocol, "mailto:");
  assert.equal(url.pathname, CONTACT_RECIPIENT);
  return { url, subject: url.searchParams.get("subject"), body: url.searchParams.get("body") };
};

test("contact app options are all non-Studio document apps and aliases normalize safely", () => {
  assert.deepEqual(CONTACT_APPS, DOCUMENT_APPS.filter((app) => app.kind !== "studio"));
  assert.equal(CONTACT_APPS.length, 10);
  assert.ok(CONTACT_APPS.every((app) => app.id !== "studio"));

  for (const app of CONTACT_APPS) assert.equal(normalizeContactApp(app.id), app.id);
  assert.equal(normalizeContactApp("pulto"), "runtronome");
  for (const id of ["studio", "other", "etc"]) assert.equal(normalizeContactApp(id), "etc");
  assert.equal(normalizeContactApp("not-an-app"), "");
  assert.equal(normalizeContactApp(undefined), "");
});

test("every registry app and Etc. uses a safe canonical name in subject and body", () => {
  const labels = labelsFor("en");
  for (const app of CONTACT_APPS) {
    const result = createContactDraft(sampleDraft({ appId: app.id }), labels);
    assert.ok(result.subject.startsWith(`[${app.name}]`), app.id);
    assert.ok(result.body.startsWith(`${labels.application}: ${app.name}\n`), app.id);
  }

  for (const appId of ["studio", "other", "etc", "unknown\r\nBcc: attacker@example.invalid"]) {
    const result = createContactDraft(sampleDraft({ appId }), labels);
    assert.equal(result.subject, "[Etc.] Crash report", appId);
    assert.ok(result.body.startsWith(`${labels.application}: Etc.\n`), appId);
    assert.doesNotMatch(result.subject + result.body, /unknown|attacker|Bcc:/i, appId);
  }
});

test("localized drafts preserve Unicode, emoji, special characters, and message newlines", () => {
  for (const locale of locales) {
    const labels = getDesktopMessages(locale).contact;
    const draft = sampleDraft();
    const result = createContactDraft(draft, labels);
    const parsed = parseMailto(result.mailto);
    const expectedBody = `${labels.application}: Mapary\n${labels.replyEmail}: ${draft.email}\n\n${labels.message}:\n${draft.message}`;

    assert.equal(result.recipient, CONTACT_RECIPIENT, locale);
    assert.equal(result.subject, "[Mapary] Crash report", locale);
    assert.equal(parsed.subject, result.subject, locale);
    assert.equal(parsed.body, expectedBody, locale);
    assert.equal(result.body, expectedBody, locale);
    assert.deepEqual([...parsed.url.searchParams.keys()], ["subject", "body"], locale);
    assert.equal(createContactMailto(draft, labels), result.mailto, locale);
    assert.ok(result.text.includes(CONTACT_RECIPIENT), locale);
    assert.ok(result.text.includes(`${labels.subject}: ${result.subject}`), locale);
    assert.ok(result.text.endsWith(expectedBody), locale);
    assert.ok(result.text.includes("😀"), locale);
    assert.ok(result.text.includes("🌱"), locale);
  }
});

test("generic drafts use the selected language while preserving the authored fields", () => {
  for (const locale of locales) {
    const labels = getDesktopMessages(locale).contact;
    for (const appId of ["etc", "other", "studio", "unknown"]) {
      const draft = sampleDraft({ appId, subject: "앱 follow-up / 詳細 & update 🙂" });
      const result = createContactDraft(draft, labels);
      const parsed = parseMailto(result.mailto);
      const expectedSubject = `[${labels.etc}] ${draft.subject}`;
      const expectedBody = `${labels.application}: ${labels.etc}\n${labels.replyEmail}: ${draft.email}\n\n${labels.message}:\n${draft.message}`;
      assert.deepEqual([...parsed.url.searchParams.keys()], ["subject", "body"], locale);
      assert.equal(parsed.subject, expectedSubject, locale);
      assert.equal(parsed.body, expectedBody, locale);
      assert.equal(result.text, `${CONTACT_RECIPIENT}\n${labels.subject}: ${expectedSubject}\n\n${expectedBody}`, locale);
    }
    const draft = sampleDraft({ appId: "etc", subject: `[${labels.etc}] [${labels.etc}] Crash report` });
    assert.equal(createContactDraft(draft, labels).subject, `[${labels.etc}] Crash report`, locale);
  }
});

test("app names at the start canonicalize to one bracketed prefix without rewriting meaningful mentions", () => {
  const labels = labelsFor("en");
  const cases = [
    ["[mapary] [MAPARY] Crash report", "[Mapary] Crash report"],
    ["mApArY - Crash report", "[Mapary] - Crash report"],
    ["Mapary", "[Mapary]"],
    ["The Mapary app crashes", "The Mapary app crashes"],
    ["Mapary crash in Mapary", "[Mapary] crash in Mapary"],
  ];
  for (const [subject, expected] of cases) {
    assert.equal(createContactDraft(sampleDraft({ subject }), labels).subject, expected, subject);
  }
});

test("subject control characters cannot inject mail headers or extra query keys", () => {
  const labels = labelsFor("en");
  const draft = sampleDraft({
    appId: "mapary\r\nBcc: attacker@example.invalid",
    subject: "\r\n[Bcc: attacker@example.invalid]\r\nstatus\u2028next\u2029line\u0000\u0085",
    message: "body &cc=attacker@example.invalid\n?subject=forged",
  });
  const result = createContactDraft(draft, labels);
  const parsed = parseMailto(result.mailto);

  assert.equal(parsed.url.pathname, CONTACT_RECIPIENT);
  assert.deepEqual([...parsed.url.searchParams.keys()], ["subject", "body"]);
  assert.equal(parsed.subject, "[Etc.] [Bcc: attacker@example.invalid]statusnextline");
  assert.doesNotMatch(parsed.subject, /[\r\n\u0000-\u001f\u007f-\u009f\u2028\u2029]/);
  assert.match(parsed.body, /body &cc=attacker@example\.invalid\n\?subject=forged$/);
  assert.equal(result.recipient, CONTACT_RECIPIENT);

  const localized = parseMailto(createContactMailto(draft, { ...labels, etc: "기\r\n타\u2028" }));
  assert.equal(localized.subject, "[기타] [Bcc: attacker@example.invalid]statusnextline");
  assert.doesNotMatch(localized.subject, /[\r\n\u2028]/);
  assert.deepEqual([...localized.url.searchParams.keys()], ["subject", "body"]);
});

test("long drafts are flagged by encoded URL length and never truncated", () => {
  const labels = labelsFor("en");
  const message = `Long 🙂 & message\n${"界🌱".repeat(1500)}`;
  const result = createContactDraft(sampleDraft({ message }), labels);
  const parsed = parseMailto(result.mailto);

  assert.equal(result.long, result.mailto.length > 1800);
  assert.ok(result.long);
  assert.equal(parsed.body, `${labels.application}: Mapary\n${labels.replyEmail}: qa+contact@example.invalid\n\n${labels.message}:\n${message}`);
  assert.ok(result.text.endsWith(message));
});

test("lone UTF-16 surrogates are made safe while valid emoji pairs survive", () => {
  const labels = labelsFor("en");
  const loneHigh = String.fromCharCode(0xd800);
  const loneLow = String.fromCharCode(0xdc00);
  const draft = sampleDraft({
    subject: `Emoji 😀 ${loneHigh} subject`,
    email: `qa${loneLow}@example.invalid`,
    message: `Keep 😀 and replace ${loneHigh} ${loneLow}`,
  });
  const result = createContactDraft(draft, labels);
  const parsed = parseMailto(result.mailto);

  assert.equal(parsed.subject, `[Mapary] Emoji 😀 \ufffd subject`);
  assert.match(parsed.body, /qa\ufffd@example\.invalid/);
  assert.match(parsed.body, /Keep 😀 and replace \ufffd \ufffd$/);
  assert.ok(result.text.includes("😀"));
});
