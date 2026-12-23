import assert from "node:assert/strict";
import test from "node:test";

import {
  chatModeAfterReveal,
  chatPresentation,
  chatRestoreMode,
  chatWindowAfterMove,
  chatWindowAfterResize,
  chatWidthAfterDrag,
  clampChatWindow,
  composerHeightAfterDrag,
  defaultChatWindow,
  readChatWindow,
  readComposerHeight,
  readCrown,
  navLabel,
  expandableNavSectionAction,
  chatView,
  navItemSelected,
  pageForPath,
  pageTitle,
  projectIdFromPath,
  readSelectedProjectId,
  resolveNavProjectId,
  statsTestcaseIdFromPath,
  testcaseIdFromPath,
  projectHasQamelotTms,
  projectNavItems,
  projectSectionItems,
  readChatRestore,
  readChatWidth,
  sideNavSections,
  topNavItems,
  readChoice,
  screenFor,
  showsShell,
} from "./layout.ts";

test("the shell is on for an internal page and off for login and a session error", () => {
  assert.equal(showsShell(screenFor({ loading: false, error: false, signedIn: true })), true);
  assert.equal(showsShell(screenFor({ loading: false, error: false, signedIn: false })), false);
  assert.equal(showsShell(screenFor({ loading: false, error: true, signedIn: false })), false);
  assert.equal(showsShell(screenFor({ loading: true, error: false, signedIn: false })), false);
  assert.equal(
    showsShell(screenFor({ loading: false, error: true, signedIn: false, databaseDown: true })),
    true,
  );
});

test("a chat message carries the page the user is looking at", () => {
  assert.equal(pageTitle("home"), "Profile");
  assert.deepEqual(chatView("/admin/ai", "agent"), { path: "/admin/ai", title: "AI" });
  assert.deepEqual(chatView("/missing", "missing"), { path: "/missing", title: "Page not found" });
});

test("admin routes open their pages", () => {
  assert.equal(pageForPath("/"), "home");
  assert.equal(pageForPath("/admin/ai"), "agent");
  assert.equal(pageForPath("/projects"), "projects");
  assert.equal(pageForPath("/projects/new"), "project-new");
  assert.equal(pageForPath("/projects/1"), "project");
  assert.equal(pageForPath("/projects/1/edit"), "project-edit");
  assert.equal(pageForPath("/projects/1/qarantine"), "project-qarantine");
  assert.equal(pageForPath("/projects/1/qarantine/history"), "project-qarantine-history");
  assert.equal(projectIdFromPath("/projects/1/qarantine/history"), 1);
  assert.equal(
    pageForPath("/projects/1/qarantine/history/33333333-3333-4333-8333-333333333333"),
    "project-qarantine-history-event",
  );
  assert.equal(projectIdFromPath("/projects/1/qarantine/history/33333333-3333-4333-8333-333333333333"), 1);
  assert.equal(pageForPath("/projects/1/testcases"), "project-testcases");
  assert.equal(pageForPath("/projects/1/cases/C12"), "project-testcases");
  assert.equal(testcaseIdFromPath("/projects/1/cases/C12"), "C12");
  assert.equal(pageForPath("/projects/1/stats"), "project-stats");
  assert.equal(pageForPath("/projects/1/stats/C12"), "project-stats");
  assert.equal(statsTestcaseIdFromPath("/projects/1/stats/C12"), "C12");
  assert.equal(statsTestcaseIdFromPath("/projects/1/stats/C%2012"), "C 12");
  assert.equal(pageForPath("/projects/1/testruns"), "project-testruns");
  assert.equal(pageForPath("/projects/1/runs/6178000606"), "project-testrun");
  assert.equal(pageForPath("/projects/1/runs/6178000606/timeline"), "project-testrun-timeline");
  assert.equal(pageForPath("/admin/projects"), "missing");
  assert.equal(pageForPath("/projects/bb1f1c6f-c60a-4b6f-8ba6-f9153f5ef96c"), "missing");
  assert.equal(pageForPath("/admin/users"), "users");
  assert.equal(pageForPath("/profile"), "profile");
  assert.equal(pageForPath("/me"), "profile");
  assert.equal(pageForPath("/admin/users/new"), "user-new");
  assert.equal(pageForPath("/admin/users/11111111-1111-4111-8111-111111111111"), "user");
  assert.equal(pageForPath("/users/11111111-1111-4111-8111-111111111111"), "user-profile");
  assert.equal(pageTitle("user-profile"), "Profile");
  assert.equal(pageForPath("/admin/users/groups/new"), "group-new");
  assert.equal(pageForPath("/admin/users/groups/11111111-1111-4111-8111-111111111111"), "group");
  assert.equal(pageForPath("/admin/database"), "database");
  assert.equal(pageForPath("/admin/logs"), "logs");
  assert.equal(pageForPath("/admin/integrations"), "integrations");
  assert.equal(pageForPath("/admin/integrations/new"), "integration-new");
  assert.equal(pageForPath("/admin/integrations/11111111-1111-4111-8111-111111111111"), "integration");
  assert.equal(pageForPath("/admin"), "admin");
  assert.equal(pageTitle("admin"), "Admin");
});

test("project routes carry the project id and keep Projects selected", () => {
  assert.equal(projectIdFromPath("/projects/1"), 1);
  assert.equal(projectIdFromPath("/projects/1/edit"), 1);
  assert.equal(projectIdFromPath("/projects/1/stats"), 1);
  assert.equal(projectIdFromPath("/projects/1/stats/C12"), 1);
  assert.equal(projectIdFromPath("/projects/1/cases/C12"), 1);
  assert.equal(projectIdFromPath("/projects/new"), null);
  assert.equal(projectIdFromPath("/projects"), null);
  assert.equal(projectIdFromPath("/projects/0"), null);
  assert.deepEqual(chatView("/projects/1", "project"), {
    path: "/projects/1",
    title: "Overview",
    projectId: "1",
  });
  assert.deepEqual(chatView("/projects/1/edit", "project-edit"), {
    path: "/projects/1/edit",
    title: "Project",
    projectId: "1",
  });
  assert.equal(navItemSelected("/projects/new", "/projects"), true);
  assert.equal(navItemSelected("/projects/1/edit", "/projects"), true);
  assert.equal(navItemSelected("/admin/users", "/projects"), false);
});

test("a visited project stays selected after leaving its pages", () => {
  assert.equal(readSelectedProjectId({ getItem: () => null }, "qamelot.shell.selectedProject"), null);
  assert.equal(readSelectedProjectId({ getItem: () => "7" }, "qamelot.shell.selectedProject"), 7);
  assert.equal(readSelectedProjectId({ getItem: () => "nope" }, "qamelot.shell.selectedProject"), null);
  assert.equal(resolveNavProjectId(7, 1, [1, 7]), 7);
  assert.equal(resolveNavProjectId(null, 7, [1, 7]), 7);
  assert.equal(resolveNavProjectId(null, 7, [1]), null);
  assert.equal(resolveNavProjectId(null, null, [1, 7]), null);
});

test("an active project menu shows Qarantine, Stats and Testruns, and Testcases only with Qamelot TMS", () => {
  assert.equal(projectHasQamelotTms([{ system: "gitlab" }]), false);
  assert.equal(projectHasQamelotTms([{ system: "qamelot" }]), true);
  assert.deepEqual(
    projectSectionItems(1, false).map((item) => item.label),
    ["Qarantine", "Stats", "Testruns"],
  );
  assert.deepEqual(
    projectSectionItems(1, true).map((item) => item.href),
    ["/projects/1/qarantine", "/projects/1/testcases", "/projects/1/stats", "/projects/1/testruns"],
  );
});

test("project menu items open the matching project page", () => {
  assert.deepEqual(projectNavItems([{ id: 1, name: "Camelot QA Lab" }]), [
    { id: "project-1", label: "Camelot QA Lab", href: "/projects/1" },
  ]);
  assert.equal(navItemSelected("/projects/1/edit", "/projects/1"), true);
  assert.equal(navItemSelected("/projects/10", "/projects/1"), false);
  assert.equal(navItemSelected("/projects/1/qarantine/history", "/projects/1/qarantine"), true);
  assert.equal(
    navItemSelected("/projects/1/qarantine/history/33333333-3333-4333-8333-333333333333", "/projects/1/qarantine"),
    true,
  );
  assert.equal(navItemSelected("/projects/1/stats/C12", "/projects/1/stats"), true);
  assert.equal(navItemSelected("/projects/1/cases/C12", "/projects/1/testcases"), true);
});

test("Projects is available to everyone and Admin stays a separate section", () => {
  assert.deepEqual(
    topNavItems().map((item) => item.id),
    ["projects"],
  );
  assert.deepEqual(
    sideNavSections({ globalAdmin: true, projectIds: [] })[0]?.items.map((item) => item.href),
    ["/admin/ai", "/admin/integrations", "/admin/users", "/admin/database", "/admin/logs"],
  );
  assert.deepEqual(
    sideNavSections({ globalAdmin: true, projectIds: [] })[0]?.items.map((item) => item.id),
    ["ai", "integrations", "users", "database", "logs"],
  );
  assert.deepEqual(
    sideNavSections({ globalAdmin: false, projectIds: [1] })[0]?.items.map((item) => item.id),
    ["users"],
  );
  assert.deepEqual(sideNavSections({ globalAdmin: false, projectIds: [] }), []);
});

test("a compact menu keeps labels in the tooltip", () => {
  assert.equal(navLabel("full"), "inline");
  assert.equal(navLabel("compact"), "tooltip");
});

test("a compact expandable section toggles instead of opening its page", () => {
  assert.equal(expandableNavSectionAction("inline"), "navigate");
  assert.equal(expandableNavSectionAction("tooltip"), "toggle");
});

test("hiding Merlin remembers the current visible mode and reveal restores it", () => {
  assert.equal(chatRestoreMode("docked", "overlay"), "docked");
  assert.equal(chatRestoreMode("window", "docked"), "window");
  assert.equal(chatRestoreMode("hidden", "overlay"), "overlay");
  assert.equal(chatModeAfterReveal("window"), "window");
  assert.equal(chatModeAfterReveal("docked"), "docked");
  assert.equal(readChatRestore({ getItem: () => null }, "qamelot.shell.chatRestore"), "docked");
  assert.equal(readChatRestore({ getItem: () => "hidden" }, "qamelot.shell.chatRestore"), "docked");
  assert.equal(readChatRestore({ getItem: () => "overlay" }, "qamelot.shell.chatRestore"), "overlay");
});

test("the chat panel appears only when the agent is configured", () => {
  assert.deepEqual(chatPresentation(false, "docked"), {
    panel: false,
    overlay: false,
    floating: false,
    reveal: false,
    reservesWidth: false,
  });
  assert.equal(chatPresentation(true, "docked").reservesWidth, true);
  assert.equal(chatPresentation(true, "overlay").overlay, true);
  assert.equal(chatPresentation(true, "overlay").reservesWidth, false);
  assert.equal(chatPresentation(true, "window").floating, true);
  assert.equal(chatPresentation(true, "window").reservesWidth, false);
  assert.equal(chatPresentation(true, "hidden").reveal, true);
  assert.equal(chatPresentation(true, "hidden").panel, false);
});

test("a floating chat window stays inside the shell and can be moved or resized", () => {
  const area = { width: 1000, height: 700 };
  assert.deepEqual(defaultChatWindow(area), { x: 624, y: 164, width: 360, height: 520 });
  assert.deepEqual(clampChatWindow({ x: -40, y: 900, width: 200, height: 100 }, area), {
    x: 0,
    y: 380,
    width: 280,
    height: 320,
  });
  assert.deepEqual(chatWindowAfterMove({ x: 100, y: 80, width: 360, height: 400 }, 50, -20, area), {
    x: 150,
    y: 60,
    width: 360,
    height: 400,
  });
  assert.deepEqual(chatWindowAfterResize({ x: 100, y: 80, width: 360, height: 400 }, "se", 40, 30, area), {
    x: 100,
    y: 80,
    width: 400,
    height: 430,
  });
  assert.deepEqual(chatWindowAfterResize({ x: 100, y: 80, width: 360, height: 400 }, "nw", 20, 10, area), {
    x: 120,
    y: 90,
    width: 340,
    height: 390,
  });
  assert.equal(readChatWindow({ getItem: () => null }, "qamelot.shell.chatWindow"), null);
  assert.deepEqual(
    readChatWindow({ getItem: () => '{"x":12,"y":24,"width":360,"height":480}' }, "qamelot.shell.chatWindow"),
    { x: 12, y: 24, width: 360, height: 480 },
  );
});

test("dragging the chat edge left widens the panel and stays within bounds", () => {
  assert.equal(chatWidthAfterDrag(360, 400, 340), 420);
  assert.equal(chatWidthAfterDrag(360, 400, 460), 300);
  assert.equal(chatWidthAfterDrag(360, 400, 800), 280);
  assert.equal(chatWidthAfterDrag(360, 1200, 0), 970);
});

test("dragging the composer edge upward makes it taller and stays within bounds", () => {
  assert.equal(composerHeightAfterDrag(120, 400, 340), 180);
  assert.equal(composerHeightAfterDrag(120, 400, 460), 80);
  assert.equal(composerHeightAfterDrag(120, 400, 0), 480);
});

test("a stored composer height falls back when it is missing or not a number", () => {
  assert.equal(readComposerHeight({ getItem: () => null }, "qamelot.shell.composerHeight"), 96);
  assert.equal(readComposerHeight({ getItem: () => "tall" }, "qamelot.shell.composerHeight"), 96);
  assert.equal(readComposerHeight({ getItem: () => "200" }, "qamelot.shell.composerHeight"), 200);
});

test("a stored chat width falls back when it is missing or not a number", () => {
  assert.equal(readChatWidth({ getItem: () => null }, "qamelot.shell.chatWidth"), 360);
  assert.equal(readChatWidth({ getItem: () => "wide" }, "qamelot.shell.chatWidth"), 360);
  assert.equal(readChatWidth({ getItem: () => "500" }, "qamelot.shell.chatWidth"), 500);
});

test("the crown is on unless storage says off", () => {
  assert.equal(readCrown({ getItem: () => null }, "qamelot.shell.crown"), true);
  assert.equal(readCrown({ getItem: () => "off" }, "qamelot.shell.crown"), false);
  assert.equal(readCrown({ getItem: () => "on" }, "qamelot.shell.crown"), true);
});

test("an unknown stored mode falls back to the default", () => {
  const storage = {
    getItem: (key: string) => (key === "qamelot.shell.nav" ? "wide" : null),
  };
  assert.equal(readChoice(storage, "qamelot.shell.nav", ["full", "compact"], "full"), "full");
});
