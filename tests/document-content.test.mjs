import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { getDocumentMessages } from "../app/i18n/documentMessages.ts";
import { resolveDocument } from "../app/lib/documentContentData.ts";
import { PRIVACY_MESSAGES } from "../app/privacy/privacyMessages.ts";
import { PULTO_PRIVACY_MESSAGES } from "../app/privacy/pultoPrivacyMessages.ts";
import { TERMS_MESSAGES } from "../app/terms/termsMessages.ts";
import { DELETE_ACCOUNT_MESSAGES } from "../app/delete-account/deleteAccountMessages.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const locales = ["ko", "en", "ja", "zh-CN", "zh-TW"];
const sourceBaseline = JSON.parse(await readFile(resolve(root, "tests/fixtures/document-source-hashes.json"), "utf8"));
const vite = await createServer({
  configFile: false,
  root,
  appType: "custom",
  logLevel: "error",
  plugins: [react()],
  server: { middlewareMode: true, hmr: false },
});
const { DocumentArticle } = await vite.ssrLoadModule("/app/components/documents/DocumentArticle.tsx");

test.after(async () => {
  await vite.close();
});

function sourceObjects(locale) {
  return {
    support: resolveDocument("support", "studio", locale).content,
    privacy: PRIVACY_MESSAGES[locale],
    pultoPrivacy: PULTO_PRIVACY_MESSAGES[locale],
    terms: TERMS_MESSAGES[locale],
    deleteAccount: DELETE_ACCOUNT_MESSAGES[locale],
  };
}

function render(document, { idPrefix = "", query = "", openFaqIndex = null, onOpenDocument = () => {}, onOpenContact = () => {} } = {}) {
  return renderToStaticMarkup(React.createElement(DocumentArticle, {
    document,
    idPrefix,
    query,
    openFaqIndex,
    onOpenFaqChange() {},
    onOpenDocument,
    onOpenContact,
  }));
}

function escapeReactText(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
}

function assertStringsRendered(html, values, label) {
  for (const value of values.filter((item) => typeof item === "string" && item.length > 0)) {
    assert.ok(html.includes(escapeReactText(value)), `${label} should retain ${JSON.stringify(value)}`);
  }
}

function privacyBodyStrings(content) {
  return [
    content.hero.label, content.hero.title, content.hero.description, content.hero.updated, content.hero.archiveAriaLabel,
    ...content.summary.flatMap((item) => [item.label, item.title, item.text]),
    content.contents.label, content.contents.navigationLabel, content.contents.mobileLabel,
    ...content.sections.flatMap((section) => [
      section.number, section.eyebrow, section.title, section.intro,
      ...(section.paragraphs ?? []),
      ...(section.items ?? []).flatMap((item) => [item.label, item.title, item.text]),
    ]),
    ...content.rights,
    content.deletion.label, content.deletion.ariaLabel,
    content.contact.heading, content.contact.businessLabel, content.contact.business,
    content.contact.representativeLabel, content.contact.representative,
    content.contact.emailLabel, content.contact.websiteLabel, content.contact.emailAriaLabel,
    content.contact.button, content.contact.buttonAriaLabel, content.contact.changeNotice,
    content.navigation.back, content.navigation.backAriaLabel, content.navigation.websiteAriaLabel,
  ];
}

function termsBodyStrings(content) {
  return [
    content.hero.label, content.hero.title, content.hero.description, content.hero.updated, content.hero.archiveAriaLabel,
    content.summary.ariaLabel,
    ...content.summary.items.flatMap((item) => [item.label, item.title, item.text]),
    content.contents.label, content.contents.navigationLabel, content.contents.detailLabel,
    ...content.sections.flatMap((section) => [section.number, section.eyebrow, section.title, ...section.paragraphs]),
    ...content.quotes.flatMap((quote) => [quote.eyebrow, quote.text]),
    content.actions.privacyPolicy, content.actions.privacyPolicyAriaLabel,
    content.actions.emailSupport, content.actions.emailSupportAriaLabel,
    content.actions.back, content.actions.backAriaLabel,
  ];
}

function extractMailto(html, className) {
  const match = html.match(new RegExp(`<a class="[^"]*${className}[^"]*" href="(mailto:[^"]+)"`));
  assert.ok(match, `Expected ${className} mail link`);
  return match[1].replaceAll("&amp;", "&");
}

function mailtoParams(href) {
  return new URLSearchParams(href.slice(href.indexOf("?") + 1));
}

function visibleText(html) {
  return html.replace(/<[^>]*>/g, " ").replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replace(/\s+/g, " ").trim();
}

test("the five locale source objects match their baseline semantic hashes", () => {
  assert.equal(sourceBaseline.baseline, "57ce533287462a3d304903def6d08673b08aae47");
  for (const locale of locales) {
    const actual = Object.fromEntries(Object.entries(sourceObjects(locale)).map(([key, value]) => [
      key,
      createHash("sha256").update(JSON.stringify(value)).digest("hex"),
    ]));
    assert.deepEqual(actual, sourceBaseline.locales[locale], `${locale} support/privacy/PULTO privacy/terms/delete-account source changed`);
  }
});

test("every original privacy and terms body string renders in all five locales", () => {
  for (const locale of locales) {
    const privacy = resolveDocument("privacy", "studio", locale);
    const terms = resolveDocument("terms", "studio", locale);
    const privacyHtml = render(privacy);
    const termsHtml = render(terms);

    assertStringsRendered(privacyHtml, privacyBodyStrings(privacy.content), `privacy ${locale}`);
    assertStringsRendered(termsHtml, termsBodyStrings(terms.content), `terms ${locale}`);
    for (const [type, html] of [["privacy", privacyHtml], ["terms", termsHtml]]) {
      assert.match(html, new RegExp(`<article class="document-article document-article--${type}" lang="${locale}"`));
      assert.equal(html.includes(escapeReactText(getDocumentMessages(locale).translationReviewUnknown)), locale !== "ko");
    }

    const privacyMail = mailtoParams(extractMailto(privacyHtml, "document-article__action"));
    assert.equal(privacyMail.get("subject"), privacy.content.contact.subject);
    assert.equal(privacyMail.get("body"), "");
    const termsMail = mailtoParams(extractMailto(termsHtml, "document-article__inline-link"));
    assert.equal(termsMail.get("subject"), terms.content.actions.emailSubject);
    assert.equal(termsMail.get("body"), terms.content.actions.emailBody);
  }
});

test("direct and desktop policy rendering share body text and keep section IDs scoped", () => {
  const document = resolveDocument("privacy", "studio", "ko");
  const direct = render(document);
  const desktop = render(document, { idPrefix: "document-window-7-" });
  assert.match(direct, /id="information"/);
  assert.match(desktop, /id="document-window-7-information"/);
  assert.match(direct, /id="pulto"/);
  assert.match(desktop, /id="document-window-7-pulto"/);
  assert.equal(visibleText(direct), visibleText(desktop));

  const terms = resolveDocument("terms", "studio", "ko");
  const termsHtml = render(terms);
  const account = termsHtml.indexOf('id="account"');
  const content = termsHtml.indexOf('id="content"');
  const privacy = termsHtml.indexOf('id="privacy"');
  const liability = termsHtml.indexOf('id="liability"');
  assert.ok(account < termsHtml.indexOf(escapeReactText(terms.content.quotes[0].text)));
  assert.ok(termsHtml.indexOf(escapeReactText(terms.content.quotes[0].text)) < content);
  assert.ok(privacy < termsHtml.indexOf(escapeReactText(terms.content.quotes[1].text)));
  assert.ok(termsHtml.indexOf(escapeReactText(terms.content.quotes[1].text)) < liability);
});

test("only Studio and EVRUNE privacy bodies expose the existing account-deletion URL", () => {
  for (const appId of ["studio", "evrune", "mapary", "runtronome", "zestoc"]) {
    const document = resolveDocument("privacy", appId, "en");
    const html = render(document);
    const expected = appId === "studio" || appId === "evrune";
    assert.equal(html.includes('href="/delete-account/"'), expected, `${appId} deletion URL visibility`);
  }
});

test("support searches only existing current-app FAQ text and leaves contact examples and response guidance intact", () => {
  const document = resolveDocument("support", "mapary", "en");
  const match = document.content.faq[1];
  const answerNeedle = match.answer[0].split(" ").slice(0, 3).join(" ");
  const filtered = render(document, { query: answerNeedle, openFaqIndex: 1 });
  assertStringsRendered(filtered, [match.question, match.answer[0], document.content.examples.device, ...document.content.responseLines], "filtered support");
  assert.ok(filtered.includes('aria-expanded="true"'));
  assert.ok(!filtered.includes(escapeReactText(document.content.faq[0].question)));

  const noResults = render(document, { query: "no-existing-question-012345" });
  assert.ok(noResults.includes("No results found"));
  assert.ok(!noResults.includes(escapeReactText(document.content.faq[0].question)));
  assertStringsRendered(noResults, [document.content.examples.device, ...document.content.responseLines], "empty search support");
});

test("support mailto retains app and ETC inquiry subjects; legacy and upcoming entries stay contact-only", () => {
  const cases = [
    { appId: "studio", subject: "[SAME STUDIO] General Inquiry", name: "Other", contactOnly: false },
    { appId: "mapary", subject: "[SAME STUDIO] Support", name: "Mapary", contactOnly: false },
    { appId: "pini", subject: "[SAME STUDIO] PINI Support", name: "PINI", contactOnly: true },
    { appId: "pepesnap", subject: "[SAME STUDIO] PEPESNAP Support", name: "PEPESNAP", contactOnly: true },
    { appId: "zestoc", subject: "[SAME STUDIO] Support", name: "ZESTOC", contactOnly: true },
  ];

  for (const { appId, subject, name, contactOnly } of cases) {
    const document = resolveDocument("support", appId, "en");
    const html = render(document);
    const mail = mailtoParams(extractMailto(html, "document-article__action"));
    assert.equal(mail.get("subject"), subject);
    assert.equal(mail.get("body"), document.content.email.body.replaceAll("{app}", name));
    assert.equal(html.includes("document-article__faq-list"), !contactOnly);
    if (contactOnly) {
      assert.ok(!html.includes(escapeReactText(document.content.faq[0].question)));
      assert.ok(!html.includes("document-article__support-details"));
    } else {
      assert.ok(html.includes("document-article__support-details"));
    }
  }
});

test("upcoming documents stay missing without invented policy copy and FAQ markup escapes user content", () => {
  const missing = resolveDocument("privacy", "zestoc", "en");
  const missingHtml = render(missing);
  assert.ok(missingHtml.includes(escapeReactText(getDocumentMessages("en").missingTitle)));
  assert.ok(missingHtml.includes(escapeReactText(getDocumentMessages("en").missingDescription)));
  assert.doesNotMatch(missingHtml, /class="document-article__section"/);

  const support = resolveDocument("support", "mapary", "en");
  const injected = {
    ...support,
    content: {
      ...support.content,
      faq: [{ question: '<script>alert("x")</script>', answer: ["<img src=x onerror=alert(1)>"] }],
    },
  };
  const html = render(injected);
  assert.doesNotMatch(html, /<script|<img\s/i);
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
});

test("desktop support offers one Contact action and only linked app policies while direct URLs retain mailto", () => {
  for (const appId of ["mapary", "evrune", "zestoc", "pini"]) {
    const document = resolveDocument("support", appId, "en");
    const html = render(document, { idPrefix: "support-window-" });
    assert.equal((html.match(/class="document-article__action"/g) ?? []).length, 1);
    assert.match(html, /<button class="document-article__action"/);
    assert.doesNotMatch(html, /href="mailto:/);
    assert.equal(html.includes("/privacy/"), appId === "mapary" || appId === "evrune");
    assert.equal(html.includes("/terms/"), appId === "mapary" || appId === "evrune");
    assert.equal(html.includes("/delete-account/"), appId === "evrune");
    if (document.app.icon) assert.ok(html.includes(document.app.icon));
    if (document.app.kind === "app") assert.match(html, /id="support-window-support-faq"/);
    assert.match(render(document), /<a class="document-article__action" href="mailto:/);
  }
});
