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
import { canEditTms, canViewProject, parseProjectId, testcaseCreateSchema, testcaseIndexPageRequestSchema, testcaseMoveSchema, testcaseRootSettingsWriteSchema, testcaseSectionDeleteSchema, testcaseSectionMoveSchema, testcaseSectionWriteSchema, testcaseStepTemplateWriteSchema, testcaseWriteSchema } from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { SectionCycleError, SectionDeleteTargetError, TestcasesStore } from "./testcases.store.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function write<T>(action: Promise<T>, conflict: string, dependency = "Section not found in this project") {
  try {
    return await action;
  } catch (error) {
    if (error instanceof SectionCycleError) {
      throw new BadRequestException("A section cannot be moved into itself or one of its subsections");
    }
    const cause = error instanceof Error ? error.cause ?? error : error;
    if (cause && typeof cause === "object" && "code" in cause) {
      if (cause.code === "23505") throw new ConflictException(conflict);
      if (cause.code === "23503") throw new ConflictException(dependency);
    }
    throw error;
  }
}

function requireProjectId(value: string): number {
  const id = parseProjectId(value);
  if (id == null) {
    throw new BadRequestException("Invalid request");
  }
  return id;
}

function requireUuid(value: string): string {
  if (!uuid.test(value)) {
    throw new BadRequestException("Invalid request");
  }
  return value;
}

@Controller()
export class TestcasesController {
  constructor(
    private readonly testcases: TestcasesStore,
    private readonly auth: AuthService,
  ) {}

  @Get("projects/:projectId/testcases")
  async list(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    const id = await this.requireView(cookie, projectId);
    return { cases: await this.testcases.list(id) };
  }

  @Get("projects/:projectId/testcase-index")
  async index(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    return this.testcases.index(await this.requireView(cookie, projectId));
  }

  @Post("projects/:projectId/testcase-index/query")
  async indexPage(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string, @Body() body: unknown) {
    const parsed = testcaseIndexPageRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid testcase index query");
    return this.testcases.indexPage(await this.requireView(cookie, projectId), parsed.data);
  }

  @Get("projects/:projectId/testcase-sections")
  async sections(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    return this.testcases.sections(await this.requireView(cookie, projectId));
  }

  @Get("projects/:projectId/testcase-step-templates")
  async stepTemplates(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    return this.testcases.stepTemplates(await this.requireView(cookie, projectId));
  }

  @Post("projects/:projectId/testcase-step-templates")
  async createStepTemplate(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string, @Body() body: unknown) {
    const id = await this.requireEditor(cookie, projectId);
    const parsed = testcaseStepTemplateWriteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Enter a template name and a valid step");
    return write(this.testcases.createStepTemplate(id, parsed.data), "A step template with this name already exists in this project");
  }

  @Put("projects/:projectId/testcase-step-templates/:templateId")
  async updateStepTemplate(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("templateId") templateId: string,
    @Body() body: unknown,
  ) {
    const { projectId: id, userId } = await this.requireEditorContext(cookie, projectId);
    const parsed = testcaseStepTemplateWriteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Enter a template name and a valid step");
    const updated = await write(
      this.testcases.updateStepTemplate(id, requireUuid(templateId), parsed.data, userId),
      "A step template with this name already exists in this project",
    );
    if (!updated) throw new NotFoundException("Step template not found");
    return updated;
  }

  @Get("projects/:projectId/testcase-root-settings")
  async projectRootSettings(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    const id = await this.requireView(cookie, projectId);
    return this.testcases.projectRootSettings(id);
  }

  @Put("projects/:projectId/testcase-root-settings")
  async setProjectRootSettings(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireEditor(cookie, projectId);
    const parsed = testcaseRootSettingsWriteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Enter a section name and a prefix of up to 6 uppercase letters, digits, dots, hyphens, or underscores");
    return this.testcases.setProjectRootSettings(id, parsed.data);
  }

  @Post("projects/:projectId/testcase-sections")
  async createSection(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string, @Body() body: unknown) {
    const id = await this.requireEditor(cookie, projectId);
    const parsed = testcaseSectionWriteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Enter a section name and a valid parent");
    return write(
      this.testcases.createSection(id, parsed.data),
      "A section with this name already exists inside this parent section. Names only need to be unique within the same parent section.",
    );
  }

  @Put("projects/:projectId/testcase-sections/:sectionId")
  async updateSection(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("sectionId") sectionId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireEditor(cookie, projectId);
    const parsed = testcaseSectionWriteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Enter a section name and a valid parent");
    const updated = await write(
      this.testcases.updateSection(id, requireUuid(sectionId), parsed.data),
      "A section with this name already exists inside this parent section. Names only need to be unique within the same parent section.",
    );
    if (!updated) throw new NotFoundException("Section not found");
    return updated;
  }

  @Put("projects/:projectId/testcase-section-order")
  async moveSection(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireEditor(cookie, projectId);
    const parsed = testcaseSectionMoveSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid section move");
    const moved = await write(
      this.testcases.moveSection(id, parsed.data),
      "A section with this name already exists inside this parent section. Names only need to be unique within the same parent section.",
    );
    if (!moved) throw new NotFoundException("Section or target section not found");
    return moved;
  }

  @Delete("projects/:projectId/testcase-sections/:sectionId")
  async removeSection(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("sectionId") sectionId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireEditor(cookie, projectId);
    const parsed = testcaseSectionDeleteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Choose a valid section migration target");
    try {
      const removed = await this.testcases.removeSection(id, requireUuid(sectionId), parsed.data);
      if (!removed) throw new NotFoundException("Section not found");
      return removed;
    } catch (issue) {
      if (issue instanceof SectionDeleteTargetError) {
        throw new BadRequestException("Testcases must be moved outside the section being deleted");
      }
      throw issue;
    }
  }

  @Get("projects/:projectId/testcases/:caseId")
  async get(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("caseId") caseId: string,
  ) {
    const id = await this.requireView(cookie, projectId);
    const item = (uuid.test(caseId) ? await this.testcases.get(id, caseId) : null) ?? await this.testcases.getByKey(id, caseId);
    if (!item) {
      throw new NotFoundException("Testcase not found");
    }
    return item;
  }

  @Post("projects/:projectId/testcases")
  async create(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const { projectId: id, userId } = await this.requireEditorContext(cookie, projectId);
    const parsed = testcaseCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return write(this.testcases.create(id, parsed.data, userId), "A testcase with this key already exists in this project");
  }

  @Put("projects/:projectId/testcases/:caseId")
  async update(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("caseId") caseId: string,
    @Body() body: unknown,
  ) {
    const { projectId: id, userId } = await this.requireEditorContext(cookie, projectId);
    const parsed = testcaseWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const updated = await write(this.testcases.update(id, requireUuid(caseId), parsed.data, userId), "A testcase with this key already exists in this project");
    if (!updated) {
      throw new NotFoundException("Testcase not found");
    }
    return updated;
  }

  @Put("projects/:projectId/testcase-order")
  async move(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Body() body: unknown,
  ) {
    const id = await this.requireEditor(cookie, projectId);
    const parsed = testcaseMoveSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid test case move");
    const moved = await this.testcases.move(id, parsed.data.caseId, parsed.data.sectionId, parsed.data.beforeCaseId);
    if (!moved) throw new NotFoundException("Test case or target section not found");
    return moved;
  }

  @Delete("projects/:projectId/testcases/:caseId")
  async remove(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("caseId") caseId: string,
  ) {
    const id = await this.requireEditor(cookie, projectId);
    const removed = await write(this.testcases.remove(id, requireUuid(caseId)), "Cannot delete test case", "This case is used in a test run");
    if (!removed) {
      throw new NotFoundException("Testcase not found");
    }
    return { deleted: true };
  }

  private async requireEditor(cookie: string | undefined, projectId: string): Promise<number> {
    return (await this.requireEditorContext(cookie, projectId)).projectId;
  }

  private async requireEditorContext(cookie: string | undefined, projectId: string): Promise<{ projectId: number; userId: string }> {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canEditTms(session.user.access, id)) throw new ForbiddenException("Test case editor access required");
    if (!(await this.testcases.projectExists(id))) throw new NotFoundException("Project not found");
    return { projectId: id, userId: session.userId };
  }

  private async requireView(cookie: string | undefined, projectId: string): Promise<number> {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canViewProject(session.user.access, id)) {
      throw new ForbiddenException("Project member only");
    }
    if (!(await this.testcases.projectExists(id))) {
      throw new NotFoundException("Project not found");
    }
    return id;
  }
}
