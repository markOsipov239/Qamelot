import assert from "node:assert/strict";
import test from "node:test";

import { userDraftReady } from "./userDraft.ts";

test("save stays blocked until login and display name are filled", () => {
  assert.equal(userDraftReady({ username: "mira", displayName: "Mira", avatar: "", password: "" }), true);
  assert.equal(userDraftReady({ username: " ", displayName: "Mira", avatar: "", password: "" }), false);
  assert.equal(userDraftReady({ username: "mira", displayName: "", avatar: "", password: "" }), false);
});
