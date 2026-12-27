import { parseProjectId } from "@qamelot/contracts";

export const shellMetrics = {
  topBar: 52,
  topIcon: 24,
  topFont: 16,
  navFull: 216,
  navCompact: 56,
  navIcon: 20,
  navProjectAvatar: 28,
  navFont: 17,
  navItem: 32,
  chat: 360,
  chatMin: 280,
  chatMax: 970,
  chatWindow: 520,
  chatWindowMin: 320,
  composer: 96,
  composerMin: 80,
  composerMax: 480,
} as const;

export type NavMode = "full" | "compact";
export type ChatMode = "docked" | "overlay" | "window" | "hidden";
export type Screen = "loading" | "error" | "login" | "app";
export type Page =
  | "home"
  | "profile"
  | "admin"
  | "agent"
  | "projects"
  | "project-new"
  | "project"
  | "project-edit"
  | "project-access"
  | "project-qarantine"
  | "project-qarantine-history"
  | "project-qarantine-history-event"
  | "project-testcases"
  | "project-stats"
  | "project-testruns"
  | "project-testrun"
  | "project-testrun-timeline"
  | "project-test-runs"
  | "project-test-run"
  | "users"
  | "user-new"
  | "user"
  | "user-profile"
  | "group-new"
  | "group"
  | "database"
  | "logs"
  | "integrations"
  | "integration-new"
  | "integration"
  | "missing";

const adminPages: Record<string, Page> = {
  "/admin/ai": "agent",
  "/admin/users": "users",
  "/admin/users/new": "user-new",
  "/admin/users/groups/new": "group-new",
  "/admin/database": "database",
  "/admin/logs": "logs",
  "/admin/integrations": "integrations",
  "/admin/integrations/new": "integration-new",
};

const userPath = /^\/admin\/users\/([^/]+)$/;
const profileUserPath = /^\/users\/([^/]+)$/;
const groupPath = /^\/admin\/users\/groups\/([^/]+)$/;
const integrationPath = /^\/admin\/integrations\/([^/]+)$/;

const projectPages: Record<string, Page> = {
  "/projects": "projects",
  "/projects/new": "project-new",
};

const projectOverviewPath = /^\/projects\/([^/]+)$/;
const projectEditPath = /^\/projects\/([^/]+)\/edit$/;
const projectSectionPath = /^\/projects\/([^/]+)\/(qarantine|testcases|stats|testruns|test-runs|access)$/;
const statsTestPath = /^\/projects\/([^/]+)\/stats\/([^/]+)$/;
const testcasePath = /^\/projects\/([^/]+)\/cases\/([^/]+)$/;
const testcasePagePath = /^\/projects\/([^/]+)\/testcases\/([^/]+)$/;
const testrunPath = /^\/projects\/([^/]+)\/runs\/([^/]+)$/;
const testRunPath = /^\/projects\/([^/]+)\/test-runs\/([^/]+)$/;
const testrunTimelinePath = /^\/projects\/([^/]+)\/runs\/([^/]+)\/timeline$/;
const qarantineHistoryPath = /^\/projects\/([^/]+)\/qarantine\/history$/;
const qarantineHistoryEventPath = /^\/projects\/([^/]+)\/qarantine\/history\/([^/]+)$/;

export const navModes = ["full", "compact"] as const;
export const chatModes = ["docked", "overlay", "window", "hidden"] as const;
export const chatVisibleModes = ["docked", "overlay", "window"] as const;
export type ChatVisibleMode = (typeof chatVisibleModes)[number];

export const storageKeys = {
  nav: "qamelot.shell.nav",
  chat: "qamelot.shell.chat",
  chatRestore: "qamelot.shell.chatRestore",
  chatWidth: "qamelot.shell.chatWidth",
  chatWindow: "qamelot.shell.chatWindow",
  composerHeight: "qamelot.shell.composerHeight",
  admin: "qamelot.shell.admin",
  projects: "qamelot.shell.projects",
  crown: "qamelot.shell.crown",
  chatDraft: "qamelot.shell.chatDraft",
  selectedProject: "qamelot.shell.selectedProject",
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

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function userIdFromPath(pathname: string): string | null {
  const match = userPath.exec(pathname);
  const id = match?.[1];
  return id && id !== "new" && id !== "groups" && isUuid(id) ? id : null;
}

export function profileUserIdFromPath(pathname: string): string | null {
  const match = profileUserPath.exec(pathname);
  const id = match?.[1];
  return id && isUuid(id) ? id : null;
}

export function groupIdFromPath(pathname: string): string | null {
  const match = groupPath.exec(pathname);
  const id = match?.[1];
  return id && id !== "new" && isUuid(id) ? id : null;
}

export function integrationIdFromPath(pathname: string): string | null {
  const match = integrationPath.exec(pathname);
  const id = match?.[1];
  return id && id !== "new" && isUuid(id) ? id : null;
}

export function pageForPath(pathname: string): Page {
  if (pathname === "/" || pathname === "") {
    return "home";
  }
  if (pathname === "/profile" || pathname === "/me") {
    return "profile";
  }
  if (pathname === "/admin") {
    return "admin";
  }
  if (adminPages[pathname]) {
    return adminPages[pathname];
  }
  if (groupIdFromPath(pathname)) {
    return "group";
  }
  if (integrationIdFromPath(pathname)) {
    return "integration";
  }
  if (userIdFromPath(pathname)) {
    return "user";
  }
  if (profileUserIdFromPath(pathname)) {
    return "user-profile";
  }
  if (projectPages[pathname]) {
    return projectPages[pathname];
  }
  if (projectEditPath.test(pathname) && projectIdFromPath(pathname)) {
    return "project-edit";
  }
  if (pathname === `/projects/${projectIdFromPath(pathname)}/access` && projectIdFromPath(pathname)) return "project-access";
  if (testRunIdFromPath(pathname) && projectIdFromPath(pathname)) {
    return pathname.endsWith("/test-runs") ? "project-test-runs" : "project-test-run";
  }
  if (qarantineHistoryEventIdFromPath(pathname) && projectIdFromPath(pathname)) {
    return "project-qarantine-history-event";
  }
  if (qarantineHistoryPath.test(pathname) && projectIdFromPath(pathname)) {
    return "project-qarantine-history";
  }
  if (testrunTimelinePath.test(pathname) && projectIdFromPath(pathname)) {
    return "project-testrun-timeline";
  }
  if (testrunIdFromPath(pathname) && projectIdFromPath(pathname)) {
    return "project-testrun";
  }
  if (statsTestcaseIdFromPath(pathname) && projectIdFromPath(pathname)) {
    return "project-stats";
  }
  if ((testcaseIdFromPath(pathname) || testcasePageIdFromPath(pathname)) && projectIdFromPath(pathname)) {
    return "project-testcases";
  }
  const section = projectSectionPath.exec(pathname);
  if (section && projectIdFromPath(pathname)) {
    if (section[2] === "qarantine") {
      return "project-qarantine";
    }
    if (section[2] === "testcases") {
      return "project-testcases";
    }
    if (section[2] === "stats") {
      return "project-stats";
    }
    if (section[2] === "test-runs") return "project-test-runs";
    if (section[2] === "access") return "project-access";
    return "project-testruns";
  }
  const projectId = projectIdFromPath(pathname);
  return projectId ? "project" : "missing";
}

export function readSelectedProjectId(storage: Pick<Storage, "getItem">, key: string): number | null {
  const raw = storage.getItem(key);
  if (raw === null || raw.trim() === "") {
    return null;
  }
  return parseProjectId(raw);
}

export function resolveNavProjectId(
  pathProjectId: number | null,
  rememberedProjectId: number | null,
  visibleProjectIds: readonly number[] | null,
): number | null {
  const candidate = pathProjectId ?? rememberedProjectId;
  if (candidate == null) {
    return null;
  }
  if (visibleProjectIds && !visibleProjectIds.includes(candidate)) {
    return null;
  }
  return candidate;
}

export function projectIdFromPath(pathname: string): number | null {
  const match =
    projectEditPath.exec(pathname) ??
    qarantineHistoryEventPath.exec(pathname) ??
    qarantineHistoryPath.exec(pathname) ??
    statsTestPath.exec(pathname) ??
    testcasePath.exec(pathname) ??
    testcasePagePath.exec(pathname) ??
    testRunPath.exec(pathname) ??
    testrunTimelinePath.exec(pathname) ??
    testrunPath.exec(pathname) ??
    projectSectionPath.exec(pathname) ??
    projectOverviewPath.exec(pathname);
  const id = match?.[1];
  if (!id || id === "new") {
    return null;
  }
  return parseProjectId(id);
}

export function qarantineHistoryEventIdFromPath(pathname: string): string | null {
  const match = qarantineHistoryEventPath.exec(pathname);
  const id = match?.[2];
  return id && isUuid(id) ? id : null;
}

function decodedPathId(pathname: string, pattern: RegExp): string | null {
  const match = pattern.exec(pathname);
  const raw = match?.[2];
  if (!raw) {
    return null;
  }
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function statsTestcaseIdFromPath(pathname: string): string | null {
  return decodedPathId(pathname, statsTestPath);
}

export function testcaseIdFromPath(pathname: string): string | null {
  return decodedPathId(pathname, testcasePath);
}

export function testcasePageIdFromPath(pathname: string): string | null {
  return decodedPathId(pathname, testcasePagePath);
}

export function testRunIdFromPath(pathname: string): string | null {
  const id = decodedPathId(pathname, testRunPath);
  return id && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

export function testrunIdFromPath(pathname: string): string | null {
  const timeline = testrunTimelinePath.exec(pathname);
  const match = timeline ?? testrunPath.exec(pathname);
  const id = match?.[2];
  return id && /^\d{1,16}$/.test(id) ? id : null;
}

export function pageTitle(page: Page): string {
  switch (page) {
    case "home":
      return "Profile";
    case "profile":
      return "Profile";
    case "admin":
      return "Admin";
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
    case "project-access":
      return "Access";
    case "project-qarantine":
      return "Qarantine";
    case "project-qarantine-history":
      return "History";
    case "project-qarantine-history-event":
      return "History";
    case "project-testcases":
      return "Testcases";
    case "project-stats":
      return "Stats";
    case "project-testruns":
      return "Testruns";
    case "project-testrun":
      return "Testrun";
    case "project-testrun-timeline":
      return "Timeline";
    case "project-test-runs":
      return "Test runs";
    case "project-test-run":
      return "Test run";
    case "users":
      return "Users";
    case "user-new":
      return "New user";
    case "user":
      return "User";
    case "user-profile":
      return "Profile";
    case "group-new":
      return "New group";
    case "group":
      return "Group";
    case "database":
      return "Database";
    case "logs":
      return "Logs";
    case "integrations":
      return "Integrations";
    case "integration-new":
      return "New integration";
    case "integration":
      return "Integration";
    case "missing":
      return "Page not found";
  }
}

export function chatView(path: string, page: Page): { path: string; title: string; projectId?: string } {
  const projectId = projectIdFromPath(path);
  return projectId ? { path, title: pageTitle(page), projectId: String(projectId) } : { path, title: pageTitle(page) };
}

export function navItemSelected(path: string, href: string): boolean {
  if (path === href || path.startsWith(`${href}/`)) {
    return true;
  }
  const testcases = /^(\/projects\/[^/]+)\/testcases$/.exec(href);
  return Boolean(testcases && path.startsWith(`${testcases[1]}/cases/`));
}

export function navLabel(mode: NavMode): "inline" | "tooltip" {
  return mode === "full" ? "inline" : "tooltip";
}

export function expandableNavSectionAction(labels: "inline" | "tooltip"): "navigate" | "toggle" {
  return labels === "tooltip" ? "toggle" : "navigate";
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

export function projectNavItems(
  projects: readonly { id: number; name: string }[],
): NavItem[] {
  return projects.map((project) => ({
    id: `project-${project.id}`,
    label: project.name,
    href: `/projects/${project.id}`,
  }));
}

export function projectHasQamelotTms(integrations: readonly { system: string }[]): boolean {
  return integrations.some((item) => item.system === "qamelot");
}

export function projectSectionItems(projectId: number, qamelotTms: boolean, projectAdmin = false): NavItem[] {
  const base = `/projects/${projectId}`;
  const items: NavItem[] = [{ id: "qarantine", label: "Qarantine", href: `${base}/qarantine` }];
  items.push({ id: "testcases", label: "Test cases", href: `${base}/testcases` });
  items.push({ id: "test-runs", label: "Test runs", href: `${base}/test-runs` });
  if (projectAdmin) items.push({ id: "access", label: "Access", href: `${base}/access` });
  items.push(
    { id: "stats", label: "Stats", href: `${base}/stats` },
    { id: "testruns", label: "Launches", href: `${base}/testruns` },
  );
  return items;
}

export function isProjectSectionPage(page: Page): boolean {
  return (
    page === "project-qarantine" ||
    page === "project-qarantine-history" ||
    page === "project-qarantine-history-event" ||
    page === "project-testcases" ||
    page === "project-stats" ||
    page === "project-testruns" ||
    page === "project-testrun" ||
    page === "project-testrun-timeline"
    || page === "project-access"
    || page === "project-test-runs"
    || page === "project-test-run"
  );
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
    items.push(
      { id: "ai", label: "AI", href: "/admin/ai" },
      { id: "integrations", label: "Integrations", href: "/admin/integrations" },
    );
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

export function chatRestoreMode(current: ChatMode, stored: ChatVisibleMode): ChatVisibleMode {
  return current === "hidden" ? stored : current;
}

export function chatModeAfterReveal(restore: ChatVisibleMode): ChatMode {
  return restore;
}

export function readChatRestore(storage: Pick<Storage, "getItem">, key: string): ChatVisibleMode {
  return readChoice(storage, key, chatVisibleModes, "docked");
}

export function chatPresentation(configured: boolean, mode: ChatMode) {
  if (!configured) {
    return { panel: false, overlay: false, floating: false, reveal: false, reservesWidth: false };
  }
  return {
    panel: mode !== "hidden",
    overlay: mode === "overlay",
    floating: mode === "window",
    reveal: mode === "hidden",
    reservesWidth: mode === "docked",
  };
}

export type ChatArea = { width: number; height: number };
export type ChatWindowRect = { x: number; y: number; width: number; height: number };
export type ChatWindowEdge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export function clampChatWindow(rect: ChatWindowRect, area: ChatArea): ChatWindowRect {
  const maxWidth = Math.max(shellMetrics.chatMin, Math.min(shellMetrics.chatMax, area.width));
  const maxHeight = Math.max(shellMetrics.chatWindowMin, area.height);
  const width = Math.min(maxWidth, Math.max(shellMetrics.chatMin, Math.round(rect.width)));
  const height = Math.min(maxHeight, Math.max(shellMetrics.chatWindowMin, Math.round(rect.height)));
  return {
    x: Math.min(Math.max(0, Math.round(rect.x)), Math.max(0, area.width - width)),
    y: Math.min(Math.max(0, Math.round(rect.y)), Math.max(0, area.height - height)),
    width,
    height,
  };
}

export function defaultChatWindow(area: ChatArea): ChatWindowRect {
  const width = Math.min(shellMetrics.chat, Math.max(shellMetrics.chatMin, area.width - 32));
  const height = Math.min(shellMetrics.chatWindow, Math.max(shellMetrics.chatWindowMin, area.height - 32));
  return clampChatWindow(
    {
      x: area.width - width - 16,
      y: area.height - height - 16,
      width,
      height,
    },
    area,
  );
}

export function chatWindowAfterMove(
  start: ChatWindowRect,
  deltaX: number,
  deltaY: number,
  area: ChatArea,
): ChatWindowRect {
  return clampChatWindow({ ...start, x: start.x + deltaX, y: start.y + deltaY }, area);
}

export function chatWindowAfterResize(
  start: ChatWindowRect,
  edge: ChatWindowEdge,
  deltaX: number,
  deltaY: number,
  area: ChatArea,
): ChatWindowRect {
  let { x, y, width, height } = start;
  if (edge.includes("e")) {
    width = start.width + deltaX;
  }
  if (edge.includes("w")) {
    width = start.width - deltaX;
    x = start.x + deltaX;
  }
  if (edge.includes("s")) {
    height = start.height + deltaY;
  }
  if (edge.includes("n")) {
    height = start.height - deltaY;
    y = start.y + deltaY;
  }
  if (width < shellMetrics.chatMin) {
    if (edge.includes("w")) {
      x = start.x + start.width - shellMetrics.chatMin;
    }
    width = shellMetrics.chatMin;
  }
  if (height < shellMetrics.chatWindowMin) {
    if (edge.includes("n")) {
      y = start.y + start.height - shellMetrics.chatWindowMin;
    }
    height = shellMetrics.chatWindowMin;
  }
  return clampChatWindow({ x, y, width, height }, area);
}

export function readChatWindow(storage: Pick<Storage, "getItem">, key: string): ChatWindowRect | null {
  const raw = storage.getItem(key);
  if (raw === null || raw.trim() === "") {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<ChatWindowRect>;
    if (
      typeof parsed.x !== "number" ||
      typeof parsed.y !== "number" ||
      typeof parsed.width !== "number" ||
      typeof parsed.height !== "number"
    ) {
      return null;
    }
    return {
      x: parsed.x,
      y: parsed.y,
      width: parsed.width,
      height: parsed.height,
    };
  } catch {
    return null;
  }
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
