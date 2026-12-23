import {
  groupIdFromPath,
  integrationIdFromPath,
  isProjectSectionPage,
  pageForPath,
  pageTitle,
  projectIdFromPath,
  statsTestcaseIdFromPath,
  testcaseIdFromPath,
  testrunIdFromPath,
  profileUserIdFromPath,
  userIdFromPath,
} from "./layout.ts";

export type Breadcrumb = {
  label: string;
  href: string;
};

export type BreadcrumbNames = {
  project?: string;
  user?: string;
  group?: string;
  integration?: string;
};

export function breadcrumbsFor(path: string, names: BreadcrumbNames = {}): Breadcrumb[] {
  const page = pageForPath(path);
  if (page === "missing") {
    return [{ label: pageTitle(page), href: path }];
  }
  if (page === "home" || page === "profile") {
    return [{ label: "Profile", href: path === "/" || path === "" ? "/" : "/profile" }];
  }
  if (page === "admin") {
    return [{ label: "Admin", href: "/admin" }];
  }
  if (page === "projects") {
    return [{ label: "Projects", href: "/projects" }];
  }
  if (page === "project-new") {
    return [
      { label: "Projects", href: "/projects" },
      { label: "New project", href: "/projects/new" },
    ];
  }
  if (page === "project" || page === "project-edit" || isProjectSectionPage(page)) {
    const projectId = projectIdFromPath(path);
    if (!projectId) {
      return [{ label: "Projects", href: "/projects" }];
    }
    const projectHref = `/projects/${projectId}`;
    const crumbs: Breadcrumb[] = [
      { label: "Projects", href: "/projects" },
      { label: names.project || `Project ${projectId}`, href: projectHref },
    ];
    if (page === "project-edit") {
      crumbs.push({ label: "Edit", href: `${projectHref}/edit` });
    }
    if (page === "project-qarantine-history" || page === "project-qarantine-history-event") {
      crumbs.push({ label: "Qarantine", href: `${projectHref}/qarantine` });
      crumbs.push({ label: "History", href: `${projectHref}/qarantine/history` });
      if (page === "project-qarantine-history-event") {
        crumbs.push({ label: "Event", href: path });
      }
    } else if (page === "project-stats") {
      crumbs.push({ label: "Stats", href: `${projectHref}/stats` });
      const testcaseId = statsTestcaseIdFromPath(path);
      if (testcaseId) {
        crumbs.push({ label: testcaseId, href: path });
      }
    } else if (page === "project-testcases") {
      crumbs.push({ label: "Testcases", href: `${projectHref}/testcases` });
      const testcaseId = testcaseIdFromPath(path);
      if (testcaseId) {
        crumbs.push({ label: testcaseId, href: path });
      }
    } else if (page === "project-testrun" || page === "project-testrun-timeline") {
      crumbs.push({ label: "Testruns", href: `${projectHref}/testruns` });
      const runId = testrunIdFromPath(path);
      if (runId) crumbs.push({ label: runId, href: `${projectHref}/runs/${runId}` });
      if (page === "project-testrun-timeline") crumbs.push({ label: "Timeline", href: path });
    } else if (isProjectSectionPage(page)) {
      crumbs.push({ label: pageTitle(page), href: path });
    }
    return crumbs;
  }
  if (page === "integrations") {
    return [
      { label: "Admin", href: "/admin" },
      { label: "Integrations", href: "/admin/integrations" },
    ];
  }
  if (page === "integration-new") {
    return [
      { label: "Admin", href: "/admin" },
      { label: "Integrations", href: "/admin/integrations" },
      { label: "New integration", href: "/admin/integrations/new" },
    ];
  }
  if (page === "integration") {
    const integrationId = integrationIdFromPath(path);
    return [
      { label: "Admin", href: "/admin" },
      { label: "Integrations", href: "/admin/integrations" },
      {
        label: names.integration || "Integration",
        href: integrationId ? `/admin/integrations/${integrationId}` : "/admin/integrations",
      },
    ];
  }
  if (page === "agent" || page === "database" || page === "logs" || page === "users") {
    return [
      { label: "Admin", href: "/admin" },
      { label: pageTitle(page), href: path },
    ];
  }
  if (page === "user-new") {
    return [
      { label: "Admin", href: "/admin" },
      { label: "Users", href: "/admin/users" },
      { label: "New user", href: "/admin/users/new" },
    ];
  }
  if (page === "user") {
    const userId = userIdFromPath(path);
    return [
      { label: "Admin", href: "/admin" },
      { label: "Users", href: "/admin/users" },
      { label: names.user || "User", href: userId ? `/admin/users/${userId}` : "/admin/users" },
    ];
  }
  if (page === "user-profile") {
    const userId = profileUserIdFromPath(path);
    return [{ label: names.user || "Profile", href: userId ? `/users/${userId}` : path }];
  }
  if (page === "group-new") {
    return [
      { label: "Admin", href: "/admin" },
      { label: "Users", href: "/admin/users" },
      { label: "New group", href: "/admin/users/groups/new" },
    ];
  }
  if (page === "group") {
    const groupId = groupIdFromPath(path);
    return [
      { label: "Admin", href: "/admin" },
      { label: "Users", href: "/admin/users" },
      { label: names.group || "Group", href: groupId ? `/admin/users/groups/${groupId}` : "/admin/users" },
    ];
  }
  return [{ label: pageTitle(page), href: path }];
}
