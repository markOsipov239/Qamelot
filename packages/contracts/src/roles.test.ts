import assert from "node:assert/strict";
import test from "node:test";

import {
  accessFrom,
  adminRoleKey,
  canActInProject,
  canAdminProject,
  canOpenAdmin,
  canOpenGlobalAdminPage,
  canOpenProjectPage,
  canViewProject,
  projectGuestRoleKey,
  projectWorkerRoleKey,
  effectiveRole,
  isSuperadmin,
  projectAdminRoleKey,
  superadminRoleKey,
  type RoleAssignment,
} from "./roles.js";

const globalAdmin: RoleAssignment = {
  scope: "global",
  roleKey: superadminRoleKey,
  groupId: null,
  projectId: null,
};

const groupMember: RoleAssignment = {
  scope: "group",
  roleKey: "member",
  groupId: "group-1",
  projectId: null,
};

const projectViewer: RoleAssignment = {
  scope: "project",
  roleKey: "viewer",
  groupId: null,
  projectId: 1,
};

test("глобальная роль перекрывает групповую и проектную", () => {
  const role = effectiveRole([projectViewer, groupMember, globalAdmin], {
    groupId: "group-1",
    projectId: 1,
  });
  assert.equal(role?.roleKey, superadminRoleKey);
  assert.equal(role?.scope, "global");
});

test("групповая роль перекрывает проектную", () => {
  const role = effectiveRole([projectViewer, groupMember], {
    groupId: "group-1",
    projectId: 1,
  });
  assert.equal(role?.scope, "group");
});

test("чужая группа не перекрывает роль проекта", () => {
  const role = effectiveRole([groupMember, projectViewer], {
    groupId: "group-2",
    projectId: 1,
  });
  assert.equal(role?.scope, "project");
});

test("суперадмин — только глобальная роль superadmin", () => {
  assert.equal(isSuperadmin({ scope: "global", roleKey: superadminRoleKey }), true);
  assert.equal(isSuperadmin({ scope: "global", roleKey: "admin" }), false);
  assert.equal(isSuperadmin({ scope: "project", roleKey: superadminRoleKey }), false);
  assert.equal(isSuperadmin(null), false);
});

test("без контекста действует только глобальная роль", () => {
  assert.equal(effectiveRole([groupMember, projectViewer]), null);
  assert.equal(effectiveRole([globalAdmin, projectViewer])?.scope, "global");
});

test("глобальный админ и админ проекта открывают разные разделы", () => {
  const admin = accessFrom([
    { scope: "global", roleKey: adminRoleKey, groupId: null, projectId: null },
  ]);
  const projectAdmin = accessFrom([
    { scope: "project", roleKey: projectAdminRoleKey, groupId: null, projectId: 1 },
  ]);
  assert.equal(admin.globalAdmin, true);
  assert.equal(canOpenGlobalAdminPage(admin), true);
  assert.equal(canOpenProjectPage(projectAdmin), true);
  assert.equal(canOpenGlobalAdminPage(projectAdmin), false);
  assert.equal(canOpenAdmin(projectAdmin), true);
  assert.deepEqual(projectAdmin.projectIds, [1]);
  assert.equal(canOpenAdmin(accessFrom([])), false);
});

test("участник видит свой проект, а чужой проект скрыт", () => {
  const member = {
    ...accessFrom([]),
    memberProjectIds: [1],
  };
  assert.equal(canViewProject(member, 1), true);
  assert.equal(canViewProject(member, 2), false);
  assert.equal(canViewProject(accessFrom([{ scope: "global", roleKey: adminRoleKey, groupId: null, projectId: null }]), 2), true);
});

test("guest видит проект, worker действует, admin правит", () => {
  const guest = accessFrom([{ scope: "project", roleKey: projectGuestRoleKey, groupId: null, projectId: 1 }]);
  const worker = accessFrom([{ scope: "project", roleKey: projectWorkerRoleKey, groupId: null, projectId: 1 }]);
  const admin = accessFrom([{ scope: "project", roleKey: projectAdminRoleKey, groupId: null, projectId: 1 }]);
  assert.equal(canViewProject(guest, 1), true);
  assert.equal(canActInProject(guest, 1), false);
  assert.equal(canAdminProject(guest, 1), false);
  assert.equal(canViewProject(worker, 1), true);
  assert.equal(canActInProject(worker, 1), true);
  assert.equal(canAdminProject(worker, 1), false);
  assert.equal(canAdminProject(admin, 1), true);
  assert.equal(canAdminProject(admin, 2), false);
  assert.equal(canActInProject(admin, 1), true);
  const global = accessFrom([{ scope: "global", roleKey: adminRoleKey, groupId: null, projectId: null }]);
  const superadmin = accessFrom([{ scope: "global", roleKey: superadminRoleKey, groupId: null, projectId: null }]);
  assert.equal(canAdminProject(global, 1), true);
  assert.equal(canAdminProject(superadmin, 1), true);
});
