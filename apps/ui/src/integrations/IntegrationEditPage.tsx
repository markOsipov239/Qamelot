import { Stack, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { checkIntegration, deleteIntegration, fetchIntegration, saveIntegration } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { IntegrationForm, writeFromDraft, type IntegrationDraft } from "./IntegrationForm";

export function IntegrationEditPage({
  user,
  integrationId,
  onNavigate,
}: {
  user: AppUser;
  integrationId: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const integration = useQuery({
    queryKey: ["integration", integrationId],
    queryFn: () => fetchIntegration(integrationId),
    retry: false,
  });
  const [draft, setDraft] = useState<IntegrationDraft | null>(null);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [checkOk, setCheckOk] = useState<boolean | null>(null);

  useEffect(() => {
    if (integration.data) {
      setDraft({
        name: integration.data.name,
        system: integration.data.system,
        values: { ...integration.data.config },
        templates: { ...integration.data.templates },
      });
    }
  }, [integration.data]);

  const save = useMutation({
    mutationFn: () => {
      if (!draft) {
        throw new Error("Integration is not loaded");
      }
      const body = writeFromDraft(draft);
      if (!body) {
        throw new Error("Choose a system");
      }
      return saveIntegration({ ...body, id: integrationId });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations"] });
      await queryClient.invalidateQueries({ queryKey: ["integration", integrationId] });
      onNavigate("/admin/integrations");
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteIntegration(integrationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations"] });
      onNavigate("/admin/integrations");
    },
  });
  const check = useMutation({
    mutationFn: () => {
      if (!draft) {
        throw new Error("Integration is not loaded");
      }
      const body = writeFromDraft(draft);
      if (!body) {
        throw new Error("Choose a system");
      }
      return checkIntegration({ ...body, id: integrationId });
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
        {integration.data?.name ?? "Integration"}
      </Typography>
      {integration.error ? <DataError message={integration.error.message} /> : null}
      {draft ? (
        <IntegrationForm
          value={draft}
          secretsSet={draft.system === integration.data?.system ? integration.data?.secretsSet : undefined}
          pending={save.isPending || remove.isPending || check.isPending}
          error={
            save.error instanceof Error
              ? save.error.message
              : remove.error instanceof Error
                ? remove.error.message
                : null
          }
          checkMessage={checkMessage}
          checkOk={checkOk}
          submitLabel="Save"
          onChange={setDraft}
          onSubmit={() => save.mutate()}
          onCheck={() => check.mutate()}
          onCancel={() => onNavigate("/admin/integrations")}
          onDelete={() => remove.mutate()}
        />
      ) : null}
    </Stack>
  );
}
