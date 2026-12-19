import { randomUUID } from "node:crypto";

import {
  emptyTestrunForm,
  sortTestrunFormPresets,
  testrunFormParamSchema,
  testrunFormPresetVisibilities,
  type TestrunForm,
  type TestrunFormParam,
  type TestrunFormPreset,
  type TestrunFormPresetVisibility,
  type TestrunFormWrite,
} from "@qamelot/contracts";
import { and, eq } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { projects, testrunFormPresetFavorites, testrunFormPresets, testrunForms } from "../db/schema.js";

export class TestrunFormPresetNameTakenError extends Error {
  constructor() {
    super("A preset with this name already exists");
  }
}

export class TestrunFormsStore {
  constructor(private readonly db: AppDatabase) {}

  async projectExists(projectId: number): Promise<boolean> {
    const rows = await this.db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    return Boolean(rows[0]);
  }

  async getForm(projectId: number): Promise<TestrunForm> {
    const rows = await this.db.select().from(testrunForms).where(eq(testrunForms.projectId, projectId)).limit(1);
    const row = rows[0];
    if (!row) {
      return emptyTestrunForm();
    }
    return { defaultBranch: row.defaultBranch, params: parseParams(row.params), saved: true };
  }

  async saveForm(projectId: number, input: TestrunFormWrite): Promise<TestrunForm> {
    const current = await this.db.select({ projectId: testrunForms.projectId }).from(testrunForms).where(eq(testrunForms.projectId, projectId)).limit(1);
    if (current[0]) {
      await this.db
        .update(testrunForms)
        .set({ defaultBranch: input.defaultBranch, params: input.params })
        .where(eq(testrunForms.projectId, projectId));
    } else {
      await this.db.insert(testrunForms).values({
        projectId,
        defaultBranch: input.defaultBranch,
        params: input.params,
      });
    }
    return this.getForm(projectId);
  }

  async listPresets(projectId: number, userId: string): Promise<TestrunFormPreset[]> {
    const rows = await this.db.select().from(testrunFormPresets).where(eq(testrunFormPresets.projectId, projectId));
    const favorites = await this.db
      .select({ presetId: testrunFormPresetFavorites.presetId })
      .from(testrunFormPresetFavorites)
      .where(eq(testrunFormPresetFavorites.userId, userId));
    const favoriteIds = new Set(favorites.map((item) => item.presetId));
    return sortTestrunFormPresets(
      rows.flatMap((row) => {
        const preset = toPreset(row, favoriteIds.has(row.id));
        if (!preset) {
          return [];
        }
        if (preset.visibility === "personal" && preset.ownerId !== userId) {
          return [];
        }
        return [preset];
      }),
    );
  }

  async getPreset(projectId: number, presetId: string, userId: string): Promise<TestrunFormPreset | null> {
    const rows = await this.db
      .select()
      .from(testrunFormPresets)
      .where(and(eq(testrunFormPresets.projectId, projectId), eq(testrunFormPresets.id, presetId)))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return null;
    }
    const favorite = await this.isFavorite(userId, presetId);
    const preset = toPreset(row, favorite);
    if (!preset) {
      return null;
    }
    if (preset.visibility === "personal" && preset.ownerId !== userId) {
      return null;
    }
    return preset;
  }

  async createPreset(
    projectId: number,
    ownerId: string,
    input: TestrunFormWrite & { name: string; visibility: TestrunFormPresetVisibility },
  ): Promise<TestrunFormPreset> {
    await this.assertNameFree(projectId, ownerId, input.name, input.visibility);
    const id = randomUUID();
    await this.db.insert(testrunFormPresets).values({
      id,
      projectId,
      name: input.name,
      visibility: input.visibility,
      ownerId,
      defaultBranch: input.defaultBranch,
      params: input.params,
    });
    const created = await this.getPreset(projectId, id, ownerId);
    if (!created) {
      throw new Error("Could not create the preset");
    }
    return created;
  }

  async updatePreset(
    projectId: number,
    presetId: string,
    userId: string,
    input: TestrunFormWrite & { name: string; visibility: TestrunFormPresetVisibility },
  ): Promise<TestrunFormPreset | null> {
    const current = await this.getPreset(projectId, presetId, userId);
    if (!current) {
      return null;
    }
    await this.assertNameFree(projectId, current.ownerId, input.name, input.visibility, presetId);
    await this.db
      .update(testrunFormPresets)
      .set({
        name: input.name,
        visibility: input.visibility,
        defaultBranch: input.defaultBranch,
        params: input.params,
      })
      .where(eq(testrunFormPresets.id, presetId));
    return this.getPreset(projectId, presetId, userId);
  }

  async removePreset(projectId: number, presetId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: testrunFormPresets.id })
      .from(testrunFormPresets)
      .where(and(eq(testrunFormPresets.projectId, projectId), eq(testrunFormPresets.id, presetId)))
      .limit(1);
    if (!rows[0]) {
      return false;
    }
    await this.db.delete(testrunFormPresetFavorites).where(eq(testrunFormPresetFavorites.presetId, presetId));
    await this.db.delete(testrunFormPresets).where(eq(testrunFormPresets.id, presetId));
    return true;
  }

  async setFavorite(userId: string, presetId: string, favorite: boolean): Promise<void> {
    if (favorite) {
      const existing = await this.isFavorite(userId, presetId);
      if (!existing) {
        await this.db.insert(testrunFormPresetFavorites).values({ userId, presetId });
      }
      return;
    }
    await this.db
      .delete(testrunFormPresetFavorites)
      .where(and(eq(testrunFormPresetFavorites.userId, userId), eq(testrunFormPresetFavorites.presetId, presetId)));
  }

  private async isFavorite(userId: string, presetId: string): Promise<boolean> {
    const rows = await this.db
      .select({ presetId: testrunFormPresetFavorites.presetId })
      .from(testrunFormPresetFavorites)
      .where(and(eq(testrunFormPresetFavorites.userId, userId), eq(testrunFormPresetFavorites.presetId, presetId)))
      .limit(1);
    return Boolean(rows[0]);
  }

  private async assertNameFree(
    projectId: number,
    ownerId: string,
    name: string,
    visibility: TestrunFormPresetVisibility,
    exceptId?: string,
  ): Promise<void> {
    const rows = await this.db.select().from(testrunFormPresets).where(eq(testrunFormPresets.projectId, projectId));
    const taken = rows.some((row) => {
      if (exceptId && row.id === exceptId) {
        return false;
      }
      if (row.name !== name || row.visibility !== visibility) {
        return false;
      }
      return visibility === "public" || row.ownerId === ownerId;
    });
    if (taken) {
      throw new TestrunFormPresetNameTakenError();
    }
  }
}

function parseParams(value: unknown): TestrunFormParam[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    const parsed = testrunFormParamSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

function toPreset(
  row: typeof testrunFormPresets.$inferSelect,
  favorite: boolean,
): TestrunFormPreset | null {
  if (!(testrunFormPresetVisibilities as readonly string[]).includes(row.visibility)) {
    return null;
  }
  return {
    id: row.id,
    projectId: row.projectId,
    ownerId: row.ownerId,
    name: row.name,
    visibility: row.visibility as TestrunFormPresetVisibility,
    defaultBranch: row.defaultBranch,
    params: parseParams(row.params),
    favorite,
  };
}
