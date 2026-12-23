import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import { useEffect, useState } from "react";

import { BranchFilterField } from "../qarantine/BranchFilterField";

export function ResultBlockDialog({
  open,
  fullName,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  fullName: string;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (input: { tmsTask: string; comment: string }) => void;
}) {
  const [tmsTask, setTmsTask] = useState("");
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (open) {
      setTmsTask("");
      setComment("");
    }
  }, [open]);

  return (
    <Dialog open={open} onClose={pending ? undefined : onCancel} maxWidth="sm" fullWidth>
      <DialogTitle>Block test</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {fullName}
          </Typography>
          <Stack spacing={0.75}>
            <Typography variant="body2">Task</Typography>
            <BranchFilterField
              key={open ? "task-open" : "task-closed"}
              value={tmsTask}
              startEditing
              emptyLabel="—"
              inputLabel="Task"
              onChange={setTmsTask}
            />
          </Stack>
          <TextField
            label="Comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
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
        <Button variant="contained" disabled={pending} onClick={() => onSubmit({ tmsTask, comment })}>
          Block
        </Button>
      </DialogActions>
    </Dialog>
  );
}
