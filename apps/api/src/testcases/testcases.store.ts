import { randomUUID } from "node:crypto";

import { normalizeTestcaseCustomFieldValues, type Testcase, type TestcaseCreate, type TestcaseIndexItem, type TestcaseIndexPage, type TestcaseIndexPageRequest, type TestcaseSection, type TestcaseSectionDelete, type TestcaseSectionMove, type TestcaseSectionWrite, type TestcaseStep, type TestcaseStepTemplate, type TestcaseStepTemplateWrite, type TestcaseWrite } from "@qamelot/contracts";
import { and, asc, eq, inArray, isNull, max, sql } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { projects, testcaseKeyCounters, testcases, testcaseSections, testcaseStepTemplates, users } from "../db/schema.js";
import { splitIndexPage } from "./index-pagination.js";

export class SectionCycleError extends Error {}
export class SectionDeleteTargetError extends Error {}

export class TestcasesStore {
  constructor(private readonly db: AppDatabase) {}

  async projectExists(projectId: number): Promise<boolean> {
    const rows = await this.db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    return Boolean(rows[0]);
  }

  async projectRootSettings(projectId: number): Promise<{ name: string; prefix: string | null }> {
    const [project] = await this.db.select({ name: projects.testcaseRootSectionName, prefix: projects.testcaseKeyPrefix })
      .from(projects).where(eq(projects.id, projectId)).limit(1);
    return { name: project?.name ?? "All cases", prefix: project?.prefix ?? null };
  }

  async setProjectRootSettings(projectId: number, settings: { name: string; prefix: string | null }): Promise<{ name: string; prefix: string | null }> {
    const [project] = await this.db.update(projects)
      .set({ testcaseRootSectionName: settings.name, testcaseKeyPrefix: settings.prefix })
      .where(eq(projects.id, projectId))
      .returning({ name: projects.testcaseRootSectionName, prefix: projects.testcaseKeyPrefix });
    return { name: project?.name ?? settings.name, prefix: project?.prefix ?? settings.prefix };
  }

  async list(projectId: number): Promise<Testcase[]> {
    const rows = await this.db.select().from(testcases).where(eq(testcases.projectId, projectId))
      .orderBy(asc(testcases.sectionId), asc(testcases.sortOrder), asc(testcases.caseKey));
    return this.toCases(rows);
  }

  async index(projectId: number): Promise<TestcaseIndexItem[]> {
    const { id, sectionId, sortOrder, caseKey, title, team, tags, automationStatus, status } = testcases;
    const rows = await this.db.select({ id, sectionId, sortOrder, caseKey, title, team, tags, automationStatus, status })
      .from(testcases).where(eq(testcases.projectId, projectId))
      .orderBy(asc(sectionId), asc(sortOrder), asc(caseKey));
    return rows.map((row) => ({
      ...row,
      automationStatus: row.automationStatus === "automated" ? "automated" : "manual",
      status: isTestcaseStatus(row.status) ? row.status : "actual",
    }));
  }

  async indexPage(projectId: number, input: TestcaseIndexPageRequest): Promise<TestcaseIndexPage> {
    const pattern = `%${input.search.replace(/[\\%_]/g, "\\$&")}%`;
    const expanded = input.expandedSectionIds.length
      ? sql`ARRAY[${sql.join(input.expandedSectionIds.map((id) => sql`${id}`), sql`, `)}]::uuid[]`
      : sql`ARRAY[]::uuid[]`;
    const tree = sql`WITH RECURSIVE section_tree AS (
      SELECT id, parent_id,
        ARRAY[lpad(sort_order::text, 12, '0') || ':' || id::text] AS path,
        (name ILIKE ${pattern} ESCAPE '\\') AS name_match,
        (${input.rootExpanded} AND id = ANY(${expanded})) AS visible
      FROM testcase_sections WHERE project_id = ${projectId} AND parent_id IS NULL
      UNION ALL
      SELECT child.id, child.parent_id,
        parent.path || (lpad(child.sort_order::text, 12, '0') || ':' || child.id::text),
        (parent.name_match OR child.name ILIKE ${pattern} ESCAPE '\\'),
        (parent.visible AND child.id = ANY(${expanded}))
      FROM testcase_sections child JOIN section_tree parent ON child.parent_id = parent.id
      WHERE child.project_id = ${projectId}
    )`;
    const matches = sql`(${input.search === ""} OR section_tree.name_match
      OR c.case_key ILIKE ${pattern} ESCAPE '\\'
      OR c.title ILIKE ${pattern} ESCAPE '\\'
      OR c.team ILIKE ${pattern} ESCAPE '\\'
      OR c.tags::text ILIKE ${pattern} ESCAPE '\\')`;
    const visible = sql`(${input.search !== ""} OR
      (CASE WHEN c.section_id IS NULL THEN ${input.rootExpanded} ELSE COALESCE(section_tree.visible, false) END))`;
    const countResult = await this.db.execute<{ sectionId: string | null; count: number }>(sql`${tree}
      SELECT c.section_id AS "sectionId", count(*)::int AS count
      FROM testcases c LEFT JOIN section_tree ON section_tree.id = c.section_id
      WHERE c.project_id = ${projectId} AND ${matches}
      GROUP BY c.section_id`);
    const directCounts: Record<string, number> = {};
    for (const row of countResult.rows) directCounts[row.sectionId ?? "__root__"] = row.count;

    const pageResult = await this.db.execute<{ id: string; sectionId: string | null }>(sql`${tree}
      SELECT c.id, c.section_id AS "sectionId"
      FROM testcases c LEFT JOIN section_tree ON section_tree.id = c.section_id
      WHERE c.project_id = ${projectId} AND ${matches} AND ${visible}
      ORDER BY (COALESCE(section_tree.path, ARRAY[]::text[]) || ARRAY['~'::text]) COLLATE "C",
        c.sort_order, c.case_key, c.id
      LIMIT ${input.limit + 1} OFFSET ${input.offset}`);
    const fetched = pageResult.rows;
    const { selected, next, partial } = splitIndexPage(fetched, input.limit);
    const length = selected.length;
    const ids = selected.map((item) => item.id);
    const rows = ids.length ? await this.db.select({
      id: testcases.id, sectionId: testcases.sectionId, sortOrder: testcases.sortOrder,
      caseKey: testcases.caseKey, title: testcases.title, team: testcases.team,
      tags: testcases.tags, automationStatus: testcases.automationStatus, status: testcases.status,
    }).from(testcases).where(and(eq(testcases.projectId, projectId), inArray(testcases.id, ids))) : [];
    const byId = new Map(rows.map((row) => [row.id, row]));
    const cases = ids.flatMap((id) => {
      const row = byId.get(id);
      return row ? [{ ...row,
        automationStatus: row.automationStatus === "automated" ? "automated" as const : "manual" as const,
        status: isTestcaseStatus(row.status) ? row.status : "actual" as const,
      }] : [];
    });
    return {
      cases, directCounts, nextOffset: next ? input.offset + length : null,
      nextCaseId: next?.id ?? null, nextSectionId: next?.sectionId ?? null,
      partialSectionId: partial ? next?.sectionId ?? null : null,
      partialRoot: partial && next?.sectionId === null,
    };
  }

  async sections(projectId: number): Promise<TestcaseSection[]> {
    return this.db.select().from(testcaseSections).where(eq(testcaseSections.projectId, projectId))
      .orderBy(asc(testcaseSections.parentId), asc(testcaseSections.sortOrder), asc(testcaseSections.id));
  }

  async stepTemplates(projectId: number): Promise<TestcaseStepTemplate[]> {
    const rows = await this.db.select().from(testcaseStepTemplates).where(eq(testcaseStepTemplates.projectId, projectId))
      .orderBy(asc(testcaseStepTemplates.name));
    return rows.map(toStepTemplate);
  }

  async createStepTemplate(projectId: number, input: TestcaseStepTemplateWrite): Promise<TestcaseStepTemplate> {
    const [created] = await this.db.insert(testcaseStepTemplates).values({
      id: randomUUID(), projectId, name: input.name, step: withoutTemplateReferences(input.step),
    }).returning();
    return toStepTemplate(created!);
  }

  async updateStepTemplate(projectId: number, id: string, input: TestcaseStepTemplateWrite, actorId?: string): Promise<TestcaseStepTemplate | null> {
    return this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(testcaseStepTemplates)
        .where(and(eq(testcaseStepTemplates.projectId, projectId), eq(testcaseStepTemplates.id, id))).for("update");
      if (!current) return null;
      const step = withoutTemplateReferences(input.step);
      const [updated] = await tx.update(testcaseStepTemplates)
        .set({ name: input.name, step, updatedAt: new Date() })
        .where(and(eq(testcaseStepTemplates.projectId, projectId), eq(testcaseStepTemplates.id, id))).returning();
      if (!updated) return null;

      const linkedCases = await tx.select({ id: testcases.id, steps: testcases.steps }).from(testcases)
        .where(eq(testcases.projectId, projectId)).for("update");
      for (const linkedCase of linkedCases) {
        const nextSteps = linkedCase.steps.map((item) => replaceTemplateInstance(item, id, step));
        if (nextSteps.some((item, index) => item !== linkedCase.steps[index])) {
          await tx.update(testcases).set({ steps: nextSteps, ...(actorId ? { updatedBy: actorId } : {}), updatedAt: new Date() })
            .where(and(eq(testcases.projectId, projectId), eq(testcases.id, linkedCase.id)));
        }
      }
      return toStepTemplate(updated);
    });
  }

  async createSection(projectId: number, input: TestcaseSectionWrite): Promise<TestcaseSection> {
    return this.db.transaction(async (tx) => {
      await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).for("update");
      const location = input.parentId
        ? and(eq(testcaseSections.projectId, projectId), eq(testcaseSections.parentId, input.parentId))
        : and(eq(testcaseSections.projectId, projectId), isNull(testcaseSections.parentId));
      const [last] = await tx.select({ value: max(testcaseSections.sortOrder) }).from(testcaseSections).where(location);
      const [section] = await tx.insert(testcaseSections).values({
        ...input, caseKeyPrefix: input.caseKeyPrefix ?? null, projectId, id: randomUUID(), sortOrder: (last?.value ?? -1) + 1,
      }).returning();
      return section!;
    });
  }

  async moveSection(projectId: number, input: TestcaseSectionMove): Promise<TestcaseSection | null> {
    return this.db.transaction(async (tx) => {
      await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).for("update");
      const rows = await tx.select().from(testcaseSections)
        .where(eq(testcaseSections.projectId, projectId)).for("update");
      const item = rows.find((section) => section.id === input.sectionId);
      if (!item || input.parentId === item.id) return null;
      if (input.parentId && !rows.some((section) => section.id === input.parentId)) return null;

      const parents = new Map(rows.map((section) => [section.id, section.parentId]));
      for (let cursor = input.parentId; cursor; cursor = parents.get(cursor) ?? null) {
        if (cursor === item.id) throw new SectionCycleError();
      }

      const orderedSiblings = (parentId: string | null) => rows
        .filter((section) => section.parentId === parentId && section.id !== item.id)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
        .map((section) => section.id);
      const target = orderedSiblings(input.parentId);
      if (input.beforeSectionId && input.beforeSectionId !== item.id) {
        const index = target.indexOf(input.beforeSectionId);
        if (index < 0) return null;
        target.splice(index, 0, item.id);
      } else {
        target.push(item.id);
      }

      await tx.update(testcaseSections).set({ parentId: input.parentId })
        .where(and(eq(testcaseSections.projectId, projectId), eq(testcaseSections.id, item.id)));
      await this.writeSectionOrder(tx, projectId, target);
      if (item.parentId !== input.parentId) {
        await this.writeSectionOrder(tx, projectId, orderedSiblings(item.parentId));
      }
      const [moved] = await tx.select().from(testcaseSections)
        .where(and(eq(testcaseSections.projectId, projectId), eq(testcaseSections.id, item.id))).limit(1);
      return moved ?? null;
    });
  }

  private async writeSectionOrder(tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0], projectId: number, ids: string[]) {
    if (!ids.length) return;
    const clauses = sql.join(ids.map((id, index) => sql`WHEN ${id}::uuid THEN ${index}`), sql` `);
    await tx.update(testcaseSections).set({ sortOrder: sql`CASE ${testcaseSections.id} ${clauses} ELSE ${testcaseSections.sortOrder} END` })
      .where(and(eq(testcaseSections.projectId, projectId), inArray(testcaseSections.id, ids)));
  }

  async updateSection(projectId: number, id: string, input: TestcaseSectionWrite): Promise<TestcaseSection | null> {
    return this.db.transaction(async (tx) => {
      // Serialize moves in this tree so two concurrent moves cannot create a cycle.
      await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).for("update");
      if (input.parentId) {
        const rows = await tx.select({ id: testcaseSections.id, parentId: testcaseSections.parentId })
          .from(testcaseSections).where(eq(testcaseSections.projectId, projectId));
        const parents = new Map(rows.map((section) => [section.id, section.parentId]));
        const seen = new Set([id]);
        for (let cursor: string | null = input.parentId; cursor; cursor = parents.get(cursor) ?? null) {
          if (seen.has(cursor)) throw new SectionCycleError();
          seen.add(cursor);
        }
      }
      const [section] = await tx.update(testcaseSections).set({
        ...input, ...(input.caseKeyPrefix === undefined ? {} : { caseKeyPrefix: input.caseKeyPrefix }),
      })
        .where(and(eq(testcaseSections.projectId, projectId), eq(testcaseSections.id, id))).returning();
      return section ?? null;
    });
  }

  async removeSection(projectId: number, id: string, input: TestcaseSectionDelete): Promise<{
    deletedSections: number;
    deletedCases: number;
    movedCases: number;
  } | null> {
    return this.db.transaction(async (tx) => {
      await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).for("update");
      const rows = await tx.select({ id: testcaseSections.id, parentId: testcaseSections.parentId, sortOrder: testcaseSections.sortOrder })
        .from(testcaseSections).where(eq(testcaseSections.projectId, projectId));
      if (!rows.some((section) => section.id === id)) return null;

      const children = new Map<string | null, typeof rows>();
      for (const section of rows) {
        children.set(section.parentId, [...(children.get(section.parentId) ?? []), section]);
      }
      for (const siblings of children.values()) siblings.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
      const sectionIds: string[] = [];
      const visit = (sectionId: string) => {
        sectionIds.push(sectionId);
        for (const child of children.get(sectionId) ?? []) visit(child.id);
      };
      visit(id);
      const subtree = new Set(sectionIds);
      if (input.destinationSectionId && (!rows.some((section) => section.id === input.destinationSectionId)
        || subtree.has(input.destinationSectionId))) {
        throw new SectionDeleteTargetError();
      }

      const rank = new Map(sectionIds.map((sectionId, index) => [sectionId, index]));
      const affectedCases = await tx.select({ id: testcases.id, sectionId: testcases.sectionId, sortOrder: testcases.sortOrder })
        .from(testcases).where(and(eq(testcases.projectId, projectId), inArray(testcases.sectionId, sectionIds)));
      affectedCases.sort((a, b) => (rank.get(a.sectionId ?? "") ?? 0) - (rank.get(b.sectionId ?? "") ?? 0)
        || a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

      let deletedCases = 0;
      let movedCases = 0;
      if (input.deleteCases) {
        const deleted = await tx.delete(testcases)
          .where(and(eq(testcases.projectId, projectId), inArray(testcases.sectionId, sectionIds)))
          .returning({ id: testcases.id });
        deletedCases = deleted.length;
      } else if (affectedCases.length) {
        const destination = input.destinationSectionId
          ? eq(testcases.sectionId, input.destinationSectionId)
          : isNull(testcases.sectionId);
        const existing = await tx.select({ id: testcases.id }).from(testcases)
          .where(and(eq(testcases.projectId, projectId), destination))
          .orderBy(asc(testcases.sortOrder), asc(testcases.caseKey));
        const affectedIds = affectedCases.map((item) => item.id);
        await tx.update(testcases).set({ sectionId: input.destinationSectionId })
          .where(and(eq(testcases.projectId, projectId), inArray(testcases.id, affectedIds)));
        await this.writeOrder(tx, projectId, [...existing.map((item) => item.id), ...affectedIds]);
        movedCases = affectedIds.length;
      }

      const deletedSections = await tx.delete(testcaseSections)
        .where(and(eq(testcaseSections.projectId, projectId), inArray(testcaseSections.id, sectionIds)))
        .returning({ id: testcaseSections.id });
      return { deletedSections: deletedSections.length, deletedCases, movedCases };
    });
  }

  async get(projectId: number, id: string): Promise<Testcase | null> {
    const rows = await this.db
      .select()
      .from(testcases)
      .where(and(eq(testcases.projectId, projectId), eq(testcases.id, id)))
      .limit(1);
    return rows[0] ? (await this.toCases(rows))[0]! : null;
  }

  async getByKey(projectId: number, caseKey: string): Promise<Testcase | null> {
    const rows = await this.db
      .select()
      .from(testcases)
      .where(and(eq(testcases.projectId, projectId), eq(testcases.caseKey, caseKey)))
      .limit(1);
    return rows[0] ? (await this.toCases(rows))[0]! : null;
  }

  async create(projectId: number, input: TestcaseCreate, actorId?: string): Promise<Testcase> {
    const created = await this.db.transaction(async (tx) => {
      const [project] = await tx.select({ fields: projects.testcaseCustomFields }).from(projects)
        .where(eq(projects.id, projectId)).for("update");
      if (!project) throw new Error("Project not found");
      const caseKey = input.caseKey ?? await this.nextCaseKey(tx, projectId, input.sectionId);
      const customFields = normalizeTestcaseCustomFieldValues(project.fields, input.customFields);
      const location = input.sectionId
        ? and(eq(testcases.projectId, projectId), eq(testcases.sectionId, input.sectionId))
        : and(eq(testcases.projectId, projectId), isNull(testcases.sectionId));
      const [last] = await tx.select({ value: max(testcases.sortOrder) }).from(testcases).where(location);
      const [created] = await tx.insert(testcases).values({
        ...input, customFields, caseKey, id: randomUUID(), projectId, sortOrder: (last?.value ?? -1) + 1,
        createdBy: actorId ?? null, updatedBy: actorId ?? null,
      }).returning();
      return created!;
    });
    return (await this.toCases([created]))[0]!;
  }

  private async nextCaseKey(
    tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0],
    projectId: number,
    sectionId: string | null,
  ): Promise<string> {
    const sectionRows = await tx.select({ id: testcaseSections.id, parentId: testcaseSections.parentId, prefix: testcaseSections.caseKeyPrefix })
      .from(testcaseSections).where(eq(testcaseSections.projectId, projectId));
    const byId = new Map(sectionRows.map((section) => [section.id, section]));
    const visited = new Set<string>();
    let cursor = sectionId;
    const [project] = await tx.select({ prefix: projects.testcaseKeyPrefix })
      .from(projects).where(eq(projects.id, projectId)).limit(1);
    let prefix = project?.prefix ?? "TC";
    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      const section = byId.get(cursor);
      if (!section) break;
      if (section.prefix) { prefix = section.prefix; break; }
      cursor = section.parentId;
    }

    let [counter] = await tx.select().from(testcaseKeyCounters).where(and(
      eq(testcaseKeyCounters.projectId, projectId), eq(testcaseKeyCounters.prefix, prefix),
    )).limit(1);
    if (!counter) {
      const keys = await tx.select({ caseKey: testcases.caseKey }).from(testcases).where(eq(testcases.projectId, projectId));
      const marker = `${prefix}-`;
      const lastIssued = keys.reduce((maximum, row) => {
        if (!row.caseKey.startsWith(marker)) return maximum;
        const suffix = row.caseKey.slice(marker.length);
        if (!/^\d+$/.test(suffix)) return maximum;
        const value = Number(suffix);
        return Number.isSafeInteger(value) ? Math.max(maximum, value) : maximum;
      }, 0);
      [counter] = await tx.insert(testcaseKeyCounters).values({ projectId, prefix, lastIssued }).returning();
    }

    while (counter) {
      const [issued] = await tx.update(testcaseKeyCounters).set({ lastIssued: counter.lastIssued + 1 }).where(and(
        eq(testcaseKeyCounters.projectId, projectId), eq(testcaseKeyCounters.prefix, prefix),
      )).returning();
      if (!issued) throw new Error("Could not allocate a testcase key");
      const candidate = `${prefix}-${issued.lastIssued}`;
      const [existing] = await tx.select({ id: testcases.id }).from(testcases).where(and(
        eq(testcases.projectId, projectId), eq(testcases.caseKey, candidate),
      )).limit(1);
      if (!existing) return candidate;
      counter = issued;
    }
    throw new Error("Could not allocate a testcase key");
  }

  async move(projectId: number, caseId: string, sectionId: string | null, beforeCaseId?: string | null): Promise<Testcase | null> {
    const moved = await this.db.transaction(async (tx) => {
      await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).for("update");
      const [item] = await tx.select().from(testcases)
        .where(and(eq(testcases.projectId, projectId), eq(testcases.id, caseId))).for("update");
      if (!item) return null;
      if (sectionId) {
        const [section] = await tx.select({ id: testcaseSections.id }).from(testcaseSections)
          .where(and(eq(testcaseSections.projectId, projectId), eq(testcaseSections.id, sectionId))).limit(1);
        if (!section) return null;
      }

      const casesInSection = async (target: string | null) => tx.select({ id: testcases.id })
        .from(testcases)
        .where(target
          ? and(eq(testcases.projectId, projectId), eq(testcases.sectionId, target))
          : and(eq(testcases.projectId, projectId), isNull(testcases.sectionId)))
        .orderBy(asc(testcases.sortOrder), asc(testcases.caseKey), asc(testcases.id));
      const source = item.sectionId === null ? null : item.sectionId;
      const targetRows = await casesInSection(sectionId);
      const target = targetRows.filter((row) => row.id !== caseId).map((row) => row.id);
      if (beforeCaseId && beforeCaseId !== caseId) {
        const index = target.indexOf(beforeCaseId);
        if (index < 0) return null;
        target.splice(index, 0, caseId);
      } else {
        target.push(caseId);
      }
      const [moved] = await tx.update(testcases).set({ sectionId }).where(and(
        eq(testcases.projectId, projectId), eq(testcases.id, caseId),
      )).returning();
      await this.writeOrder(tx, projectId, target);
      if (source !== sectionId) {
        const remaining = (await casesInSection(source)).filter((row) => row.id !== caseId).map((row) => row.id);
        await this.writeOrder(tx, projectId, remaining);
      }
      const [ordered] = await tx.select().from(testcases).where(and(
        eq(testcases.projectId, projectId), eq(testcases.id, caseId),
      )).limit(1);
      return ordered ?? moved ?? null;
    });
    return moved ? (await this.toCases([moved]))[0]! : null;
  }

  private async writeOrder(tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0], projectId: number, ids: string[]) {
    for (let start = 0; start < ids.length; start += 500) {
      const chunk = ids.slice(start, start + 500);
      const clauses = sql.join(chunk.map((id, index) => sql`WHEN ${id}::uuid THEN ${start + index}`), sql` `);
      await tx.update(testcases).set({ sortOrder: sql`CASE ${testcases.id} ${clauses} ELSE ${testcases.sortOrder} END` })
        .where(and(eq(testcases.projectId, projectId), inArray(testcases.id, chunk)));
    }
  }

  async update(projectId: number, id: string, input: TestcaseWrite, actorId?: string): Promise<Testcase | null> {
    const updated = await this.db.transaction(async (tx) => {
      const [project] = await tx.select({ fields: projects.testcaseCustomFields }).from(projects)
        .where(eq(projects.id, projectId)).for("update");
      if (!project) return null;
      const [current] = await tx.select({ sectionId: testcases.sectionId }).from(testcases)
        .where(and(eq(testcases.projectId, projectId), eq(testcases.id, id))).limit(1);
      if (!current) return null;
      const customFields = normalizeTestcaseCustomFieldValues(project.fields, input.customFields);
      let sortOrder: number | undefined;
      if (current.sectionId !== input.sectionId) {
        const location = input.sectionId
          ? and(eq(testcases.projectId, projectId), eq(testcases.sectionId, input.sectionId))
          : and(eq(testcases.projectId, projectId), isNull(testcases.sectionId));
        const [last] = await tx.select({ value: max(testcases.sortOrder) }).from(testcases).where(location);
        sortOrder = (last?.value ?? -1) + 1;
      }
      const [updated] = await tx.update(testcases).set({ ...input, customFields, ...(sortOrder === undefined ? {} : { sortOrder }),
        ...(actorId ? { updatedBy: actorId } : {}), updatedAt: new Date() })
        .where(and(eq(testcases.projectId, projectId), eq(testcases.id, id))).returning();
      return updated ?? null;
    });
    return updated ? (await this.toCases([updated]))[0]! : null;
  }

  private async toCases(rows: (typeof testcases.$inferSelect)[]): Promise<Testcase[]> {
    const authorIds = [...new Set(rows.flatMap((row) => [row.createdBy, row.updatedBy].filter((id): id is string => Boolean(id))))];
    const authorRows = authorIds.length
      ? await this.db.select({ id: users.id, displayName: users.displayName, avatar: users.avatar }).from(users)
        .where(inArray(users.id, authorIds))
      : [];
    const authors = new Map(authorRows.map((author) => [author.id, author]));
    return rows.map((row) => toCase(row, authors));
  }

  async remove(projectId: number, id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(testcases)
      .where(and(eq(testcases.projectId, projectId), eq(testcases.id, id)))
      .returning({ id: testcases.id });
    return deleted.length > 0;
  }
}

function withoutTemplateReferences(step: TestcaseStep): TestcaseStep {
  const { templateId: _templateId, ...content } = step;
  return { ...content, steps: content.steps.map(withoutTemplateReferences) };
}

function toStepTemplate(row: typeof testcaseStepTemplates.$inferSelect): TestcaseStepTemplate {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function replaceTemplateInstance(step: TestcaseStep, templateId: string, templateStep: TestcaseStep): TestcaseStep {
  if (step.templateId === templateId) return { ...templateStep, templateId };
  let changed = false;
  const steps = step.steps.map((child) => {
    const next = replaceTemplateInstance(child, templateId, templateStep);
    if (next !== child) changed = true;
    return next;
  });
  return changed ? { ...step, steps } : step;
}

function toCase(row: typeof testcases.$inferSelect, authors: ReadonlyMap<string, Testcase["createdBy"]> = new Map()): Testcase {
  return {
    id: row.id,
    projectId: row.projectId,
    caseKey: row.caseKey,
    sectionId: row.sectionId,
    sortOrder: row.sortOrder,
    preconditions: row.preconditions,
    steps: row.steps,
    tags: row.tags,
    title: row.title,
    description: row.description,
    team: row.team,
    source: row.source === "external" ? "external" : "qamelot",
    externalUrl: row.externalUrl,
    externalId: row.externalId,
    customFields: row.customFields,
    automationStatus: row.automationStatus === "automated" ? "automated" : "manual",
    status: isTestcaseStatus(row.status) ? row.status : "actual",
    automatedTestName: row.automatedTestName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy ? authors.get(row.createdBy) ?? null : null,
    updatedBy: row.updatedBy ? authors.get(row.updatedBy) ?? null : null,
  };
}

function isTestcaseStatus(status: string): status is Testcase["status"] {
  return ["draft", "review", "needs_changes", "actual", "archive"].includes(status);
}
