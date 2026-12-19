import assert from "node:assert/strict";
import test from "node:test";

import {
  identityProviders,
  implementedIdentityProviders,
  isImplementedProvider,
  loginRequestSchema,
} from "./auth.js";

test("внешние провайдеры зарезервированы и не подключены", () => {
  assert.deepEqual(implementedIdentityProviders, ["local"]);
  for (const provider of identityProviders) {
    assert.equal(isImplementedProvider(provider), provider === "local");
  }
  assert.ok(identityProviders.includes("google"));
  assert.ok(identityProviders.includes("azure"));
  assert.ok(identityProviders.includes("ad"));
});

test("пустой логин не проходит схему входа", () => {
  assert.equal(loginRequestSchema.safeParse({ username: "  ", password: "admin" }).success, false);
  assert.equal(loginRequestSchema.safeParse({ username: "admin", password: "admin" }).success, true);
});
