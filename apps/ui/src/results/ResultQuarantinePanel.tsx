import { Box, Collapse, Stack, Tooltip, Typography } from "@mui/material";
import type { ProjectIntegrationRecord, TaskStatus, TestResultDetail } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { fetchBlockedTests, fetchProjectIntegrations, fetchTaskStatuses } from "../api";
import { blockedTestIssueUrl } from "../qarantine/qarantineView";
import { TaskStatusChip } from "../qarantine/TaskStatusChip";
import { ResultSectionHeader } from "./ResultSectionHeader";
import {
  blockedTestsForResult,
  quarantineSectionTitle,
  quarantineTaskTooltip,
  quarantineTasksForBlockedTests,
  truncateQuarantineTaskTitle,
} from "./resultView";

export function ResultQuarantinePanel({
  projectId,
  detail,
  onOpenChange,
}: {
  projectId: number;
  detail: TestResultDetail;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    onOpenChange?.(false);
  }, [detail.id]);
  const blocked = useQuery({
    queryKey: ["blocked-tests", projectId],
    queryFn: () => fetchBlockedTests(projectId),
  });
  const covering = useMemo(
    () => blockedTestsForResult(blocked.data ?? [], detail),
    [blocked.data, detail],
  );
  const tasks = useMemo(() => quarantineTasksForBlockedTests(covering), [covering]);
  const integrations = useQuery({
    queryKey: ["project-integrations", projectId],
    queryFn: () => fetchProjectIntegrations(projectId),
    enabled: covering.length > 0,
  });
  const statuses = useQuery({
    queryKey: ["task-statuses", projectId, tasks.join(",")],
    queryFn: () => fetchTaskStatuses(projectId, tasks),
    enabled: tasks.length > 0,
  });
  const statusByTask = useMemo(() => {
    const next: Record<string, TaskStatus> = {};
    for (const item of statuses.data ?? []) {
      next[item.task] = item;
    }
    return next;
  }, [statuses.data]);

  if (covering.length === 0) {
    return null;
  }

  return (
    <Box>
      <ResultSectionHeader
        title={quarantineSectionTitle(tasks.length)}
        open={open}
        onToggle={() => {
          const next = !open;
          if (next) {
            onOpenChange?.(true);
          }
          setOpen(next);
        }}
      />
      <Collapse in={open} onExited={() => onOpenChange?.(false)}>
        <Stack spacing={1} sx={{ mt: 0.75, width: "max-content", maxWidth: "100%" }}>
          {tasks.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No tasks
            </Typography>
          ) : (
            tasks.map((task) => (
              <QuarantineTaskRow
                key={task}
                task={task}
                status={statusByTask[task]}
                integrations={integrations.data ?? []}
              />
            ))
          )}
        </Stack>
      </Collapse>
    </Box>
  );
}

function QuarantineTaskRow({
  task,
  status,
  integrations,
}: {
  task: string;
  status: TaskStatus | undefined;
  integrations: ProjectIntegrationRecord[];
}) {
  const issueUrl = blockedTestIssueUrl(integrations, task);
  const title = status?.title?.trim() || "";
  return (
    <Tooltip title={quarantineTaskTooltip(task, title)} placement="top-start">
      <Box
        component={issueUrl ? "a" : "div"}
        href={issueUrl ?? undefined}
        target={issueUrl ? "_blank" : undefined}
        rel={issueUrl ? "noreferrer" : undefined}
        sx={{
          display: "block",
          width: "100%",
          px: 1,
          py: 0.75,
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          color: "inherit",
          textDecoration: "none",
          cursor: issueUrl ? "pointer" : "default",
          "&:hover": issueUrl ? { bgcolor: "action.hover" } : undefined,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="body2" fontWeight={600}>
            {task}
          </Typography>
          <TaskStatusChip status={status} />
        </Stack>
        <Typography variant="body2" noWrap sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {title ? truncateQuarantineTaskTitle(title) : "—"}
        </Typography>
      </Box>
    </Tooltip>
  );
}
