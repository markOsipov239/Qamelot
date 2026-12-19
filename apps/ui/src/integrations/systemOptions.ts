import {
  categoryLabel,
  integrationCatalog,
  type IntegrationSystem,
  type IntegrationSystemDef,
} from "@qamelot/contracts";

export function integrationSystemOptionLabel(system: IntegrationSystemDef): string {
  return `${categoryLabel(system.category)} · ${system.label}`;
}

export function filterIntegrationSystems(query: string): IntegrationSystemDef[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return integrationCatalog;
  }
  return integrationCatalog.filter((item) => integrationSystemOptionLabel(item).toLowerCase().includes(needle));
}

export function matchIntegrationSystem(query: string): IntegrationSystem | "" {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return "";
  }
  const matched = integrationCatalog.find(
    (item) =>
      integrationSystemOptionLabel(item).toLowerCase() === needle ||
      item.label.toLowerCase() === needle ||
      item.id === needle,
  );
  return matched?.id ?? "";
}
