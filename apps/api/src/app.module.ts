import { Module, type DynamicModule } from "@nestjs/common";
import type { Pool } from "pg";

import { AgentModule } from "./agent/agent.module.js";
import type { LlmEndpoint } from "./agent/chat-client.js";
import { BlockedTestsController } from "./blocked-tests/blocked-tests.controller.js";
import { BlockedTestsStore } from "./blocked-tests/blocked-tests.store.js";
import { AuthModule } from "./auth/auth.module.js";
import { AuthService } from "./auth/auth.service.js";
import { DrizzleAuthStore } from "./auth/drizzle-auth.store.js";
import { verifyPassword } from "./auth/password.js";
import type { AppDatabase } from "./db/database.js";
import { DirectoryController } from "./directory/directory.controller.js";
import { DirectoryStore } from "./directory/directory.store.js";
import { HealthController } from "./health.controller.js";
import { IntegrationsController } from "./integrations/integrations.controller.js";
import { IntegrationsStore } from "./integrations/integrations.store.js";
import { LogFile } from "./logs/log-file.js";
import { DatabaseBrowser } from "./ops/database-browser.js";
import { OpsController } from "./ops/ops.controller.js";
import { SearchFilterController } from "./search/search-filter.controller.js";
import { SearchFilterStore } from "./search/search-filter.store.js";
import { TestrunFormsController } from "./testrun-forms/testrun-forms.controller.js";
import { TestrunFormsStore } from "./testrun-forms/testrun-forms.store.js";
import { TestrunsController } from "./testruns/testruns.controller.js";
import { TestrunsStore } from "./testruns/testruns.store.js";

@Module({})
export class AppModule {
  static register(
    db: AppDatabase,
    pool: Pool,
    databaseUrl: string,
    logs: LogFile,
    endpoint: LlmEndpoint,
  ): DynamicModule {
    const auth = new AuthService(new DrizzleAuthStore(db), { verify: verifyPassword });
    const directory = new DirectoryStore(db);
    const filters = new SearchFilterStore(db);
    const integrations = new IntegrationsStore(db);
    const blockedTests = new BlockedTestsStore(db);
    const testrunForms = new TestrunFormsStore(db);
    const testruns = new TestrunsStore(db);
    return {
      module: AppModule,
      imports: [
        AuthModule.register(auth, directory),
        AgentModule.register(db, auth, endpoint, pool, databaseUrl, logs, filters, testruns, blockedTests),
      ],
      controllers: [
        HealthController,
        DirectoryController,
        OpsController,
        SearchFilterController,
        IntegrationsController,
        BlockedTestsController,
        TestrunFormsController,
        TestrunsController,
      ],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: DirectoryStore, useValue: directory },
        { provide: SearchFilterStore, useValue: filters },
        { provide: IntegrationsStore, useValue: integrations },
        { provide: BlockedTestsStore, useValue: blockedTests },
        { provide: TestrunFormsStore, useValue: testrunForms },
        { provide: TestrunsStore, useValue: testruns },
        { provide: "PG_POOL", useValue: pool },
        { provide: "DATABASE_URL", useValue: databaseUrl },
        { provide: DatabaseBrowser, useValue: new DatabaseBrowser(pool) },
        { provide: LogFile, useValue: logs },
      ],
    };
  }
}
