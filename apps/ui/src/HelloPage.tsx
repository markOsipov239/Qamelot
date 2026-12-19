import { Alert, Stack, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { fetchRules, saveRules } from "./api";
import { RulesField } from "./rules/RulesField";
import { headingGap } from "./theme/theme";
import type { AppUser } from "./user/user";

export function HelloPage({ user }: { user: AppUser }) {
  const queryClient = useQueryClient();
  const rules = useQuery({ queryKey: ["rules", user.username], queryFn: fetchRules, retry: false });
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (rules.data !== undefined) {
      setDraft(rules.data);
    }
  }, [rules.data]);

  const save = useMutation({
    mutationFn: () => saveRules(draft),
    onSuccess: (saved) => {
      queryClient.setQueryData(["rules", user.username], saved);
    },
  });

  return (
    <Stack spacing={2} sx={{ maxWidth: 480 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Profile
      </Typography>
      <Typography color="text.secondary">{user.username}</Typography>
      {rules.error ? <Alert severity="error">{rules.error.message}</Alert> : null}
      <RulesField
        label="Rules"
        helper="These rules are added to your chats. Up to 2000 characters."
        value={draft}
        pending={save.isPending || rules.isLoading}
        error={save.error instanceof Error ? save.error.message : null}
        onChange={setDraft}
        onSubmit={() => save.mutate()}
      />
    </Stack>
  );
}
