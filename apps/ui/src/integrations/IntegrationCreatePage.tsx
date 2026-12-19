import { Stack, Typography } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { checkIntegration, saveIntegration } from "../api";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { emptyIntegration, IntegrationForm, writeFromDraft, type IntegrationDraft } from "./IntegrationForm";

export function IntegrationCreatePage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<IntegrationDraft>(emptyIntegration);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [checkOk, setCheckOk] = useState<boolean | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = writeFromDraft(draft);
      if (!body) {
        throw new Error("Choose a system");
      }
      return saveIntegration(body);
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["integrations"] });
      onNavigate(`/admin/integrations/${created.id}`);
    },
  });
  const check = useMutation({
    mutationFn: () => {
      const body = writeFromDraft(draft);
      if (!body) {
        throw new Error("Choose a system");
      }
      return checkIntegration(body);
    },
    onSuccess: (result) => {
      setCheckOk(result.ok);
      setCheckMessage(result.ok ? "Connection succeeded" : result.reason);
    },
    onError: (error) => {
      setCheckOk(false);
      setCheckMessage(error instanceof Error ? error.message : "Connection failed");
    },
  });

  if (!user.access.globalAdmin) {
    return <Typography>This page is available to a global admin.</Typography>;
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        New integration
      </Typography>
      <IntegrationForm
        value={draft}
        pending={save.isPending || check.isPending}
        error={save.error instanceof Error ? save.error.message : null}
        checkMessage={checkMessage}
        checkOk={checkOk}
        submitLabel="Save"
        onChange={setDraft}
        onSubmit={() => save.mutate()}
        onCheck={() => check.mutate()}
        onCancel={() => onNavigate("/admin/integrations")}
      />
    </Stack>
  );
}
