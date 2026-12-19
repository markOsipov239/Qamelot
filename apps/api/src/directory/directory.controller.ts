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
import {
  canAdminProject,
  canOpenProjectPage,
  canViewProject,
  createUserSchema,
  globalAdminSchema,
  groupGrantSchema,
  groupMemberSchema,
  groupWriteSchema,
  parseProjectId,
  projectWriteSchema,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { hashPassword } from "../auth/password.js";
import { requireSession } from "../auth/session.js";
import { DirectoryStore } from "./directory.store.js";
import { visibleUsers } from "./visible-users.js";

function requireProjectId(value: string): number {
  const id = parseProjectId(value);
  if (id == null) {
    throw new BadRequestException("Invalid request");
  }
  return id;
}

@Controller()
export class DirectoryController {
  constructor(
    private readonly directory: DirectoryStore,
    private readonly auth: AuthService,
  ) {}

  @Get("projects")
  async projects(@Headers("cookie") cookie: string | undefined) {
    const session = await requireSession(this.auth, cookie);
    const projects = await this.directory.listProjects();
    return {
      projects: session.user.access.globalAdmin
        ? projects
        : projects.filter((project) => canViewProject(session.user.access, project.id)),
    };
  }

  @Post("projects")
  async createProject(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = projectWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.directory.createProject(parsed.data);
  }

  @Put("projects/:id")
  async updateProject(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") rawId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(rawId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    const parsed = projectWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const project = await this.directory.updateProject(id, parsed.data);
    if (!project) {
      throw new NotFoundException("Project not found");
    }
    return project;
  }

  @Delete("projects/:id")
  async deleteProject(@Headers("cookie") cookie: string | undefined, @Param("id") rawId: string) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const deleted = await this.directory.deleteProject(requireProjectId(rawId));
    if (!deleted) {
      throw new NotFoundException("Project not found");
    }
    return { ok: true };
  }

  @Get("users")
  async users(@Headers("cookie") cookie: string | undefined) {
    const session = await requireSession(this.auth, cookie);
    if (!canOpenProjectPage(session.user.access)) {
      throw new ForbiddenException("Project admin only");
    }
    return { users: visibleUsers(await this.directory.listUsers(), session.user.access) };
  }

  @Post("users")
  async createUser(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.directory.createLocalUser(parsed.data.username, await hashPassword(parsed.data.password));
  }

  @Put("users/:id/admin")
  async setAdmin(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const parsed = globalAdminSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    if (!parsed.data.globalAdmin && !session.user.access.superadmin) {
      throw new ForbiddenException("Superadmin only");
    }
    if (parsed.data.globalAdmin && !session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    await this.directory.setGlobalAdmin(id, parsed.data.globalAdmin);
    return { ok: true };
  }

  @Put("users/:id/projects/:projectId")
  async setProjectAdmin(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") id: string,
    @Param("projectId") rawProjectId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const projectId = requireProjectId(rawProjectId);
    if (!canAdminProject(session.user.access, projectId)) {
      throw new ForbiddenException("Project admin only");
    }
    const parsed = globalAdminSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    await this.directory.setProjectAdmin(id, projectId, parsed.data.globalAdmin);
    return { ok: true };
  }

  @Get("groups")
  async groups(@Headers("cookie") cookie: string | undefined) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    return { groups: await this.directory.listGroups() };
  }

  @Post("groups")
  async createGroup(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = groupWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.directory.createGroup(parsed.data.name);
  }

  @Post("groups/:id/members")
  async addMember(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = groupMemberSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    await this.directory.addGroupMember(id, parsed.data.userId);
    return { ok: true };
  }

  @Put("groups/:id/grants")
  async setGrants(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = groupGrantSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    if (parsed.data.globalAdmin && !session.user.access.superadmin) {
      const current = (await this.directory.listGroups()).find((group) => group.id === id);
      if (!current?.globalAdmin) {
        throw new ForbiddenException("Superadmin only");
      }
    }
    await this.directory.setGroupGrants(id, parsed.data.globalAdmin, parsed.data.projectIds);
    return { ok: true };
  }
}
