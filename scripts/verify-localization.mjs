import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const SUPPORTED_LOCALES = ["ko", "en", "ja", "zh-CN", "zh-TW"];

const CATALOG_SOURCES = [
  { id: "shared-ui", file: "app/i18n/locales", localeFiles: true },
  { id: "desktop", file: "app/i18n/desktopMessages.ts", exportName: "desktopMessages" },
  { id: "drum", file: "app/i18n/drumMessages.ts", getter: "getDrumMessages" },
  { id: "games", file: "app/i18n/gameMessages.ts", getter: "getGameMessages" },
  { id: "desktop-appearance", file: "app/i18n/desktopMessages.ts", exportName: "DESKTOP_APPEARANCE_MESSAGES" },
  { id: "store", file: "app/i18n/storeMessages.ts", exportName: "STORE_MESSAGES" },
  { id: "document-labels", file: "app/i18n/documentMessages.ts", exportName: "DOCUMENT_MESSAGES" },
  { id: "document-experience", file: "app/i18n/documentExperienceMessages.ts", getter: "getDocumentExperienceMessages" },
  { id: "delete-account-ui", file: "app/delete-account/deleteAccountMessages.ts", exportName: "DELETE_ACCOUNT_MESSAGES" },
  { id: "delete-account-mail", file: "app/delete-account/deleteAccountMessages.ts", exportName: "DELETE_ACCOUNT_MAIL_MESSAGES" },
  { id: "seo-content", file: "app/lib/seo.ts", exportName: "SEO_CONTENT" },
];

const REFERENCE_ENTRYPOINTS = {
  "shared-ui": ["getMessages", "useI18n"],
  desktop: ["getDesktopMessages"],
  drum: ["getDrumMessages"],
  games: ["getGameMessages"],
  "desktop-appearance": ["DESKTOP_APPEARANCE_MESSAGES"],
  store: ["getStoreMessages"],
  "document-labels": ["getDocumentMessages"],
  "document-experience": ["getDocumentExperienceMessages"],
  "delete-account-ui": ["DELETE_ACCOUNT_MESSAGES"],
  "delete-account-mail": ["DELETE_ACCOUNT_MAIL_MESSAGES"],
  "seo-content": ["SEO_CONTENT"],
};

function normalizeRelative(path) {
  return path.split(sep).join("/");
}

function runGit(args, { cwd = ROOT, encoding = "utf8" } = {}) {
  const result = spawnSync("git", args, { cwd, encoding, maxBuffer: 16 * 1024 * 1024, windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`git ${args[0]} failed (${result.status}): ${String(result.stderr).trim()}`);
  return result.stdout;
}

function parseArgs(argv) {
  const result = { ref: null, output: "outputs/i18n-audit/static.json" };
  for (let index = 0; index < argv.length; index++) {
    const value = argv[index];
    if (value === "--ref") result.ref = argv[++index];
    else if (value === "--output") result.output = argv[++index];
    else if (value === "--no-baseline") result.ref = null;
    else throw new Error(`Unknown option: ${value}`);
  }
  return result;
}

function createSourceLoader({ ref = null, root = ROOT } = {}) {
  const cache = new Map();
  const sourceCache = new Map();
  const visited = new Set();

  function assertInsideRoot(filename) {
    const path = relative(root, resolve(filename));
    if (path === ".." || path.startsWith(`..${sep}`)) throw new Error(`Blocked audit source outside repository: ${filename}`);
  }

  function sourceFor(filename) {
    const absolute = resolve(filename);
    assertInsideRoot(absolute);
    if (sourceCache.has(absolute)) return sourceCache.get(absolute);
    const rel = normalizeRelative(relative(root, absolute));
    let text;
    if (ref) {
      try { text = runGit(["show", `${ref}:${rel}`], { cwd: root }); }
      catch (error) { throw new Error(`Could not read baseline source ${rel} at ${ref}: ${error.message}`); }
    } else {
      text = requireText(absolute);
    }
    sourceCache.set(absolute, text);
    return text;
  }

  function requireText(filename) {
    // Keep filesystem access in the host and the evaluated module in a restricted VM context.
    return readFileSync(filename, "utf8");
  }

  function resolveImport(importer, request) {
    if (!request.startsWith(".")) throw new Error(`Blocked non-local import in audit catalog: ${request}`);
    const base = resolve(dirname(importer), request);
    const candidates = extname(base)
      ? [base]
      : [".ts", ".tsx", ".js", ".mjs", ".json"].map(extension => base + extension).concat([join(base, "index.ts"), join(base, "index.tsx")]);
    const candidate = candidates.find(path => existsSync(path));
    if (!candidate) throw new Error(`Cannot resolve local audit import ${request} from ${relative(root, importer)}`);
    const resolved = resolve(candidate);
    assertInsideRoot(resolved);
    return resolved;
  }

  function load(filename) {
    const absolute = resolve(filename);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const ext = extname(absolute);
    const source = sourceFor(absolute);
    visited.add(absolute);
    if (ext === ".json") {
      const moduleRecord = { exports: JSON.parse(source) };
      cache.set(absolute, moduleRecord);
      return moduleRecord.exports;
    }

    const scriptKind = ext === ".tsx" || ext === ".jsx" ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const sourceFile = ts.createSourceFile(absolute, source, ts.ScriptTarget.Latest, true, scriptKind);
    if (sourceFile.parseDiagnostics.length) {
      const first = sourceFile.parseDiagnostics[0];
      throw new Error(`Cannot parse audit catalog ${relative(root, absolute)}: ${ts.flattenDiagnosticMessageText(first.messageText, " ")}`);
    }
    const compiled = ts.transpileModule(source, {
      fileName: absolute,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove },
      reportDiagnostics: true,
    });
    const errors = (compiled.diagnostics ?? []).filter(item => item.category === ts.DiagnosticCategory.Error);
    if (errors.length) throw new Error(`Cannot transpile ${relative(root, absolute)}: ${ts.flattenDiagnosticMessageText(errors[0].messageText, " ")}`);

    const moduleRecord = { exports: {} };
    cache.set(absolute, moduleRecord);
    const safeRequire = function (request) { return load(resolveImport(absolute, request)); };
    Object.setPrototypeOf(safeRequire, null);
    Object.setPrototypeOf(safeRequire.prototype, null);
    const context = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
    const sandboxModule = vm.runInContext("({ exports: {} })", context);
    context.module = sandboxModule;
    context.exports = sandboxModule.exports;
    context.require = safeRequire;
    context.URL = vm.runInContext("class URL { constructor(value) { this.href = String(value); } }", context);
    try {
      vm.runInContext(compiled.outputText, context, { filename: absolute, timeout: 2500, displayErrors: true });
    } catch (error) {
      cache.delete(absolute);
      throw new Error(`Could not evaluate static audit catalog ${relative(root, absolute)}: ${error.message}`);
    }
    moduleRecord.exports = sandboxModule.exports;
    return moduleRecord.exports;
  }

  return { load, sourceFor, visited, sourceFiles: () => [...visited].map(filename => normalizeRelative(relative(root, filename))) };
}

function cloneData(value, label) {
  try { return JSON.parse(JSON.stringify(value)); }
  catch (error) { throw new Error(`${label} is not JSON-safe catalog data: ${error.message}`); }
}

export function loadCatalogData({ ref = null, root = ROOT, optionalMissingExports = false } = {}) {
  const loader = createSourceLoader({ ref, root });
  const catalogs = {};
  const sourceFiles = new Set();
  const unavailableCatalogs = [];
  const existsAtRef = filename => {
    if (!ref) return true;
    const repositoryPath = normalizeRelative(relative(root, filename));
    try { runGit(["cat-file", "-e", `${ref}:${repositoryPath}`], { cwd: root }); return true; }
    catch { return false; }
  };
  for (const definition of CATALOG_SOURCES) {
    const filename = resolve(root, definition.file);
    if (ref && optionalMissingExports && !existsAtRef(filename) && !definition.localeFiles) {
      unavailableCatalogs.push({ catalog: definition.id, reason: "source-file-not-present-at-baseline" });
      continue;
    }
    if (definition.localeFiles) {
      const localized = {};
      for (const locale of SUPPORTED_LOCALES) {
        const exportName = locale === "zh-CN" ? "zhCN" : locale === "zh-TW" ? "zhTW" : locale;
        const localeFile = resolve(root, definition.file, `${locale}.ts`);
        if (ref && optionalMissingExports && !existsAtRef(localeFile)) {
          unavailableCatalogs.push({ catalog: definition.id, locale, reason: "source-file-not-present-at-baseline" });
          continue;
        }
        const localeModule = loader.load(localeFile);
        sourceFiles.add(normalizeRelative(relative(root, localeFile)));
        localized[locale] = cloneData(localeModule[exportName], `${definition.id}.${locale}`);
      }
      catalogs[definition.id] = localized;
    } else {
      const moduleRecord = loader.load(filename);
      sourceFiles.add(definition.file);
      if (definition.getter) {
        if (typeof moduleRecord[definition.getter] !== "function" && optionalMissingExports) {
          unavailableCatalogs.push({ catalog: definition.id, reason: "export-not-present-at-baseline" });
          continue;
        }
        catalogs[definition.id] = Object.fromEntries(SUPPORTED_LOCALES.map(locale => [
          locale,
          cloneData(moduleRecord[definition.getter](locale), `${definition.id}.${locale}`),
        ]));
      } else {
        const raw = moduleRecord[definition.exportName];
        if (raw === undefined && optionalMissingExports) {
          unavailableCatalogs.push({ catalog: definition.id, reason: "export-not-present-at-baseline" });
          continue;
        }
        if (!raw || typeof raw !== "object") throw new Error(`${definition.id} export ${definition.exportName} did not resolve to a static catalog object; found ${Object.keys(moduleRecord).join(", ")}`);
        catalogs[definition.id] = cloneData(raw, definition.id);
      }
    }
  }
  for (const path of loader.sourceFiles()) sourceFiles.add(path);

  const registry = loader.load(resolve(root, "app/i18n/types.ts")).SUPPORTED_LOCALES;
  return { catalogs, sourceFiles: [...sourceFiles].sort(), localeRegistry: cloneData(registry, "SUPPORTED_LOCALES"), unavailableCatalogs };
}

function valueKind(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function appendSchema(path, kind, schema) {
  schema.set(path || "$", kind);
}

export function inspectCatalog(value) {
  const schema = new Map();
  const leaves = [];
  const arrays = [];
  const visit = (current, actualPath, schemaPath) => {
    const kind = valueKind(current);
    appendSchema(schemaPath, kind, schema);
    if (kind === "string" || kind === "number" || kind === "boolean" || kind === "null") {
      leaves.push({ path: actualPath || "$", schemaPath: schemaPath || "$", value: current, kind });
    } else if (kind === "array") {
      arrays.push({ path: actualPath || "$", schemaPath: schemaPath || "$", length: current.length });
      if (current.length === 0) schema.set(`${schemaPath || "$"}[*]`, "array-item");
      current.forEach((item, index) => visit(item, `${actualPath}[${index}]`, `${schemaPath}[*]`));
    } else if (kind === "object") {
      for (const [key, child] of Object.entries(current)) {
        const nextActual = actualPath ? `${actualPath}.${key}` : key;
        const nextSchema = schemaPath ? `${schemaPath}.${key}` : key;
        visit(child, nextActual, nextSchema);
      }
    }
  };
  visit(value, "", "");
  return { schema, leaves, arrays };
}

function tokens(value) {
  return [...new Set([...value.matchAll(/\{([^{}]+)\}/g)].map(match => match[1]))].sort();
}

function sorted(values) {
  return [...values].sort((left, right) => left.localeCompare(right));
}

function compareCatalog(localized, catalogId) {
  const locales = Object.keys(localized);
  const reference = localized.ko;
  if (!reference) throw new Error(`${catalogId} has no Korean reference catalog`);
  const referenceShape = inspectCatalog(reference);
  const referenceSchema = new Map(referenceShape.schema);
  const results = {};
  const issues = [];
  for (const locale of locales) {
    const actual = inspectCatalog(localized[locale]);
    const missingPaths = [];
    const extraPaths = [];
    const typeMismatches = [];
    const blankPaths = actual.leaves.filter(item => item.kind === "string" && !item.value.trim()).map(item => item.path);
    for (const [path, kind] of referenceSchema) {
      if (!actual.schema.has(path)) missingPaths.push(path);
      else if (actual.schema.get(path) !== kind) typeMismatches.push({ path, expected: kind, actual: actual.schema.get(path) });
    }
    for (const path of actual.schema.keys()) if (!referenceSchema.has(path)) extraPaths.push(path);
    const referenceValues = new Map(referenceShape.leaves.filter(item => item.kind === "string").map(item => [item.path, item.value]));
    const actualValues = new Map(actual.leaves.filter(item => item.kind === "string").map(item => [item.path, item.value]));
    const placeholderMismatches = [];
    for (const [path, value] of actualValues) {
      if (locale === "ko" || !referenceValues.has(path)) continue;
      const expected = tokens(referenceValues.get(path));
      const found = tokens(value);
      if (JSON.stringify(expected) !== JSON.stringify(found)) placeholderMismatches.push({ path, expected, actual: found });
    }
    if (locale !== "ko") {
      for (const path of missingPaths) issues.push({ catalog: catalogId, locale, kind: "missing", path });
      for (const mismatch of typeMismatches) issues.push({ catalog: catalogId, locale, kind: "type", ...mismatch });
      for (const mismatch of placeholderMismatches) issues.push({ catalog: catalogId, locale, kind: "placeholder", ...mismatch });
    }
    for (const path of blankPaths) issues.push({ catalog: catalogId, locale, kind: "blank", path });
    results[locale] = {
      uiKeyPaths: [...actual.schema].filter(([path, kind]) => path !== "$" && kind !== "object" && kind !== "array" && kind !== "array-item").length,
      rawLeafCount: actual.leaves.length,
      stringLeafCount: actual.leaves.filter(item => item.kind === "string").length,
      missingPaths: sorted(missingPaths),
      extraPaths: sorted(extraPaths),
      blankPaths: sorted(blankPaths),
      typeMismatches,
      placeholderMismatches,
      arrayLengths: actual.arrays.map(({ schemaPath, length }) => ({ path: schemaPath, length })),
    };
  }
  return { locales: results, issues };
}

export function duplicateObjectKeys(source, filename = "fixture.ts") {
  const kind = /\.[jt]sx?$/.test(filename) ? (filename.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : ts.ScriptKind.Unknown;
  const ast = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, kind);
  const duplicates = [];
  const propertyName = node => {
    if (!node) return null;
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return node.text;
    if (ts.isComputedPropertyName(node)) {
      const expression = node.expression;
      if (ts.isStringLiteralLike(expression) || ts.isNumericLiteral(expression)) return expression.text;
    }
    return null;
  };
  const visit = node => {
    if (ts.isObjectLiteralExpression(node)) {
      const seen = new Map();
      const objectPath = node.parent && ts.isPropertyAssignment(node.parent) ? propertyName(node.parent.name) : "$";
      for (const property of node.properties) {
        const key = propertyName(property.name);
        if (key === null) continue;
        if (seen.has(key)) {
          const { line, character } = ast.getLineAndCharacterOfPosition(property.getStart(ast));
          duplicates.push({ file: normalizeRelative(filename), objectPath, key, line: line + 1, column: character + 1 });
        } else seen.set(key, true);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return duplicates;
}

function collectDuplicateKeys(root, sourceFiles, ref = null) {
  const loader = createSourceLoader({ root, ref });
  const duplicates = [];
  for (const filename of sourceFiles) {
    const absolute = resolve(root, filename);
    if (!/\.[jt]sx?$/.test(absolute)) continue;
    duplicates.push(...duplicateObjectKeys(loader.sourceFor(absolute), filename));
  }
  return duplicates;
}

function sourceLine(source, position) {
  return source.slice(0, position).split("\n").length;
}

const STRUCTURAL_ATTRIBUTES = new Set(["className", "id", "key", "ref", "role", "type", "name", "href", "src", "rel", "target", "method", "accept", "lang", "style", "value", "aria-hidden", "aria-expanded", "aria-controls", "aria-live", "aria-haspopup", "aria-describedby", "aria-labelledby", "aria-atomic", "aria-current", "aria-pressed", "aria-selected", "aria-checked", "aria-busy", "aria-modal", "aria-disabled"]);

function isReviewableAttribute(name) {
  return !STRUCTURAL_ATTRIBUTES.has(name) && !name.startsWith("data-");
}

function classifyCandidate(text, filename, attribute = "") {
  // A brand embedded in a sentence does not exempt the surrounding UI copy.
  if (/^(?:SAME\s*STUDIO(?: (?:GitHub|X|Instagram))?|(?:contact@)?samestudio\.kr)$/i.test(text)) return "reviewed-brand";
  if (/legacy|archive|deprecated/i.test(filename)) return "legacy";
  if (!attribute || /^(?:aria-[a-z-]+|alt|title|placeholder|label|caption|summary|description)$/.test(attribute)) return "live-candidate";
  return "internal";
}

export function candidatesFromTsx(source, filename) {
  const ast = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const candidates = [];
  const add = (text, kind, node, attribute = "") => {
    const normalized = text.replace(/\s+/g, " ").trim();
    if (!normalized || !/\p{L}/u.test(normalized)) return;
    const position = node.getStart(ast);
    candidates.push({ file: normalizeRelative(filename), line: sourceLine(source, position), kind, attribute: attribute || undefined, classification: classifyCandidate(normalized, filename, attribute), text: normalized.slice(0, 160) });
  };
  const visit = node => {
    if (ts.isJsxText(node)) add(node.text, "jsx-text", node);
    if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteralLike(node.initializer)) {
      const name = node.name.getText(ast);
      if (isReviewableAttribute(name)) add(node.initializer.text, "jsx-attribute", node.initializer, name);
    } else if (ts.isJsxAttribute(node) && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression && ts.isStringLiteralLike(node.initializer.expression)) {
      const name = node.name.getText(ast);
      if (isReviewableAttribute(name)) add(node.initializer.expression.text, "jsx-attribute", node.initializer.expression, name);
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return candidates;
}

export function candidatesFromCss(source, filename) {
  const candidates = [];
  for (const match of source.matchAll(/\bcontent\s*:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')\s*(?:\/\*.*?\*\/\s*)?;/gs)) {
    const raw = (match[1] ?? match[2] ?? "").replace(/\\(["'\\])/g, "$1");
    if (!raw.trim()) continue;
    candidates.push({ file: normalizeRelative(filename), line: sourceLine(source, match.index), kind: "css-content", classification: classifyCandidate(raw, filename), text: raw.slice(0, 160) });
  }
  return candidates;
}

async function walk(directory) {
  const { readdir } = await import("node:fs/promises");
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(filename));
    else if (entry.isFile()) files.push(filename);
  }
  return files;
}

async function scanCandidates(root) {
  const candidates = [];
  const files = await walk(join(root, "app"));
  for (const filename of files) {
    if (/\.(?:tsx|jsx)$/.test(filename)) candidates.push(...candidatesFromTsx(await readFile(filename, "utf8"), relative(root, filename)));
    if (filename.endsWith(".css")) candidates.push(...candidatesFromCss(await readFile(filename, "utf8"), relative(root, filename)));
  }
  const counts = Object.fromEntries(["live-candidate", "reviewed-brand", "internal", "legacy"].map(category => [category, candidates.filter(item => item.classification === category).length]));
  return { total: candidates.length, counts, candidates: candidates.slice(0, 800), truncated: candidates.length > 800 };
}

async function sourceReferenceCounts(root) {
  const counts = Object.fromEntries(Object.entries(REFERENCE_ENTRYPOINTS).map(([id, names]) => [id, Object.fromEntries(names.map(name => [name, 0]))]));
  const callSites = Object.fromEntries(Object.keys(REFERENCE_ENTRYPOINTS).map(id => [id, []]));
  const files = (await walk(join(root, "app"))).filter(file => /\.(?:ts|tsx|js|jsx)$/.test(file));
  for (const filename of files) {
    const source = await readFile(filename, "utf8");
    const ast = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, filename.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = node => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        for (const [id, names] of Object.entries(REFERENCE_ENTRYPOINTS)) {
          if (!names.includes(node.expression.text)) continue;
          counts[id][node.expression.text]++;
          const { line } = ast.getLineAndCharacterOfPosition(node.getStart(ast));
          callSites[id].push({ file: normalizeRelative(relative(root, filename)), line: line + 1, symbol: node.expression.text });
        }
      }
      if (ts.isElementAccessExpression(node) && ts.isIdentifier(node.expression)) {
        const name = node.expression.text;
        for (const [id, names] of Object.entries(REFERENCE_ENTRYPOINTS)) {
          if (!names.includes(name)) continue;
          counts[id][name]++;
          const { line } = ast.getLineAndCharacterOfPosition(node.getStart(ast));
          callSites[id].push({ file: normalizeRelative(relative(root, filename)), line: line + 1, symbol: name });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(ast);
  }
  return Object.fromEntries(Object.keys(REFERENCE_ENTRYPOINTS).map(id => [id, {
    entryPointUses: counts[id],
    sourceLocations: callSites[id],
    dynamicLocaleLookup: "UNKNOWN",
    unusedConclusion: "UNKNOWN",
  }]));
}

function pathValueMap(localizedValue) {
  return new Map(inspectCatalog(localizedValue).leaves.filter(item => item.kind === "string").map(item => [item.path, item.value]));
}

function changedPaths(before, after) {
  const oldValues = pathValueMap(before);
  const newValues = pathValueMap(after);
  const added = [];
  const removed = [];
  const changed = [];
  for (const path of new Set([...oldValues.keys(), ...newValues.keys()])) {
    if (!oldValues.has(path)) added.push(path);
    else if (!newValues.has(path)) removed.push(path);
    else if (oldValues.get(path) !== newValues.get(path)) changed.push(path);
  }
  return { added: sorted(added), removed: sorted(removed), changed: sorted(changed) };
}

function issueKey(issue) {
  return `${issue.catalog}|${issue.locale}|${issue.kind}|${issue.path ?? ""}|${issue.expected ?? ""}|${issue.actual ?? ""}`;
}

function newIssues(current, baseline) {
  const known = new Set(baseline.map(issueKey));
  return current.filter(issue => !known.has(issueKey(issue)));
}

export function auditCatalogs(currentData, baselineData = null) {
  const current = currentData.catalogs ?? currentData;
  const baseline = baselineData?.catalogs ?? baselineData;
  const localeRegistry = currentData.localeRegistry;
  const localeRegistryMatches = !localeRegistry || JSON.stringify(localeRegistry) === JSON.stringify(SUPPORTED_LOCALES);
  const catalogReports = {};
  const issues = [];
  const pathChanges = {};
  const localeRegistries = {};
  for (const [catalogId, localized] of Object.entries(current)) {
    const localeKeys = Object.keys(localized);
    localeRegistries[catalogId] = { expected: SUPPORTED_LOCALES, actual: localeKeys, matches: JSON.stringify(sorted(localeKeys)) === JSON.stringify(sorted(SUPPORTED_LOCALES)) };
    const comparison = compareCatalog(localized, catalogId);
    catalogReports[catalogId] = comparison.locales;
    issues.push(...comparison.issues);
    if (baseline?.[catalogId]) {
      pathChanges[catalogId] = {};
      for (const locale of Object.keys(localized)) {
        if (baseline[catalogId][locale]) pathChanges[catalogId][locale] = changedPaths(baseline[catalogId][locale], localized[locale]);
      }
    }
  }
  const baselineIssues = [];
  if (baseline) {
    for (const [catalogId, localized] of Object.entries(baseline)) baselineIssues.push(...compareCatalog(localized, catalogId).issues);
  }
  const regressions = newIssues(issues, baselineIssues);
  const catalogRegistriesMatch = Object.values(localeRegistries).every(item => item.matches);
  return {
    localeRegistry: { expected: SUPPORTED_LOCALES, actual: localeRegistry ?? null, matches: localeRegistryMatches },
    catalogLocaleRegistries: localeRegistries,
    catalogs: catalogReports,
    pathChanges,
    rawIssueCount: issues.length,
    currentIssues: issues,
    baselineIssueCount: baselineIssues.length,
    regressions,
    status: localeRegistryMatches && catalogRegistriesMatch && issues.length === 0 ? "PASS" : "FAIL",
  };
}

function summarizedCatalogs(catalogs) {
  const summary = {};
  for (const [catalogId, localized] of Object.entries(catalogs)) {
    summary[catalogId] = Object.fromEntries(Object.entries(localized).map(([locale, data]) => {
      const inspected = inspectCatalog(data);
      return [locale, {
        uiKeyPaths: [...inspected.schema].filter(([path, kind]) => path !== "$" && kind !== "object" && kind !== "array" && kind !== "array-item").length,
        rawLeafCount: inspected.leaves.length,
        stringLeafCount: inspected.leaves.filter(item => item.kind === "string").length,
      }];
    }));
  }
  return summary;
}

export async function buildReport({ ref = null, root = ROOT } = {}) {
  const currentData = loadCatalogData({ root });
  const baselineData = ref ? loadCatalogData({ root, ref, optionalMissingExports: true }) : null;
  const audited = auditCatalogs(currentData, baselineData);
  const currentDuplicates = collectDuplicateKeys(root, currentData.sourceFiles);
  const baselineDuplicates = ref ? collectDuplicateKeys(root, currentData.sourceFiles.filter(filename => {
    try { runGit(["cat-file", "-e", `${ref}:${filename}`], { cwd: root }); return true; }
    catch { return false; }
  }), ref) : [];
  const currentDuplicateKeys = new Set(baselineDuplicates.map(item => `${item.file}|${item.objectPath}|${item.key}`));
  const duplicateRegressions = currentDuplicates.filter(item => !currentDuplicateKeys.has(`${item.file}|${item.objectPath}|${item.key}`));
  const references = await sourceReferenceCounts(root);
  const hardcodedCandidates = await scanCandidates(root);
  const sourceRevision = (() => { try { return runGit(["rev-parse", "HEAD"], { cwd: root }).trim(); } catch { return "UNKNOWN"; } })();
  const allLocalesValid = JSON.stringify(currentData.localeRegistry) === JSON.stringify(SUPPORTED_LOCALES);
  const status = audited.status === "PASS" && currentDuplicates.length === 0 ? "PASS" : "FAIL";
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    status,
    sourceRevision,
    baseline: ref ?? "NONE",
    baselineUnavailableCatalogs: baselineData?.unavailableCatalogs ?? [],
    summary: {
      localeCount: SUPPORTED_LOCALES.length,
      locales: SUPPORTED_LOCALES,
      catalogCount: Object.keys(currentData.catalogs).length,
      registryMatches: allLocalesValid,
      rawIssueCount: audited.rawIssueCount,
      baselineIssueCount: audited.baselineIssueCount,
      regressionCount: audited.regressions.length,
      duplicateKeyCount: currentDuplicates.length,
      duplicateRegressionCount: duplicateRegressions.length,
      rawCounts: summarizedCatalogs(currentData.catalogs),
    },
    pathRules: {
      arrays: "array indexes collapse to one [*] schema path; differing array lengths are not missing keys; raw leaves still count every item",
      uiKeyPaths: "count scalar schema paths, including one path for array item values; omit object and array container nodes",
      rawLeaves: "count scalar values in the unmerged source catalogs",
    },
    localeRegistry: audited.localeRegistry,
    catalogLocaleRegistries: audited.catalogLocaleRegistries,
    catalogs: audited.catalogs,
    changedPaths: audited.pathChanges,
    issues: audited.currentIssues,
    duplicates: { existing: currentDuplicates, regressions: duplicateRegressions },
    references,
    hardcodedCandidates,
    positiveChecks: {
      localeRegistry: allLocalesValid ? "PASS" : "FAIL",
      existingChecks: [
        { name: "brand names and store source provenance", status: "NOT_RUN_BY_TEST_I18N", testFiles: ["tests/app-data.test.mjs", "tests/store-data.test.mjs"], command: "npm run test:unit" },
        { name: "font asset locale references", status: "NOT_RUN_BY_TEST_I18N", testFiles: ["tests/font-assets.test.mjs"], command: "npm run test:unit" },
      ],
    },
  };
}

async function main() {
  const { ref, output } = parseArgs(process.argv.slice(2));
  const report = await buildReport({ ref });
  const outputPath = resolve(ROOT, output);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  process.stdout.write(`${JSON.stringify({ status: report.status, output: normalizeRelative(relative(ROOT, outputPath)), summary: report.summary }, null, 2)}\n`);
  if (report.status !== "PASS") process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
