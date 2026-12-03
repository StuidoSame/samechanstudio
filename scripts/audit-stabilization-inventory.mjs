import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, posix, resolve, sep } from "node:path";
import postcss from "postcss";
import ts from "typescript";

const metadataDirectory = resolve(process.argv[2] ?? "outputs/stabilization-baseline/initial");
const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const tracked = new Set(git("ls-files", "-z", "--cached").split("\0").filter(Boolean));
const untracked = new Set(git("ls-files", "-z", "--others", "--exclude-standard").split("\0").filter(Boolean));
const absolute = path => resolve(root, ...path.split("/"));
const outputs = resolve(root, "outputs");
if (!metadataDirectory.startsWith(outputs + sep)) throw new Error("Audit evidence must be inside outputs/");

const kinds = {
  image: /\.(png|jpe?g|gif|webp|avif|svg|ico|icns|bmp)$/i,
  audio: /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i,
  video: /\.(mp4|webm|mov|m4v|avi|mkv)$/i,
  font: /\.(woff2?|ttf|otf|ttc)$/i,
  code: /\.(?:[cm]?[jt]sx?|css|html|py|sql)$/i,
};
const files = [];
const emptyDirectories = [];
const skipped = [];

function role(path) {
  const top = path.split("/")[0];
  if (top === ".git") return "git";
  if (top === "node_modules") return "dependencies";
  if (top === "dist") return "build";
  if (top === "assets" && (tracked.has(path) || untracked.has(path))) return "project-originals";
  if (tracked.has(path)) return "tracked-project";
  if (untracked.has(path)) return "untracked-project";
  return "ignored-local";
}

function walk(path = "") {
  let children;
  try { children = readdirSync(absolute(path), { withFileTypes: true }); }
  catch (error) { skipped.push({ path, reason: error.code }); return; }
  if (path && !children.length) emptyDirectories.push({ path, role: role(path) });
  for (const child of children) {
    const name = path ? `${path}/${child.name}` : child.name;
    if (child.isSymbolicLink()) { skipped.push({ path: name, reason: "symlink" }); continue; }
    if (child.isDirectory()) { walk(name); continue; }
    if (!child.isFile()) { skipped.push({ path: name, reason: "non-regular" }); continue; }
    try {
      const bytes = lstatSync(absolute(name)).size;
      const kind = Object.entries(kinds).find(([, pattern]) => pattern.test(name))?.[0] ?? "other";
      files.push({ path: name, bytes, extension: extname(name).toLowerCase() || "(none)", kind, role: role(name), tracked: tracked.has(name), untracked: untracked.has(name) });
    } catch (error) { skipped.push({ path: name, reason: error.code }); }
  }
}

function summarize(items, key) {
  const groups = new Map();
  for (const item of items) {
    const group = key(item);
    const entry = groups.get(group) ?? { files: 0, bytes: 0 };
    entry.files++;
    entry.bytes += item.bytes;
    groups.set(group, entry);
  }
  return Object.fromEntries([...groups].sort(([a], [b]) => a.localeCompare(b)));
}

function digest(data) { return createHash("sha256").update(data).digest("hex"); }

function duplicates(items) {
  const sizes = new Map();
  for (const item of items) {
    const group = sizes.get(item.bytes) ?? [];
    group.push(item);
    sizes.set(item.bytes, group);
  }
  const duplicates = [];
  for (const matches of sizes.values()) {
    if (matches.length < 2) continue;
    const byHash = new Map();
    for (const match of matches) {
      const hash = digest(readFileSync(absolute(match.path)));
      const group = byHash.get(hash) ?? [];
      group.push(match.path);
      byHash.set(hash, group);
    }
    for (const [sha256, paths] of byHash) {
      if (paths.length > 1) duplicates.push({ sha256, bytesEach: matches[0].bytes, excessBytes: (paths.length - 1) * matches[0].bytes, paths });
    }
  }
  return duplicates.sort((a, b) => b.excessBytes - a.excessBytes);
}

function sourceGraph(sources) {
  const modules = new Set(sources.filter(item => /\.[cm]?[jt]sx?$/.test(item.path)).map(item => item.path));
  const edges = new Map();
  const rows = [];
  const dynamicUnresolved = [];
  function resolveImport(path, name) {
    if (!name.startsWith(".") && !name.startsWith("@/")) return;
    const base = name.startsWith("@/") ? name.slice(2) : posix.normalize(posix.join(dirname(path).replaceAll("\\", "/"), name));
    return [base, ...[".ts", ".tsx", ".js", ".jsx", ".mjs"].flatMap(extension => [base + extension, base + "/index" + extension])].find(candidate => modules.has(candidate));
  }
  for (const item of sources) {
    const source = readFileSync(absolute(item.path), "utf8");
    const lines = source.length ? source.replace(/\r?\n$/, "").split(/\r?\n/).length : 0;
    const row = { path: item.path, extension: item.extension, lines, bytes: item.bytes, branches: 0, depth: 0, listenerSites: 0, timeoutSites: 0, intervalSites: 0, frameSites: 0, audioConstructorSites: 0 };
    rows.push(row);
    if (!modules.has(item.path)) continue;
    const imports = new Set();
    edges.set(item.path, imports);
    const add = expression => {
      if (!expression || !ts.isStringLiteralLike(expression)) return;
      const target = resolveImport(item.path, expression.text);
      if (target) imports.add(target);
    };
    const parsed = ts.createSourceFile(item.path, source, ts.ScriptTarget.Latest, true);
    function visit(node, depth) {
      if (ts.isFunctionLike(node)) depth = 0;
      if (ts.isIfStatement(node) || ts.isSwitchStatement(node) || ts.isConditionalExpression(node) || ts.isIterationStatement(node, false)) {
        row.branches++;
        row.depth = Math.max(row.depth, ++depth);
      }
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && !node.isTypeOnly && !node.importClause?.isTypeOnly) add(node.moduleSpecifier);
      if (ts.isCallExpression(node)) {
        if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          if (!node.arguments[0] || !ts.isStringLiteralLike(node.arguments[0])) dynamicUnresolved.push(item.path);
          add(node.arguments[0]);
        }
        const callee = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : node.expression.getText(parsed);
        if (callee === "addEventListener") row.listenerSites++;
        if (callee === "setTimeout") row.timeoutSites++;
        if (callee === "setInterval") row.intervalSites++;
        if (callee === "requestAnimationFrame") row.frameSites++;
      }
      if (ts.isNewExpression(node) && /(?:AudioContext|OfflineAudioContext|^Context$|^Offline$)/.test(node.expression.getText(parsed))) row.audioConstructorSites++;
      ts.forEachChild(node, child => visit(child, depth));
    }
    visit(parsed, 0);
  }

  // Kosaraju over literal, local runtime import/export edges.
  const seen = new Set();
  const sorted = [];
  function walkEdges(path) {
    if (seen.has(path)) return;
    seen.add(path);
    for (const target of edges.get(path) ?? []) walkEdges(target);
    sorted.push(path);
  }
  for (const path of modules) walkEdges(path);
  const reverse = new Map([...modules].map(path => [path, []]));
  for (const [path, targets] of edges) for (const target of targets) reverse.get(target).push(path);
  seen.clear();
  const cycles = [];
  while (sorted.length) {
    const path = sorted.pop();
    const group = [];
    function collect(member) {
      if (seen.has(member)) return;
      seen.add(member);
      group.push(member);
      for (const parent of reverse.get(member)) collect(parent);
    }
    collect(path);
    if (group.length > 1 || edges.get(path)?.has(path)) cycles.push(group);
  }
  return { rows, cycles, dynamicUnresolved, edgeCount: [...edges.values()].reduce((sum, targets) => sum + targets.size, 0) };
}

function repeatedCss(sources) {
  const groups = new Map(), errors = [];
  for (const item of sources.filter(file => file.path.startsWith("app/") && file.extension === ".css")) {
    try {
      const parsed = postcss.parse(readFileSync(absolute(item.path), "utf8"), { from: item.path });
      parsed.walkRules(rule => {
        const context = [];
        for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
          context.unshift(parent.type === "atrule" ? `@${parent.name} ${parent.params}` : parent.selector);
        }
        for (const declaration of rule.nodes.filter(node => node.type === "decl")) {
          const key = JSON.stringify([context, rule.selector, declaration.prop, declaration.value, Boolean(declaration.important)]);
          const set = groups.get(key) ?? [];
          set.push({ path: item.path, line: declaration.source.start.line });
          groups.set(key, set);
        }
      });
    } catch (error) { errors.push({ path: item.path, message: error.reason ?? error.message }); }
  }
  return { errors, repeated: [...groups].filter(([, values]) => values.length > 1).map(([key, locations]) => ({ declaration: JSON.parse(key), locations })) };
}

walk();
files.sort((a, b) => a.path.localeCompare(b.path));
const project = files.filter(item => item.tracked || item.untracked);
const sourceRows = project.filter(item => item.kind === "code");
const build = files.filter(item => item.role === "build");
const production = item => /^(app|worker|build|db)\//.test(item.path) || !item.path.includes("/");
const packageJson = JSON.parse(readFileSync(absolute("package.json"), "utf8"));
const lock = JSON.parse(readFileSync(absolute("package-lock.json"), "utf8"));
const sourceDigest = createHash("sha256");
for (const item of project.filter(item => production(item) && item.kind === "code" || ["package.json", "package-lock.json", "tsconfig.json", "wrangler.jsonc"].includes(item.path))) {
  sourceDigest.update(`${item.path}\0${digest(readFileSync(absolute(item.path)))}\n`);
}
const big = (items, count = 15) => [...items].sort((a, b) => b.bytes - a.bytes).slice(0, count);
const report = {
  measuredAt: new Date().toISOString(),
  git: { head: git("rev-parse", "HEAD").trim(), upstream: git("rev-parse", "@{upstream}").trim(), status: git("status", "--porcelain=v1", "--untracked-files=all").trimEnd(), trackedIndexEntries: tracked.size },
  sourceFingerprint: sourceDigest.digest("hex"),
  totals: summarize(files, () => "workspace"),
  categories: summarize(files, item => item.role),
  allExtensions: summarize(files, item => item.extension),
  trackedExtensions: summarize(project.filter(item => item.tracked), item => item.extension),
  trackedKinds: summarize(project.filter(item => item.tracked), item => item.kind),
  projectKinds: summarize(project, item => item.kind),
  emptyDirectories, skipped,
  source: { ...sourceGraph(sourceRows), repeatedCss: repeatedCss(sourceRows) },
  productionSourcePaths: sourceRows.filter(production).map(item => item.path),
  build: { sizes: summarize(build, item => item.kind), extensions: summarize(build, item => item.extension), largest: big(build), largestJs: big(build.filter(item => /\.[cm]?js$/.test(item.path))), duplicates: duplicates(build.filter(item => ["image", "audio", "video", "font"].includes(item.kind))) },
  projectMediaDuplicates: duplicates(project.filter(item => ["image", "audio", "video", "font"].includes(item.kind))),
  dependencies: { direct: packageJson.dependencies, dev: packageJson.devDependencies, lockfileVersion: lock.lockfileVersion, lockPackagePaths: Object.keys(lock.packages ?? {}).length - 1 },
};
mkdirSync(metadataDirectory, { recursive: true });
writeFileSync(resolve(metadataDirectory, "files.jsonl"), files.map(item => JSON.stringify(item)).join("\n") + "\n");
writeFileSync(resolve(metadataDirectory, "inventory.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ files: files.length, categories: report.categories, trackedKinds: report.trackedKinds, sourceFiles: report.source.rows.length, cycles: report.source.cycles.length, skipped: skipped.length }));
