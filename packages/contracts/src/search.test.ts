import assert from "node:assert/strict";
import test from "node:test";

import {
  isSearchFilterId,
  logsFilterPayloadSchema,
  normalizeLogsFilterPayload,
  searchFilterPath,
  searchFilterTtlMs,
  searchFilterWriteSchema,
} from "./search.js";

test("сохранённый фильтр логов собирает путь страницы", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(isSearchFilterId(id), true);
  assert.equal(searchFilterPath("logs", id), `/admin/logs?filter=${id}`);
  assert.equal(searchFilterPath("qarantine", id, 1), `/projects/1/qarantine?filter=${id}`);
  const logsWrite = searchFilterWriteSchema.parse({
    scope: "logs",
    name: "Disk errors",
    payload: { q: "disk", levels: ["error"] },
  });
  assert.equal(logsWrite.scope, "logs");
  if (logsWrite.scope === "logs") {
    assert.equal(logsWrite.payload.limit, 500);
  }
  assert.equal(searchFilterWriteSchema.safeParse({ scope: "logs", payload: { q: "disk" } }).success, false);
  assert.equal(logsFilterPayloadSchema.parse({ limit: 999 }).limit, 999);
  assert.equal(logsFilterPayloadSchema.safeParse({ limit: 1000 }).success, false);
  assert.equal(searchFilterTtlMs, 24 * 60 * 60 * 1000);
});

test("запрос level:warn в сохранённом фильтре становится фильтром уровня", () => {
  assert.deepEqual(normalizeLogsFilterPayload({ q: "level:warn", levels: ["warn"], limit: 1 }), {
    q: "",
    levels: ["warn"],
    limit: 1,
  });
  assert.deepEqual(normalizeLogsFilterPayload({ q: "disk", levels: [], limit: 500 }), {
    q: "disk",
    levels: [],
    limit: 500,
  });
});
