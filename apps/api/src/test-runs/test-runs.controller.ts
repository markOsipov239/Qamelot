import {
  BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Headers,
  Param, ParseUUIDPipe, Post, Put,
} from "@nestjs/common";
import {
  canActInProject, canAdminProject, canEditTms, canViewProject, parseProjectId,
  testRunLaunchWriteSchema, testRunResultWriteSchema, testRunUpdateSchema, testRunWriteSchema,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { TestRunsStore } from "./test-runs.store.js";

function parse<T>(schema: { safeParse: (input: unknown) => {success: true; data: T} | {success: false} }, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException("Invalid test run request");
  return result.data;
}

@Controller("projects/:projectId/test-runs")
export class TestRunsController {
  constructor(private readonly runs: TestRunsStore, private readonly auth: AuthService) {}

  private async authorize(cookie: string | undefined, project: string, allowed: typeof canViewProject) {
    const { user } = await requireSession(this.auth, cookie);
    const id = parseProjectId(project);
    if (!id) throw new BadRequestException("Invalid project");
    if (!allowed(user.access, id)) throw new ForbiddenException("Insufficient project permissions");
    return { id, user };
  }

  @Get()
  async list(@Headers("cookie") cookie: string | undefined, @Param("projectId") project: string) {
    const { id } = await this.authorize(cookie, project, canViewProject);
    return this.runs.list(id);
  }

  @Post()
  async create(@Headers("cookie") cookie: string | undefined, @Param("projectId") project: string, @Body() body: unknown) {
    const { id } = await this.authorize(cookie, project, canEditTms);
    return this.runs.create(id, parse(testRunWriteSchema, body));
  }

  @Get(":runId")
  async get(@Headers("cookie") cookie: string | undefined, @Param("projectId") project: string,
    @Param("runId", ParseUUIDPipe) runId: string) {
    const { id } = await this.authorize(cookie, project, canViewProject);
    return this.runs.get(id, runId);
  }

  @Put(":runId")
  async update(@Headers("cookie") cookie: string | undefined, @Param("projectId") project: string,
    @Param("runId", ParseUUIDPipe) runId: string, @Body() body: unknown) {
    const { id } = await this.authorize(cookie, project, canEditTms);
    return this.runs.update(id, runId, parse(testRunUpdateSchema, body));
  }

  @Put(":runId/results/:caseId")
  async record(@Headers("cookie") cookie: string | undefined, @Param("projectId") project: string,
    @Param("runId", ParseUUIDPipe) runId: string, @Param("caseId", ParseUUIDPipe) caseId: string, @Body() body: unknown) {
    const { id, user } = await this.authorize(cookie, project, canActInProject);
    return this.runs.record(id, runId, caseId, user.displayName || user.username, parse(testRunResultWriteSchema, body));
  }

  @Post(":runId/launches")
  async attach(@Headers("cookie") cookie: string | undefined, @Param("projectId") project: string,
    @Param("runId", ParseUUIDPipe) runId: string, @Body() body: unknown) {
    const { id } = await this.authorize(cookie, project, canActInProject);
    return this.runs.attach(id, runId, parse(testRunLaunchWriteSchema, body).launchId);
  }

  @Delete(":runId")
  async remove(@Headers("cookie") cookie: string | undefined, @Param("projectId") project: string,
    @Param("runId", ParseUUIDPipe) runId: string) {
    const { id } = await this.authorize(cookie, project, canAdminProject);
    return this.runs.remove(id, runId);
  }
}
