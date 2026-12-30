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
  canManageGroup,
  canOpenProjectPage,
  canViewProject,
  createUserSchema,
  groupUpdateSchema,
  groupWriteSchema,
  parseProjectId,
  projectAccessWriteSchema,
  projectWriteSchema,
  userRolesWriteSchema,
  userWriteSchema,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { hashPassword } from "../auth/password.js";
import { requireSession } from "../auth/session.js";
import { DirectoryStore, UsernameTakenError } from "./directory.store.js";
import { visibleGroups, visibleUsers } from "./visible-users.js";

function requireProjectId(value: string): number {
  const id = parseProjectId(value);
  if (id == null) {
    throw new BadRequestException("Invalid request");
  }
  return id;
}

function requireUserId(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new BadRequestException("Invalid request");
  }
  return value;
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

  @Get("projects/:id/access")
  async projectAccess(@Headers("cookie") cookie: string | undefined, @Param("id") rawId: string) {
    const { user } = await requireSession(this.auth, cookie);
    const id = requireProjectId(rawId);
    if (!canAdminProject(user.access, id)) throw new ForbiddenException("Project admin only");
    const access = await this.directory.getProjectAccess(id, user.access);
    if (!access) throw new NotFoundException("Project not found");
    return access;
  }

  @Put("projects/:id/access")
  async setProjectAccess(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") rawId: string,
    @Body() body: unknown,
  ) {
    const { user } = await requireSession(this.auth, cookie);
    const id = requireProjectId(rawId);
    if (!canAdminProject(user.access, id)) throw new ForbiddenException("Project admin only");
    const parsed = projectAccessWriteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Invalid role or collaborator");
    const access = await this.directory.getProjectAccess(id, user.access);
    if (!access) throw new NotFoundException("Project not found");
    const { kind, id: targetId } = parsed.data;
    const allowed = kind === "user"
      ? access.users.some((item) => item.id === targetId)
      : access.groups.some((item) => item.id === targetId && item.editable);
    if (!allowed || !await this.directory.setProjectAccess(id, parsed.data, user.access)) {
      throw new ForbiddenException("You cannot change access for this collaborator");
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
    try {
      return await this.directory.createLocalUser(
        parsed.data.username,
        await hashPassword(parsed.data.password),
        parsed.data.displayName,
        parsed.data.avatar,
        parsed.data.email,
      );
    } catch (error) {
      if (error instanceof UsernameTakenError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Get("users/:id")
  async user(@Headers("cookie") cookie: string | undefined, @Param("id") rawId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireUserId(rawId);
    const profile = await this.directory.getUser(id);
    if (!profile) {
      throw new NotFoundException("User not found");
    }
    if (session.user.access.globalAdmin || session.userId === id) return profile;
    const { email: _email, ...publicProfile } = profile;
    return publicProfile;
  }

  @Put("users/:id")
  async updateUser(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") rawId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = userWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`).join("; "));
    }
    try {
      const password = parsed.data.password?.trim() ? await hashPassword(parsed.data.password) : undefined;
      const profile = await this.directory.updateUser(requireUserId(rawId), parsed.data, password);
      if (!profile) {
        throw new NotFoundException("User not found");
      }
      return profile;
    } catch (error) {
      if (error instanceof UsernameTakenError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Delete("users/:id")
  async deleteUser(@Headers("cookie") cookie: string | undefined, @Param("id") rawId: string) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const id = requireUserId(rawId);
    if (id === session.userId) {
      throw new BadRequestException("You cannot delete your own account");
    }
    const roles = await this.directory.getUserRoles(id);
    if (!roles) {
      throw new NotFoundException("User not found");
    }
    if (roles.superadmin) {
      throw new ForbiddenException("Superadmin cannot be deleted");
    }
    const deleted = await this.directory.deleteUser(id);
    if (!deleted) {
      throw new NotFoundException("User not found");
    }
    return { ok: true };
  }

  @Get("users/:id/roles")
  async userRoles(@Headers("cookie") cookie: string | undefined, @Param("id") rawId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireUserId(rawId);
    await this.requireVisibleUser(session.user.access, session.userId, id);
    const roles = await this.directory.getUserRoles(id);
    if (!roles) {
      throw new NotFoundException("User not found");
    }
    return roles;
  }

  @Put("users/:id/roles")
  async setUserRoles(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") rawId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    if (!canOpenProjectPage(session.user.access)) {
      throw new ForbiddenException("Project admin only");
    }
    const parsed = userRolesWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`).join("; "));
    }
    const id = requireUserId(rawId);
    await this.requireVisibleUser(session.user.access, session.userId, id);
    const roles = await this.directory.setUserRoles(id, parsed.data, session.user.access);
    if (!roles) {
      throw new NotFoundException("User not found");
    }
    return roles;
  }

  @Get("groups")
  async groups(@Headers("cookie") cookie: string | undefined) {
    const session = await requireSession(this.auth, cookie);
    if (!canOpenProjectPage(session.user.access)) {
      throw new ForbiddenException("Project admin only");
    }
    return { groups: visibleGroups(await this.directory.listGroups(), session.user.access) };
  }

  @Post("groups")
  async createGroup(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!canOpenProjectPage(session.user.access)) {
      throw new ForbiddenException("Project admin only");
    }
    const parsed = groupWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.directory.createGroup(parsed.data.name);
  }

  @Get("groups/:id")
  async group(@Headers("cookie") cookie: string | undefined, @Param("id") rawId: string) {
    const session = await requireSession(this.auth, cookie);
    const group = await this.requireVisibleGroup(session.user.access, requireUserId(rawId));
    return group;
  }

  @Put("groups/:id")
  async updateGroup(
    @Headers("cookie") cookie: string | undefined,
    @Param("id") rawId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireUserId(rawId);
    const current = await this.requireVisibleGroup(session.user.access, id);
    if (!canManageGroup(session.user.access, current)) {
      throw new ForbiddenException("You cannot edit this group");
    }
    const parsed = groupUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const group = await this.directory.updateGroup(id, parsed.data, session.user.access);
    if (!group) {
      throw new NotFoundException("Group not found");
    }
    return group;
  }

  @Delete("groups/:id")
  async deleteGroup(@Headers("cookie") cookie: string | undefined, @Param("id") rawId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireUserId(rawId);
    const current = await this.requireVisibleGroup(session.user.access, id);
    if (!canManageGroup(session.user.access, current)) {
      throw new ForbiddenException("You cannot delete this group");
    }
    const deleted = await this.directory.deleteGroup(id);
    if (!deleted) {
      throw new NotFoundException("Group not found");
    }
    return { ok: true };
  }

  private async requireVisibleUser(access: Parameters<typeof visibleUsers>[1], actorId: string, id: string) {
    if (id === actorId || access.globalAdmin) {
      return;
    }
    if (!canOpenProjectPage(access)) {
      throw new ForbiddenException("Project admin only");
    }
    const visible = visibleUsers(await this.directory.listUsers(), access);
    if (!visible.some((user) => user.id === id)) {
      throw new ForbiddenException("Project admin only");
    }
  }

  private async requireVisibleGroup(access: Parameters<typeof visibleGroups>[1], id: string) {
    if (!canOpenProjectPage(access)) {
      throw new ForbiddenException("Project admin only");
    }
    const group = await this.directory.getGroup(id);
    if (!group) {
      throw new NotFoundException("Group not found");
    }
    if (!visibleGroups([group], access).some((item) => item.id === id)) {
      throw new ForbiddenException("Project admin only");
    }
    return group;
  }
}
