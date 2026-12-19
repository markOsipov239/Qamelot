import assert from "node:assert/strict";
import test from "node:test";

import {
  chatPresentation,
  chatWidthAfterDrag,
  composerHeightAfterDrag,
  readComposerHeight,
  readCrown,
  navLabel,
  chatView,
  navItemSelected,
  pageForPath,
  pageTitle,
  projectIdFromPath,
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
  assert.equal(pageForPath("/admin/projects"), "missing");
  assert.equal(pageForPath("/projects/bb1f1c6f-c60a-4b6f-8ba6-f9153f5ef96c"), "missing");
  assert.equal(pageForPath("/admin/users"), "users");
  assert.equal(pageForPath("/admin/database"), "database");
  assert.equal(pageForPath("/admin/logs"), "logs");
  assert.equal(pageForPath("/admin"), "missing");
});

test("project routes carry the project id and keep Projects selected", () => {
  assert.equal(projectIdFromPath("/projects/1"), 1);
  assert.equal(projectIdFromPath("/projects/1/edit"), 1);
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

test("Projects is available to everyone and Admin stays a separate section", () => {
  assert.deepEqual(
    topNavItems().map((item) => item.id),
    ["projects"],
  );
  assert.deepEqual(
    sideNavSections({ globalAdmin: true, projectIds: [] })[0]?.items.map((item) => item.id),
    ["ai", "users", "database", "logs"],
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

test("the chat panel appears only when the agent is configured", () => {
  assert.deepEqual(chatPresentation(false, "docked"), {
    panel: false,
    overlay: false,
    reveal: false,
    reservesWidth: false,
  });
  assert.equal(chatPresentation(true, "docked").reservesWidth, true);
  assert.equal(chatPresentation(true, "overlay").overlay, true);
  assert.equal(chatPresentation(true, "overlay").reservesWidth, false);
  assert.equal(chatPresentation(true, "hidden").reveal, true);
  assert.equal(chatPresentation(true, "hidden").panel, false);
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
