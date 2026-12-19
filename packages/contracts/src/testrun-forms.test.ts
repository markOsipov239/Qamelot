import assert from "node:assert/strict";
import test from "node:test";

import {
  blockedTestsFieldValue,
  emptyTestrunForm,
  formatTestrunMultiSelect,
  moveTestrunFormParam,
  parseTestrunMultiSelect,
  sortTestrunFormPresets,
  startFieldsFromForm,
  startPayloadFromFields,
  testrunFormHasEmptyParamName,
  testrunFormWriteSchema,
  type TestrunFormParam,
  type TestrunFormPreset,
} from "./testrun-forms.js";

const textParam: TestrunFormParam = {
  name: "SUITE",
  type: "text",
  role: "other",
  defaultValue: "smoke",
  options: [],
  description: "",
  readOnly: false,
  muted: false,
};

test("a missing form starts on the default branch with no params", () => {
  assert.deepEqual(emptyTestrunForm(), { defaultBranch: "dev", params: [], saved: false });
});

test("muted params stay off the start form and out of the start payload", () => {
  const muted: TestrunFormParam = { ...textParam, name: "HIDDEN", muted: true, defaultValue: "secret" };
  const fields = startFieldsFromForm([textParam, muted]);
  assert.deepEqual(
    fields.map((field) => field.name),
    ["SUITE"],
  );
  assert.equal(fields[0]?.value, "smoke");
  assert.deepEqual(startPayloadFromFields([...fields, { name: "HIDDEN", value: "secret", muted: true }]), [
    { name: "SUITE", value: "smoke" },
  ]);
});

test("favorite presets sort above the rest", () => {
  const presets: TestrunFormPreset[] = [
    preset("Nightly", "personal", false),
    preset("Smoke", "public", true),
    preset("Local", "personal", true),
    preset("Release", "public", false),
  ];
  assert.deepEqual(
    sortTestrunFormPresets(presets).map((item) => item.name),
    ["Local", "Smoke", "Nightly", "Release"],
  );
});

test("moving a param changes the form order", () => {
  assert.deepEqual(moveTestrunFormParam(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(moveTestrunFormParam(["a", "b", "c"], 0, 0), ["a", "b", "c"]);
});

test("multi-select values keep only known options", () => {
  assert.deepEqual(parseTestrunMultiSelect("chrome, firefox, safari", ["chrome", "firefox"]), ["chrome", "firefox"]);
  assert.equal(formatTestrunMultiSelect(["chrome", "firefox"]), "chrome, firefox");
});

test("blocked tests fill a test list with one full name per line", () => {
  assert.equal(blockedTestsFieldValue(["com.lab.A", "com.lab.B"]), "com.lab.A\ncom.lab.B");
});

test("an empty param name blocks saving the form", () => {
  assert.equal(testrunFormHasEmptyParamName([{ name: "SUITE" }, { name: "  " }]), true);
  assert.equal(testrunFormWriteSchema.safeParse({ defaultBranch: "dev", params: [{ ...textParam, name: "" }] }).success, false);
});

function preset(name: string, visibility: "public" | "personal", favorite: boolean): TestrunFormPreset {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    projectId: 1,
    ownerId: "22222222-2222-4222-8222-222222222222",
    name,
    visibility,
    defaultBranch: "dev",
    params: [],
    favorite,
  };
}
