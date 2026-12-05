import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { DELETE_ACCOUNT_MESSAGES } from "../app/delete-account/deleteAccountMessages.ts";
import { DESKTOP_APPEARANCE_MESSAGES, getDesktopMessages } from "../app/i18n/desktopMessages.ts";
import { getDocumentMessages } from "../app/i18n/documentMessages.ts";
import { ko } from "../app/i18n/locales/ko.ts";
import { apps } from "../app/lib/apps.ts";
import { DOCUMENT_APPS, getDocumentUrl } from "../app/lib/documentRegistry.ts";
import { CONTACT_APPS } from "../app/components/desktop/contactMailto.ts";
import { FONT_SIZE_OPTIONS } from "../app/accessibility/types.ts";
import { THEME_PREFERENCES } from "../app/theme/types.ts";
import { PRIVACY_MESSAGES } from "../app/privacy/privacyMessages.ts";
import { PULTO_PRIVACY_MESSAGES } from "../app/privacy/pultoPrivacyMessages.ts";
import { TERMS_MESSAGES } from "../app/terms/termsMessages.ts";
import { getPageSeo, getOpenGraphLocale, SEO_CONTENT } from "../app/lib/seo.ts";
import { STUDIO_INFORMATION } from "../app/lib/studioInformation.ts";

test("Worker HTML has a fresh CSP nonce matching its executable scripts", async () => {
  const nonces = new Set();
  for (const pathname of ["/", "/support/", "/"]) {
    const response = await render(pathname, {
      "content-security-policy": "script-src 'nonce-request-header'",
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("cache-control"), "no-store, must-revalidate");
    const policy = response.headers.get("content-security-policy");
    assert.ok(policy);
    const nonce = policy.match(/script-src [^;]*'nonce-([^']+)'/)?.[1];
    assert.ok(nonce);
    assert.match(policy, /manifest-src 'self'/);
    assert.match(policy, /frame-ancestors 'none'; form-action 'none'/);
    assert.doesNotMatch(policy, /request-header|unsafe-eval/);
    assert.ok(!nonces.has(nonce));
    nonces.add(nonce);
    const attributes = [...(await response.text()).matchAll(/<script\b([^>]*)>/gi)].map((match) => match[1]);
    const executable = attributes.filter((attrs) => !/\btype="application\/ld\+json"/i.test(attrs) && !/\bsrc=/.test(attrs));
    assert.ok(executable.length > 3);
    for (const attrs of executable) assert.equal(attrs.match(/\bnonce="([^"]+)"/)?.[1], nonce, attrs);
  }
});

test("Contact HTML has no named controls that a browser can serialize natively", async () => {
  const response = await render();
  const html = await response.text();
  const form = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)].map((match) => match[0]).find((markup) => markup.includes('id="contact-email"'));
  assert.ok(form);
  for (const id of ["contact-appId", "contact-subject", "contact-email", "contact-message"]) assert.ok(form.includes(`id="${id}"`));
  assert.doesNotMatch(form, /<(?:input|select|textarea|button)\b[^>]*\sname=/i);
});

test("canonical Worker HTTPS redirect preserves the URL and scopes HSTS", async () => {
  const redirect = await render("/support/?app=evrune", {}, "http://samestudio.kr");
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get("location"), "https://samestudio.kr/support/?app=evrune");
  assert.equal(redirect.headers.get("strict-transport-security"), null);
  const canonical = await render("/support/", {}, "https://samestudio.kr");
  assert.equal(canonical.headers.get("strict-transport-security"), "max-age=86400");
  await canonical.text();
  const preview = await render("/support/", {}, "http://localhost");
  assert.equal(preview.headers.get("strict-transport-security"), null);
  await preview.text();
});

test("the informational Worker rejects unsupported methods before routing", async () => {
  const response = await render("/", {}, "http://localhost", "POST");
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, HEAD");
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(await response.text(), "");
});

async function render(pathname = "/", requestHeaders = {}, origin = "http://localhost", method = "GET") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(new URL(pathname, origin), {
      method,
      headers: { accept: "text/html", ...requestHeaders },
    }),
    {
      ASSETS: {
        fetch: async (request) => {
          const assetPath = new URL(request.url).pathname;
          if (assetPath.includes("..")) {
            return new Response("Not found", { status: 404 });
          }

          try {
            const body = await readFile(
              new URL(`../dist/client${assetPath}`, import.meta.url),
            );
            const contentType = assetPath.endsWith(".xml")
              ? "application/xml; charset=utf-8"
              : assetPath.endsWith(".txt")
                ? "text/plain; charset=utf-8"
                : assetPath.endsWith(".webmanifest")
                  ? "application/manifest+json; charset=utf-8"
                  : "application/octet-stream";
            return new Response(body, {
              status: 200,
              headers: { "content-type": contentType },
            });
          } catch {
            return new Response("Not found", { status: 404 });
          }
        },
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

function escapeSSRText(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
}

function decodeSSRText(value) {
  return value.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<").replaceAll("&amp;", "&");
}

function assertSourceTextSurvives(html, values, label) {
  for (const value of values.filter((item) => typeof item === "string" && item.length > 0)) {
    assert.ok(html.includes(escapeSSRText(value)), `${label}: missing original source text ${JSON.stringify(value)}`);
  }
}

function extractDocumentFallback(html, label) {
  const openingTags = [...html.matchAll(/<([a-z][\w:-]*)\b[^>]*\bdata-document-fallback(?:\s|=|>)[^>]*>/gi)];
  assert.equal(openingTags.length, 1, `${label}: exactly one complete SSR fallback is emitted`);
  const [opening, tagName] = openingTags[0];
  const openingIndex = openingTags[0].index;
  const openingEnd = openingIndex + opening.length;
  assert.doesNotMatch(opening, /\shidden(?:="")?(?=\s|>)/i, `${label}: fallback is not hidden`);
  assert.doesNotMatch(opening, /\sinert(?:="")?(?=\s|>)/i, `${label}: fallback is not inert`);
  assert.doesNotMatch(opening, /\baria-hidden="true"/i, `${label}: fallback is not aria-hidden`);
  assert.doesNotMatch(opening, /display\s*:\s*none|visibility\s*:\s*hidden/i, `${label}: fallback is not visually suppressed`);

  const sameTag = new RegExp(`<\\/?${tagName}\\b[^>]*>`, "gi");
  sameTag.lastIndex = openingEnd;
  let depth = 1;
  let closingEnd = -1;
  for (const match of html.matchAll(sameTag)) {
    if (match[0].startsWith("</")) depth -= 1;
    else if (!/\/\s*>$/.test(match[0])) depth += 1;
    if (depth === 0) {
      closingEnd = match.index + match[0].length;
      break;
    }
  }
  assert.ok(closingEnd > openingEnd, `${label}: fallback wrapper is complete`);
  const fallback = html.slice(openingEnd, closingEnd - tagName.length - 3);
  assert.match(fallback, /class="document-article\b/, `${label}: fallback contains the actual document renderer`);
  return fallback;
}

test("server-renders the SAME STUDIO desktop with preserved metadata", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<html[^>]*lang="ko"/i);
  assert.match(html, /<title>SAME STUDIO \| iOS·Android 인디 앱 개발 스튜디오<\/title>/i);
  assert.match(html, /same-studio-theme-v1/);
  assert.match(html, /same-studio-font-size/);
  assert.match(html, /class="cinematic-desktop"/);
  assert.match(html, /class="studio-desktop"/);
  assert.match(html, /lavender-desktop\.webp/);
  assert.doesNotMatch(html, /class="cosmic-intro"|class="app-card cosmic-app"|class="site-shell is-ready"/);
  assert.match(html, /type="application\/ld\+json"/);
  assert.match(html, /"@type":"Organization"/);
  assert.match(html, /"@type":"SoftwareApplication"/);
  assert.match(html, /rel="manifest" href="\/site\.webmanifest\?v=orbit-v1"/);
  assert.match(html, /contact@samestudio\.kr/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});

function faviconHeadLinks(html) {
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
  return [...head.matchAll(/<link\b[^>]*>/gi)]
    .map(([tag]) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value])))
    .filter(({ rel }) => ["icon", "shortcut icon", "apple-touch-icon", "manifest"].includes(rel));
}

test("all public route heads use one same-origin favicon set and the versioned existing manifest URL", async () => {
  const expected = [
    { rel: "icon", href: "/assets/favicon/orbit-v1/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
    { rel: "icon", href: "/assets/favicon/orbit-v1/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    { rel: "icon", href: "/assets/favicon/orbit-v1/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    { rel: "icon", href: "/assets/favicon/orbit-v1/favicon-48x48.png", sizes: "48x48", type: "image/png" },
    { rel: "icon", href: "/assets/favicon/orbit-v1/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    { rel: "apple-touch-icon", href: "/assets/favicon/orbit-v1/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    { rel: "manifest", href: "/site.webmanifest?v=orbit-v1" },
  ];
  for (const path of ["/", "/about/", "/support/", "/privacy/", "/terms/", "/delete-account/"]) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    const links = faviconHeadLinks(html);
    assert.deepEqual(links, expected, path);
    assert.equal(new Set(links.map(({ href }) => href)).size, links.length, `${path}: no duplicate declarations`);
    for (const { href } of links) {
      const previewUrl = new URL(href, "http://localhost");
      assert.equal(previewUrl.origin, "http://localhost", `${path}: ${href}`);
    }
    const canonical = `https://samestudio.kr${path}`;
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`), path);
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}"`), path);
    assert.ok(html.includes('content="https://samestudio.kr/assets/social/same-studio.png"'), `${path}: social image is on the official origin`);
  }
});

test("favicon server declarations stay identical across all five locale request preferences", async () => {
  let baseline;
  for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
    const html = await (await render("/", { "accept-language": locale })).text();
    const links = faviconHeadLinks(html);
    assert.equal(links.length, 7, locale);
    baseline ??= links;
    assert.deepEqual(links, baseline, locale);
  }
});

test("initial HTML, font locale and metadata follow each request without a shared language cache", async () => {
  const paths = [["/", "home"], ["/about/", "about"], ["/support/", "support"], ["/privacy/", "privacy"], ["/terms/", "terms"], ["/delete-account/", "delete-account"]];
  for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
    for (const [path, page] of paths) {
      const response = await render(path, { "accept-language": locale });
      assert.equal(response.status, 200, `${path} ${locale}`);
      assert.match(response.headers.get("cache-control"), /no-store/, `${path} ${locale}`);
      const html = await response.text();
      const root = html.match(/<html\b[^>]*>/)?.[0] ?? "";
      assert.ok(root.includes(`lang="${locale}"`), `${path}: server text language`);
      assert.ok(root.includes(`data-font-locale="${locale}"`), `${path}: server font language`);
      assert.equal(decodeSSRText(html.match(/<title>(.*?)<\/title>/)?.[1] ?? ""), getPageSeo(page, locale).title, `${path} ${locale}: localized title`);
      assert.equal(decodeSSRText(html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? ""), getPageSeo(page, locale).description, `${path} ${locale}: localized description`);
      assert.match(html, new RegExp(`<link rel="canonical" href="https://samestudio\\.kr${path}"`));
      assert.doesNotMatch(html, /<link[^>]*hreflang=/i, `${path} shares one actual URL across locales`);
      assert.ok(html.includes(`content="${getOpenGraphLocale(locale)}"`), `${path}: localized Open Graph locale`);
    }
  }
  const saved = await (await render("/privacy/", { cookie: "same-studio-locale-v1=zh-TW", "accept-language": "ja-JP" })).text();
  assert.match(saved, /<html lang="zh-TW" data-font-locale="zh-TW"/);
  const invalid = await (await render("/privacy/", { cookie: "same-studio-locale-v1=invalid", "accept-language": "en;q=0,ja;q=0.8" })).text();
  assert.match(invalid, /<html lang="ja" data-font-locale="ja"/);
});

test("the home page offers native document links and the same published content without scripts", async () => {
  for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
    const html = await (await render("/", { "accept-language": locale })).text();
    const fallback = html.match(/<noscript>\s*(<main class="public-fallback">[\s\S]*?<\/main>)\s*<\/noscript>/)?.[1];
    assert.ok(fallback, locale);
    const { heading, introduction, appDescriptions } = SEO_CONTENT[locale].home;
    assertSourceTextSurvives(fallback, [heading, introduction, STUDIO_INFORMATION.email], `home fallback ${locale}`);
    assert.match(fallback, /href="mailto:contact@samestudio\.kr"/);
    for (const type of ["about", "support", "privacy", "terms", "delete-account"]) {
      assert.ok(fallback.includes(`href="/${type}/"`), `${locale} no-script link to ${type}`);
    }
    for (const type of ["support", "privacy", "terms"]) {
      assert.ok(html.includes(`href="/${type}/" data-document-link="${type}"`), `${locale} desktop link to ${type}`);
    }
    assert.doesNotMatch(fallback, /<form\b|<input\b|<script\b/);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
    const organization = graph.find(entity => entity["@type"] === "Organization");
    assert.equal(organization.email, STUDIO_INFORMATION.email);
    assert.equal(new URL(organization.logo).pathname, STUDIO_INFORMATION.logoPath);
    for (const app of apps) {
      assertSourceTextSurvives(fallback, [appDescriptions[app.id]], `home fallback ${locale}`);
      const listing = app.appStoreUrl ?? app.googlePlayUrl;
      const entity = graph.find(entity => entity["@id"] === `https://samestudio.kr/#software-${app.id}`);
      assert.equal(entity?.url, listing);
      assert.equal(entity?.description, appDescriptions[app.id]);
      for (const url of [app.appStoreUrl, app.googlePlayUrl].filter(Boolean)) {
        assert.ok(fallback.includes(`href="${escapeSSRText(url)}"`), `${locale} ${app.id} official listing`);
      }
    }
  }
});

test("unknown paths return a localized 404 with a native home link and no canonical", async () => {
  const response = await render("/phase-eight-unregistered-route/", { "accept-language": "en" });
  assert.equal(response.status, 404);
  const html = await response.text();
  const robots = [...html.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => tag).filter(tag => /\bname="robots"/.test(tag));
  assert.equal(robots.length, 1);
  assert.match(robots[0], /\bcontent="noindex"/);
  assert.doesNotMatch(html, /<link[^>]*rel="canonical"/);
  assert.match(html, /<h1>Page not found<\/h1>/);
  assert.match(html, /<a href="\/">Home<\/a>/);
});

test("every route head preloads common Nunito Latin once without preloading any CJK font", async () => {
  for (const path of ["/", "/support/", "/privacy/", "/terms/", "/delete-account/"]) {
    const html = await (await render(path)).text();
    const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
    const fonts = [...head.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => tag)
      .filter(tag => /\brel="preload"/.test(tag) && /\bas="font"/.test(tag));
    assert.equal(fonts.length, 1, `${path}: exactly one font preload`);
    assert.match(fonts[0], /\bhref="\/fonts\/rounded\/nunito\/latin-[0-9a-f]{12}\.woff2"/);
    assert.match(fonts[0], /\btype="font\/woff2"/);
    assert.match(fonts[0], /\bcrossorigin="(?:anonymous)?"/);
  }
});

test("every direct route emits one edge-to-edge viewport without restricting zoom", async () => {
  for (const path of ["/", "/support/", "/terms/", "/privacy/", "/delete-account/"]) {
    const html = await (await render(path)).text();
    const tags = [...html.matchAll(/<meta\b[^>]*name="viewport"[^>]*>/g)];
    assert.equal(tags.length, 1, path);
    assert.match(tags[0][0], /width=device-width/);
    assert.match(tags[0][0], /initial-scale=1/);
    assert.match(tags[0][0], /viewport-fit=cover/);
    assert.doesNotMatch(tags[0][0], /maximum-scale|user-scalable=no/);
  }
});

test("desktop registry exposes eight dock actions and independent game windows", async () => {
  const html = await (await render()).text();
  const copy = getDesktopMessages("ko");
  const items = [
    ["mapary", "Mapary"], ["pulto", "PULTO"], ["zestoc", "ZESTOC"],
    ["drum", "Drum"], ["game", "Game"],
    ["apps", copy.windowNames.apps], ["about", copy.windowNames.about], ["contact", copy.windowNames.contact],
  ];
  const ids = items.map(([id]) => id);
  const windowIds = [...ids.filter(id => id !== "game"), "minesweeper", "game-2048", "rhythm", "support", "privacy", "terms"];
  assert.deepEqual([...html.matchAll(/data-dock-id="([^"]+)"/g)].map(match => match[1]), ids);
  assert.deepEqual([...html.matchAll(/<section[^>]*data-window-id="([^"]+)"/g)].map(match => match[1]), windowIds);
  const windows = [...html.matchAll(/<section\b[^>]*data-window-id="([^"]+)"[^>]*>/g)];
  for (const id of windowIds) {
    const openingTag = windows.find(([, windowId]) => windowId === id)?.[0];
    assert.ok(openingTag, `${id} window section should be server rendered`);
    assert.match(openingTag, /data-state="closed"/, id);
    assert.match(openingTag, /aria-hidden="true"/, id);
    assert.match(openingTag, /\shidden(?:="")?(?=\s|>)/, id);
    assert.match(openingTag, /\sinert(?:="")?(?=\s|>)/, id);
  }
  assert.doesNotMatch(html, /class="document-window|class="document-article|document-article__faq-item/, "closed document windows do not eagerly render document bodies");
  for (const [id, name] of items) {
    if (id === "game") { assert.match(html, /data-dock-id="game"[^>]*aria-haspopup="menu"/); continue; }
    const withName = template => template.replace("{name}", name);
    for (const template of [
      copy.dock.openWindow, copy.window.close, copy.window.minimize, copy.window.maximize,
    ]) {
      assert.ok(html.includes(`aria-label="${withName(template)}"`), `${id} localized action label`);
    }
  }
  for (const app of apps) assert.ok(html.includes(app.icon.replaceAll("&", "&amp;")), app.id);
  for (const app of apps.slice(0, 2)) {
    assert.ok(html.includes(app.appStoreUrl.replaceAll("&", "&amp;")));
    assert.ok(html.includes(app.googlePlayUrl.replaceAll("&", "&amp;")));
  }
  assert.ok(html.includes('src="/assets/icons/apps-launcher.svg"'));
  const launcherSvg = await readFile(new URL("../public/assets/icons/apps-launcher.svg", import.meta.url), "utf8");
  assert.match(launcherSvg, /^<svg\b[^>]*viewBox="0 0 64 64"[\s\S]*<\/svg>\s*$/);

  const menu = html.match(/<nav\b[^>]*class="desktop-menu__items"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
  assert.ok(menu, "the desktop menu should be server rendered");
  const menuLabels = [...menu.matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/g)]
    .map(([, , contents]) => contents.replace(/<span\b[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, "").replace(/<[^>]*>/g, "").replaceAll("⌄", "").trim());
  const appearance = DESKTOP_APPEARANCE_MESSAGES.ko;
  assert.deepEqual(menuLabels, [copy.menu.apps, copy.menu.support, copy.menu.privacy, copy.menu.terms, appearance.textSize, appearance.appearance, copy.menu.language]);
  assert.deepEqual(FONT_SIZE_OPTIONS, ["small", "medium", "large", "extra-large"], "text size exposes all four supported values");
  assert.deepEqual(THEME_PREFERENCES, ["light", "dark", "system"], "appearance exposes Light, Dark, and System");
  assert.match(menu, new RegExp(`<div class="desktop-menu__setting desktop-menu__setting--font"><button[^>]*aria-label="${appearance.textSize}"[^>]*aria-haspopup="menu"[^>]*aria-expanded="false"`));
  assert.match(menu, new RegExp(`<div class="desktop-menu__setting desktop-menu__setting--theme"><button[^>]*aria-label="${appearance.appearance}"[^>]*aria-haspopup="menu"[^>]*aria-expanded="false"`));
  assert.match(html, /<a class="studio-desktop__wordmark desktop-menu__brand" href="\/"><img src="\/assets\/favicon\/orbit-v1\/favicon-96x96\.png" width="24" height="24" alt=""\/>SAME STUDIO<\/a>/);
  assert.ok(!html.includes(`<link rel="preload" as="image" href="${STUDIO_INFORMATION.logoPath}"`), "the closed About window does not preload its large logo");
  assert.match(html, new RegExp(`<nav\\b[^>]*class="desktop-menu__items"[^>]*aria-label="${escapeSSRText(copy.menu.navigationLabel)}"`));
  assert.match(html, /<button[^>]*class="desktop-menu__toggle"[^>]*aria-label="[^"]+"[^>]*aria-expanded="false"/);
  for (const icon of ["globe", "chevron"]) {
    const svg = menu.match(new RegExp(`<svg\\b[^>]*class="desktop-menu__${icon}"[^>]*>`))?.[0] ?? "";
    assert.ok(svg, `the language ${icon} should be an SVG`);
    assert.match(svg, /aria-hidden="true"/);
    assert.match(svg, /focusable="false"/);
  }
  assert.doesNotMatch(menu, />⌄</, "the language chevron stays decorative artwork");
  assert.ok(html.includes(`<strong>ZESTOC</strong><small>${copy.apps.comingSoon}</small>`));
  assert.doesNotMatch(html, /aria-modal="true"/);
});

test("server-renders the contact form with registry choices, native fields, and copy fallbacks", async () => {
  const html = await (await render()).text();
  const copy = getDesktopMessages("ko").contact;
  const contactStart = html.indexOf('<div class="desktop-contact">');
  assert.notEqual(contactStart, -1, "Contact window content should be in the built HTML");
  const formStart = html.indexOf("<form", contactStart);
  const formEnd = html.indexOf("</form>", formStart);
  assert.ok(formStart > contactStart && formEnd > formStart, "Contact form should be server rendered");
  const formHtml = html.slice(formStart, formEnd + "</form>".length);

  const controlIds = ["contact-appId", "contact-subject", "contact-email", "contact-message"];
  const positions = controlIds.map((id) => formHtml.indexOf(`id="${id}"`));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((left, right) => left - right), "application, subject, email, and message stay in order");
  assert.doesNotMatch(formHtml, /\bname="(?:name|fullName)"|id="contact-name"/i, "the obsolete name field is absent");

  const select = formHtml.match(/<select\b[^>]*id="contact-appId"[^>]*>[\s\S]*?<\/select>/)?.[0] ?? "";
  assert.ok(select, "application select should be rendered");
  const options = [...select.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)].map(([, attrs, text]) => ({
    value: attrs.match(/\bvalue="([^"]*)"/)?.[1] ?? "",
    selected: /\bselected(?:="")?(?=\s|$)/.test(attrs),
    text: decodeSSRText(text.replace(/<[^>]*>/g, "").trim()),
    attrs,
  }));
  assert.deepEqual(options.map(({ value }) => value), ["", ...CONTACT_APPS.map((app) => app.id), "etc"]);
  assert.equal(options[0].text, copy.chooseApplication);
  assert.deepEqual(options.slice(1, -1).map(({ text }) => text), CONTACT_APPS.map((app) => app.name));
  assert.equal(options[0].selected, true, "the empty placeholder is selected initially");
  assert.match(options[0].attrs, /\bdisabled(?:="")?(?=\s|$)/);
  assert.equal(options.at(-1).text, copy.etc);
  assert.ok(options.slice(1, -1).every(({ selected }) => !selected), "no application is preselected");

  const fieldSpecs = [
    ["appId", copy.application, copy.chooseApplication],
    ["subject", copy.subject, copy.subjectPlaceholder],
    ["email", copy.email, copy.emailPlaceholder],
    ["message", copy.message, copy.messagePlaceholder],
  ];
  for (const [field, label, placeholder] of fieldSpecs) {
    const id = `contact-${field}`;
    assert.ok(formHtml.includes(`<label for="${id}">${escapeSSRText(label)}</label>`), `${field} has a real label`);
    const tag = formHtml.match(new RegExp(`<(?:select|input|textarea)\\b[^>]*id="${id}"[^>]*>`))?.[0] ?? "";
    assert.ok(tag, `${field} control should render`);
    if (field !== "appId") assert.ok(tag.includes(`placeholder="${escapeSSRText(placeholder)}"`), `${field} uses its localized placeholder`);
    const value = tag.match(/\bvalue="([^"]*)"/)?.[1];
    assert.ok(value === undefined || value === "", `${field} does not use placeholder text as a default value`);
  }

  const emailTag = formHtml.match(/<input\b[^>]*id="contact-email"[^>]*>/)?.[0] ?? "";
  assert.match(emailTag, /\btype="email"/i);
  assert.match(emailTag, /\bautocomplete="email"/i);
  assert.match(emailTag, /\binputmode="email"/i);
  assert.match(emailTag, /\brequired(?:="")?(?=\s|>)/i);
  assert.match(emailTag, /\bmaxlength="254"/i);
  assert.match(formHtml.match(/<input\b[^>]*id="contact-subject"[^>]*>/)?.[0] ?? "", /\bmaxlength="160"/i);
  assert.match(formHtml.match(/<textarea\b[^>]*id="contact-message"[^>]*>/)?.[0] ?? "", /\bmaxlength="5000"/i);
  assert.match(formHtml, /<textarea\b[^>]*id="contact-message"[^>]*><\/textarea>/);

  for (const action of [copy.compose, copy.copyAddress, copy.copyDraft]) {
    assert.ok(formHtml.includes(`>${escapeSSRText(action)}</button>`), `visible form action: ${action}`);
  }
  assert.ok(formHtml.includes(`>${escapeSSRText(copy.notice)}</p>`), "mail draft notice is present");
});

test("renders the seven-app catalog and TOCOBI without restoring removed app entries", async () => {
  const home = await (await render()).text();
  const jsonLd = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const software = jsonLd["@graph"].filter((item) => item["@type"] === "SoftwareApplication");
  assert.deepEqual(software.map((app) => app.name), [
    "Mapary", "Pulto", "EVRUNE", "TOCOBI", "SKKOO", "Teru Bozu", "WAESSEUM",
  ]);
  assert.equal(software.find((app) => app.name === "TOCOBI").downloadUrl,
    "https://apps.apple.com/kr/app/tocklist/id6782831874");
  for (const name of ["TOCOBI", "SKKOO"]) {
    const app = software.find((candidate) => candidate.name === name);
    assert.equal(app.operatingSystem, "iOS, Android");
    assert.equal(app.sameAs.length, 1, "no unverified Google Play URL is published");
  }
  for (const path of ["/", "/support/", "/privacy/", "/terms/", "/delete-account/"]) {
    const html = path === "/" ? home : await (await render(path)).text();
    // Document selectors keep text-only PINI/PEPESNAP inquiry entries on every
    // policy route without restoring them to the public app catalog.
    const retiredNames = path === "/"
      ? /PINI|PEPESNAP|Feeloo|FEELOO|Tocklist|TOCKLIST/
      : /Feeloo|FEELOO|Tocklist|TOCKLIST/;
    const catalogHtml = path === "/"
      ? html.replace(/<select\b[^>]*id="contact-appId"[^>]*>[\s\S]*?<\/select>/, "")
      : html;
    assert.doesNotMatch(catalogHtml, retiredNames, path);
    if (path === "/" || path === "/support/") assert.match(html, /TOCOBI/);
  }
});

test("direct route HTML exposes a live destination status without a departure overlay", async () => {
  for (const path of ["/", "/support/", "/privacy/", "/terms/", "/delete-account/"]) {
    const html = await (await render(path)).text();
    assert.match(html, /class="cosmic-navigation-announcement" role="status" aria-live="polite" aria-atomic="true"/);
    assert.doesNotMatch(html, /<body\b[^>]*data-warp-phase=|<div\b[^>]*class="(?:cosmic-warp|archive-portal-transition)/);
  }
});

test("home entry retains cinematic artwork without mounting the replaced space-flight intro", async () => {
  const html = await (await render()).text();
  assert.doesNotMatch(html, /data-flight-planet=|data-flight-constellation=/);
  assert.match(html, /class="cinematic-desktop"/);
  const copy = getDesktopMessages("ko");
  assert.ok(html.includes(`aria-label="${copy.dock.openWindow.replace("{name}", "Mapary")}"`));
});

test("renders unique page metadata, canonical URLs, and social cards", async () => {
  const pages = [
    [
      "/",
      "SAME STUDIO | iOS·Android 인디 앱 개발 스튜디오",
      "SAME STUDIO는 지도 메모, 러닝 메트로놈, 하루 질문 기록, 다꾸 등 일상에 도움이 되는 iOS·Android 앱을 제작하는 인디 앱 개발 스튜디오입니다.",
      "https://samestudio.kr/",
    ],
    [
      "/support/",
      "앱 고객지원 및 문의 | SAME STUDIO",
      "SAME STUDIO 앱의 이용 방법, 오류, 결제, 계정 및 개인정보 관련 문의를 확인하고 고객지원 요청을 보낼 수 있습니다.",
      "https://samestudio.kr/support/",
    ],
    [
      "/privacy/",
      "개인정보처리방침 | SAME STUDIO",
      "SAME STUDIO 앱과 서비스에서 처리하는 개인정보, 이용 목적, 권한, 외부 서비스, 보관 및 삭제 기준을 안내합니다.",
      "https://samestudio.kr/privacy/",
    ],
    [
      "/terms/",
      "서비스 이용약관 | SAME STUDIO",
      "SAME STUDIO 앱과 웹사이트 이용에 적용되는 서비스 이용 조건, 사용자 책임, 결제, 콘텐츠 및 안전 관련 약관을 안내합니다.",
      "https://samestudio.kr/terms/",
    ],
    [
      "/delete-account/",
      "계정 및 데이터 삭제 요청 | SAME STUDIO",
      "EVRUNE 계정과 연결 데이터의 삭제 절차를 확인하고 요청 이메일을 작성할 수 있습니다.",
      "https://samestudio.kr/delete-account/",
    ],
  ];
  const titles = new Set();

  for (const [pathname, title, description, canonical] of pages) {
    const response = await render(pathname);
    assert.equal(response.status, 200);
    const html = await response.text();

    assert.ok(html.includes(`<title>${title}</title>`));
    assert.ok(html.includes(`<meta name="description" content="${description}"`));
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`));
    assert.ok(html.includes(`<meta property="og:title" content="${title}"`));
    assert.ok(html.includes(`<meta property="og:description" content="${description}"`));
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}"`));
    assert.ok(html.includes('<meta property="og:site_name" content="SAME STUDIO"'));
    assert.ok(html.includes('<meta property="og:locale" content="ko_KR"'));
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image"'));
    assert.ok(html.includes('<meta name="robots" content="index, follow'));
    assert.doesNotMatch(html, /hreflang=/i);
    assert.equal((html.match(/<h1\b/gi) ?? []).length, 1, pathname);
    titles.add(title);
  }

  assert.equal(titles.size, pages.length, "every route should have a unique title");
});

test("builds crawlable robots, sitemap, and manifest assets", async () => {
  const readBuiltAsset = (pathname) =>
    readFile(new URL(`../dist/client${pathname}`, import.meta.url), "utf8");

  const robots = await readBuiltAsset("/robots.txt");
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.match(robots, /Sitemap: https:\/\/samestudio\.kr\/sitemap\.xml/);

  const sitemap = await readBuiltAsset("/sitemap.xml");
  const sitemapPaths = ["/", "/about/", "/support/", "/privacy/", "/terms/", "/delete-account/"];
  for (const pathname of sitemapPaths) {
    assert.ok(sitemap.includes(`<loc>https://samestudio.kr${pathname}</loc>`));
    assert.equal((await render(pathname)).status, 200, pathname);
  }

  const manifest = JSON.parse(await readBuiltAsset("/site.webmanifest"));
  assert.equal(manifest.name, "SAME STUDIO");
  assert.equal(manifest.start_url, "/");
  assert.deepEqual(manifest.icons.map(({ src, sizes, type }) => ({ src, sizes, type })), [
    { src: "/assets/favicon/orbit-v1/favicon-192x192.png", sizes: "192x192", type: "image/png" },
    { src: "/assets/favicon/orbit-v1/favicon-512x512.png", sizes: "512x512", type: "image/png" },
  ]);
});

test("direct About exposes its localized metadata and complete public information before hydration", async () => {
  const info = STUDIO_INFORMATION;
  const alias = await render("/about");
  assert.equal(alias.status, 308);
  assert.equal(new URL(alias.headers.get("Location"), "http://localhost").pathname, "/about/");
  for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
    const response = await render("/about/", { "accept-language": locale });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, new RegExp(`<html lang="${locale}"`));
    assert.equal(decodeSSRText(html.match(/<title>(.*?)<\/title>/)?.[1] ?? ""), getPageSeo("about", locale).title);
    assert.ok(html.includes('<link rel="canonical" href="https://samestudio.kr/about/"'));
    assert.ok(html.includes(`<link rel="preload" as="image" href="${info.logoPath}"`), `${locale}: direct About still preloads its visible logo`);
    const fallback = html.match(/<section\b[^>]*\bdata-about-fallback=""[^>]*>[\s\S]*?<\/main>/)?.[0];
    assert.ok(fallback, `${locale}: public fallback has its own main landmark`);
    assert.doesNotMatch(fallback.slice(0, fallback.indexOf(">")), /hidden|inert/);
    assert.match(fallback, /<h1\b/);
    assert.match(fallback, /<dl>/);
    assert.doesNotMatch(fallback, /<button\b/);
    const publicValues = [
      info.studioName, info.legalBusinessName, info.representative, info.representativeRomanization,
      info.registrationNumber, info.businessType, info.establishedDate, info.businessAddress,
      info.mailOrderRegistrationNumber, info.email, info.website, info.githubUrl,
    ].filter(Boolean);
    assertSourceTextSurvives(fallback, publicValues, `About ${locale}`);
    assert.ok(fallback.includes(`href="mailto:${info.email}"`));
    assert.ok(fallback.includes(`href="${info.githubUrl}"`));
  }
});

test("direct document routes keep a visible full-document SSR fallback under progressive desktop enhancement", async () => {
  const policyPages = [
    ["/support/", "SUPPORT"],
    ["/privacy/", "PRIVACY"],
    ["/terms/", "TERMS"],
  ];
  const copy = getDocumentMessages("ko");

  for (const [pathname, title] of policyPages) {
    const response = await render(pathname);
    assert.equal(response.status, 200);
    const html = await response.text();
    const fallback = extractDocumentFallback(html, pathname);

    assert.match(html, /data-desktop-enhancement="loading"/);
    assert.match(fallback, new RegExp(`<h1[^>]*>${title}</h1>`, "i"));
    assert.match(fallback, /class="document-fallback__navigation"/);
    assert.match(fallback, /<a href="\/">SAME STUDIO<\/a>/);
    const navigation = fallback.match(/<nav\b[^>]*aria-label="[^"]+"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
    assert.ok(navigation, `${pathname}: public document navigation should be server rendered`);
    for (const label of [copy.support, copy.privacy, copy.terms]) assert.ok(navigation.includes(`>${label}</a>`), `${pathname}: ${label}`);
    assert.match(fallback, /class="document-fallback__applications"/);
    for (const app of DOCUMENT_APPS) assert.ok(fallback.includes(`>${app.name}</a>`), `${pathname}: fallback app link ${app.id}`);
    assert.doesNotMatch(fallback, /Footer navigation|>HOME<|class="cosmic-header"|class="cosmic-footer"/);
    assert.doesNotMatch(fallback, /class="cosmic-intro"|class="cosmic-intro-scenery"|\/assets\/cosmic-planets\//);
    if (pathname.includes("support")) {
      assert.ok((fallback.match(/<details\b/g) ?? []).length >= 10, "Support fallback has the native FAQ details");
      assert.ok(fallback.includes("contact@samestudio.kr"), "Support fallback keeps its actual contact route");
    }
    if (pathname.includes("privacy")) assert.match(fallback, /id="(?:document-[^"]+)?information"/);
    if (pathname.includes("terms")) assert.match(fallback, /id="(?:document-[^"]+)?using-service"/);
  }
});

test("direct privacy preserves complete source content, dates, and app-scoped PULTO policy", async () => {
  const commonIds = ["information", "purpose", "permissions", "services", "storage", "rights", "children", "contact"];
  for (const [locale, messages] of Object.entries(PRIVACY_MESSAGES)) {
    assert.deepEqual(messages.sections.map(({ id }) => id), commonIds, locale);
    const { section } = PULTO_PRIVACY_MESSAGES[locale];
    assert.equal(section.id, "pulto", locale);
    assert.equal(section.number, "09", locale);
    assert.equal(section.items.length, 7, locale);
    assert.ok(section.items.every(({ title, text }) => title.trim() && text.trim()), locale);
    assert.ok(section.items.some(({ text }) => text.includes("contact@samestudio.kr")), locale);
  }

  const response = await render("/privacy/");
  assert.equal(response.status, 200);
  const responseHtml = await response.text();
  const html = extractDocumentFallback(responseHtml, "/privacy/");
  const ids = [...html.matchAll(/<section class="document-article__section" id="([^"]+)" aria-labelledby=/g)].map(([, id]) => id);
  assert.deepEqual(ids, [...commonIds, "pulto"]);
  assert.match(html, /class="document-window__contents"/);
  assert.equal((html.match(/class="document-window__contents"/g) ?? []).length, 1);
  assert.ok(html.includes(PULTO_PRIVACY_MESSAGES.ko.updated));
  assert.ok(html.includes('href="/delete-account/"'), "Studio retains its existing deletion request link");
  assert.ok(html.includes(PRIVACY_MESSAGES.ko.deletion.label));
  assertSourceTextSurvives(html, [
    PRIVACY_MESSAGES.ko.hero.label, PRIVACY_MESSAGES.ko.hero.title, PRIVACY_MESSAGES.ko.hero.description,
    PRIVACY_MESSAGES.ko.contents.label, PRIVACY_MESSAGES.ko.contents.mobileLabel,
    ...PRIVACY_MESSAGES.ko.summary.flatMap(({ label, title, text }) => [label, title, text]),
    ...PRIVACY_MESSAGES.ko.sections.flatMap((section) => [section.number, section.eyebrow, section.title, section.intro, ...(section.paragraphs ?? []), ...(section.items ?? []).flatMap(({ label, title, text }) => [label, title, text])]),
    PRIVACY_MESSAGES.ko.deletion.label, PRIVACY_MESSAGES.ko.deletion.ariaLabel,
    ...PRIVACY_MESSAGES.ko.rights,
    PRIVACY_MESSAGES.ko.contact.heading, PRIVACY_MESSAGES.ko.contact.businessLabel, PRIVACY_MESSAGES.ko.contact.business,
    PRIVACY_MESSAGES.ko.contact.representativeLabel, PRIVACY_MESSAGES.ko.contact.representative,
    PRIVACY_MESSAGES.ko.contact.emailLabel, PRIVACY_MESSAGES.ko.contact.websiteLabel,
    PRIVACY_MESSAGES.ko.contact.button, PRIVACY_MESSAGES.ko.contact.buttonAriaLabel,
    PRIVACY_MESSAGES.ko.contact.emailAriaLabel, PRIVACY_MESSAGES.ko.contact.changeNotice,
    PRIVACY_MESSAGES.ko.navigation.back, PRIVACY_MESSAGES.ko.navigation.backAriaLabel,
    PRIVACY_MESSAGES.ko.navigation.websiteAriaLabel,
  ], "shared privacy");
  assert.ok(html.includes(`href="mailto:contact@samestudio.kr?subject=${encodeURIComponent(PRIVACY_MESSAGES.ko.contact.subject)}&amp;body="`));
  const pulto = html.match(/<section class="document-article__section" id="pulto"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(pulto, "PULTO has its own labelled section and fragment target");
  assert.match(pulto, /<h2 id="pulto-title">PULTO — 운동 및 건강 데이터 처리 안내<\/h2>/);
  assert.equal((pulto.match(/<h3>/g) ?? []).length, 7);
  assertSourceTextSurvives(pulto, [
    PULTO_PRIVACY_MESSAGES.ko.section.number, PULTO_PRIVACY_MESSAGES.ko.section.eyebrow,
    PULTO_PRIVACY_MESSAGES.ko.section.title, PULTO_PRIVACY_MESSAGES.ko.section.intro,
    ...PULTO_PRIVACY_MESSAGES.ko.section.items.flatMap(({ label, title, text }) => [label, title, text]),
  ], "PULTO privacy annex");
  assert.ok(html.includes('href="/delete-account/"'), "Studio policy links to the existing account deletion request");

  const maparyHtml = await (await render("/privacy/?app=mapary")).text();
  const mapary = extractDocumentFallback(maparyHtml, "/privacy/?app=mapary");
  const maparyIds = [...mapary.matchAll(/<section class="document-article__section" id="([^"]+)" aria-labelledby=/g)].map(([, id]) => id);
  assert.deepEqual(maparyIds, commonIds);
  assert.ok(mapary.includes(PRIVACY_MESSAGES.ko.hero.updated));
  assert.ok(!mapary.includes("pulto-title"));
  assert.ok(!mapary.includes(PULTO_PRIVACY_MESSAGES.ko.updated));
  assert.ok(!mapary.includes('href="/delete-account/"'), "shared app policies do not claim Studio account deletion applies");
  assert.ok(maparyHtml.includes('<link rel="canonical" href="https://samestudio.kr/privacy/"'));

  const pultoHtml = await (await render("/privacy/?app=runtronome")).text();
  const pultoApp = extractDocumentFallback(pultoHtml, "/privacy/?app=runtronome");
  assert.deepEqual([...pultoApp.matchAll(/<section class="document-article__section" id="([^"]+)" aria-labelledby=/g)].map(([, id]) => id), [...commonIds, "pulto"]);
  assert.match(pultoApp, /<a href="\/privacy\/\?app=runtronome#pulto"/);
  assert.ok(pultoApp.includes(PULTO_PRIVACY_MESSAGES.ko.updated));
  assert.ok(pultoHtml.includes('<link rel="canonical" href="https://samestudio.kr/privacy/"'));
  assert.ok(pultoApp.includes('<a href="/support/?app=runtronome">'));
  assert.ok(pultoApp.includes('<a href="/terms/?app=runtronome">'));

  const evruneHtml = await (await render("/privacy/?app=evrune")).text();
  const evrune = extractDocumentFallback(evruneHtml, "/privacy/?app=evrune");
  assert.ok(evrune.includes('href="/delete-account/"'), "the existing EVRUNE deletion request remains available");
  assert.doesNotMatch(evrune, /id="pulto"/);

  const upcomingHtml = await (await render("/privacy/?app=zestoc")).text();
  const upcoming = extractDocumentFallback(upcomingHtml, "/privacy/?app=zestoc");
  assert.match(upcoming, /class="document-article document-article--missing"/);
  assert.doesNotMatch(upcoming, /id="(?:information|pulto)"|PULTO — 운동 및 건강 데이터 처리 안내/);

  const legacyHtml = await (await render("/privacy/?app=pepesnap")).text();
  const legacy = extractDocumentFallback(legacyHtml, "/privacy/?app=pepesnap");
  assert.match(legacy, /class="document-article document-article--missing"/);
  assert.doesNotMatch(legacy, /id="(?:information|pulto)"|PULTO — 운동 및 건강 데이터 처리 안내/);
});

test("direct terms preserves original policy text, quote order, links, and source date", async () => {
  const content = TERMS_MESSAGES.ko;
  const termsHtml = await (await render("/terms/")).text();
  const html = extractDocumentFallback(termsHtml, "/terms/");
  assert.match(html, /class="document-article document-article--terms"/);
  assert.ok(html.includes(content.hero.updated));
  assertSourceTextSurvives(html, [
    content.hero.label, content.hero.title, content.hero.description, content.hero.archiveAriaLabel,
    content.summary.ariaLabel, ...content.summary.items.flatMap(({ label, title, text }) => [label, title, text]),
    content.contents.label, content.contents.navigationLabel, content.contents.detailLabel,
    ...content.sections.flatMap((section) => [section.number, section.eyebrow, section.title, ...section.paragraphs]),
    ...content.quotes.flatMap(({ eyebrow, text }) => [eyebrow, text]),
    content.actions.privacyPolicy, content.actions.privacyPolicyAriaLabel,
    content.actions.emailSupport, content.actions.emailSupportAriaLabel, content.actions.back, content.actions.backAriaLabel,
  ], "terms");
  const quote0 = html.indexOf(escapeSSRText(content.quotes[0].text));
  const quote1 = html.indexOf(escapeSSRText(content.quotes[1].text));
  assert.ok(html.indexOf('id="account"') < quote0 && quote0 < html.indexOf('id="content"'));
  assert.ok(html.indexOf('id="privacy"') < quote1 && quote1 < html.indexOf('id="liability"'));
  assert.ok(html.includes('href="/privacy/"'));
  assert.ok(html.includes('href="/delete-account/"') === false, "terms must not acquire a privacy-only deletion link");
  assert.ok(html.includes(`subject=${encodeURIComponent(content.actions.emailSubject)}`));
  assert.ok(html.includes(`body=${encodeURIComponent(content.actions.emailBody)}`));

  const legacyHtml = await (await render("/terms/?app=pini")).text();
  const legacy = extractDocumentFallback(legacyHtml, "/terms/?app=pini");
  assert.match(legacy, /class="document-article document-article--missing"/);
  assert.doesNotMatch(legacy, /<h1[^>]*>TERMS<\/h1>|id="using-service"/);

  const appTermsHtml = await (await render("/terms/?app=runtronome")).text();
  const appTerms = extractDocumentFallback(appTermsHtml, "/terms/?app=runtronome");
  assert.ok(appTerms.includes('href="/privacy/?app=runtronome#pulto"'), "the PULTO terms privacy link preserves app context and fragment");
  assert.ok(appTerms.includes("PULTO"));
  const sharedTermsHtml = await (await render("/terms/?app=mapary")).text();
  const sharedTerms = extractDocumentFallback(sharedTermsHtml, "/terms/?app=mapary");
  assert.ok(sharedTerms.includes('href="/privacy/?app=mapary"'), "shared app terms privacy link preserves app context");
});

test("support begins with Studio general inquiry and server-renders all original FAQ answers", async () => {
  const response = await render("/support/");
  assert.equal(response.status, 200);
  const responseHtml = await response.text();
  const html = extractDocumentFallback(responseHtml, "/support/");

  assert.match(html, /class="document-article document-article--support"/);
  assert.match(html, />SAME STUDIO<\/p>/);
  assertSourceTextSurvives(html, [
    ko.support.hero.label, ko.support.hero.title, ko.support.hero.description,
    ko.support.sections.contact, ko.support.sections.details, ko.support.sections.responseTime, ko.support.sections.faq,
    ko.support.etc.description, ko.support.etc.inquiryType, ko.support.etc.other,
    ko.support.fields.device, ko.support.fields.osVersion, ko.support.fields.message,
    ko.support.examples.device, ko.support.examples.osVersion, ko.support.examples.message,
    ...ko.support.responseLines,
    ko.support.actions.emailSupport, ko.support.accessibility.emailSupport, ko.support.accessibility.emailAddress,
  ], "Studio support");
  assert.match(html, /mailto:contact@samestudio\.kr\?subject=%5BSAME%20STUDIO%5D%20General%20Inquiry/);
  assert.match(html, new RegExp(`aria-label="${escapeSSRText(ko.support.accessibility.emailSupport)}"`));
  assert.match(html, />contact@samestudio\.kr<\/a>/);
  assert.ok(html.includes(`body=${encodeURIComponent(ko.support.email.body.replaceAll("{app}", ko.support.etc.other))}`));
  assert.equal(ko.support.faq.length, 12, "the original twelve FAQ entries remain available");
  const faqDetails = [...html.matchAll(/<details\b[^>]*class="document-article__faq-item"[^>]*>([\s\S]*?)<\/details>/g)].map(([, details]) => details);
  assert.equal(faqDetails.length, ko.support.faq.length, "the fallback keeps all FAQ entries as native details");
  let previousQuestion = -1;
  for (const [index, { question, answer }] of ko.support.faq.entries()) {
    const position = html.indexOf(escapeSSRText(question));
    assert.ok(position > previousQuestion, question);
    previousQuestion = position;
    assert.ok(faqDetails[index].includes(escapeSSRText(question)), `${question}: native summary remains available`);
    assert.ok(answer.every((paragraph) => faqDetails[index].includes(escapeSSRText(paragraph))), `${question}: its full answer is server rendered`);
  }
  assert.doesNotMatch(html, /support-app-icon-button/);
});

test("document fallback links Studio, all current apps, ZESTOC and text-only legacy inquiries", async () => {
  const supportHtml = await (await render("/support/")).text();
  const html = extractDocumentFallback(supportHtml, "/support/");
  const list = html.match(/<details\b[^>]*class="document-fallback__applications"[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? "";
  const rows = [...list.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([, href, label]) => ({ href, label }));
  const labels = rows.map(row => row.label);
  const expected = ["SAME STUDIO", "Mapary", "PULTO", "EVRUNE", "TOCOBI", "SKKOO", "Teru Bozu", "WAESSEUM", "ZESTOC", "PINI", "PEPESNAP"];
  assert.equal(DOCUMENT_APPS.length, 11);
  assert.deepEqual(DOCUMENT_APPS.map(({ name }) => name), expected);
  assert.equal(getDocumentUrl("privacy", "mapary"), "/privacy/?app=mapary");
  assert.equal(getDocumentUrl("privacy", "runtronome"), "/privacy/?app=runtronome#pulto");
  assert.equal(getDocumentUrl("privacy", "pulto"), "/privacy/?app=runtronome#pulto");
  assert.equal(getDocumentUrl("support", "pini"), "/support/?app=pini");
  assert.deepEqual(labels, expected);
  assert.equal(rows.length, 11);
  assert.deepEqual(rows.map(row => row.href), DOCUMENT_APPS.map(app => getDocumentUrl("support", app.id)));
  for (const name of ["PINI", "PEPESNAP"]) {
    const row = rows[labels.indexOf(name)];
    assert.equal(row.label, name);
    assert.doesNotMatch(row.href, /\.png|\.svg/);
  }
  assert.doesNotMatch(html, /document-window__scope|support-app-icon-button|support-etc-art/);
});

test("support app query preserves app-specific mailto and limits legacy or upcoming entries to contact", async () => {
  for (const { id, name } of apps) {
    const supportHtml = await (await render(`/support/?app=${id}`)).text();
    const html = extractDocumentFallback(supportHtml, `/support/?app=${id}`);
    const displayName = DOCUMENT_APPS.find((app) => app.id === id)?.name ?? name;
    assert.ok(html.includes(`subject=${encodeURIComponent(ko.support.email.subject)}`), id);
    assert.ok(html.includes(`body=${encodeURIComponent(ko.support.email.body.replaceAll("{app}", displayName))}`), id);
    assert.ok(html.includes(escapeSSRText(ko.support.fields.appName)), `${id}: app-name field label`);
    assert.ok(html.includes(escapeSSRText(ko.support.examples.appName)), `${id}: app-name example`);
    assert.equal((html.match(/<details\b[^>]*class="document-article__faq-item"/g) ?? []).length, ko.support.faq.length, id);
  }

  for (const [appId, subject] of [["pini", "PINI%20Support"], ["pepesnap", "PEPESNAP%20Support"], ["zestoc", "Support"]]) {
    const supportHtml = await (await render(`/support/?app=${appId}`)).text();
    const html = extractDocumentFallback(supportHtml, `/support/?app=${appId}`);
    assert.match(html, new RegExp(`mailto:contact@samestudio\\.kr\\?subject=%5BSAME%20STUDIO%5D%20${subject}`), appId);
    assert.match(html, /contact@samestudio\.kr/);
    assert.doesNotMatch(html, /document-article__faq-item|document-article__support-details/, appId);
  }

  const legacyTermsHtml = await (await render("/terms/?app=pepesnap")).text();
  const legacyTerms = extractDocumentFallback(legacyTermsHtml, "/terms/?app=pepesnap");
  assert.match(legacyTerms, /document-article--missing/);
  assert.doesNotMatch(legacyTerms, /id="using-service"|USING THE SERVICE/);

  const unknownHtml = await (await render("/support/?app=%3Cscript%3Ealert(1)%3C%2Fscript%3E")).text();
  const unknown = extractDocumentFallback(unknownHtml, "/support/?app=<script>");
  assert.match(unknown, /document-article--missing/);
  assert.doesNotMatch(unknown, /<script>alert\(1\)<\/script>|document-article__faq-item|SAME STUDIO 앱 사용 중 문제가/i);
  assert.ok(unknown.includes("app=%3Cscript%3Ealert%281%29%3C%2Fscript%3E"), "unknown app text stays URL-encoded in navigation");
  assert.doesNotMatch(unknown, /class="cinematic-desktop"|class="cosmic-intro"/);
});

test("ambiguous document queries render the missing scope before desktop hydration", async () => {
  for (const type of ["privacy", "terms", "support"]) {
    const path = `/${type}/?app=zestoc&app=mapary`;
    const response = await render(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<section class="document-fallback" lang="ko"/);
    const fallback = extractDocumentFallback(html, path);
    assert.match(fallback, /class="document-article document-article--missing" lang="ko"/);
    assert.doesNotMatch(fallback, /id="pulto"|document-article__section|document-article__faq-item/);
  }
});

test("legacy document URL aliases reach their local canonical pages with query context intact", async () => {
  for (const [alias, canonical, appId] of [
    ["/support.html", "/support/", "mapary"],
    ["/privacy.html", "/privacy/", "runtronome"],
    ["/terms.html", "/terms/", "studio"],
  ]) {
    let current = `${alias}?app=${appId}`;
    let response;
    let redirects = 0;
    while (redirects < 4) {
      response = await render(current);
      if (response.status < 300 || response.status >= 400) break;
      const location = response.headers.get("location");
      assert.ok(location, `${alias}: redirect includes a destination`);
      const destination = new URL(location, `http://localhost${current}`);
      assert.equal(destination.origin, "http://localhost", `${alias}: stay within the local worker`);
      current = `${destination.pathname}${destination.search}`;
      redirects += 1;
    }

    assert.ok(redirects > 0, `${alias}: legacy alias redirects`);
    assert.ok(redirects < 4, `${alias}: redirect chain terminates`);
    assert.equal(response.status, 200, alias);
    assert.equal(new URL(current, "http://localhost").pathname, canonical, alias);
    assert.equal(new URL(current, "http://localhost").searchParams.get("app"), appId, alias);
    const html = await response.text();
    const fallback = extractDocumentFallback(html, `${alias}?app=${appId}`);
    if (appId === "runtronome") assert.match(fallback, /id="pulto"/);
  }
});

test("server-renders the public account deletion request page", async () => {
  const response = await render("/delete-account/");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>계정 및 데이터 삭제 요청 \| SAME STUDIO<\/title>/i);
  assert.match(html, /<h1[^>]*>계정 및 데이터 삭제<\/h1>/i);
  assert.match(html, /SAME STUDIO/);
  assert.match(html, />EVRUNE<\/option>/);
  assert.match(html, /id="deletion-email"[^>]*type="email"/i);
  assert.match(html, /id="deletion-login"/i);
  assert.match(html, /type="checkbox"/i);
  assert.match(html, /mailto:contact@samestudio\.kr/i);
  assert.match(html, /<article class="archive-document deletion-document" lang="ko"/);
  assert.match(html, /href="\/privacy\/\?app=evrune"/i);
  assert.match(html, /href="\/support\/"/i);
  const deletionLink = html.match(/<a\b(?=[^>]*href="\/delete-account\/")[^>]*>([^<]*)<\/a>/i);
  assert.equal(deletionLink?.[1], getDesktopMessages("ko").about.deleteAccount);
  assert.doesNotMatch(html, /type="password"/i);
  assert.doesNotMatch(html, /Coming Soon/i);

  const menu = html.match(/<nav id="site-menu"[\s\S]*?<\/nav>/i)?.[0] ?? "";
  assert.ok(menu, "the shared hamburger menu should be rendered");
  assert.ok(!menu.includes(getDesktopMessages("ko").about.deleteAccount));
});

test("account deletion only renders the form for Studio and EVRUNE scopes", async () => {
  const response = await render("/delete-account/?app=evrune");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<option value="evrune" selected="">EVRUNE<\/option>/);

  for (const query of ["app=mapary", "app=zestoc", "app=unregistered", "app=etc", "app=", "app=evrune&app=studio"]) {
    const response = await render(`/delete-account/?${query}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /class="document-article document-article--missing" lang="ko"/);
    assert.doesNotMatch(html, /id="deletion-email"|value="evrune"[^>]*>EVRUNE<\/option>/);
  }
});

test("localizes every account-deletion validation and status message", () => {
  const locales = ["ko", "en", "ja", "zh-CN", "zh-TW"];
  const collectStrings = (value) =>
    typeof value === "string"
      ? [value]
      : Array.isArray(value)
        ? value.flatMap(collectStrings)
        : value && typeof value === "object"
          ? Object.values(value).flatMap(collectStrings)
          : [];

  for (const locale of locales) {
    const messages = DELETE_ACCOUNT_MESSAGES[locale];
    assert.ok(messages.metadataTitle);
    assert.ok(messages.metadataDescription);
    assert.ok(messages.form.submitting);
    assert.ok(messages.form.errors.required);
    assert.ok(messages.form.errors.submitFailed);
    assert.ok(messages.form.errors.retry);
  }

  for (const locale of locales.slice(1)) {
    const leakedKorean = collectStrings(DELETE_ACCOUNT_MESSAGES[locale]).filter(
      (value) => /[가-힣]/.test(value),
    );
    assert.deepEqual(leakedKorean, [], `${locale} must not contain Korean copy`);
  }
});

test("initializes the pre-paint theme from saved preference or system mode", async () => {
  const response = await render();
  const html = await response.text();
  const scriptMatch = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    .find(match => match[1].includes("same-studio-theme-v1"));

  assert.ok(scriptMatch, "theme initialization script should be rendered");
  assert.ok(
    html.indexOf(scriptMatch[0]) < html.indexOf("<body>"),
    "theme initialization should run before body rendering",
  );
  assert.match(scriptMatch[1], /prefers-color-scheme|matchMedia/, "system mode reads the browser color scheme before paint");

  const executeThemeScript = (storedPreference, systemDark = false, storageThrows = false) => {
    const root = { dataset: {}, style: {} };
    const fixtureDocument = {
      documentElement: root,
      querySelector: () => ({
        setAttribute: (name, value) => {
          if (name === "content") themeColor = value;
        },
      }),
    };
    let themeColor = "#191522";

    vm.runInNewContext(scriptMatch[1], {
      window: {
        document: fixtureDocument,
        matchMedia: () => ({ matches: systemDark }),
        localStorage: {
          getItem: () => {
            if (storageThrows) throw new Error("Storage unavailable");
            return storedPreference;
          },
        },
      },
      document: fixtureDocument,
    });

    return {
      preference: root.dataset.themePreference,
      theme: root.dataset.theme,
      colorScheme: root.style.colorScheme,
      themeColor,
    };
  };

  assert.deepEqual(executeThemeScript(null, false), {
    preference: "system",
    theme: "light",
    colorScheme: "light",
    themeColor: "#f3eeff",
  });
  assert.deepEqual(executeThemeScript(null, true), {
    preference: "system",
    theme: "dark",
    colorScheme: "dark",
    themeColor: "#191522",
  });
  assert.deepEqual(executeThemeScript("invalid-theme", true), {
    preference: "system",
    theme: "dark",
    colorScheme: "dark",
    themeColor: "#191522",
  });
  assert.deepEqual(executeThemeScript("dark", false), {
    preference: "dark",
    theme: "dark",
    colorScheme: "dark",
    themeColor: "#191522",
  });
  assert.deepEqual(executeThemeScript("light", true), {
    preference: "light",
    theme: "light",
    colorScheme: "light",
    themeColor: "#f3eeff",
  });
  assert.deepEqual(executeThemeScript(null, false, true), {
    preference: "system",
    theme: "light",
    colorScheme: "light",
    themeColor: "#f3eeff",
  });
});

test("initializes and validates the saved font size before hydration", async () => {
  const response = await render();
  const html = await response.text();
  const scriptMatch = [...html.matchAll(/<script\b[^>]*\bid="initialize-font-size"[^>]*>([\s\S]*?)<\/script>/g)].find(
    (match) => match[1].includes("same-studio-font-size"),
  );

  assert.ok(scriptMatch, "font size initialization script should be rendered");
  assert.ok(
    html.indexOf(scriptMatch[0]) < html.indexOf("<body>"),
    "font size initialization should run before body rendering",
  );

  const executeFontSizeScript = (storedFontSize, storageThrows = false) => {
    const root = { dataset: {} };
    const fixtureDocument = { documentElement: root };
    const persistedValues = [];

    vm.runInNewContext(scriptMatch[1], {
      document: fixtureDocument,
      window: {
        document: fixtureDocument,
        localStorage: {
          getItem: () => {
            if (storageThrows) throw new Error("Storage unavailable");
            return storedFontSize;
          },
          setItem: (_key, value) => persistedValues.push(value),
        },
      },
    });

    return { fontSize: root.dataset.fontSize, persistedValues };
  };

  assert.deepEqual(executeFontSizeScript(null), {
    fontSize: "medium",
    persistedValues: [],
  });
  assert.deepEqual(executeFontSizeScript("small"), {
    fontSize: "small",
    persistedValues: [],
  });
  assert.deepEqual(executeFontSizeScript("large"), {
    fontSize: "large",
    persistedValues: [],
  });
  assert.deepEqual(executeFontSizeScript("extra-large"), {
    fontSize: "extra-large",
    persistedValues: [],
  });
  assert.deepEqual(executeFontSizeScript("invalid-size"), {
    fontSize: "medium",
    persistedValues: [],
  });
  assert.deepEqual(executeFontSizeScript(null, true), {
    fontSize: "medium",
    persistedValues: [],
  });
});

test("the built pre-paint script always marks the home intro despite session, history, hash, or production query", async () => {
  const html = await (await render()).text();
  const script = [...html.matchAll(/<script\b[^>]*\bid="initialize-cinematic-intro"[^>]*>([\s\S]*?)<\/script>/g)].find(
    (match) => match[1].includes("shouldPlayCinematicIntro"),
  );
  assert.ok(script, "intro initialization must be in the server-rendered head");
  assert.ok(html.indexOf(script[0]) < html.indexOf("<body>"));
  const execute = (pathname = "/", search = "", hash = "", navigation = "navigate") => {
    const root = { dataset: {} };
    const timeouts = [];
    const document = { documentElement: root, querySelector: () => null };
    vm.runInNewContext(script[1], {
      document, URLSearchParams,
      window: {
        location: { pathname, hash, search },
        performance: { getEntriesByType: () => [{ type: navigation }] },
        sessionStorage: { getItem: () => "complete" },
        setTimeout(callback, delay) { timeouts.push({ callback, delay }); },
      },
    });
    return { dataset: root.dataset, timeouts };
  };
  const root = execute("/", "?intro=skip", "#apps", "back_forward");
  assert.deepEqual(root.dataset, { cinematicIntro: "true" });
  assert.equal(root.timeouts.length, 1);
  assert.equal(root.timeouts[0].delay, 8000);
  root.timeouts[0].callback();
  assert.deepEqual(root.dataset, {});
  for (const pathname of ["/support/", "/privacy/", "/terms/", "/delete-account/"]) {
    assert.deepEqual(execute(pathname, "?intro=full", "#apps", "back_forward").dataset, {});
  }
});
