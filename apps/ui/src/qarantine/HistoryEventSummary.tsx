import { Box, Button, Stack, Switch, Typography } from "@mui/material";
import type { BlockedTestHistoryItem, ProjectIntegrationRecord, TaskStatus } from "@qamelot/contracts";
import { parseBlockedTasks } from "@qamelot/contracts";
import { Lock, LockOpen } from "lucide-react";
import type { ReactNode } from "react";

import { AuthorBadge } from "./AuthorBadge";
import { HistoryEventIcon } from "./HistoryEventIcon";
import { HistoryNameSwitch } from "./HistoryNameSwitch";
import { HistoryPanel } from "./HistoryPanel";
import { HistoryTaskRow } from "./HistoryTaskRow";
import {
  blockedTestCaseUrl,
  blockedTestIssueUrl,
  blockedTestStatsHref,
  formatBlockedTestDate,
} from "./qarantineView";

export function HistoryEventSummary({
  projectId,
  event,
  integrations,
  statuses,
  authors,
  daysBlocked,
  showFullName,
  onShowFullNameChange,
  onNavigate,
  action,
}: {
  projectId: number;
  event: BlockedTestHistoryItem;
  integrations: ProjectIntegrationRecord[];
  statuses: TaskStatus[];
  authors: Record<string, { avatar: string }>;
  daysBlocked: number;
  showFullName: boolean;
  onShowFullNameChange: (value: boolean) => void;
  onNavigate: (href: string) => void;
  action?: ReactNode;
}) {
  const test = event.blockedTest;
  const caseUrl = blockedTestCaseUrl(integrations, test.testcaseId);
  const statsHref = blockedTestStatsHref(projectId, test.testcaseId);
  const tasks = parseBlockedTasks(test.tmsTask);
  const name = showFullName ? test.fullName : test.shortName;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
        gap: 2,
        alignItems: "start",
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography>Testcase:</Typography>
          {test.testcaseId ? (
            <HistoryPanel href={caseUrl} onNavigate={onNavigate}>
              {test.testcaseId}
            </HistoryPanel>
          ) : (
            <Typography>—</Typography>
          )}
        </Stack>
        <Stack spacing={0.5}>
          <HistoryNameSwitch showFullName={showFullName} onShowFullNameChange={onShowFullNameChange} />
          <HistoryPanel href={statsHref} onNavigate={onNavigate}>
            {name}
          </HistoryPanel>
        </Stack>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
            gap: 0.5,
          }}
        >
          {tasks.length === 0 ? <Typography>—</Typography> : null}
          {tasks.map((task) => (
            <HistoryTaskRow
              key={task}
              task={task}
              issueUrl={blockedTestIssueUrl(integrations, task)}
              status={statuses.find((item) => item.task === task)}
            />
          ))}
        </Box>
        <Box
          sx={{
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
            bgcolor: (theme) =>
              theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.03)",
            px: 1.5,
            py: 1,
            width: "fit-content",
            maxWidth: "100%",
          }}
        >
          <Typography sx={{ whiteSpace: "pre-wrap" }}>{test.comment || "No comment"}</Typography>
          {test.comment && test.commentAuthorName ? (
            <Box sx={{ mt: 1 }}>
              <AuthorBadge
                authorId={test.commentAuthorId}
                authorName={test.commentAuthorName}
                avatar={authors[test.commentAuthorId]?.avatar ?? ""}
              />
            </Box>
          ) : null}
        </Box>
      </Stack>
      <Stack spacing={1.25}>
        <Stack direction="row" spacing={1} alignItems="center">
          <HistoryEventIcon event={event.event} />
          <Typography color="text.secondary">{formatBlockedTestDate(event.date)}</Typography>
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography>Author:</Typography>
          <AuthorBadge
            authorId={event.authorId}
            authorName={event.authorName}
            avatar={authors[event.authorId]?.avatar ?? ""}
          />
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <Switch checked={test.allowTrialRuns} disabled />
          <Typography>Trial</Typography>
        </Stack>
        <Typography>
          {daysBlocked} {daysBlocked === 1 ? "day" : "days"} in Qarantine
        </Typography>
        {action}
      </Stack>
    </Box>
  );
}

export function HistoryBlockAction({
  active,
  canUnblock,
  onUnblock,
  onBlock,
}: {
  active: boolean;
  canUnblock: boolean;
  onUnblock: () => void;
  onBlock: () => void;
}) {
  return (
    <Stack spacing={1} alignItems="flex-start">
      <Typography color="text.secondary">This test is {active ? "blocked" : "unblocked"} now</Typography>
      {active && canUnblock ? (
        <Button variant="contained" startIcon={<LockOpen size={16} aria-hidden />} onClick={onUnblock}>
          Unblock
        </Button>
      ) : (
        <Button variant="contained" color="error" startIcon={<Lock size={16} aria-hidden />} onClick={onBlock}>
          Block
        </Button>
      )}
    </Stack>
  );
}
