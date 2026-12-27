import { Button, Stack, Typography } from "@mui/material";
import { canOpenAdmin } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  fetchProjects,
  fetchRules,
  fetchUser,
  fetchUserRoles,
  saveMe,
  saveRules,
  saveUser,
  saveUserRoles,
} from "../api";
import { DataError } from "../DataError";
import { ProjectAvatar } from "../projects/ProjectAvatar";
import { ReadonlyRulesField } from "../rules/ReadonlyRulesField";
import { RulesField } from "../rules/RulesField";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { canEditUserAccount, canReadUserRoles } from "./accountAccess";
import { directRoleDraft, emptyRoleDraft, roleDraftFrom, RoleFields, rolesFromDraft } from "./RoleFields";
import { emptyUser, userDraftReady, type UserDraft } from "./userDraft";
import { UserForm } from "./UserForm";

export function AccountPage({
  viewer,
  userId,
  title,
}: {
  viewer: AppUser;
  userId: string;
  title?: string;
}) {
  const queryClient = useQueryClient();
  const own = viewer.id === userId;
  const rolesReadable = canReadUserRoles(viewer.id, viewer.access, userId);
  const profile = useQuery({ queryKey: ["user", userId], queryFn: () => fetchUser(userId), retry: false });
  const roles = useQuery({
    queryKey: ["user-roles", userId],
    queryFn: () => fetchUserRoles(userId),
    enabled: rolesReadable,
    retry: false,
  });
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const rules = useQuery({
    queryKey: ["rules", viewer.username],
    queryFn: fetchRules,
    enabled: own,
    retry: false,
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<UserDraft>(emptyUser);
  const [roleDraft, setRoleDraft] = useState(emptyRoleDraft());
  const [rulesDraft, setRulesDraft] = useState("");
  const profileEditable = own || viewer.access.globalAdmin;
  const rolesEditable = canOpenAdmin(viewer.access);
  const canEdit = canEditUserAccount(viewer.id, viewer.access, userId, Boolean(roles.data));

  useEffect(() => {
    setEditing(false);
  }, [userId]);

  useEffect(() => {
    if (profile.data) {
      setDraft({
        username: profile.data.username,
        displayName: profile.data.displayName,
        avatar: profile.data.avatar,
        email: profile.data.email,
        password: "",
      });
    }
  }, [profile.data]);

  useEffect(() => {
    if (roles.data) {
      setRoleDraft(directRoleDraft(roles.data));
    }
  }, [roles.data]);

  useEffect(() => {
    if (rules.data !== undefined) {
      setRulesDraft(rules.data);
    }
  }, [rules.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (profileEditable) {
        if (own) {
          await saveMe(draft);
        } else {
          await saveUser(userId, draft);
        }
      }
      if (rolesEditable && roles.data) {
        await saveUserRoles(userId, {
          globalAdmin: roleDraft.globalAdmin,
          projects: rolesFromDraft(roleDraft),
        });
      }
      if (own) {
        await saveRules(rulesDraft);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      await queryClient.invalidateQueries({ queryKey: ["user", userId] });
      await queryClient.invalidateQueries({ queryKey: ["user-roles", userId] });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["project-access"] });
      if (own) {
        await queryClient.invalidateQueries({ queryKey: ["rules", viewer.username] });
      }
      setDraft((current) => ({ ...current, password: "" }));
      setEditing(false);
    },
  });

  function cancel() {
    if (profile.data) {
      setDraft({
        username: profile.data.username,
        displayName: profile.data.displayName,
        avatar: profile.data.avatar,
        email: profile.data.email,
        password: "",
      });
    }
    if (roles.data) {
      setRoleDraft(directRoleDraft(roles.data));
    }
    if (rules.data !== undefined) {
      setRulesDraft(rules.data);
    }
    save.reset();
    setEditing(false);
  }

  const heading = title ?? profile.data?.displayName ?? "User";
  const canSave = (!profileEditable || userDraftReady(draft)) && !save.isPending;

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: `${headingGap}px` }}>
        <Typography variant="h5" component="h1">
          {heading}
        </Typography>
        {!editing && canEdit ? (
          <Button size="small" onClick={() => setEditing(true)}>
            Edit
          </Button>
        ) : null}
      </Stack>
      {profile.error ? <DataError message={profile.error.message} /> : null}
      {roles.error && (own || viewer.access.globalAdmin) ? <DataError message={roles.error.message} /> : null}
      {rules.error ? <DataError message={rules.error.message} /> : null}
      {profile.data && !editing ? (
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <ProjectAvatar name={profile.data.displayName} avatar={profile.data.avatar} size={48} />
            <Stack>
              <Typography>{profile.data.displayName}</Typography>
              <Typography color="text.secondary">{profile.data.username}</Typography>
            </Stack>
          </Stack>
          {roles.data?.groups?.length ? (
            <Stack>
              <Typography variant="subtitle2">Groups</Typography>
              <Typography color="text.secondary">{roles.data.groups.map((group) => group.name).join(" · ")}</Typography>
            </Stack>
          ) : null}
          {roles.data ? (
            <RoleFields
              user={viewer}
              projects={projects.data ?? []}
              value={roleDraftFrom(roles.data.globalAdmin, roles.data.projects)}
              superadmin={roles.data.superadmin}
              disabled
              onChange={() => undefined}
            />
          ) : null}
          {own ? (
            <ReadonlyRulesField
              label="Rules"
              helper="These rules are added to your chats. Up to 2000 characters."
              value={rules.data ?? ""}
            />
          ) : null}
        </Stack>
      ) : null}
      {profile.data && editing ? (
        <Stack spacing={1.5}>
          {rolesEditable && roles.data?.groups?.length ? (
            <Typography variant="body2" color="text.secondary">
              Group roles take priority over direct project roles. Manage inherited access in Groups.
            </Typography>
          ) : null}
          <UserForm
            user={viewer}
            value={draft}
            roles={roleDraft}
            projects={projects.data ?? []}
            pending={save.isPending}
            error={save.error instanceof Error ? save.error.message : null}
            submitLabel="Save"
            profileEditable={profileEditable}
            rolesEditable={rolesEditable && Boolean(roles.data)}
            superadmin={roles.data?.superadmin}
            hideSubmit
            onChange={setDraft}
            onRoles={setRoleDraft}
            onSubmit={() => save.mutate()}
          />
          {own ? (
            <RulesField
              label="Rules"
              helper="These rules are added to your chats. Up to 2000 characters."
              value={rulesDraft}
              pending={save.isPending}
              error={null}
              hideSubmit
              onChange={setRulesDraft}
              onSubmit={() => save.mutate()}
            />
          ) : null}
          <Stack direction="row" spacing={1}>
            <Button onClick={cancel} disabled={save.isPending}>
              Cancel
            </Button>
            <Button variant="contained" disabled={!canSave} onClick={() => save.mutate()}>
              Save
            </Button>
          </Stack>
        </Stack>
      ) : null}
    </Stack>
  );
}
