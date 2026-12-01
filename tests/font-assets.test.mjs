import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { applyFontLocale, createFontLocaleInitializationScript, resolveFontLocale } from "../app/typography/fontLocale.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(root, "assets", "typography", "font-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const fontsCssPath = join(root, "app", "typography", "fonts.css");
const notoCssPath = join(root, "app", "typography", "noto-sans-sc.css");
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

function expectedGroups() {
  return {
    en: { family: "LINE Seed Sans", weights: [400, 700], count: 2 },
    ko: { family: "LINE Seed KR", weights: [400, 700], count: 2 },
    ja: { family: "LINE Seed JP", weights: [400, 700], count: 2 },
    "zh-TW": { family: "LINE Seed TW", weights: [400, 700], count: 2 },
    "zh-CN": { family: "Noto Sans SC", weights: ["400 700"], count: 101 },
  };
}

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

function unwrapObjectInitializer(initializer) {
  let current = unwrapExpression(initializer);
  while (current && ts.isSatisfiesExpression(current)) current = unwrapExpression(current.expression);
  return current;
}

function localeMessageCharacters(localeFile, exportedName, locale) {
  const source = readFileSync(localeFile, "utf8");
  const sourceFile = ts.createSourceFile(localeFile, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const declarations = new Map(sourceFile.statements
    .filter(ts.isVariableStatement)
    .flatMap(statement => statement.declarationList.declarations)
    .filter(item => ts.isIdentifier(item.name) && item.initializer)
    .map(item => [item.name.text, item]));
  const declaration = declarations.get(exportedName);
  assert.ok(declaration?.initializer, exportedName + " locale messages are a static object");
  const record = unwrapObjectInitializer(declaration.initializer);
  assert.ok(ts.isObjectLiteralExpression(record), exportedName + " locale messages are an object literal");
  const resolveLocalExpression = expression => {
    let node = unwrapObjectInitializer(expression);
    const seen = new Set();
    while (node && ts.isIdentifier(node) && declarations.has(node.text) && !seen.has(node.text)) {
      seen.add(node.text);
      node = unwrapObjectInitializer(declarations.get(node.text).initializer);
    }
    return node;
  };
  const object = locale ? resolveLocalExpression(getObjectValue(record, locale)) : record;
  assert.ok(object && ts.isObjectLiteralExpression(object), exportedName + "." + (locale ?? "messages") + " is an object literal");
  const strings = new Set();
  const resolving = new Set();
  const visit = expression => {
    const node = unwrapExpression(expression);
    if (!node) return;
    if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      strings.add(node.text);
      return;
    }
    if (ts.isIdentifier(node)) {
      if (node.text === "languageNames" || resolving.has(node.text)) return;
      const target = declarations.get(node.text);
      if (!target?.initializer) return;
      resolving.add(node.text);
      visit(target.initializer);
      resolving.delete(node.text);
      return;
    }
    if (ts.isObjectLiteralExpression(node)) {
      for (const property of node.properties) {
        if (ts.isPropertyAssignment(property)
          && (ts.isIdentifier(property.name) || ts.isStringLiteralLike(property.name))
          && property.name.text === "languageNames") continue;
        if (ts.isPropertyAssignment(property)) visit(property.initializer);
        else if (ts.isShorthandPropertyAssignment(property)) visit(property.name);
        else if (ts.isSpreadAssignment(property)) visit(property.expression);
      }
      return;
    }
    if (ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) visit(element);
      return;
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      visit(node.left);
      visit(node.right);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      strings.add(node.head.text);
      for (const span of node.templateSpans) {
        visit(span.expression);
        strings.add(span.literal.text);
      }
    }
  };
  visit(object);
  return strings;
}

function rangesToSet(ranges) {
  const result = new Set();
  for (const range of ranges) {
    const match = range.match(/^U\+([0-9A-F]+)(?:-U\+([0-9A-F]+))?$/);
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

test("font hash manifest exactly covers the installed WOFF2 assets", async () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.sourceArchive.sha256, "8336194C1DB0B8876F7989C195C8D141BB6DDAD39F8A7BFBA7F48EE30F167803");
  assert.equal(manifest.assetCount, 109);
  assert.equal(manifest.assets.length, 109);
  assert.equal(manifest.assets.reduce((sum, asset) => sum + asset.bytes, 0), 16_808_120);
  assert.equal(new Set(manifest.assets.map(asset => asset.path)).size, 109);
  assert.equal(new Set(manifest.assets.map(asset => asset.sha256.toLowerCase())).size, 109, "all font bytes are unique");

  const groupCounts = Object.fromEntries(Object.keys(expectedGroups()).map(locale => [locale, 0]));
  for (const [locale, expected] of Object.entries(expectedGroups())) {
    const localizedAssets = manifest.assets.filter(asset => asset.locale === locale);
    groupCounts[locale] = localizedAssets.length;
    assert.equal(localizedAssets.length, expected.count, locale);
    assert.ok(localizedAssets.every(asset => asset.family === expected.family), locale);
    assert.deepEqual([...new Set(localizedAssets.map(asset => asset.weight))].sort(), [...expected.weights].sort(), locale);
  }

  const listed = [];
  for (const asset of manifest.assets) {
    assert.equal(asset.format, "woff2", asset.path);
    assert.match(asset.path, /^public\/fonts\/.*\.woff2$/);
    const file = join(root, asset.path);
    const bytes = await readFile(file);
    assert.equal(bytes.length, asset.bytes, asset.path);
    assert.equal(sha256(bytes).toLowerCase(), asset.sha256.toLowerCase(), asset.path);
    listed.push(asset.path.replaceAll("\\", "/"));
  }

  const fontRootFiles = await walkFiles(join(root, "public", "fonts"));
  const actualWoff2 = fontRootFiles
    .filter(filename => filename.toLowerCase().endsWith(".woff2"))
    .map(filename => filename.slice(root.length + 1).replaceAll("\\", "/"))
    .sort();
  assert.deepEqual(actualWoff2, listed.sort(), "disk casing and manifest paths match exactly");
  assert.ok(fontRootFiles.filter(filename => /\.(?:ttf|otf|eot|woff)$/i.test(filename)).length === 0, "only WOFF2 font formats remain");
  assert.equal(fontRootFiles.filter(filename => filename.endsWith(".txt")).length, 4, "font licenses remain available");

  assert.equal(manifest.licenses.length, 4);
  for (const license of manifest.licenses) {
    const bytes = await readFile(join(root, license.path));
    assert.equal(bytes.length, license.bytes, license.path);
    assert.equal(sha256(bytes).toLowerCase(), license.sha256.toLowerCase(), license.path);
  }
  assert.equal(existsSync(join(root, "public", "assets", "font", "BMJUA.otf")), false);
});

test("regular and bold CSS faces match manifest paths, casing, and supported weight ranges", async () => {
  const fontsCss = await readFile(fontsCssPath, "utf8");
  const notoCss = await readFile(notoCssPath, "utf8");
  const lineSeedFaces = parseFontFaces(fontsCss);
  const notoFaces = parseFontFaces(notoCss);
  const lineSeedAssets = manifest.assets.filter(asset => asset.locale !== "zh-CN");
  const notoAssets = manifest.assets.filter(asset => asset.locale === "zh-CN");

  assert.equal(lineSeedFaces.length, lineSeedAssets.length, "two LINE Seed weights for each supported locale");
  assert.equal(notoFaces.length, notoAssets.length, "one local Noto subset face per manifest shard");
  const expectedFace = asset => {
    let url = `/${asset.path.replace(/^public\//, "")}`;
    if (asset.locale === "en" && asset.weight === 700) url += `?v=${asset.sha256.slice(0, 12).toLowerCase()}`;
    return { family: asset.family, weight: String(asset.weight), url };
  };
  for (const [faces, assets] of [[lineSeedFaces, lineSeedAssets], [notoFaces, notoAssets]]) {
    const actual = faces.map(face => ({ family: face.family, weight: face.weight, url: face.url })).sort((a, b) => a.url.localeCompare(b.url));
    const expected = assets.map(expectedFace).sort((a, b) => a.url.localeCompare(b.url));
    assert.deepEqual(actual, expected);
    for (const face of faces) {
      assert.equal(face.style, "normal");
      assert.equal(face.display, "swap");
      assert.match(face.declarations.src, /format\(['"]?woff2['"]?\)/i);
      assert.ok(face.url.startsWith("/fonts/"), face.url);
    }
  }
  assert.ok(lineSeedFaces.every(face => face.weight === "400" || face.weight === "700"), "LINE Seed has only Regular and Bold faces");
  assert.ok(notoFaces.every(face => face.weight === "400 700"), "Noto's variable axis is limited to the CSS-selected 400–700 range");
  assert.doesNotMatch(`${fontsCss}\n${notoCss}`, /@import\s+url\(\s*['"]?https?:/i);
  assert.doesNotMatch(`${fontsCss}\n${notoCss}`, /https?:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com)/i);
});

test("font CSS loads directly, the locale attribute activates the matching stack, and only EN Bold is preloaded", async () => {
  const [layout, provider, fontsCss] = await Promise.all([
    readFile(layoutPath, "utf8"),
    readFile(join(root, "app", "i18n", "I18nProvider.tsx"), "utf8"),
    readFile(fontsCssPath, "utf8"),
  ]);
  assert.match(layout, /import\s+["']\.\/typography\/fonts\.css["']/);
  assert.match(layout, /import\s+["']\.\/typography\/noto-sans-sc\.css["']/);
  assert.match(provider, /applyFontLocale\(document\.documentElement,\s*nextLocale\)/);
  for (const locale of ["en", "ko", "ja", "zh-CN", "zh-TW"]) {
    assert.ok(fontsCss.includes(`:root[data-font-locale="${locale}"]`), locale);
    const rootElement = { lang: "", dataset: {} };
    applyFontLocale(rootElement, locale);
    assert.equal(rootElement.lang, locale);
    assert.equal(rootElement.dataset.fontLocale, locale);
  }
  assert.equal(resolveFontLocale(null, ["zh-Hans-CN"]), "zh-CN");
  assert.equal(resolveFontLocale(null, ["zh-Hant-TW"]), "zh-TW");
  assert.match(createFontLocaleInitializationScript("same-locale"), /dataset\.fontLocale\s*=\s*locale/);

  const preloads = await collectFontPreloads();
  assert.equal(preloads.length, 1, "there is one source-level font preload across the application");
  const englishBold = manifest.assets.find(asset => asset.locale === "en" && asset.weight === 700);
  const expectedUrl = `/fonts/line-seed/en/LINESeedSans_W_Bd.woff2?v=${englishBold.sha256.slice(0, 12).toLowerCase()}`;
  assert.equal(preloads[0].url, expectedUrl);
  assert.equal(preloads[0].type, "font/woff2");
  assert.equal(preloads[0].crossOrigin, "anonymous");
});

test("removed font formats, obsolete BMJUA references, and live external font requests stay absent", async () => {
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
  const legacyReferences = sources.filter(source => /BMJUA/i.test(source.text)).map(source => source.filename);
  assert.deepEqual(legacyReferences, []);
  const cdnFontRequests = sources
    .filter(source => source.filename.includes(`${join(root, "app")}`) || source.filename.includes(`${join(root, "public")}`))
    .filter(source => /https?:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com)/i.test(source.text))
    .map(source => source.filename);
  assert.deepEqual(cdnFontRequests, [], "font delivery is local rather than a runtime CDN request");
});

test("font cmap covers localized copy and classifies native-fallback requirements in static catalogs", async t => {
  const reportPath = join(root, "outputs", "typography-verification", "fonttools-table-audit.json");
  if (!existsSync(reportPath)) {
    t.skip("run the ignored FontTools audit to enable full translation-corpus cmap coverage");
    return;
  }
  const report = JSON.parse(await readFile(reportPath, "utf8"));
  assert.equal(report.summary.allManifestPathsAndHashesMatch, true);
  assert.equal(report.manifest.sha256, sha256(readFileSync(manifestPath)), "cmap report matches the current manifest bytes");
  assert.equal(report.summary.actualWoff2FileCount, manifest.assetCount);
  const auditAssets = report.fonts.map(asset => ({ path: asset.path, sha256: asset.sha256.toLowerCase() })).sort((a, b) => a.path.localeCompare(b.path));
  const manifestAssets = manifest.assets.map(asset => ({ path: asset.path, sha256: asset.sha256.toLowerCase() })).sort((a, b) => a.path.localeCompare(b.path));
  assert.deepEqual(auditAssets, manifestAssets, "cmap coverage cannot be read from a stale font audit");
  const localeExports = { en: "en", ko: "ko", ja: "ja", "zh-CN": "zhCN", "zh-TW": "zhTW" };
  const messageCatalogs = [
    { id: "desktop messages", file: join(root, "app", "i18n", "desktopMessages.ts"), exportedName: "desktopMessages" },
    { id: "site privacy policy", file: join(root, "app", "privacy", "privacyMessages.ts"), exportedName: "PRIVACY_MESSAGES" },
    { id: "PULTO privacy policy", file: join(root, "app", "privacy", "pultoPrivacyMessages.ts"), exportedName: "PULTO_PRIVACY_MESSAGES" },
    { id: "terms of service", file: join(root, "app", "terms", "termsMessages.ts"), exportedName: "TERMS_MESSAGES" },
    { id: "account deletion help", file: join(root, "app", "delete-account", "deleteAccountMessages.ts"), exportedName: "DELETE_ACCOUNT_MESSAGES" },
  ];
  const latin = Object.fromEntries([400, 700].map(weight => [weight, rangesToSet(report.coverage.byLocaleAndWeight.en[String(weight)].ranges)]));
  const localeCoverage = Object.fromEntries(Object.keys(localeExports).map(locale => [locale,
    Object.fromEntries([400, 700].map(weight => [weight, rangesToSet(report.coverage.byLocaleAndWeight[locale][String(weight)].ranges)])),
  ]));
  const allFontCoverage = Object.fromEntries([400, 700].map(weight => [weight,
    new Set([...latin[weight], ...Object.values(localeCoverage).flatMap(locale => [...locale[weight]])]),
  ]));
  const fontsCss = await readFile(fontsCssPath, "utf8");
  const fallbackStacks = {};
  for (const locale of Object.keys(localeExports)) {
    const marker = ':root[data-font-locale="' + locale + '"]';
    const start = fontsCss.indexOf(marker);
    const end = start < 0 ? -1 : fontsCss.indexOf("}", start);
    assert.ok(start >= 0 && end > start, locale + " has an explicit CSS font stack");
    const stack = fontsCss.slice(start, end + 1);
    assert.ok(stack.includes("sans-serif"), locale + " CSS stack ends in the native generic family");
    fallbackStacks[locale] = stack;
  }
  const results = {};
  for (const locale of Object.keys(localeExports)) {
    const catalogCharacters = {};
    const localeCatalogs = [
      {
        id: "shared UI and support messages",
        file: join(root, "app", "i18n", "locales", locale + ".ts"),
        exportedName: localeExports[locale],
        locale: null,
      },
      ...messageCatalogs,
    ];
    for (const catalog of localeCatalogs) {
      const characters = localeMessageCharacters(catalog.file, catalog.exportedName, catalog.locale === null ? null : locale);
      assert.ok(characters.size > 0, catalog.id + " has static " + locale + " copy");
      catalogCharacters[catalog.id] = characters;
    }
    const nativeFallbackText = {};
    const nativeFallbackSymbols = {};
    for (const [catalogId, characters] of Object.entries(catalogCharacters)) {
      const catalogText = [...new Set([...characters].flatMap(text => [...text]))];
      const missingText = new Set();
      const textFallback = new Set();
      const symbolFallback = new Set();
      for (const weight of [400, 700]) {
        const local = localeCoverage[locale][weight];
        const missing = catalogText.filter(character => {
          const codepoint = character.codePointAt(0);
          if (codepoint <= 0x1f || (codepoint >= 0x7f && codepoint <= 0x9f)) return false;
          if (latin[weight].has(codepoint) || local.has(codepoint)) return false;
          if (isFallbackSymbol(character)) {
            symbolFallback.add(codepoint);
            return false;
          }
          if (allFontCoverage[weight].has(codepoint)) {
            textFallback.add(codepoint);
            return false;
          }
          missingText.add(codepoint);
          return true;
        });
        assert.equal(missing.length, 0, locale + " " + catalogId + " weight " + weight + " missing ordinary glyphs: " + missing.slice(0, 12).join(" "));
      }
      if (catalogId === "shared UI and support messages") {
        assert.equal(missingText.size, 0, locale + " shared UI/support copy has no missing ordinary glyphs");
        assert.equal(textFallback.size, 0, locale + " shared UI/support copy is covered by Latin plus its selected locale font");
      }
      if (textFallback.size > 0) {
        assert.ok(fallbackStacks[locale].includes("sans-serif"), locale + " uses native fallback for unbundled active webfonts");
        const scripts = [...new Set([...textFallback].map(codepoint => {
          if ((codepoint >= 0x1100 && codepoint <= 0x11ff) || (codepoint >= 0x3130 && codepoint <= 0x318f) || (codepoint >= 0xac00 && codepoint <= 0xd7af)) return "Hangul";
          if ((codepoint >= 0x2e80 && codepoint <= 0x2eff) || (codepoint >= 0x2f00 && codepoint <= 0x2fdf) || (codepoint >= 0x3400 && codepoint <= 0x4dbf) || (codepoint >= 0x4e00 && codepoint <= 0x9fff) || (codepoint >= 0xf900 && codepoint <= 0xfaff) || (codepoint >= 0x20000 && codepoint <= 0x2fa1f)) return "Han";
          if ((codepoint >= 0x3040 && codepoint <= 0x309f) || (codepoint >= 0x30a0 && codepoint <= 0x30ff) || (codepoint >= 0x31f0 && codepoint <= 0x31ff) || (codepoint >= 0xff66 && codepoint <= 0xff9d)) return "Kana";
          return "Other";
        }))].sort();
        nativeFallbackText[catalogId] = { distinctCodepoints: textFallback.size, scripts };
      }
      if (symbolFallback.size > 0) nativeFallbackSymbols[catalogId] = symbolFallback.size;
    }
    const checked = [...new Set([...Object.values(catalogCharacters).flatMap(characters => [...characters])].flatMap(text => [...text]))];
    results[locale] = {
      distinctCharacters: checked.length,
      catalogCount: Object.keys(catalogCharacters).length,
      ordinaryTextNeedingUnverifiedNativeFallback: nativeFallbackText,
      symbolsNeedingNativeFallback: nativeFallbackSymbols,
    };
  }
  assert.equal(Object.keys(results).length, 5);
  const summary = Object.fromEntries(Object.entries(results).map(([locale, result]) => [locale, {
    distinctCharacters: result.distinctCharacters,
    catalogCount: result.catalogCount,
    ordinaryTextNeedingUnverifiedNativeFallback: result.ordinaryTextNeedingUnverifiedNativeFallback,
    symbolsNeedingNativeFallback: result.symbolsNeedingNativeFallback,
  }]));
  t.diagnostic("Static UI/support, desktop, privacy, PULTO privacy, terms, and account-deletion cmap audit. Ordinary glyphs absent from the selected webfont but present in another bundled locale font are classified as requiring unverified native fallback; symbols are listed separately: " + JSON.stringify(summary));
});
