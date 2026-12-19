import { randomUUID } from "node:crypto";

import {
  defaultTemplates,
  integrationSystem,
  isIntegrationSystem,
  publicSecretsSet,
  type IntegrationRecord,
  type IntegrationTemplates,
  type IntegrationWrite,
  type ProjectIntegrationRecord,
} from "@qamelot/contracts";
import { and, asc, eq } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { integrations, projectIntegrations, projects } from "../db/schema.js";

export class IntegrationNameTakenError extends Error {
  constructor() {
    super("Integration name is already taken");
  }
}

function asMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item === "string") {
      result[key] = item;
    }
  }
  return result;
}

function asTemplates(value: unknown): IntegrationTemplates {
  return asMap(value);
}

export class IntegrationsStore {
  constructor(private readonly db: AppDatabase) {}

  async list(): Promise<IntegrationRecord[]> {
    const rows = await this.db.select().from(integrations).orderBy(asc(integrations.name));
    return rows.flatMap((row) => {
      const record = this.toPublic(row);
      return record ? [record] : [];
    });
  }

  async get(id: string): Promise<(IntegrationRecord & { secrets: Record<string, string> }) | null> {
    const rows = await this.db.select().from(integrations).where(eq(integrations.id, id)).limit(1);
    const row = rows[0];
    if (!row || !isIntegrationSystem(row.system)) {
      return null;
    }
    const system = integrationSystem(row.system);
    if (!system) {
      return null;
    }
    return {
      ...this.toPublic(row)!,
      secrets: asMap(row.secrets),
    };
  }

  async create(input: IntegrationWrite & { secrets: Record<string, string> }): Promise<IntegrationRecord> {
    const system = integrationSystem(input.system);
    if (!system) {
      throw new Error("Unknown integration system");
    }
    await this.assertNameFree(input.name);
    const id = randomUUID();
    await this.db.insert(integrations).values({
      id,
      name: input.name,
      system: input.system,
      category: system.category,
      config: input.config,
      secrets: input.secrets,
      templates: { ...defaultTemplates(system), ...input.templates },
    });
    const created = await this.get(id);
    if (!created) {
      throw new Error("Could not create integration");
    }
    const { secrets: _secrets, ...record } = created;
    return record;
  }

  async update(
    id: string,
    input: IntegrationWrite & { secrets: Record<string, string> },
  ): Promise<IntegrationRecord | null> {
    const current = await this.get(id);
    if (!current) {
      return null;
    }
    await this.assertNameFree(input.name, id);
    const system = integrationSystem(input.system);
    if (!system) {
      throw new Error("Unknown integration system");
    }
    await this.db
      .update(integrations)
      .set({
        name: input.name,
        system: input.system,
        category: system.category,
        config: input.config,
        secrets: input.secrets,
        templates: { ...defaultTemplates(system), ...input.templates },
      })
      .where(eq(integrations.id, id));
    if (input.system !== current.system) {
      await this.db
        .update(projectIntegrations)
        .set({ config: {} })
        .where(eq(projectIntegrations.integrationId, id));
    }
    const updated = await this.get(id);
    if (!updated) {
      return null;
    }
    const { secrets: _secrets, ...record } = updated;
    return record;
  }

  async remove(id: string): Promise<boolean> {
    const current = await this.get(id);
    if (!current) {
      return false;
    }
    await this.db.delete(projectIntegrations).where(eq(projectIntegrations.integrationId, id));
    await this.db.delete(integrations).where(eq(integrations.id, id));
    return true;
  }

  async listProject(projectId: number): Promise<ProjectIntegrationRecord[]> {
    const rows = await this.db
      .select({
        projectId: projectIntegrations.projectId,
        integrationId: projectIntegrations.integrationId,
        config: projectIntegrations.config,
        name: integrations.name,
        system: integrations.system,
        category: integrations.category,
        globalConfig: integrations.config,
        templates: integrations.templates,
      })
      .from(projectIntegrations)
      .innerJoin(integrations, eq(projectIntegrations.integrationId, integrations.id))
      .where(eq(projectIntegrations.projectId, projectId))
      .orderBy(asc(integrations.name));
    return rows.flatMap((row) => {
      if (!isIntegrationSystem(row.system)) {
        return [];
      }
      const system = integrationSystem(row.system);
      if (!system) {
        return [];
      }
      return [
        {
          projectId: row.projectId,
          integrationId: row.integrationId,
          name: row.name,
          system: row.system,
          category: system.category,
          config: asMap(row.config),
          globalConfig: asMap(row.globalConfig),
          templates: asTemplates(row.templates),
        },
      ];
    });
  }

  async saveProject(
    projectId: number,
    integrationId: string,
    config: Record<string, string>,
  ): Promise<ProjectIntegrationRecord | null> {
    const project = await this.db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    const integration = await this.get(integrationId);
    if (!project[0] || !integration) {
      return null;
    }
    const existing = await this.db
      .select()
      .from(projectIntegrations)
      .where(and(eq(projectIntegrations.projectId, projectId), eq(projectIntegrations.integrationId, integrationId)))
      .limit(1);
    if (existing[0]) {
      await this.db
        .update(projectIntegrations)
        .set({ config })
        .where(and(eq(projectIntegrations.projectId, projectId), eq(projectIntegrations.integrationId, integrationId)));
    } else {
      await this.db.insert(projectIntegrations).values({ projectId, integrationId, config });
    }
    const list = await this.listProject(projectId);
    return list.find((item) => item.integrationId === integrationId) ?? null;
  }

  async removeProject(projectId: number, integrationId: string): Promise<boolean> {
    const existing = await this.db
      .select()
      .from(projectIntegrations)
      .where(and(eq(projectIntegrations.projectId, projectId), eq(projectIntegrations.integrationId, integrationId)))
      .limit(1);
    if (!existing[0]) {
      return false;
    }
    await this.db
      .delete(projectIntegrations)
      .where(and(eq(projectIntegrations.projectId, projectId), eq(projectIntegrations.integrationId, integrationId)));
    return true;
  }

  private async assertNameFree(name: string, exceptId?: string): Promise<void> {
    const rows = await this.db.select({ id: integrations.id }).from(integrations).where(eq(integrations.name, name)).limit(1);
    if (rows[0] && rows[0].id !== exceptId) {
      throw new IntegrationNameTakenError();
    }
  }

  private toPublic(row: typeof integrations.$inferSelect): IntegrationRecord | null {
    if (!isIntegrationSystem(row.system)) {
      return null;
    }
    const system = integrationSystem(row.system);
    if (!system) {
      return null;
    }
    return {
      id: row.id,
      name: row.name,
      system: row.system,
      category: system.category,
      config: asMap(row.config),
      secretsSet: publicSecretsSet(system, asMap(row.secrets)),
      templates: asTemplates(row.templates),
    };
  }
}
