import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import { useEffect, useState } from "react";

import type { BlockedTestWrite } from "@qamelot/contracts";

import { BranchFilterField } from "./BranchFilterField";
import { BranchFilterHelpButton } from "./BranchFilterHelp";

const emptyDraft: BlockedTestWrite = {
  fullName: "",
  testcaseId: "",
  tmsTask: "",
  comment: "",
  branchFilter: "",
  team: "",
  allowTrialRuns: false,
};

export function AddBlockedTestDialog({
  open,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (input: BlockedTestWrite) => void;
}) {
  const [draft, setDraft] = useState(emptyDraft);

  useEffect(() => {
    if (open) {
      setDraft(emptyDraft);
    }
  }, [open]);

  return (
    <Dialog open={open} onClose={pending ? undefined : onCancel} maxWidth="sm" fullWidth>
      <DialogTitle>Add blocked test</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Full name"
            value={draft.fullName}
            onChange={(event) => setDraft({ ...draft, fullName: event.target.value })}
            autoComplete="off"
            required
          />
          <TextField
            label="Testcase id"
            value={draft.testcaseId}
            onChange={(event) => setDraft({ ...draft, testcaseId: event.target.value })}
            autoComplete="off"
          />
          <Stack spacing={0.75}>
            <Typography variant="body2">Tasks</Typography>
            <BranchFilterField
              key={open ? "tasks-open" : "tasks-closed"}
              value={draft.tmsTask}
              startEditing
              emptyLabel="—"
              inputLabel="Task"
              onChange={(tmsTask) => setDraft({ ...draft, tmsTask })}
            />
          </Stack>
          <Stack spacing={0.75}>
            <Stack direction="row" spacing={0.25} alignItems="center">
              <Typography variant="body2">Branches</Typography>
              <BranchFilterHelpButton />
            </Stack>
            <BranchFilterField
              key={open ? "open" : "closed"}
              value={draft.branchFilter}
              startEditing
              onChange={(branchFilter) => setDraft({ ...draft, branchFilter })}
            />
          </Stack>
          <Stack spacing={0.75}>
            <Typography variant="body2">Teams</Typography>
            <BranchFilterField
              key={open ? "teams-open" : "teams-closed"}
              value={draft.team}
              startEditing
              emptyLabel="—"
              inputLabel="Team"
              onChange={(team) => setDraft({ ...draft, team })}
            />
          </Stack>
          <TextField
            label="Comment"
            value={draft.comment}
            onChange={(event) => setDraft({ ...draft, comment: event.target.value })}
            autoComplete="off"
            multiline
            minRows={3}
          />
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={pending || draft.fullName.trim() === ""}
          onClick={() => onSubmit({ ...draft, fullName: draft.fullName.trim() })}
        >
          Block test
        </Button>
      </DialogActions>
    </Dialog>
  );
}
