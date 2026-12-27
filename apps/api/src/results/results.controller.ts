import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Res,
} from "@nestjs/common";
import {
  canActInProject,
  canEditTms,
  canViewProject,
  parseProjectId,
  parseQaResolutions,
  parseTestResultStatuses,
  testResultCommentWriteSchema,
  testResultListDefaultLimit,
  testResultListQuerySchema,
  testResultReviewWriteSchema,
  testResultTestcaseExportSchema,
  testHistoryQuerySchema,
  testStatsQuerySchema,
} from "@qamelot/contracts";
import type { Response } from "express";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { TestrunsStore } from "../testruns/testruns.store.js";
import { ResultsStore } from "./results.store.js";

function requireProjectId(value: string): number {
  const id = parseProjectId(value);
  if (id == null) {
    throw new BadRequestException("Invalid request");
  }
  return id;
}

function requireTestrunId(value: string): string {
  if (!/^\d{1,16}$/.test(value)) {
    throw new BadRequestException("Invalid request");
  }
  return value;
}

function requireUuid(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new BadRequestException("Invalid request");
  }
  return value;
}

@Controller()
export class ResultsController {
  constructor(
    private readonly results: ResultsStore,
    private readonly testruns: TestrunsStore,
    private readonly auth: AuthService,
  ) {}

  @Get("projects/:projectId/testruns/:testRunId")
  async run(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
  ) {
    const id = await this.requireView(cookie, projectId);
    const run = await this.testruns.get(id, requireTestrunId(testRunId));
    if (!run) {
      throw new NotFoundException("Testrun not found");
    }
    return run;
  }

  @Get("projects/:projectId/testruns/:testRunId/results")
  async list(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    const id = await this.requireView(cookie, projectId);
    await this.requireRun(id, testRunId);
    const parsed = testResultListQuerySchema.safeParse({
      statuses: parseTestResultStatuses(query.statuses),
      runner: query.runner || undefined,
      thread: query.thread || undefined,
      tag: query.tag || undefined,
      search: query.search || undefined,
      reviewed: query.reviewed || undefined,
      resolutions: parseQaResolutions(query.resolutions),
      retried: query.retried || undefined,
      blocked: query.blocked || undefined,
      skip: query.skip ? Number(query.skip) : 0,
      limit: query.limit ? Number(query.limit) : testResultListDefaultLimit,
    });
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.results.list(id, requireTestrunId(testRunId), parsed.data);
  }

  @Get("projects/:projectId/testruns/:testRunId/result-facets")
  async facets(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
  ) {
    const id = await this.requireView(cookie, projectId);
    await this.requireRun(id, testRunId);
    return this.results.facets(id, requireTestrunId(testRunId));
  }

  @Get("projects/:projectId/testruns/:testRunId/results/:resultId")
  async detail(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Param("resultId") resultId: string,
  ) {
    const id = await this.requireView(cookie, projectId);
    const detail = await this.results.detail(id, requireTestrunId(testRunId), requireUuid(resultId));
    if (!detail) {
      throw new NotFoundException("Test result not found");
    }
    return detail;
  }

  @Post("projects/:projectId/testruns/:testRunId/results/:resultId/testcase-export")
  async exportTestcase(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Param("resultId") resultId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canEditTms(session.user.access, id)) throw new ForbiddenException("Test case editor access required");
    const parsed = testResultTestcaseExportSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid testcase export request");
    const exportedAt = await this.results.exportToTestcase(
      id, requireTestrunId(testRunId), requireUuid(resultId), parsed.data.attempt, parsed.data.fields,
    );
    if (!exportedAt) throw new NotFoundException("Linked testcase or result attempt not found");
    return { exportedAt };
  }

  @Put("projects/:projectId/testruns/:testRunId/results/:resultId/review")
  async review(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Param("resultId") resultId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    const parsed = testResultReviewWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const updated = await this.results.review(id, requireTestrunId(testRunId), requireUuid(resultId), parsed.data.resolution);
    if (!updated) {
      throw new NotFoundException("Test result not found");
    }
    return updated;
  }

  @Post("projects/:projectId/testruns/:testRunId/results/:resultId/comments")
  async comment(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Param("resultId") resultId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    const parsed = testResultCommentWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const detail = await this.results.addComment(
      id,
      requireTestrunId(testRunId),
      requireUuid(resultId),
      { id: session.user.id, name: session.user.displayName },
      parsed.data.body,
    );
    if (!detail) {
      throw new NotFoundException("Test result not found");
    }
    return detail;
  }

  @Get("projects/:projectId/testruns/:testRunId/timeline")
  async timeline(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
  ) {
    const id = await this.requireView(cookie, projectId);
    await this.requireRun(id, testRunId);
    return this.results.timeline(id, requireTestrunId(testRunId));
  }

  @Get("projects/:projectId/attachments/:attachmentId")
  async attachment(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("attachmentId") attachmentId: string,
    @Res() response: Response,
  ) {
    const id = await this.requireView(cookie, projectId);
    const file = await this.results.readAttachment(id, requireUuid(attachmentId));
    if (!file) {
      throw new NotFoundException("Attachment not found");
    }
    response.setHeader("content-type", file.contentType);
    response.setHeader("content-disposition", `inline; filename="${file.fileName.replace(/"/g, "")}"`);
    response.send(file.body);
  }

  @Get("projects/:projectId/stats")
  async stats(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    const id = await this.requireView(cookie, projectId);
    const parsed = testStatsQuerySchema.safeParse({
      search: query.search,
      tag: query.tag,
      branch: query.branch,
      environment: query.environment,
      takeLast: query.takeLast ? Number(query.takeLast) : 50,
      skip: query.skip ? Number(query.skip) : 0,
      limit: query.limit ? Number(query.limit) : 50,
      sort: query.sort,
      direction: query.direction,
      from: query.from || undefined,
      to: query.to || undefined,
    });
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.results.stats(id, parsed.data);
  }

  @Get("projects/:projectId/stats/history")
  async history(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    const id = await this.requireView(cookie, projectId);
    const testId = (query.testId ?? query.fullName)?.trim();
    const parsed = testHistoryQuerySchema.safeParse({
      branch: query.branch, environment: query.environment, from: query.from || undefined, to: query.to || undefined,
      skip: query.skip ? Number(query.skip) : 0, limit: query.limit ? Number(query.limit) : 100,
    });
    if (!testId || testId.length > 2000 || !parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const history = await this.results.history(id, testId, parsed.data);
    if (!history) throw new NotFoundException("Test not found");
    return history;
  }

  private async requireView(cookie: string | undefined, projectId: string): Promise<number> {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canViewProject(session.user.access, id)) {
      throw new ForbiddenException("Project member only");
    }
    if (!(await this.testruns.projectExists(id))) {
      throw new NotFoundException("Project not found");
    }
    return id;
  }

  private async requireRun(projectId: number, testRunId: string): Promise<void> {
    const run = await this.testruns.get(projectId, requireTestrunId(testRunId));
    if (!run) {
      throw new NotFoundException("Testrun not found");
    }
  }
}
