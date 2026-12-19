import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import {
  blockedTaskTrialWriteSchema,
  blockedTestListQuerySchema,
  blockedTestWriteSchema,
  canActInProject,
  canViewProject,
  parseProjectId,
  taskStatusRequestSchema,
  trackerIssueKey,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { IntegrationsStore } from "../integrations/integrations.store.js";
import { BlockedTestNameTakenError, BlockedTestsStore } from "./blocked-tests.store.js";
import { lookupTaskStatuses, type TrackerLookup } from "./task-status.js";

function requireProjectId(value: string): number {
  const id = parseProjectId(value);
  if (id == null) {
    throw new BadRequestException("Invalid request");
  }
  return id;
}

function authorFrom(user: { id: string; displayName: string }): { id: string; name: string } {
  return { id: user.id, name: user.displayName };
}

function requireUuid(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new BadRequestException("Invalid request");
  }
  return value;
}

@Controller()
export class BlockedTestsController {
  constructor(
    private readonly blockedTests: BlockedTestsStore,
    private readonly integrations: IntegrationsStore,
    private readonly auth: AuthService,
  ) {}

  @Get("projects/:projectId/blocked-tests")
  async list(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Query("skipTrials") skipTrials: string | undefined,
    @Query("q") q: string | undefined,
    @Query("task") task: string | undefined,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canViewProject(session.user.access, id)) {
      throw new ForbiddenException("Project member only");
    }
    await this.requireProject(id);
    const parsed = blockedTestListQuerySchema.safeParse({ skipTrials, q, task });
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return {
      tests: await this.blockedTests.list(id, parsed.data.skipTrials === true || parsed.data.skipTrials === "true", parsed.data.q, parsed.data.task),
    };
  }

  @Get("projects/:projectId/blocked-tests/task-summary")
  async taskSummary(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Query("task") task: string | undefined,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canViewProject(session.user.access, id)) {
      throw new ForbiddenException("Project member only");
    }
    await this.requireProject(id);
    const key = trackerIssueKey(task ?? "");
    if (!key) {
      throw new BadRequestException("Invalid request");
    }
    return this.blockedTests.taskSummary(id, key);
  }

  @Put("projects/:projectId/blocked-tests/task-trial")
  async taskTrial(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    await this.requireProject(id);
    const parsed = blockedTaskTrialWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.blockedTests.setTrialForTask(id, parsed.data.task, parsed.data.allowTrialRuns, authorFrom(session.user));
  }

  @Delete("projects/:projectId/blocked-tests/by-task")
  async unblockTask(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Query("task") task: string | undefined,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    await this.requireProject(id);
    const key = trackerIssueKey(task ?? "");
    if (!key) {
      throw new BadRequestException("Invalid request");
    }
    const removed = await this.blockedTests.unblockTask(id, key, authorFrom(session.user));
    return { task: key, count: removed.length };
  }

  @Get("projects/:projectId/blocked-tests/history")
  async history(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canViewProject(session.user.access, id)) {
      throw new ForbiddenException("Project member only");
    }
    await this.requireProject(id);
    return { events: await this.blockedTests.history(id) };
  }

  @Post("projects/:projectId/blocked-tests/task-statuses")
  async taskStatuses(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canViewProject(session.user.access, id)) {
      throw new ForbiddenException("Project member only");
    }
    await this.requireProject(id);
    const parsed = taskStatusRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return { statuses: await lookupTaskStatuses(await this.trackerFor(id), parsed.data.tasks) };
  }

  @Post("projects/:projectId/blocked-tests")
  async block(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    await this.requireProject(id);
    const parsed = blockedTestWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.blockedTests.block(id, parsed.data, authorFrom(session.user));
  }

  @Put("projects/:projectId/blocked-tests/:testId")
  async edit(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testId") testId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    const parsed = blockedTestWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      const updated = await this.blockedTests.edit(id, requireUuid(testId), parsed.data, authorFrom(session.user));
      if (!updated) {
        throw new NotFoundException("Blocked test not found");
      }
      return updated;
    } catch (error) {
      if (error instanceof BlockedTestNameTakenError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  @Delete("projects/:projectId/blocked-tests/:testId")
  async unblock(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testId") testId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    const removed = await this.blockedTests.unblock(id, requireUuid(testId), authorFrom(session.user));
    if (!removed) {
      throw new NotFoundException("Blocked test not found");
    }
    return removed;
  }

  private async requireProject(projectId: number): Promise<void> {
    if (!(await this.blockedTests.projectExists(projectId))) {
      throw new NotFoundException("Project not found");
    }
  }

  private async trackerFor(projectId: number): Promise<TrackerLookup | null> {
    const bound = await this.integrations.listProject(projectId);
    const tracker = bound.find((item) => item.category === "tracker");
    if (!tracker) {
      return null;
    }
    const integration = await this.integrations.get(tracker.integrationId);
    if (!integration) {
      return null;
    }
    const token = integration.secrets.apiToken || integration.secrets.token || "";
    const baseUrl = integration.config.baseUrl ?? "";
    if (!token || !baseUrl) {
      return null;
    }
    return { system: integration.system, baseUrl, token };
  }
}
