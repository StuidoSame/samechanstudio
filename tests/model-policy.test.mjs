import assert from "node:assert/strict";
import test from "node:test";

import {
  APPROVED_ROLES,
  parseModelPolicyToml,
  readModelPolicyDocuments,
  verifyModelPolicyDocuments,
} from "../scripts/verify-model-policy.mjs";

const baseline = await readModelPolicyDocuments();

function copyDocuments() {
  return { configText: baseline.configText, roleTexts: { ...baseline.roleTexts } };
}

function replaceAssignment(text, key, value) {
  const pattern = new RegExp(`(^|\\n)${key}\\s*=\\s*[^\\r\\n]*`);
  assert.match(text, pattern, `expected a ${key} assignment`);
  return text.replace(pattern, (_match, prefix) => `${prefix}${key} = ${JSON.stringify(value)}`);
}

function expectPolicyFailure(documents, messagePattern) {
  assert.throws(() => verifyModelPolicyDocuments(documents), messagePattern);
}

test("repository model policy matches the seven approved roles and defaults", () => {
  const result = verifyModelPolicyDocuments(baseline);

  assert.equal(result.roles, 7);
  assert.equal(result.coordinatorModel, "gpt-6.2-sol");
  assert.equal(result.defaultSubagentModel, "gpt-6.2-sol");
  assert.deepEqual(Object.keys(APPROVED_ROLES).sort(), Object.keys(baseline.roleTexts).sort());
});

test("strict TOML subset handles comments and multiline instructions", () => {
  const parsed = parseModelPolicyToml([
    'name = "example" # trailing comment',
    'developer_instructions = """',
    "Keep # comments inside this text.",
    '"""',
  ].join("\n"));

  assert.equal(parsed.root.name, "example");
  assert.equal(parsed.root.developer_instructions, "Keep # comments inside this text.\n");
  assert.throws(() => parseModelPolicyToml('name = "one"\nname = "two"'), /duplicate key 'name'/);
});

test("rejects unauthorized coordinator and default subagent settings", () => {
  const badCoordinator = copyDocuments();
  badCoordinator.configText = replaceAssignment(badCoordinator.configText, "model", "gpt-6.1-sol");
  expectPolicyFailure(badCoordinator, /field 'model' must be "gpt-6.2-sol"/);

  const badDefault = copyDocuments();
  badDefault.configText = replaceAssignment(badDefault.configText, "default_subagent_model", "gpt-6-luna");
  expectPolicyFailure(badDefault, /default_subagent_model' must be "gpt-6.2-sol"/);

  const missingDefault = copyDocuments();
  missingDefault.configText = missingDefault.configText.replace(/^default_subagent_reasoning_effort\s*=.*(?:\r?\n|$)/m, "");
  expectPolicyFailure(missingDefault, /missing required field 'default_subagent_reasoning_effort'/);

  const changedConcurrency = copyDocuments();
  changedConcurrency.configText = replaceAssignment(changedConcurrency.configText, "max_concurrent_threads_per_session", 3);
  expectPolicyFailure(changedConcurrency, /max_concurrent_threads_per_session' must be 2/);
});

test("rejects legacy Sol model and unsupported reasoning efforts", () => {
  const legacyModel = copyDocuments();
  legacyModel.roleTexts["sol-medium"] = replaceAssignment(legacyModel.roleTexts["sol-medium"], "model", "gpt-6.1-sol");
  expectPolicyFailure(legacyModel, /field 'model' must be "gpt-6.2-sol"/);

  for (const effort of ["low", "max", "ultra"]) {
    const invalidEffort = copyDocuments();
    invalidEffort.roleTexts["sol-high"] = replaceAssignment(invalidEffort.roleTexts["sol-high"], "model_reasoning_effort", effort);
    expectPolicyFailure(invalidEffort, /model_reasoning_effort' must be "high"/);
  }
});

test("rejects changed Luna and Terra role assignments", () => {
  const changedLuna = copyDocuments();
  changedLuna.roleTexts["luna-high"] = replaceAssignment(changedLuna.roleTexts["luna-high"], "model", "gpt-6.2-sol");
  expectPolicyFailure(changedLuna, /field 'model' must be "gpt-6-luna"/);

  const changedTerra = copyDocuments();
  changedTerra.roleTexts["terra-medium"] = replaceAssignment(changedTerra.roleTexts["terra-medium"], "model", "gpt-6-luna");
  expectPolicyFailure(changedTerra, /field 'model' must be "gpt-6.1-terra"/);
});

test("rejects missing or duplicate role entries and missing instructions", () => {
  const missingRole = copyDocuments();
  delete missingRole.roleTexts["luna-max"];
  expectPolicyFailure(missingRole, /role set must exactly match/);

  const duplicateField = copyDocuments();
  duplicateField.roleTexts["luna-medium"] += '\nname = "luna-medium"\n';
  expectPolicyFailure(duplicateField, /duplicate key 'name'/);

  const emptyInstructions = copyDocuments();
  emptyInstructions.roleTexts["luna-medium"] = emptyInstructions.roleTexts["luna-medium"].replace(
    /developer_instructions\s*=\s*"""[\s\S]*?"""/,
    'developer_instructions = "  "',
  );
  expectPolicyFailure(emptyInstructions, /developer_instructions' must be a nonempty string/);
});
