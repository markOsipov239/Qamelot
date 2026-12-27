import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import {
  canActInProject,
  canAdminProject,
  canViewProject,
  parseProjectId,
  parseTestrunStatuses,
  testrunListDefaultLimit,
  testrunListQuerySchema,
  testrunStartWriteSchema,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { IntegrationsStore } from "../integrations/integrations.store.js";
import { cancelCicdJob, startCicdJob, type CicdBinding } from "../testrun-forms/cicd.js";
import { TestrunFormsStore } from "../testrun-forms/testrun-forms.store.js";
import { TestrunsStore } from "./testruns.store.js";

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

@Controller()
export class TestrunsController {
  constructor(
    private readonly testruns: TestrunsStore,
    private readonly forms: TestrunFormsStore,
    private readonly integrations: IntegrationsStore,
    private readonly auth: AuthService,
  ) {}

  @Get("projects/:projectId/testruns")
  async list(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    this.requireView(session.user.access, id);
    await this.requireProject(id);
    const parsed = testrunListQuerySchema.safeParse({
      statuses: parseTestrunStatuses(query.statuses),
      branch: query.branch || undefined,
      commit: query.commit || undefined,
      environment: query.environment || undefined,
      tag: query.tag || undefined,
      skip: query.skip ? Number(query.skip) : 0,
      limit: query.limit ? Number(query.limit) : testrunListDefaultLimit,
    });
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.testruns.list(id, parsed.data);
  }

  @Post("projects/:projectId/testruns")
  async start(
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
    const parsed = testrunStartWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.startRun(id, parsed.data.branch, parsed.data.params, parsed.data.tmsRunId);
  }

  @Post("projects/:projectId/testruns/:testRunId/rerun")
  async rerun(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    await this.requireProject(id);
    const current = await this.testruns.get(id, requireTestrunId(testRunId));
    if (!current) {
      throw new NotFoundException("Testrun not found");
    }
    return this.startRun(id, current.branch, current.params, current.tmsRunId ?? undefined);
  }

  @Post("projects/:projectId/testruns/:testRunId/cancel")
  async cancel(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    await this.requireProject(id);
    const current = await this.testruns.get(id, requireTestrunId(testRunId));
    if (!current) {
      throw new NotFoundException("Testrun not found");
    }
    const binding = await this.cicdFor(id);
    const jobId = (await this.testruns.cicdJobId(id, current.id)) ?? "";
    if (binding && jobId) {
      try {
        await cancelCicdJob(binding, jobId);
      } catch {
        // Hub still marks the run canceled when CI stop fails.
      }
    }
    return this.testruns.cancel(id, current.id);
  }

  @Delete("projects/:projectId/testruns/:testRunId")
  async remove(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("testRunId") testRunId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    await this.requireProject(id);
    const removed = await this.testruns.remove(id, requireTestrunId(testRunId));
    if (!removed) {
      throw new NotFoundException("Testrun not found");
    }
    return { deleted: true };
  }

  private async startRun(projectId: number, branch: string, params: { name: string; value: string }[], tmsRunId?: string) {
    const binding = await this.cicdFor(projectId);
    if (!binding) {
      throw new BadRequestException("CI integration is not configured");
    }
    const form = await this.forms.getForm(projectId);
    const created = await this.testruns.create({
      projectId,
      tmsRunId,
      branch,
      params,
      formParams: form.params,
    });
    const startParams: Record<string, string> = {};
    for (const param of params) {
      startParams[param.name] = param.value;
    }
    startParams.TEST_RUN_ID = created.id;
    try {
      const jobId = await startCicdJob(binding, branch, startParams);
      await this.testruns.setCicdJobId(projectId, created.id, jobId);
    } catch (error) {
      await this.testruns.failStart(projectId, created.id);
      throw new BadRequestException(error instanceof Error ? error.message : "Could not start the launch");
    }
    return { started: true, testRunId: created.id, branch };
  }

  private requireView(access: Parameters<typeof canViewProject>[0], projectId: number): void {
    if (!canViewProject(access, projectId)) {
      throw new ForbiddenException("Project member only");
    }
  }

  private async requireProject(projectId: number): Promise<void> {
    if (!(await this.testruns.projectExists(projectId))) {
      throw new NotFoundException("Project not found");
    }
  }

  private async cicdFor(projectId: number): Promise<CicdBinding | null> {
    const bound = await this.integrations.listProject(projectId);
    const cicd = bound.find((item) => item.category === "cicd");
    if (!cicd) {
      return null;
    }
    const integration = await this.integrations.get(cicd.integrationId);
    if (!integration) {
      return null;
    }
    return {
      system: integration.system,
      config: integration.config,
      secrets: integration.secrets,
      project: cicd.config,
    };
  }
}
