import { Alert, Stack, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { fetchAgent, saveGlobalRules } from "../api";
import { ReadonlyRulesField } from "../rules/ReadonlyRulesField";
import { RulesField } from "../rules/RulesField";
import { headingGap } from "../theme/theme";
import { systemPrompts } from "./systemPrompts";
import { TokenUsagePanel } from "./TokenUsagePanel";

export function AgentPage() {
  const queryClient = useQueryClient();
  const agent = useQuery({ queryKey: ["agent"], queryFn: fetchAgent, retry: false });
  const [rules, setRules] = useState("");

  useEffect(() => {
    if (agent.data) {
      setRules(agent.data.rules);
    }
  }, [agent.data]);

  const save = useMutation({
    mutationFn: () => saveGlobalRules(rules),
    onSuccess: (settings) => {
      queryClient.setQueryData(["agent"], settings);
    },
  });

  return (
    <Stack spacing={2} sx={{ width: "100%", maxWidth: 900, mx: "auto" }}>
      <Stack spacing={2} sx={{ maxWidth: 900 }}>
        <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
          AI
        </Typography>
        <Typography color="text.secondary">
          Model names come from the environment. The chat panel is shown when a dialog model is set.
        </Typography>
        {agent.error ? <Alert severity="error">{agent.error.message}</Alert> : null}
        <TextField
          label="Dialog model"
          value={agent.data?.chatModel ?? ""}
          slotProps={{ htmlInput: { readOnly: true } }}
        />
        <TextField
          label="Embedding model"
          value={agent.data?.embeddingModel ?? ""}
          slotProps={{ htmlInput: { readOnly: true } }}
        />
        <ReadonlyRulesField
          label="System prompts"
          helper="These prompts are fixed in the application. The crown section applies when the crown in the agent chat is on."
          value={systemPrompts(agent.data?.hardcodedRules ?? "", agent.data?.crownRules ?? "")}
          rows={8}
        />
        <RulesField
          label="Rules"
          helper="Global rules apply to every chat. Up to 2000 characters."
          value={rules}
          pending={save.isPending || agent.isLoading}
          error={save.error instanceof Error ? save.error.message : null}
          onChange={setRules}
          onSubmit={() => save.mutate()}
        />
      </Stack>
      <TokenUsagePanel />
    </Stack>
  );
}
