import assert from "node:assert/strict";
import test from "node:test";

import { filterIdFromSearch, filterParamFromSearch, looksLikeFilterId, searchWithFilter } from "./savedFilter.ts";

const id = "11111111-1111-4111-8111-111111111111";

test("идентификатор фильтра читается из адреса и собирается обратно", () => {
  assert.equal(filterIdFromSearch(`?filter=${id}`), id);
  assert.equal(filterIdFromSearch("?q=disk"), null);
  assert.equal(filterParamFromSearch("?filter=filter_id_123"), "filter_id_123");
  assert.equal(filterIdFromSearch("?filter=filter_id_123"), null);
  assert.equal(looksLikeFilterId(id), true);
  assert.equal(looksLikeFilterId("disk"), false);
  assert.equal(searchWithFilter("/admin/logs", id), `/admin/logs?filter=${id}`);
  assert.equal(searchWithFilter("/admin/logs", null), "/admin/logs");
});
