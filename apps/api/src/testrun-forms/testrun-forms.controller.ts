import { randomUUID } from "node:crypto";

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
} from "@nestjs/common";
import {
  canActInProject,
  canAdminProject,
  canViewProject,
  parseProjectId,
  testrunFormPresetFavoriteWriteSchema,
  testrunFormPresetWriteSchema,
  testrunFormWriteSchema,
  testrunStartWriteSchema,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { IntegrationsStore } from "../integrations/integrations.store.js";
import { listCicdBranches, startCicdJob, type CicdBinding } from "./cicd.js";
import { TestrunFormPresetNameTakenError, TestrunFormsStore } from "./testrun-forms.store.js";

function requireProjectId(value: string): number {
  const id = parseProjectId(value);
  if (id == null) {
    throw new BadRequestException("Invalid request");
  }
  return id;
}

function requireUuid(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new BadRequestException("Invalid request");
  }
  return value;
}

@Controller()
export class TestrunFormsController {
  constructor(
    private readonly forms: TestrunFormsStore,
    private readonly integrations: IntegrationsStore,
    private readonly auth: AuthService,
  ) {}

  @Get("projects/:projectId/testrun-form")
  async getForm(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    this.requireView(session.user.access, id);
    await this.requireProject(id);
    return this.forms.getForm(id);
  }

  @Put("projects/:projectId/testrun-form")
  async saveForm(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    await this.requireProject(id);
    const parsed = testrunFormWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.forms.saveForm(id, parsed.data);
  }

  @Get("projects/:projectId/testrun-form/presets")
  async listPresets(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    this.requireView(session.user.access, id);
    await this.requireProject(id);
    return { presets: await this.forms.listPresets(id, session.user.id) };
  }

  @Post("projects/:projectId/testrun-form/presets")
  async createPreset(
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
    const form = await this.forms.getForm(id);
    if (!form.saved) {
      throw new BadRequestException("Save the default form first");
    }
    const parsed = testrunFormPresetWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    if (parsed.data.visibility === "public" && !canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    try {
      return await this.forms.createPreset(id, session.user.id, parsed.data);
    } catch (error) {
      if (error instanceof TestrunFormPresetNameTakenError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  @Put("projects/:projectId/testrun-form/presets/:presetId")
  async updatePreset(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("presetId") presetId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    await this.requireProject(id);
    const parsed = testrunFormPresetWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const current = await this.forms.getPreset(id, requireUuid(presetId), session.user.id);
    if (!current) {
      throw new NotFoundException("Preset not found");
    }
    this.requirePresetEdit(session.user.access, id, session.user.id, current);
    if (parsed.data.visibility === "public" && !canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    try {
      const updated = await this.forms.updatePreset(id, current.id, session.user.id, parsed.data);
      if (!updated) {
        throw new NotFoundException("Preset not found");
      }
      return updated;
    } catch (error) {
      if (error instanceof TestrunFormPresetNameTakenError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  @Delete("projects/:projectId/testrun-form/presets/:presetId")
  async removePreset(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("presetId") presetId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canActInProject(session.user.access, id)) {
      throw new ForbiddenException("Project worker only");
    }
    await this.requireProject(id);
    const current = await this.forms.getPreset(id, requireUuid(presetId), session.user.id);
    if (!current) {
      throw new NotFoundException("Preset not found");
    }
    this.requirePresetEdit(session.user.access, id, session.user.id, current);
    await this.forms.removePreset(id, current.id);
    return { deleted: true };
  }

  @Put("projects/:projectId/testrun-form/presets/:presetId/favorite")
  async setFavorite(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("presetId") presetId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    this.requireView(session.user.access, id);
    await this.requireProject(id);
    const parsed = testrunFormPresetFavoriteWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const current = await this.forms.getPreset(id, requireUuid(presetId), session.user.id);
    if (!current) {
      throw new NotFoundException("Preset not found");
    }
    await this.forms.setFavorite(session.user.id, current.id, parsed.data.favorite);
    return { ...current, favorite: parsed.data.favorite };
  }

  @Get("projects/:projectId/testrun-form/branches")
  async branches(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    this.requireView(session.user.access, id);
    await this.requireProject(id);
    const binding = await this.cicdFor(id);
    if (!binding) {
      return { branches: [] };
    }
    try {
      return { branches: await listCicdBranches(binding) };
    } catch {
      return { branches: [] };
    }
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
    const binding = await this.cicdFor(id);
    if (!binding) {
      throw new BadRequestException("CI integration is not configured");
    }
    const testRunId = randomUUID();
    const params: Record<string, string> = { TEST_RUN_ID: testRunId };
    for (const param of parsed.data.params) {
      params[param.name] = param.value;
    }
    try {
      await startCicdJob(binding, parsed.data.branch, params);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Could not start the testrun");
    }
    return { started: true, testRunId, branch: parsed.data.branch };
  }

  private requireView(access: Parameters<typeof canViewProject>[0], projectId: number): void {
    if (!canViewProject(access, projectId)) {
      throw new ForbiddenException("Project member only");
    }
  }

  private requirePresetEdit(
    access: Parameters<typeof canAdminProject>[0],
    projectId: number,
    userId: string,
    preset: { visibility: string; ownerId: string },
  ): void {
    if (preset.visibility === "public" && !canAdminProject(access, projectId)) {
      throw new ForbiddenException("Project admin only");
    }
    if (preset.visibility === "personal" && preset.ownerId !== userId) {
      throw new ForbiddenException("Preset owner only");
    }
  }

  private async requireProject(projectId: number): Promise<void> {
    if (!(await this.forms.projectExists(projectId))) {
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
