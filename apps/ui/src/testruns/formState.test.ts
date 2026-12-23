import assert from "node:assert/strict";
import test from "node:test";

import { emptyTestrunFormParam, type TestrunFormParam, type TestrunFormPreset } from "@qamelot/contracts";

import {
  addDraftParam,
  draftFromForm,
  removeDraftParam,
  setStartFieldValue,
  splitTestrunFormPresets,
  startStateFromDraft,
  startStateFromRun,
  updateDraftParam,
  withSelectedTests,
} from "./formState.ts";

const suite: TestrunFormParam = {
  name: "SUITE",
  type: "text",
  role: "other",
  defaultValue: "smoke",
  options: [],
  description: "Suite name",
  readOnly: false,
  muted: false,
};

test("selected tests populate only the editable test list field", () => {
  const fields = startStateFromDraft({ defaultBranch: "main", params: [suite, { ...suite, name: "TESTS", role: "testList" }] }).fields;
  const configured = { ...suite, name: "TESTS", role: "testList" as const };
  const selected = withSelectedTests(fields, ["a::test", "b::test"], configured);
  assert.equal(selected[0].value, "smoke");
  assert.equal(selected[1].value, "a::test\nb::test");
  assert.equal(fields[1].value, "smoke");
  assert.equal(withSelectedTests([fields[0]], ["a::test"], configured)[1].value, "a::test");
});

test("the start form takes default values and skips muted params", () => {
  const started = startStateFromDraft(
    draftFromForm({
      defaultBranch: "main",
      params: [suite, { ...suite, name: "TOKEN", muted: true, defaultValue: "hidden" }],
    }),
  );
  assert.equal(started.branch, "main");
  assert.deepEqual(
    started.fields.map((field) => ({ name: field.name, value: field.value })),
    [{ name: "SUITE", value: "smoke" }],
  );
});

test("configure helpers add, edit, and remove params", () => {
  const added = addDraftParam([suite]);
  assert.equal(added.length, 2);
  assert.deepEqual(added[1], emptyTestrunFormParam());
  const edited = updateDraftParam(added, 0, { readOnly: true });
  assert.equal(edited[0]?.readOnly, true);
  assert.deepEqual(
    removeDraftParam(edited, 1).map((param) => param.name),
    ["SUITE"],
  );
});

test("changing a start field keeps the other values", () => {
  const fields = startStateFromDraft(draftFromForm({ defaultBranch: "dev", params: [suite] })).fields;
  assert.equal(setStartFieldValue(fields, 0, "nightly")[0]?.value, "nightly");
});

test("preset lists keep favorites first, then personal, then public", () => {
  const groups = splitTestrunFormPresets([
    preset("Release", "public", false),
    preset("Nightly", "personal", true),
    preset("Local", "personal", false),
    preset("Smoke", "public", true),
    preset("Alpha", "personal", false),
  ]);
  assert.deepEqual(
    groups.favorites.map((item) => item.name),
    ["Nightly", "Smoke"],
  );
  assert.deepEqual(
    groups.personal.map((item) => item.name),
    ["Alpha", "Local"],
  );
  assert.deepEqual(
    groups.public.map((item) => item.name),
    ["Release"],
  );
});

test("the preset filter matches personal and public names", () => {
  const groups = splitTestrunFormPresets(
    [
      preset("Nightly", "personal", true),
      preset("Local smoke", "personal", false),
      preset("Release", "public", false),
      preset("Public smoke", "public", false),
    ],
    "smoke",
  );
  assert.deepEqual(
    groups.favorites.map((item) => item.name),
    [],
  );
  assert.deepEqual(
    groups.personal.map((item) => item.name),
    ["Local smoke"],
  );
  assert.deepEqual(
    groups.public.map((item) => item.name),
    ["Public smoke"],
  );
});

test("rerun fills the start form from the previous branch and params", () => {
  const next = startStateFromRun(
    { defaultBranch: "dev", params: [suite], saved: true },
    { branch: "feat", params: [{ name: "SUITE", value: "nightly" }] },
  );
  assert.equal(next.branch, "feat");
  assert.equal(next.fields[0]?.value, "nightly");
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
