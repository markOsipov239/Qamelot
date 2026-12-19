import {
  integrationSystem,
  missingRequiredFields,
  type IntegrationRecord,
  type ProjectIntegrationRecord,
} from "@qamelot/contracts";

export function draftsFromBound(
  catalog: IntegrationRecord[],
  bound: ProjectIntegrationRecord[],
): Record<string, Record<string, string>> {
  return Object.fromEntries(
    bound.map((entry) => {
      const item = catalog.find((candidate) => candidate.id === entry.integrationId);
      const saved = entry.config;
      if (item?.system === "gitlab" && !saved.projectPath && saved.path) {
        return [entry.integrationId, { ...saved, projectPath: saved.path }];
      }
      return [entry.integrationId, { ...saved }];
    }),
  );
}

export function addedIdsFromBound(bound: ProjectIntegrationRecord[]): string[] {
  return bound.map((entry) => entry.integrationId);
}

export function integrationsAvailableToAdd(
  catalog: IntegrationRecord[],
  addedIds: string[],
): IntegrationRecord[] {
  return catalog.filter((item) => !addedIds.includes(item.id));
}

export function integrationsToSave(
  catalog: IntegrationRecord[],
  addedIds: string[],
  drafts: Record<string, Record<string, string>>,
): { integrationId: string; config: Record<string, string> }[] {
  return addedIds.flatMap((integrationId) => {
    if (!catalog.some((item) => item.id === integrationId)) {
      return [];
    }
    return [{ integrationId, config: drafts[integrationId] ?? {} }];
  });
}

export function missingProjectIntegrationFields(
  catalog: IntegrationRecord[],
  addedIds: string[],
  drafts: Record<string, Record<string, string>>,
): string[] {
  return addedIds.flatMap((integrationId) => {
    const item = catalog.find((candidate) => candidate.id === integrationId);
    const system = item ? integrationSystem(item.system) : undefined;
    if (!item || !system) {
      return [];
    }
    return missingRequiredFields(system.projectFields, drafts[integrationId] ?? {}).map(
      (label) => `${item.name}: ${label}`,
    );
  });
}
