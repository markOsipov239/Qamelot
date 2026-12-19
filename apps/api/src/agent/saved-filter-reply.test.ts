import assert from "node:assert/strict";
import test from "node:test";

import {
  hasInvalidLogsFilterId,
  repairSavedFilterReply,
  savedFilterFromTool,
} from "./saved-filter-reply.js";

const saved = {
  id: "f17d3d3a-7f89-4320-86e6-8c03467b508d",
  path: "/admin/logs?filter=f17d3d3a-7f89-4320-86e6-8c03467b508d",
  name: "Disk errors",
};

test("выдуманный id фильтра в ссылке считается неверным", () => {
  assert.equal(hasInvalidLogsFilterId("[Logs](/admin/logs?filter=filter_id_123)"), true);
  assert.equal(hasInvalidLogsFilterId("[Blocked](/projects/1/qarantine?filter=filter_id_123)"), true);
  assert.equal(hasInvalidLogsFilterId(`[Logs](${saved.path})`), false);
  assert.deepEqual(savedFilterFromTool({ id: saved.id, path: saved.path, name: saved.name, scope: "logs" }), saved);
  assert.equal(savedFilterFromTool({ id: "filter_id_123", path: "/admin/logs?filter=filter_id_123" }), null);
});

test("после сохранения фильтра ссылка получает настоящее имя и путь", () => {
  assert.equal(
    repairSavedFilterReply("Open [Logs](/admin/logs?filter=filter_id_123)", saved),
    `Open [Disk errors](${saved.path})`,
  );
  assert.equal(repairSavedFilterReply("Open [Logs](/admin/logs?filter=filter_id_123)", null), "Open [Logs](/admin/logs?filter=filter_id_123)");
});
