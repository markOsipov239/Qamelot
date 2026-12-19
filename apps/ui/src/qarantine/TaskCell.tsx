import { Box, ListItemButton, Menu, Stack, Switch, TableCell, Typography } from "@mui/material";
import { parseBlockedTasks, type BlockedTest, type ProjectIntegrationRecord, type TaskStatus } from "@qamelot/contracts";
import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

import {
  fetchBlockedTaskSummary,
  setBlockedTaskTrial,
  unblockBlockedTask,
} from "../api";
import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { BranchFilterField } from "./BranchFilterField";
import { blockedTestIssueUrl } from "./qarantineView";
import { TaskStatusChip } from "./TaskStatusChip";
import { tableTileSx } from "./tableTile";

export function TaskCell({
  projectId,
  test,
  integrations,
  statuses,
  canEdit,
  onEdit,
  onFilterTask,
  onChanged,
}: {
  projectId: number;
  test: BlockedTest;
  integrations: ProjectIntegrationRecord[];
  statuses: Record<string, TaskStatus>;
  canEdit: boolean;
  onEdit: (test: BlockedTest) => void;
  onFilterTask: (task: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(test.tmsTask);
  const tasks = parseBlockedTasks(test.tmsTask);

  return (
    <TableCell
      sx={{ minWidth: 160, cursor: canEdit && !editing ? "text" : "default" }}
      onClick={(event) => {
        if (!event.currentTarget.contains(event.target as Node)) {
          return;
        }
        if (canEdit && !editing) {
          setDraft(test.tmsTask);
          setEditing(true);
        }
      }}
    >
      {editing ? (
        <Box onClick={(event) => event.stopPropagation()}>
          <BranchFilterField
            value={draft}
            startEditing
            emptyLabel="—"
            inputLabel="Task"
            onChange={setDraft}
            onDone={(tmsTask) => {
              setEditing(false);
              if (tmsTask !== test.tmsTask) {
                onEdit({ ...test, tmsTask });
              }
            }}
          />
        </Box>
      ) : (
        <Stack spacing={0.75} sx={{ minHeight: 32 }}>
          {tasks.length === 0 ? (
            <Typography color="text.secondary">—</Typography>
          ) : (
            tasks.map((task) => (
              <Stack key={task} direction="row" spacing={1} alignItems="center">
                <TaskPanel
                  projectId={projectId}
                  task={task}
                  issueUrl={blockedTestIssueUrl(integrations, task)}
                  status={statuses[task]}
                  canEdit={canEdit}
                  onFilterTask={onFilterTask}
                  onChanged={onChanged}
                />
                <TaskStatusChip status={statuses[task]} />
              </Stack>
            ))
          )}
        </Stack>
      )}
    </TableCell>
  );
}

function TaskPanel({
  projectId,
  task,
  issueUrl,
  status,
  canEdit,
  onFilterTask,
  onChanged,
}: {
  projectId: number;
  task: string;
  issueUrl: string | null;
  status: TaskStatus | undefined;
  canEdit: boolean;
  onFilterTask: (task: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [summary, setSummary] = useState<{ count: number; allowTrialRuns: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmUnblock, setConfirmUnblock] = useState(false);
  const open = Boolean(anchor);

  async function loadSummary() {
    setError(null);
    try {
      setSummary(await fetchBlockedTaskSummary(projectId, task));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the task summary");
    }
  }

  function openTask() {
    if (issueUrl) {
      window.open(issueUrl, "_blank", "noopener,noreferrer");
    }
  }

  function setTrial(allowTrialRuns: boolean) {
    setPending(true);
    void setBlockedTaskTrial(projectId, task, allowTrialRuns)
      .then(async (next) => {
        setSummary(next);
        await onChanged();
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Could not update trial runs");
      })
      .finally(() => setPending(false));
  }

  return (
    <Box sx={{ display: "inline-flex", width: "fit-content", alignItems: "stretch" }}>
      <Box
        component={issueUrl ? "a" : "span"}
        href={issueUrl ?? undefined}
        target={issueUrl ? "_blank" : undefined}
        rel={issueUrl ? "noreferrer" : undefined}
        onClick={(event) => event.stopPropagation()}
        sx={{
          ...tableTileSx,
          px: 1,
          color: issueUrl ? "primary.main" : "text.primary",
          textDecoration: "none",
          borderRight: 0,
          borderRadius: "4px 0 0 4px",
          cursor: issueUrl ? "pointer" : "default",
          whiteSpace: "nowrap",
        }}
      >
        {task}
      </Box>
      <Box
        component="button"
        type="button"
        aria-label={`Task menu ${task}`}
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
          void loadSummary();
        }}
        sx={{
          ...tableTileSx,
          justifyContent: "center",
          width: 28,
          p: 0,
          color: "text.primary",
          borderRadius: "0 4px 4px 0",
          cursor: "pointer",
        }}
      >
        <ChevronDown size={16} aria-hidden />
      </Box>
      <Menu
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        onClick={(event) => event.stopPropagation()}
        slotProps={{
          paper: {
            sx: {
              bgcolor: "background.default",
              backgroundImage: "none",
              border: "1px solid",
              borderColor: (theme) =>
                theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.18)" : "rgba(0, 0, 0, 0.16)",
            },
          },
        }}
      >
        <Box sx={{ px: 1, py: 1, minWidth: 260, maxWidth: 360 }}>
          <Box
            onClick={openTask}
            sx={{ cursor: issueUrl ? "pointer" : "default", px: 1, mb: 1 }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography fontWeight={600}>{task}</Typography>
              <TaskStatusChip status={status} />
            </Stack>
            <Typography>{status?.title || "—"}</Typography>
          </Box>
          <Typography color="text.secondary" sx={{ px: 1, mb: 0.5 }}>
            {summary ? `${summary.count} blocked ${summary.count === 1 ? "test" : "tests"}` : "Loading…"}
          </Typography>
          {error ? (
            <Typography color="error" sx={{ px: 1, mb: 0.5 }}>
              {error}
            </Typography>
          ) : null}
          <TaskMenuTile
            disabled={!canEdit || !summary || pending}
            onClick={() => {
              if (summary) {
                setTrial(!summary.allowTrialRuns);
              }
            }}
            trailing={
              <Switch
                size="small"
                checked={summary?.allowTrialRuns ?? false}
                disabled={!canEdit || !summary || pending}
                onClick={(event) => event.stopPropagation()}
                onChange={(event) => setTrial(event.target.checked)}
              />
            }
          >
            Trial
          </TaskMenuTile>
          <TaskMenuTile
            onClick={() => {
              setAnchor(null);
              onFilterTask(task);
            }}
          >
            Filter by this task
          </TaskMenuTile>
          {canEdit ? (
            <TaskMenuTile
              disabled={!summary || summary.count === 0}
              color="error.main"
              onClick={() => setConfirmUnblock(true)}
            >
              Unblock tests
            </TaskMenuTile>
          ) : null}
        </Box>
      </Menu>
      <ConfirmDeleteDialog
        open={confirmUnblock}
        title="Unblock tests"
        message={summary ? `Unblock ${summary.count} ${summary.count === 1 ? "test" : "tests"}?` : ""}
        confirmLabel="Unblock"
        pending={pending}
        onCancel={() => setConfirmUnblock(false)}
        onConfirm={() => {
          setPending(true);
          void unblockBlockedTask(projectId, task)
            .then(async () => {
              setConfirmUnblock(false);
              setAnchor(null);
              await onChanged();
            })
            .catch((caught: unknown) => {
              setError(caught instanceof Error ? caught.message : "Could not unblock the tests");
            })
            .finally(() => setPending(false));
        }}
      />
    </Box>
  );
}

function TaskMenuTile({
  children,
  trailing,
  disabled = false,
  color,
  onClick,
}: {
  children: string;
  trailing?: ReactNode;
  disabled?: boolean;
  color?: string;
  onClick: () => void;
}) {
  return (
    <ListItemButton
      disabled={disabled}
      onClick={onClick}
      sx={{
        mx: 0.5,
        my: 0.25,
        minHeight: 32,
        py: 0,
        px: 1,
        borderRadius: 1,
        color,
        bgcolor: (theme) => (theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.04)"),
        "&:hover": {
          bgcolor: (theme) => (theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.08)"),
        },
      }}
    >
      <Typography sx={{ flex: 1, fontSize: 15 }}>{children}</Typography>
      {trailing}
    </ListItemButton>
  );
}
