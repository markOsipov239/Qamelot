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
  UnauthorizedException,
} from "@nestjs/common";
import {
  branchFilterAccepts,
  canAdminProject,
  parseProjectId,
  runnerAttachmentWriteSchema,
  runnerClaimWriteSchema,
  runnerEndWriteSchema,
  runnerResultWriteSchema,
  runnerStartWriteSchema,
  runnerStepsWriteSchema,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { BlockedTestsStore } from "../blocked-tests/blocked-tests.store.js";
import { ResultsStore } from "../results/results.store.js";
import { TestrunsStore } from "../testruns/testruns.store.js";
import { RunnerTokensStore } from "./runner-tokens.store.js";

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

function bearerToken(header: string | undefined): string {
  const value = header?.trim() ?? "";
  if (!value.toLowerCase().startsWith("bearer ")) {
    throw new UnauthorizedException();
  }
  return value.slice(7).trim();
}

@Controller()
export class RunnerController {
  constructor(
    private readonly tokens: RunnerTokensStore,
    private readonly results: ResultsStore,
    private readonly testruns: TestrunsStore,
    private readonly blockedTests: BlockedTestsStore,
    private readonly auth: AuthService,
  ) {}

  @Post("projects/:projectId/runner-token")
  async issueToken(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    if (!(await this.testruns.projectExists(id))) {
      throw new NotFoundException("Project not found");
    }
    return { token: await this.tokens.issue(id), created: true };
  }

  @Get("runner/projects")
  async projectByName(@Headers("authorization") authorization: string | undefined, @Query("name") name: string | undefined) {
    const projectId = await this.requireRunner(authorization);
    const project = name ? await this.tokens.projectByName(name) : null;
    if (!project || project.id !== projectId) {
      throw new NotFoundException("Project not found");
    }
    return project;
  }

  @Get("runner/projects/:projectId/blocked-tests")
  async blocked(
    @Headers("authorization") authorization: string | undefined,
    @Param("projectId") projectId: string,
    @Query("skipTrials") skipTrials: string | undefined,
    @Query("branch") branch: string | undefined,
  ) {
    const id = await this.requireProjectRunner(authorization, projectId);
    const tests = await this.blockedTests.list(id, skipTrials !== "false", "", "");
    return {
      tests: tests
        .filter((test) => !branch || branchFilterAccepts(test.branchFilter, branch))
        .map((test) => ({ fullName: test.fullName, testcaseId: test.testcaseId })),
    };
  }

  @Post("runner/projects/:projectId/testruns/start")
  async start(
    @Headers("authorization") authorization: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireProjectRunner(authorization, projectId);
    const parsed = runnerStartWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      return await this.results.start(id, parsed.data);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Could not start the testrun");
    }
  }

  @Post("runner/projects/:projectId/testruns/:testRunId/claim")
  async claim(
    @Headers("authorization") authorization: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireProjectRunner(authorization, projectId);
    const parsed = runnerClaimWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.results.claim(id, requireTestrunId(testRunId), parsed.data);
  }

  @Post("runner/projects/:projectId/testruns/:testRunId/results")
  async submit(
    @Headers("authorization") authorization: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireProjectRunner(authorization, projectId);
    const parsed = runnerResultWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      return await this.results.submit(id, requireTestrunId(testRunId), parsed.data);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Could not save the result");
    }
  }

  @Post("runner/projects/:projectId/testruns/:testRunId/steps")
  async steps(
    @Headers("authorization") authorization: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireProjectRunner(authorization, projectId);
    const parsed = runnerStepsWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      await this.results.saveSteps(
        id,
        requireTestrunId(testRunId),
        parsed.data.fullName,
        parsed.data.attempt,
        parsed.data.steps,
        parsed.data.resultId,
      );
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Could not save steps");
    }
    return { saved: true };
  }

  @Put("runner/projects/:projectId/testruns/:testRunId/attachments")
  async attachment(
    @Headers("authorization") authorization: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireProjectRunner(authorization, projectId);
    const parsed = runnerAttachmentWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      return await this.results.saveAttachment({
        projectId: id,
        testRunId: requireTestrunId(testRunId),
        fullName: parsed.data.fullName,
        resultId: parsed.data.resultId,
        attempt: parsed.data.attempt,
        kind: parsed.data.kind,
        fileName: parsed.data.fileName,
        contentType: parsed.data.contentType,
        body: Buffer.from(parsed.data.contentBase64, "base64"),
      });
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Could not save the attachment");
    }
  }

  @Post("runner/projects/:projectId/testruns/:testRunId/end")
  async end(
    @Headers("authorization") authorization: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireProjectRunner(authorization, projectId);
    const parsed = runnerEndWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      return await this.results.endRunner(id, requireTestrunId(testRunId), parsed.data);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Could not finish the runner");
    }
  }

  private async requireRunner(authorization: string | undefined): Promise<number> {
    const projectId = await this.tokens.projectIdForToken(bearerToken(authorization));
    if (!projectId) {
      throw new UnauthorizedException();
    }
    return projectId;
  }

  private async requireProjectRunner(authorization: string | undefined, projectId: string): Promise<number> {
    const tokenProject = await this.requireRunner(authorization);
    const id = requireProjectId(projectId);
    if (tokenProject !== id) {
      throw new ForbiddenException("Runner token belongs to another project");
    }
    if (!(await this.testruns.projectExists(id))) {
      throw new NotFoundException("Project not found");
    }
    return id;
  }
}
