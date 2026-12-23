import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import type { NextFunction, Request, Response } from "express";
import path from "node:path";

import { ensureAgentSettings } from "./agent/agent.service.js";
import { DrizzleAgentStore } from "./agent/drizzle-agent.store.js";
import { ensureSuperadmin } from "./auth/superadmin.js";
import { DrizzleAuthStore } from "./auth/drizzle-auth.store.js";
import { hashPassword } from "./auth/password.js";
import { AppModule } from "./app.module.js";
import { readConfig } from "./config.js";
import { objectStoreFromEnv } from "./objects/s3.js";
import { createDatabase } from "./db/database.js";
import { migrate } from "./db/migrate.js";
import { DatabaseExceptionFilter } from "./db/database.filter.js";
import { formatHttpLogMessage, shouldLogRequest } from "./logs/http-log.js";
import { LogFile } from "./logs/log-file.js";
import { newTraceId, runWithTrace } from "./logs/request-trace.js";

async function main(): Promise<void> {
  const config = readConfig(process.env);
  const logs = new LogFile(process.env.LOG_FILE?.trim() || path.join(process.cwd(), "logs", "api.log"));
  const { db, pool } = createDatabase(config.databaseUrl);
  pool.on("error", (error) => {
    void logs.append("error", error.message);
  });

  const prepare = async () => {
    await migrate(pool);
    const created = await ensureSuperadmin(new DrizzleAuthStore(db), config.superadmin, hashPassword);
    if (created.created) {
      await logs.append("info", `Created superadmin ${config.superadmin.username}`);
    }
    await ensureAgentSettings(new DrizzleAgentStore(db), {
      chatModel: config.agent.chatModel,
      embeddingModel: config.agent.embeddingModel,
    });
  };

  try {
    await prepare();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database unavailable";
    await logs.append("error", `Database unavailable: ${message}`);
    const retry = setInterval(() => {
      void prepare()
        .then(() => {
          clearInterval(retry);
          return logs.append("info", "Database connection restored");
        })
        .catch(() => undefined);
    }, 5000);
  }

  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(db, pool, config.databaseUrl, logs, {
      baseUrl: config.agent.baseUrl,
      apiKey: config.agent.apiKey,
    }, objectStoreFromEnv(process.env)),
    { logger: false },
  );
  app.useBodyParser("json", { limit: "20mb" });
  app.useBodyParser("urlencoded", { extended: true, limit: "20mb" });
  app.setGlobalPrefix("api/v1");
  app.useGlobalFilters(new DatabaseExceptionFilter());
  app.use((request: Request, response: Response, next: NextFunction) => {
    const traceId = newTraceId();
    response.setHeader("x-trace-id", traceId);
    runWithTrace(traceId, () => {
      const originalJson = response.json.bind(response);
      const originalSend = response.send.bind(response);
      let body: unknown;
      response.json = ((payload: unknown) => {
        body = payload;
        return originalJson(payload);
      }) as Response["json"];
      response.send = ((payload: unknown) => {
        if (body === undefined) {
          body = payload;
        }
        return originalSend(payload);
      }) as Response["send"];
      const url = request.originalUrl ?? request.url ?? "";
      response.on("finish", () => {
        if (!shouldLogRequest(url)) {
          return;
        }
        const level = response.statusCode >= 500 ? "error" : response.statusCode >= 400 ? "warn" : "info";
        void logs.append(
          level,
          formatHttpLogMessage(request.method ?? "GET", url, response.statusCode, body),
          new Date(),
          traceId,
        );
      });
      next();
    });
  });
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle("Qamelot").setVersion("1").build(),
  );
  SwaggerModule.setup("api/docs", app, document);
  await app.listen(config.port, "0.0.0.0");
  await logs.append("info", `API listening on ${config.port}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
