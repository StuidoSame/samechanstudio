import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export const APPROVED_ROLES = Object.freeze({
  "luna-medium": { model: "gpt-6-luna", effort: "medium" },
  "luna-high": { model: "gpt-6-luna", effort: "high" },
  "luna-max": { model: "gpt-6-luna", effort: "max" },
  "terra-medium": { model: "gpt-6.1-terra", effort: "medium" },
  "sol-medium": { model: "gpt-6.2-sol", effort: "medium" },
  "sol-high": { model: "gpt-6.2-sol", effort: "high" },
  "sol-extra-high": { model: "gpt-6.2-sol", effort: "xhigh" },
});

const AGENT_DEFAULT_FIELDS = new Set([
  "enabled",
  "max_concurrent_threads_per_session",
  "default_subagent_model",
  "default_subagent_reasoning_effort",
]);
const ROLE_FIELDS = new Set([
  "name",
  "description",
  "model",
  "model_reasoning_effort",
  "developer_instructions",
]);

function fail(source, message, line) {
  throw new Error(`${source}${line === undefined ? "" : `:${line}`}: ${message}`);
}

function stripComment(line) {
  let quoted = false;
  let escaped = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') quoted = false;
    } else if (character === '"') quoted = true;
    else if (character === "#") return line.slice(0, index);
  }
  return line;
}

function trailingCommentIsEmpty(value) {
  return stripComment(value).trim() === "";
}

function decodeValue(value, lines, lineIndex, source) {
  const input = value.trimStart();
  if (input.startsWith('"""')) {
    const parts = [];
    let segment = input.slice(3);
    let currentLineIndex = lineIndex;
    while (true) {
      const closing = segment.indexOf('"""');
      if (closing >= 0) {
        parts.push(segment.slice(0, closing));
        if (!trailingCommentIsEmpty(segment.slice(closing + 3))) {
          fail(source, "unexpected text after multiline string", currentLineIndex + 1);
        }
        return { value: parts.join("\n"), nextLineIndex: currentLineIndex };
      }
      if (/\\+$/.test(segment)) fail(source, "escaped multiline delimiters are outside this validator's TOML subset", currentLineIndex + 1);
      if (segment !== "") parts.push(segment);
      currentLineIndex += 1;
      if (currentLineIndex >= lines.length) fail(source, "unterminated multiline string", lineIndex + 1);
      segment = lines[currentLineIndex];
    }
  }

  const uncommented = stripComment(input).trim();
  if (/^(?:true|false)$/.test(uncommented)) return { value: uncommented === "true" };
  if (/^-?(?:0|[1-9]\d*)$/.test(uncommented)) return { value: Number(uncommented) };
  if (/^"(?:[^"\\]|\\.)*"$/.test(uncommented)) {
    try {
      return { value: JSON.parse(uncommented) };
    } catch {
      fail(source, "invalid escaped basic string", lineIndex + 1);
    }
  }
  fail(source, "unsupported TOML value (expected a string, multiline string, boolean, or integer)", lineIndex + 1);
}

/** Parse the deliberately small, strict TOML subset used by these Codex files. */
export function parseModelPolicyToml(contents, source = "TOML input") {
  if (typeof contents !== "string") fail(source, "expected text");
  const lines = contents.replace(/^\uFEFF/, "").split(/\r?\n/);
  const document = { root: Object.create(null), tables: Object.create(null) };
  const definedTables = new Set();
  let tableName = null;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const lineNumber = lineIndex + 1;
    const line = stripComment(lines[lineIndex]).trim();
    if (line === "") continue;
    if (line.startsWith("[[")) fail(source, "array tables are outside this validator's TOML subset", lineNumber);
    if (line.startsWith("[")) {
      const match = line.match(/^\[([A-Za-z0-9_-]+)\]$/);
      if (!match) fail(source, "unsupported table header", lineNumber);
      tableName = match[1];
      if (definedTables.has(tableName)) fail(source, `duplicate table [${tableName}]`, lineNumber);
      definedTables.add(tableName);
      document.tables[tableName] = Object.create(null);
      continue;
    }

    const assignment = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.*)$/);
    if (!assignment) fail(source, "unsupported key or assignment syntax", lineNumber);
    const target = tableName === null ? document.root : document.tables[tableName];
    const [, key, rawValue] = assignment;
    if (Object.hasOwn(target, key)) fail(source, `duplicate key '${key}'`, lineNumber);
    const decoded = decodeValue(rawValue, lines, lineIndex, source);
    target[key] = decoded.value;
    if (decoded.nextLineIndex !== undefined) lineIndex = decoded.nextLineIndex;
  }

  return document;
}

function assertExactFields(value, allowed, source) {
  for (const key of allowed) {
    if (!Object.hasOwn(value, key)) fail(source, `missing required field '${key}'`);
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) fail(source, `unexpected field '${key}'`);
  }
}

function assertField(value, key, expected, source) {
  if (value[key] !== expected) {
    fail(source, `field '${key}' must be ${JSON.stringify(expected)}; found ${JSON.stringify(value[key])}`);
  }
}

export function verifyModelPolicyDocuments({ configText, roleTexts }) {
  const configDocument = parseModelPolicyToml(configText, ".codex/config.toml");
  if (Object.keys(configDocument.tables).length !== 1 || !Object.hasOwn(configDocument.tables, "agents")) {
    fail(".codex/config.toml", "expected exactly one [agents] table");
  }
  assertExactFields(configDocument.root, new Set(["model", "model_reasoning_effort"]), ".codex/config.toml root");
  assertField(configDocument.root, "model", "gpt-6.2-sol", ".codex/config.toml root");
  assertField(configDocument.root, "model_reasoning_effort", "medium", ".codex/config.toml root");

  const agents = configDocument.tables.agents;
  assertExactFields(agents, AGENT_DEFAULT_FIELDS, ".codex/config.toml [agents]");
  assertField(agents, "enabled", true, ".codex/config.toml [agents]");
  assertField(agents, "max_concurrent_threads_per_session", 2, ".codex/config.toml [agents]");
  assertField(agents, "default_subagent_model", "gpt-6.2-sol", ".codex/config.toml [agents]");
  assertField(agents, "default_subagent_reasoning_effort", "medium", ".codex/config.toml [agents]");

  if (!roleTexts || typeof roleTexts !== "object") fail(".codex/agents", "expected role documents");
  const receivedNames = Object.keys(roleTexts).sort();
  const expectedNames = Object.keys(APPROVED_ROLES).sort();
  if (JSON.stringify(receivedNames) !== JSON.stringify(expectedNames)) {
    fail(".codex/agents", `role set must exactly match ${expectedNames.join(", ")}; found ${receivedNames.join(", ") || "none"}`);
  }

  for (const [roleName, expected] of Object.entries(APPROVED_ROLES)) {
    const source = `.codex/agents/${roleName}.toml`;
    const parsed = parseModelPolicyToml(roleTexts[roleName], source);
    if (Object.keys(parsed.tables).length !== 0) fail(source, "agent role files cannot declare tables");
    assertExactFields(parsed.root, ROLE_FIELDS, source);
    assertField(parsed.root, "name", roleName, source);
    for (const key of ["description", "developer_instructions"]) {
      if (typeof parsed.root[key] !== "string" || parsed.root[key].trim() === "") {
        fail(source, `field '${key}' must be a nonempty string`);
      }
    }
    assertField(parsed.root, "model", expected.model, source);
    assertField(parsed.root, "model_reasoning_effort", expected.effort, source);
  }

  return { roles: expectedNames.length, coordinatorModel: configDocument.root.model, defaultSubagentModel: agents.default_subagent_model };
}

export async function readModelPolicyDocuments(root = ROOT) {
  const configText = await readFile(resolve(root, ".codex/config.toml"), "utf8");
  const roleDirectory = resolve(root, ".codex/agents");
  const roleEntries = await readdir(roleDirectory, { withFileTypes: true });
  const roleFiles = roleEntries.filter(entry => entry.isFile() && entry.name.endsWith(".toml"));
  const roleTexts = Object.create(null);
  for (const entry of roleFiles) {
    const roleName = entry.name.slice(0, -".toml".length);
    roleTexts[roleName] = await readFile(resolve(roleDirectory, entry.name), "utf8");
  }
  return { configText, roleTexts };
}

export async function verifyModelPolicy(root = ROOT) {
  return verifyModelPolicyDocuments(await readModelPolicyDocuments(root));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await verifyModelPolicy();
    console.log(`PASS static model policy: ${result.roles} approved roles; coordinator=${result.coordinatorModel}; default subagent=${result.defaultSubagentModel}`);
    console.log("This verifies repository TOML only; it does not prove a model call, account access, or the active session.");
  } catch (error) {
    console.error(`FAIL static model policy: ${error.message}`);
    process.exitCode = 1;
  }
}
