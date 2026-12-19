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
  canAdminProject,
  canOpenAdmin,
  canViewProject,
  defaultTemplates,
  integrationCheckWriteSchema,
  integrationSystem,
  integrationWriteSchema,
  mergeSecrets,
  missingRequiredFields,
  parseProjectId,
  projectIntegrationWriteSchema,
  splitSystemFields,
} from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { checkIntegrationConnection } from "./check.js";
import { IntegrationNameTakenError, IntegrationsStore } from "./integrations.store.js";

function requireUuid(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new BadRequestException("Invalid request");
  }
  return value;
}

function requireProjectId(value: string): number {
  const id = parseProjectId(value);
  if (id == null) {
    throw new BadRequestException("Invalid request");
  }
  return id;
}

@Controller()
export class IntegrationsController {
  constructor(
    private readonly integrations: IntegrationsStore,
    private readonly auth: AuthService,
  ) {}

  @Get("integrations")
  async list(@Headers("cookie") cookie: string | undefined) {
    const session = await requireSession(this.auth, cookie);
    if (!canOpenAdmin(session.user.access)) {
      throw new ForbiddenException("Admin only");
    }
    return { integrations: await this.integrations.list() };
  }

  @Post("integrations/check")
  async checkDraft(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = integrationCheckWriteSchema.safeParse(body);
    if (!parsed.success || !parsed.data.system) {
      throw new BadRequestException("Invalid request");
    }
    return checkIntegrationConnection({
      system: parsed.data.system,
      config: parsed.data.config ?? {},
      secrets: parsed.data.secrets ?? {},
      project: parsed.data.project,
    });
  }

  @Post("integrations")
  async create(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = integrationWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const system = integrationSystem(parsed.data.system);
    if (!system) {
      throw new BadRequestException("Invalid request");
    }
    const split = splitSystemFields(system, { ...parsed.data.config, ...parsed.data.secrets });
    const missing = missingRequiredFields(system.globalFields, { ...split.config, ...split.secrets });
    if (missing.length > 0) {
      throw new BadRequestException(`Missing ${missing.join(", ")}`);
    }
    try {
      return await this.integrations.create({
        ...parsed.data,
        config: split.config,
        secrets: split.secrets,
        templates: { ...defaultTemplates(system), ...parsed.data.templates },
      });
    } catch (error) {
      if (error instanceof IntegrationNameTakenError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  @Get("integrations/:id")
  async get(@Headers("cookie") cookie: string | undefined, @Param("id") id: string) {
    const session = await requireSession(this.auth, cookie);
    if (!canOpenAdmin(session.user.access)) {
      throw new ForbiddenException("Admin only");
    }
    const record = await this.integrations.get(requireUuid(id));
    if (!record) {
      throw new NotFoundException("Integration not found");
    }
    const { secrets: _secrets, ...publicRecord } = record;
    return publicRecord;
  }

  @Put("integrations/:id")
  async update(@Headers("cookie") cookie: string | undefined, @Param("id") id: string, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = integrationWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const current = await this.integrations.get(requireUuid(id));
    if (!current) {
      throw new NotFoundException("Integration not found");
    }
    const system = integrationSystem(parsed.data.system);
    if (!system) {
      throw new BadRequestException("Invalid request");
    }
    const split = splitSystemFields(system, { ...parsed.data.config, ...parsed.data.secrets });
    const secrets =
      parsed.data.system === current.system ? mergeSecrets(current.secrets, split.secrets) : split.secrets;
    const missing = missingRequiredFields(system.globalFields, { ...split.config, ...secrets });
    if (missing.length > 0) {
      throw new BadRequestException(`Missing ${missing.join(", ")}`);
    }
    try {
      const updated = await this.integrations.update(id, {
        ...parsed.data,
        config: split.config,
        secrets,
        templates: { ...defaultTemplates(system), ...parsed.data.templates },
      });
      if (!updated) {
        throw new NotFoundException("Integration not found");
      }
      return updated;
    } catch (error) {
      if (error instanceof IntegrationNameTakenError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  @Post("integrations/:id/check")
  async checkSaved(@Headers("cookie") cookie: string | undefined, @Param("id") id: string, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const current = await this.integrations.get(requireUuid(id));
    if (!current) {
      throw new NotFoundException("Integration not found");
    }
    const parsed = integrationCheckWriteSchema.safeParse(body ?? {});
    const override = parsed.success ? parsed.data : {};
    const system = override.system ?? current.system;
    const sameSystem = system === current.system;
    return checkIntegrationConnection({
      system,
      config: sameSystem ? { ...current.config, ...override.config } : (override.config ?? {}),
      secrets: sameSystem ? mergeSecrets(current.secrets, override.secrets) : (override.secrets ?? {}),
    });
  }

  @Delete("integrations/:id")
  async remove(@Headers("cookie") cookie: string | undefined, @Param("id") id: string) {
    const session = await requireSession(this.auth, cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const removed = await this.integrations.remove(requireUuid(id));
    if (!removed) {
      throw new NotFoundException("Integration not found");
    }
    return { ok: true };
  }

  @Get("projects/:projectId/integrations")
  async listProject(@Headers("cookie") cookie: string | undefined, @Param("projectId") projectId: string) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canViewProject(session.user.access, id)) {
      throw new ForbiddenException("Project member only");
    }
    return { integrations: await this.integrations.listProject(id) };
  }

  @Put("projects/:projectId/integrations/:integrationId")
  async saveProject(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("integrationId") integrationId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    const parsed = projectIntegrationWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const integration = await this.integrations.get(requireUuid(integrationId));
    if (!integration) {
      throw new NotFoundException("Integration not found");
    }
    const system = integrationSystem(integration.system);
    if (!system) {
      throw new BadRequestException("Invalid request");
    }
    const missing = missingRequiredFields(system.projectFields, parsed.data.config);
    if (missing.length > 0) {
      throw new BadRequestException(`Missing ${missing.join(", ")}`);
    }
    const saved = await this.integrations.saveProject(id, integration.id, parsed.data.config);
    if (!saved) {
      throw new NotFoundException("Project not found");
    }
    return saved;
  }

  @Post("projects/:projectId/integrations/:integrationId/check")
  async checkProject(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("integrationId") integrationId: string,
    @Body() body: unknown,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    const integration = await this.integrations.get(requireUuid(integrationId));
    if (!integration) {
      throw new NotFoundException("Integration not found");
    }
    const parsed = projectIntegrationWriteSchema.safeParse(body ?? { config: {} });
    return checkIntegrationConnection({
      system: integration.system,
      config: integration.config,
      secrets: integration.secrets,
      project: parsed.success ? parsed.data.config : {},
    });
  }

  @Delete("projects/:projectId/integrations/:integrationId")
  async removeProject(
    @Headers("cookie") cookie: string | undefined,
    @Param("projectId") projectId: string,
    @Param("integrationId") integrationId: string,
  ) {
    const session = await requireSession(this.auth, cookie);
    const id = requireProjectId(projectId);
    if (!canAdminProject(session.user.access, id)) {
      throw new ForbiddenException("Project admin only");
    }
    const removed = await this.integrations.removeProject(id, requireUuid(integrationId));
    if (!removed) {
      throw new NotFoundException("Project integration not found");
    }
    return { ok: true };
  }
}
