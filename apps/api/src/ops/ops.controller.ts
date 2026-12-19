import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Inject,
  Post,
  Query,
  ServiceUnavailableException,
} from "@nestjs/common";
import { databaseQuerySchema, logQuerySchema } from "@qamelot/contracts";
import type { Pool } from "pg";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { isDatabaseUnavailable } from "../db/unavailable.js";
import { LogFile } from "../logs/log-file.js";
import { DatabaseBrowser, DatabaseQueryError } from "./database-browser.js";
import { publicDatabaseUrl } from "./database-url.js";

@Controller()
export class OpsController {
  constructor(
    private readonly auth: AuthService,
    @Inject("PG_POOL") private readonly pool: Pool,
    @Inject("DATABASE_URL") private readonly databaseUrl: string,
    private readonly logs: LogFile,
    private readonly database: DatabaseBrowser,
  ) {}

  @Get("database")
  async databaseStatus(@Headers("cookie") cookie: string | undefined) {
    const connected = await this.connected();
    if (connected) {
      await this.requireGlobalAdmin(cookie);
    }
    return { url: publicDatabaseUrl(this.databaseUrl), connected };
  }

  @Get("database/tables")
  async databaseTables(@Headers("cookie") cookie: string | undefined) {
    await this.requireConnectedAdmin(cookie);
    return { tables: await this.database.listTables() };
  }

  @Post("database/query")
  async databaseQuery(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    await this.requireConnectedAdmin(cookie);
    const parsed = databaseQuerySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      return await this.database.runQuery(parsed.data.sql);
    } catch (error) {
      if (error instanceof DatabaseQueryError) {
        throw new BadRequestException(error.message);
      }
      if (isDatabaseUnavailable(error)) {
        throw error;
      }
      const message = error instanceof Error ? error.message : "Query failed";
      throw new BadRequestException(message);
    }
  }

  @Get("logs")
  async logsPage(@Headers("cookie") cookie: string | undefined, @Query() query: unknown) {
    const connected = await this.connected();
    if (connected) {
      await this.requireGlobalAdmin(cookie);
    }
    const parsed = logQuerySchema.safeParse(query);
    const q = parsed.success ? parsed.data.q : "";
    const limit = parsed.success ? parsed.data.limit : 500;
    const levels = parsed.success ? parsed.data.levels : [];
    return { lines: await this.logs.read(q, limit, levels) };
  }

  private async requireConnectedAdmin(cookie: string | undefined): Promise<void> {
    if (!(await this.connected())) {
      throw new ServiceUnavailableException("Database unavailable");
    }
    await this.requireGlobalAdmin(cookie);
  }

  private async requireGlobalAdmin(cookie: string | undefined): Promise<void> {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
  }

  private async connected(): Promise<boolean> {
    try {
      await this.pool.query("select 1");
      return true;
    } catch (error) {
      if (isDatabaseUnavailable(error) || error instanceof Error) {
        return false;
      }
      return false;
    }
  }
}
