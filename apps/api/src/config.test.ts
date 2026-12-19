import assert from "node:assert/strict";
import test from "node:test";

import { readConfig } from "./config.js";

const env = {
  DATABASE_URL: "postgresql://qamelot:qamelot@localhost:5432/qamelot",
  SUPERADMIN_USERNAME: "admin",
  SUPERADMIN_PASSWORD: "admin",
  PORT: "3000",
};

test("конфиг читает адрес базы, порт и суперадмина", () => {
  assert.deepEqual(readConfig(env), {
    port: 3000,
    databaseUrl: env.DATABASE_URL,
    superadmin: { username: "admin", password: "admin" },
    agent: { baseUrl: "", apiKey: "", chatModel: "", embeddingModel: "" },
  });
});

test("имена моделей агента читаются из окружения", () => {
  const config = readConfig({
    ...env,
    LLM_BASE_URL: " http://localhost:11434/v1/ ",
    LLM_API_KEY: " secret ",
    LLM_CHAT_MODEL: " local ",
    LLM_EMBEDDING_MODEL: "embed",
  });
  assert.deepEqual(config.agent, {
    baseUrl: "http://localhost:11434/v1",
    apiKey: "secret",
    chatModel: "local",
    embeddingModel: "embed",
  });
});

test("без кредов суперадмина процесс не стартует", () => {
  assert.throws(
    () => readConfig({ ...env, SUPERADMIN_PASSWORD: "" }),
    /SUPERADMIN_PASSWORD/,
  );
});
