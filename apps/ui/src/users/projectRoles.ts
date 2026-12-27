import type { ProjectRole } from "@qamelot/contracts";

export const roleNames = {
  guest: "Viewer",
  worker: "Tester",
  editor: "Editor",
  admin: "Project admin",
  globalAdmin: "Global admin",
  superadmin: "Superadmin",
} as const;

export const roleDescriptions: Record<ProjectRole, string> = {
  guest: "View test cases, runs, launches and results.",
  worker: "Viewer rights, plus record manual results and launch automated tests.",
  editor: "Tester rights, plus manage test cases, sections and run plans.",
  admin: "Editor rights, plus manage access, project settings and run deletion.",
};
