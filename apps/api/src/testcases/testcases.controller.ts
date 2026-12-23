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
  Put,
} from "@nestjs/common";
import { canAdminProject, canViewProject, parseProjectId, testcaseWriteSchema } from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { TestcasesStore } from "./testcases.store.js";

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

  @Get("projects/:projectId/testcases/:caseId")
  async get(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("caseId") caseId: string,
  ) {
    const id = await this.requireView(cookie, projectId);
    const item = (await this.testcases.get(id, caseId)) ?? (await this.testcases.getByKey(id, decodeURIComponent(caseId)));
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
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    const parsed = testcaseWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.testcases.create(id, parsed.data);
  }

  @Put("projects/:projectId/testcases/:caseId")
  async update(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("caseId") caseId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    const parsed = testcaseWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const updated = await this.testcases.update(id, requireUuid(caseId), parsed.data);
    if (!updated) {
      throw new NotFoundException("Testcase not found");
    }
    return updated;
  }

  @Delete("projects/:projectId/testcases/:caseId")
  async remove(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("caseId") caseId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    const removed = await this.testcases.remove(id, requireUuid(caseId));
    if (!removed) {
      throw new NotFoundException("Testcase not found");
    }
    return { deleted: true };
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
