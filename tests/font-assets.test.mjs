import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { loadCatalogData } from "../scripts/verify-localization.mjs";
import { getDesktopMessages } from "../app/i18n/desktopMessages.ts";
import { applyFontLocale } from "../app/typography/fontLocale.ts";
import { PRIVACY_MESSAGES } from "../app/privacy/privacyMessages.ts";
import { PULTO_PRIVACY_MESSAGES } from "../app/privacy/pultoPrivacyMessages.ts";
import { TERMS_MESSAGES } from "../app/terms/termsMessages.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(root, "assets", "typography", "font-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const fontsCssPath = join(root, "app", "typography", "fonts.css");
const facesCssPath = join(root, "app", "typography", "font-faces.css");
const layoutPath = join(root, "app", "layout.tsx");

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function walkFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkFiles(filename));
    else if (entry.isFile()) files.push(filename);
  }
  return files;
}

const expectedGroups = {
  en: { family: "Nunito", weights: ["400 700"], minCodepoints: 800 },
  ko: { family: "NanumSquareRound", weights: [400, 700], minCodepoints: 11_172 },
  ja: { family: "Zen Maru Gothic", weights: [400, 700], minCodepoints: 7_000 },
  "zh-CN": { family: "Resource Han Rounded CN", weights: [400, 700], minCodepoints: 30_000 },
  "zh-TW": { family: "Chiron GoRound TC", weights: [400, 700], minCodepoints: 45_000 },
};

function parseFontFaces(css) {
  return [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map((match, index) => {
    const declarations = Object.fromEntries(
      [...match[1].matchAll(/(?:^|\n)\s*([\w-]+)\s*:\s*([^;]+)\s*;/g)]
        .map(([, property, value]) => [property.toLowerCase(), value.trim()]),
    );
    const url = declarations.src?.match(/url\(([^)]*)\)/)?.[1]?.trim().replace(/^['"]|['"]$/g, "");
    return {
      index,
      family: declarations["font-family"]?.replace(/^['"]|['"]$/g, ""),
      style: declarations["font-style"],
      weight: declarations["font-weight"],
      display: declarations["font-display"],
      url,
      declarations,
    };
  });
}

function unwrapExpression(node) {
  let expression = node;
  while (expression && (
    ts.isAsExpression(expression)
      || ts.isSatisfiesExpression(expression)
      || ts.isParenthesizedExpression(expression)
      || ts.isTypeAssertionExpression(expression)
  )) expression = expression.expression;
  return expression;
}

function findLocalString(declarationMap, expression) {
  const node = unwrapExpression(expression);
  if (!node) return null;
  if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isIdentifier(node)) return findLocalString(declarationMap, declarationMap.get(node.text));
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = findLocalString(declarationMap, node.left);
    const right = findLocalString(declarationMap, node.right);
    return left === null || right === null ? null : `${left}${right}`;
  }
  return null;
}

function getObjectValue(object, name) {
  if (!ts.isObjectLiteralExpression(object)) return undefined;
  const property = object.properties.find(item => (
    ts.isPropertyAssignment(item)
      && (ts.isIdentifier(item.name) || ts.isStringLiteralLike(item.name))
      && item.name.text === name
  ) || (ts.isShorthandPropertyAssignment(item) && item.name.text === name));
  if (property && ts.isPropertyAssignment(property)) return property.initializer;
  return property && ts.isShorthandPropertyAssignment(property) ? property.name : undefined;
}

function extractFontPreloads(source, filename) {
  const sourceFile = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declarations = new Map();
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) declarations.set(declaration.name.text, declaration.initializer);
    }
  }

  const preloads = [];
  const visit = node => {
    if (ts.isCallExpression(node)) {
      const name = ts.isIdentifier(node.expression)
        ? node.expression.text
        : ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : "";
      if (name === "preload" && node.arguments.length >= 2) {
        const options = unwrapExpression(node.arguments[1]);
        const as = findLocalString(declarations, getObjectValue(options, "as"));
        if (as === "font") {
          preloads.push({
            url: findLocalString(declarations, node.arguments[0]),
            type: findLocalString(declarations, getObjectValue(options, "type")),
            crossOrigin: findLocalString(declarations, getObjectValue(options, "crossOrigin")),
            file: filename,
            kind: "preload-call",
          });
        }
      }
    }

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (ts.isIdentifier(node.tagName) && node.tagName.text === "link") {
        const attrs = new Map();
        for (const attribute of node.attributes.properties) {
          if (!ts.isJsxAttribute(attribute) || !attribute.initializer) continue;
          const value = ts.isStringLiteral(attribute.initializer)
            ? attribute.initializer.text
            : ts.isJsxExpression(attribute.initializer) && attribute.initializer.expression
              ? findLocalString(declarations, attribute.initializer.expression)
              : null;
          attrs.set(attribute.name.text, value);
        }
        if (attrs.get("rel") === "preload" && attrs.get("as") === "font") {
          preloads.push({ url: attrs.get("href"), type: attrs.get("type"), crossOrigin: attrs.get("crossOrigin"), file: filename, kind: "jsx-link" });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return preloads;
}

function rangesToSet(ranges) {
  const result = new Set();
  for (const range of ranges) {
    const match = range.match(/^U\+([0-9A-F]+)(?:-([0-9A-F]+))?$/);
    assert.ok(match, `invalid Unicode range ${range}`);
    const start = Number.parseInt(match[1], 16);
    const end = Number.parseInt(match[2] ?? match[1], 16);
    for (let codepoint = start; codepoint <= end; codepoint++) result.add(codepoint);
  }
  return result;
}

function isFallbackSymbol(character) {
  const codepoint = character.codePointAt(0);
  const category = /\p{S}/u.test(character);
  const emojiPresentation = codepoint === 0xfe0f || codepoint === 0x200d
    || (codepoint >= 0x1f000 && codepoint <= 0x1faff)
    || (codepoint >= 0x2600 && codepoint <= 0x27bf);
  return category || emojiPresentation;
}

async function collectFontPreloads() {
  const preloads = [];
  for (const filename of await walkFiles(join(root, "app"))) {
    if (!/\.(?:ts|tsx|js|jsx)$/.test(filename)) continue;
    preloads.push(...extractFontPreloads(await readFile(filename, "utf8"), filename));
  }
  return preloads;
}

test("font hash manifest exactly covers the installed WOFF2 assets and OFL notices", async () => {
  assert.equal(manifest.schemaVersion, 2);
  assert.equal(manifest.assetCount, manifest.assets.length);
  assert.equal(new Set(manifest.assets.map(asset => asset.path)).size, manifest.assetCount);
  assert.equal(new Set(manifest.assets.map(asset => asset.sha256)).size, manifest.assetCount);
  assert.deepEqual([...new Set(manifest.assets.map(asset => asset.locale))].sort(), Object.keys(expectedGroups).sort());

  for (const [locale, expected] of Object.entries(expectedGroups)) {
    const assets = manifest.assets.filter(asset => asset.locale === locale);
    assert.ok(assets.every(asset => asset.family === expected.family), locale);
    assert.deepEqual([...new Set(assets.map(asset => asset.weight))], expected.weights, locale);
    for (const weight of expected.weights) {
      const covered = new Set(assets.filter(asset => asset.weight === weight)
        .flatMap(asset => [...rangesToSet(asset.ranges.split(", "))]));
      assert.ok(covered.size >= expected.minCodepoints, `${locale} ${weight} has broad reusable coverage: ${covered.size}`);
    }
    assert.equal(manifest.licenses.filter(license => license.locale === locale).length, 1, locale);
  }

  for (const asset of manifest.assets) {
    assert.match(asset.path, /^public\/fonts\/rounded\/[^/]+\/[^/]+\.woff2$/);
    assert.ok(asset.path.endsWith(`-${asset.sha256.slice(0, 12)}.woff2`), asset.path);
    const bytes = await readFile(join(root, asset.path));
    assert.equal(bytes.subarray(0, 4).toString(), "wOF2", asset.path);
    assert.equal(bytes.length, asset.bytes, asset.path);
    assert.equal(sha256(bytes), asset.sha256, asset.path);
    assert.equal(rangesToSet(asset.ranges.split(", ")).size, asset.codepoints, asset.path);
    if (asset.locale === "en") {
      assert.ok(asset.axes.wght[0] <= 400 && asset.axes.wght[1] >= 700, asset.path);
    } else {
      assert.deepEqual(asset.axes, {}, asset.path);
    }
  }
  for (const license of manifest.licenses) {
    const bytes = await readFile(join(root, license.path));
    assert.equal(bytes.length, license.bytes, license.path);
    assert.equal(sha256(bytes), license.sha256, license.path);
    assert.match(bytes.toString("utf8"), /SIL OPEN FONT LICENSE/i, license.path);
  }

  const fontRootFiles = await walkFiles(join(root, "public", "fonts"));
  const listed = [...manifest.assets, ...manifest.licenses].map(item => item.path).sort();
  const present = fontRootFiles.map(filename => filename.slice(root.length + 1).replaceAll("\\", "/")).sort();
  assert.deepEqual(present, listed, "every shipped font and license is accounted for with exact casing");
  assert.equal(existsSync(join(root, "public", "assets", "font", "BMJUA.otf")), false);
});

test("Regular and Bold CSS faces match manifest files and isolate regional cmap ranges", async () => {
  const css = await readFile(facesCssPath, "utf8");
  const faces = parseFontFaces(css);
  assert.equal(faces.length, manifest.assetCount);
  for (const asset of manifest.assets) {
    const url = `/${asset.path.replace(/^public\//, "")}`;
    const face = faces.find(face => face.url === url);
    assert.ok(face, asset.path);
    assert.equal(face.family, asset.family);
    assert.equal(face.weight, String(asset.weight));
    assert.equal(face.style, "normal");
    assert.equal(face.display, "swap");
    assert.match(face.declarations.src, /format\(['"]?woff2['"]?\)/i);
    if (asset.locale !== "en") assert.equal(face.declarations["unicode-range"], asset.ranges, asset.path);
  }
  const shared = new Set(manifest.assets.filter(asset => asset.locale === "en")
    .flatMap(asset => [...rangesToSet(asset.ranges.split(", "))]));
  assert.equal(shared.has(0x3002), false, "ideographic full stop is regional");
  assert.equal(shared.has(0xff0c), false, "fullwidth comma is regional");
  for (const locale of Object.keys(expectedGroups).filter(locale => locale !== "en")) {
    for (const weight of [400, 700]) {
      const points = manifest.assets.filter(asset => asset.locale === locale && asset.weight === weight)
        .flatMap(asset => [...rangesToSet(asset.ranges.split(", "))]);
      assert.equal(points.length, new Set(points).size, `${locale} ${weight}: no overlapping regional shards`);
      assert.ok(points.every(point => !shared.has(point)), `${locale} ${weight}: no duplicate shared glyphs selected`);
    }
  }
  assert.doesNotMatch(css, /https?:\/\//i);
});

test("SSR and language changes use the matching font stack, with one common Latin preload", async () => {
  const [layout, provider, fontsCss] = await Promise.all([
    readFile(layoutPath, "utf8"),
    readFile(join(root, "app", "i18n", "I18nProvider.tsx"), "utf8"),
    readFile(fontsCssPath, "utf8"),
  ]);
  assert.match(layout, /import\s+["']\.\/typography\/fonts\.css["']/);
  assert.match(layout, /import\s+["']\.\/typography\/font-faces\.css["']/);
  assert.match(layout, /<html\s+lang=\{initialLocale\}\s+data-font-locale=\{initialLocale\}/);
  assert.match(provider, /applyFontLocale\(document\.documentElement,\s*nextLocale\)/);
  assert.match(fontsCss, /--font-latin:\s*"Nunito"/);
  for (const [locale, expected] of Object.entries(expectedGroups)) {
    const marker = `:root[data-font-locale="${locale}"]`;
    const start = fontsCss.indexOf(marker);
    const end = fontsCss.indexOf("}", start);
    assert.ok(start >= 0 && end > start, locale);
    const rule = fontsCss.slice(start, end);
    assert.ok(rule.includes(`[lang="${locale}"]`), locale);
    assert.ok(rule.includes("sans-serif"), locale);
    if (locale !== "en") assert.ok(rule.includes(`var(--font-latin), "${expected.family}"`), locale);
    const rootElement = { lang: "", dataset: {} };
    applyFontLocale(rootElement, locale);
    assert.equal(rootElement.lang, locale);
    assert.equal(rootElement.dataset.fontLocale, locale);
  }

  const preloads = await collectFontPreloads();
  assert.equal(preloads.length, 1);
  const latin = manifest.assets.find(asset => asset.locale === "en" && asset.subset === "latin");
  assert.equal(preloads[0].url, `/${latin.path.replace(/^public\//, "")}`);
  assert.equal(preloads[0].type, "font/woff2");
  assert.equal(preloads[0].crossOrigin, "anonymous");
});

test("removed font formats, obsolete font references, and live external font requests stay absent", async () => {
  const textExtensions = new Set([".css", ".html", ".js", ".jsx", ".json", ".mjs", ".ts", ".tsx"]);
  const sourceRoots = ["app", "public", "scripts", "assets"];
  const sources = [];
  for (const directory of sourceRoots) {
    const base = join(root, directory);
    if (!existsSync(base)) continue;
    for (const filename of await walkFiles(base)) {
      if (!textExtensions.has(filename.slice(filename.lastIndexOf(".")))) continue;
      sources.push({ filename, text: await readFile(filename, "utf8") });
    }
  }
  const legacyReferences = sources.filter(source => /BMJUA|LINE Seed|line-seed|Noto Sans SC|noto-sans-sc/i.test(source.text)).map(source => source.filename);
  assert.deepEqual(legacyReferences, []);
  const cdnFontRequests = sources
    .filter(source => source.filename.includes(`${join(root, "app")}`) || source.filename.includes(`${join(root, "public")}`))
    .filter(source => /https?:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|hangeul\.pstatic\.net)/i.test(source.text))
    .map(source => source.filename);
  assert.deepEqual(cdnFontRequests, [], "font delivery is local rather than a runtime CDN request");
});

function collectCopy(value) {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => key === "languageNames" ? [] : collectCopy(item));
}

const samples = {
  en: "SAME STUDIO — Small apps, made with care.",
  ko: "SAME STUDIO — 무엇을 도와드릴까요? 힣 뛟 봵",
  ja: "SAME STUDIO — 毎日をもっと楽しく。東京都、すずき、髙橋",
  "zh-CN": "SAME STUDIO — 让每一天更加美好。计算机，王磊，龘",
  "zh-TW": "SAME STUDIO — 讓每一天更加美好。臺灣，林𠮷祥，龘",
};

test("the first desktop fonts cover CJK weekdays, month captions and widget instructions", () => {
  const locales = ["ja", "zh-CN", "zh-TW"];
  const latin = manifest.assets.filter(asset => asset.locale === "en");
  for (const locale of locales) {
    const clock = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", calendar: "gregory", timeZone: "UTC" });
    const month = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", calendar: "gregory", timeZone: "UTC" });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: locale.startsWith("zh") ? "narrow" : "short", timeZone: "UTC" });
    const clockLabels = Array.from({ length: 7 }, (_, day) => clock.format(new Date(Date.UTC(2028, 1, day + 1))));
    const weekdays = Array.from({ length: 7 }, (_, day) => weekday.format(new Date(Date.UTC(2028, 1, day + 1))));
    const months = Array.from({ length: 12 }, (_, index) => month.format(new Date(Date.UTC(2028, index, 1))));
    const labels = { 400: [...clockLabels, getDesktopMessages(locale).home.widgetInstructions], 700: [...weekdays, ...months] };
    for (const weight of [400, 700]) {
      const desktop = manifest.assets.filter(asset => asset.locale === locale && asset.subset === `desktop-${weight}`);
      const supported = new Set([...latin, ...desktop].flatMap(asset => [...rangesToSet(asset.ranges.split(", "))]));
      const missing = [...new Set(labels[weight].join(""))].filter(character => !/\s/u.test(character) && !supported.has(character.codePointAt(0)));
      assert.deepEqual(missing, [], `${locale} / ${weight} should not request extended fonts on the closed desktop`);
    }
  }
});

test("the inspected cmap covers the five static UI, policy and store corpora", async t => {
  const { catalogs } = loadCatalogData({ root });
  const legal = { privacy: PRIVACY_MESSAGES, "pulto-privacy": PULTO_PRIVACY_MESSAGES, terms: TERMS_MESSAGES };
  const snapshot = JSON.parse(await readFile(join(root, "app", "lib", "storeSnapshots.json"), "utf8"));
  const snapshotsByLocale = Object.fromEntries(Object.keys(expectedGroups).map(locale => [locale, []]));
  for (const app of Object.values(snapshot.listings)) {
    for (const storefronts of Object.values(app)) {
      for (const listing of Object.values(storefronts)) {
        if (!snapshotsByLocale[listing.sourceLocale]) continue;
        for (const key of ["title", "developer", "description", "shortDescription", "releaseNotes"]) {
          if (listing[key]) snapshotsByLocale[listing.sourceLocale].push(listing[key]);
        }
      }
    }
  }
  const latin = new Set(manifest.assets.filter(asset => asset.locale === "en")
    .flatMap(asset => [...rangesToSet(asset.ranges.split(", "))]));
  const summary = {};
  for (const locale of Object.keys(expectedGroups)) {
    const content = {
      ...Object.fromEntries(Object.entries(catalogs).map(([id, locales]) => [id, collectCopy(locales[locale])])),
      ...Object.fromEntries(Object.entries(legal).map(([id, copy]) => [id, collectCopy(copy[locale])])),
      "store-listings": snapshotsByLocale[locale],
      "input-sample": [samples[locale]],
    };
    summary[locale] = { testedCatalogs: Object.keys(content).length, nativeFallback: {} };
    for (const weight of [400, 700]) {
      const local = new Set([...latin, ...manifest.assets.filter(asset => asset.locale === locale && asset.weight === weight)
        .flatMap(asset => [...rangesToSet(asset.ranges.split(", "))])]);
      for (const [id, strings] of Object.entries(content)) {
        const missing = [...new Set(strings.join(""))].filter(character => (
          !/^[\p{C}\p{Z}]$/u.test(character) && !local.has(character.codePointAt(0))
        ));
        const ordinary = missing.filter(character => !isFallbackSymbol(character));
        if (id === "store-listings") {
          // Provider listing language applies to the passage. Names, languages and new symbols can be embedded by the provider.
          if (missing.length) summary[locale].nativeFallback[id] = missing.join("");
        } else {
          assert.deepEqual(ordinary, [], `${locale} ${weight} ${id} missing ordinary glyphs`);
          if (missing.length) summary[locale].nativeFallback[id] = missing.join("");
        }
      }
    }
  }
  t.diagnostic(JSON.stringify(summary));
});
