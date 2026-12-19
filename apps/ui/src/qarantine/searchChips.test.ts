import assert from "node:assert/strict";
import test from "node:test";

import { coloredBlockedTokens, tokenChipColor } from "./chipColor.ts";
import { addSearchChip, chipsFromSearch, takeSearchInput, toggleSearchChip } from "./searchChips.ts";

test("search chips split on comma or newline and keep spaces", () => {
  assert.deepEqual(takeSearchInput(["core"], "main branch,"), { chips: ["core", "main branch"], rest: "" });
  assert.deepEqual(takeSearchInput(["core"], "main branch\n"), { chips: ["core", "main branch"], rest: "" });
  assert.deepEqual(takeSearchInput(["core"], "main branch"), { chips: ["core"], rest: "main branch" });
  assert.deepEqual(addSearchChip(["core"], "core"), ["core"]);
});

test("a table chip toggles in and out of the search list", () => {
  assert.deepEqual(toggleSearchChip(["core"], "main"), ["core", "main"]);
  assert.deepEqual(toggleSearchChip(["core", "main"], "core"), ["main"]);
  assert.deepEqual(chipsFromSearch("core, main", "QA-9"), ["core", "main", "QA-9"]);
});

test("the same chip text always gets the same color", () => {
  assert.deepEqual(tokenChipColor("core"), tokenChipColor("core"));
  assert.notDeepEqual(tokenChipColor("core"), tokenChipColor("main"));
});

test("branch and team tokens from blocked tests can color matching search chips", () => {
  assert.deepEqual(
    [...coloredBlockedTokens([{ branchFilter: "feat, main", team: "core" }])].sort(),
    ["core", "feat", "main"],
  );
});
