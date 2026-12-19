import { parseProjectId } from "@qamelot/contracts";

export const shellMetrics = {
  topBar: 52,
  topIcon: 24,
  topFont: 16,
  navFull: 216,
  navCompact: 56,
  navIcon: 20,
  navFont: 17,
  navItem: 32,
  chat: 360,
  chatMin: 280,
  chatMax: 970,
  composer: 96,
  composerMin: 80,
  composerMax: 480,
} as const;

export type NavMode = "full" | "compact";
export type ChatMode = "docked" | "overlay" | "hidden";
export type Screen = "loading" | "error" | "login" | "app";
export type Page =
  | "home"
  | "agent"
  | "projects"
  | "project-new"
  | "project"
  | "project-edit"
  | "users"
  | "database"
  | "logs"
  | "missing";

const adminPages: Record<string, Page> = {
  "/admin/ai": "agent",
  "/admin/users": "users",
  "/admin/database": "database",
  "/admin/logs": "logs",
};

const projectPages: Record<string, Page> = {
  "/projects": "projects",
  "/projects/new": "project-new",
};

const projectOverviewPath = /^\/projects\/([^/]+)$/;
const projectEditPath = /^\/projects\/([^/]+)\/edit$/;

export const navModes = ["full", "compact"] as const;
export const chatModes = ["docked", "overlay", "hidden"] as const;

export const storageKeys = {
  nav: "qamelot.shell.nav",
  chat: "qamelot.shell.chat",
  chatWidth: "qamelot.shell.chatWidth",
  composerHeight: "qamelot.shell.composerHeight",
  admin: "qamelot.shell.admin",
  crown: "qamelot.shell.crown",
  chatDraft: "qamelot.shell.chatDraft",
} as const;

export const sectionStates = ["open", "closed"] as const;
export type SectionState = (typeof sectionStates)[number];

export function showsShell(screen: Screen): boolean {
  return screen === "app";
}

export function screenFor(state: {
  loading: boolean;
  error: boolean;
  signedIn: boolean;
  databaseDown?: boolean;
}): Screen {
  if (state.loading) {
    return "loading";
  }
  if (state.databaseDown) {
    return "app";
  }
  if (state.error) {
    return "error";
  }
  if (!state.signedIn) {
    return "login";
  }
  return "app";
}

export function pageForPath(pathname: string): Page {
  if (pathname === "/" || pathname === "") {
    return "home";
  }
  if (adminPages[pathname]) {
    return adminPages[pathname];
  }
  if (projectPages[pathname]) {
    return projectPages[pathname];
  }
  if (projectEditPath.test(pathname) && projectIdFromPath(pathname)) {
    return "project-edit";
  }
  const projectId = projectIdFromPath(pathname);
  return projectId ? "project" : "missing";
}

export function projectIdFromPath(pathname: string): number | null {
  const match = projectEditPath.exec(pathname) ?? projectOverviewPath.exec(pathname);
  const id = match?.[1];
  if (!id || id === "new") {
    return null;
  }
  return parseProjectId(id);
}

export function pageTitle(page: Page): string {
  switch (page) {
    case "home":
      return "Profile";
    case "agent":
      return "AI";
    case "projects":
      return "Projects";
    case "project-new":
      return "New project";
    case "project":
      return "Overview";
    case "project-edit":
      return "Project";
    case "users":
      return "Users";
    case "database":
      return "Database";
    case "logs":
      return "Logs";
    case "missing":
      return "Page not found";
  }
}

export function chatView(path: string, page: Page): { path: string; title: string; projectId?: string } {
  const projectId = projectIdFromPath(path);
  return projectId ? { path, title: pageTitle(page), projectId: String(projectId) } : { path, title: pageTitle(page) };
}

export function navItemSelected(path: string, href: string): boolean {
  return path === href || path.startsWith(`${href}/`);
}

export function navLabel(mode: NavMode): "inline" | "tooltip" {
  return mode === "full" ? "inline" : "tooltip";
}

export type NavItem = {
  id: string;
  label: string;
  href: string;
};

export type NavSection = {
  id: string;
  label: string;
  items: NavItem[];
};

export function topNavItems(): NavItem[] {
  return [{ id: "projects", label: "Projects", href: "/projects" }];
}

/** The Admin section is shown to a global admin or a project admin. */
export function sideNavSections(access: {
  globalAdmin: boolean;
  projectIds: readonly number[];
}): NavSection[] {
  if (!access.globalAdmin && access.projectIds.length === 0) {
    return [];
  }
  const items: NavItem[] = [];
  if (access.globalAdmin) {
    items.push({ id: "ai", label: "AI", href: "/admin/ai" });
  }
  items.push({ id: "users", label: "Users", href: "/admin/users" });
  if (access.globalAdmin) {
    items.push(
      { id: "database", label: "Database", href: "/admin/database" },
      { id: "logs", label: "Logs", href: "/admin/logs" },
    );
  }
  return [{ id: "admin", label: "Admin", items }];
}

export function chatPresentation(configured: boolean, mode: ChatMode) {
  if (!configured) {
    return { panel: false, overlay: false, reveal: false, reservesWidth: false };
  }
  return {
    panel: mode !== "hidden",
    overlay: mode === "overlay",
    reveal: mode === "hidden",
    reservesWidth: mode === "docked",
  };
}

export function clampChatWidth(value: number): number {
  if (!Number.isFinite(value)) {
    return shellMetrics.chat;
  }
  return Math.min(shellMetrics.chatMax, Math.max(shellMetrics.chatMin, Math.round(value)));
}

/** Dragging the left edge leftward makes the right-hand panel wider. */
export function chatWidthAfterDrag(startWidth: number, startX: number, pointerX: number): number {
  return clampChatWidth(startWidth + (startX - pointerX));
}

export function readChatWidth(storage: Pick<Storage, "getItem">, key: string): number {
  const raw = storage.getItem(key);
  if (raw === null || raw.trim() === "") {
    return shellMetrics.chat;
  }
  return clampChatWidth(Number(raw));
}

export function clampComposerHeight(value: number): number {
  if (!Number.isFinite(value)) {
    return shellMetrics.composer;
  }
  return Math.min(shellMetrics.composerMax, Math.max(shellMetrics.composerMin, Math.round(value)));
}

/** Dragging the top edge upward makes the composer taller. */
export function composerHeightAfterDrag(startHeight: number, startY: number, pointerY: number): number {
  return clampComposerHeight(startHeight + (startY - pointerY));
}

export function readComposerHeight(storage: Pick<Storage, "getItem">, key: string): number {
  const raw = storage.getItem(key);
  if (raw === null || raw.trim() === "") {
    return shellMetrics.composer;
  }
  return clampComposerHeight(Number(raw));
}

export function readCrown(storage: Pick<Storage, "getItem">, key: string): boolean {
  return storage.getItem(key) !== "off";
}

export function readChoice<T extends string>(
  storage: Pick<Storage, "getItem">,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const value = storage.getItem(key);
  return allowed.includes(value as T) ? (value as T) : fallback;
}
