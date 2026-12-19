export type AppConfig = {
  port: number;
  databaseUrl: string;
  superadmin: {
    username: string;
    password: string;
  };
  agent: {
    baseUrl: string;
    apiKey: string;
    chatModel: string;
    embeddingModel: string;
  };
};

export function readConfig(env: NodeJS.ProcessEnv): AppConfig {
  const databaseUrl = env.DATABASE_URL?.trim() ?? "";
  const username = env.SUPERADMIN_USERNAME?.trim() ?? "";
  const password = env.SUPERADMIN_PASSWORD ?? "";
  const port = Number(env.PORT ?? "3000");

  if (!databaseUrl || !username || !password) {
    throw new Error("DATABASE_URL, SUPERADMIN_USERNAME и SUPERADMIN_PASSWORD обязательны");
  }
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error("PORT должен быть положительным целым");
  }

  return {
    port,
    databaseUrl,
    superadmin: { username, password },
    agent: {
      baseUrl: (env.LLM_BASE_URL?.trim() ?? "").replace(/\/+$/, ""),
      apiKey: env.LLM_API_KEY?.trim() ?? "",
      chatModel: env.LLM_CHAT_MODEL?.trim() ?? "",
      embeddingModel: env.LLM_EMBEDDING_MODEL?.trim() ?? "",
    },
  };
}
