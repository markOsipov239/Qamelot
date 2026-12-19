import { Button, Stack, TextField } from "@mui/material";
import type { FormEvent } from "react";

import { rulesTextareaSx } from "../rules/rulesTextarea";

export function DatabaseQuery({
  sql,
  pending,
  onSqlChange,
  onRun,
}: {
  sql: string;
  pending: boolean;
  onSqlChange: (sql: string) => void;
  onRun: () => void;
}) {
  return (
    <Stack
      component="form"
      spacing={1}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onRun();
      }}
    >
      <TextField
        label="SQL"
        value={sql}
        multiline
        minRows={5}
        onChange={(event) => onSqlChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            onRun();
          }
        }}
        slotProps={{
          input: { inputComponent: "textarea" },
        }}
        sx={{
          ...rulesTextareaSx,
          "& textarea": {
            ...rulesTextareaSx["& textarea"],
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: "0.8125rem",
          },
        }}
      />
      <Button type="submit" variant="contained" disabled={pending || !sql.trim()} sx={{ alignSelf: "flex-start" }}>
        Run
      </Button>
    </Stack>
  );
}
