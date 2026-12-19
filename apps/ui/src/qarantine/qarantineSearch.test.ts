import assert from "node:assert/strict";
import test from "node:test";

import { qarantineHref, qarantineParamsFromSearch } from "./qarantineSearch.ts";

test("qarantine search params stay in the page address", () => {
  assert.equal(qarantineHref(1, { q: "release/123", task: "QA-9" }), "/projects/1/qarantine?q=release%2F123&task=QA-9");
  assert.equal(qarantineHref(1, { filter: "11111111-1111-4111-8111-111111111111" }), "/projects/1/qarantine?filter=11111111-1111-4111-8111-111111111111");
  assert.deepEqual(qarantineParamsFromSearch("?q=core&task=QA-9"), { q: "core", task: "QA-9" });
});
