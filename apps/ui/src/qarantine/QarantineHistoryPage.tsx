import { Button, Stack, Typography } from "@mui/material";
import { ChevronLeft } from "lucide-react";
import {
  blockedTestHistoryMatches,
  canViewProject,
  parseBlockedTasks,
  type BlockedTestHistoryItem,
} from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";

import { fetchBlockedTestHistory, fetchProjectIntegrations, fetchTaskStatuses } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { coloredBlockedTokens } from "./chipColor";
import { HistoryDaysField } from "./HistoryDaysField";
import { HistoryEventsTable } from "./HistoryEventsTable";
import { historyEventInDayWindow } from "./historyGroups";
import { historyHref } from "./historySearch";
import { QarantineSearchBar } from "./QarantineSearchBar";
import { useAuthorProfiles } from "./useAuthorProfiles";
import { useHistoryFilter } from "./useHistoryFilter";

export function QarantineHistoryPage({
  user,
  projectId,
  search,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  search: string;
  onNavigate: (href: string) => void;
}) {
  const history = useQuery({
    queryKey: ["blocked-test-history", projectId],
    queryFn: () => fetchBlockedTestHistory(projectId),
    retry: false,
  });
  const integrations = useQuery({
    queryKey: ["project-integrations", projectId],
    queryFn: () => fetchProjectIntegrations(projectId),
    retry: false,
  });
  const filter = useHistoryFilter({ projectId, search, onNavigate });
  const events = history.data ?? [];
  const visible = events.filter(
    (item) => historyEventInDayWindow(item.date, filter.days) && blockedTestHistoryMatches(item, filter.query),
  );
  const authors = useAuthorProfiles([
    ...events.map((item) => item.authorId),
    ...events.map((item) => item.blockedTest.commentAuthorId),
  ]);
  const tasks = [...new Set(visible.flatMap((item) => parseBlockedTasks(item.blockedTest.tmsTask)))];
  const statuses = useQuery({
    queryKey: ["blocked-test-statuses", projectId, tasks],
    queryFn: () => fetchTaskStatuses(projectId, tasks),
    enabled: tasks.length > 0,
    retry: false,
  });

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }

  function openEvent(item: BlockedTestHistoryItem) {
    onNavigate(filter.href(item.id));
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: `${headingGap}px` }}>
        <Typography variant="h5" component="h1">
          Qarantine history
        </Typography>
        <Button startIcon={<ChevronLeft size={16} />} onClick={() => onNavigate(`/projects/${projectId}/qarantine`)}>Back</Button>
      </Stack>
      {history.error ? <DataError message={history.error.message} /> : null}
      <QarantineSearchBar
        path={`/projects/${projectId}/qarantine/history`}
        search={search}
        chips={filter.chips}
        coloredTokens={coloredBlockedTokens(events.map((item) => item.blockedTest))}
        onChipsChange={filter.setChips}
        onNavigate={onNavigate}
        onApplyChips={filter.applyChips}
        textHref={(value) => historyHref(projectId, { q: value, days: filter.days })}
      >
        <HistoryDaysField days={filter.days} onDaysChange={filter.applyDays} />
      </QarantineSearchBar>
      <HistoryEventsTable
        projectId={projectId}
        events={visible}
        integrations={integrations.data ?? []}
        authors={authors}
        statuses={Object.fromEntries((statuses.data ?? []).map((item) => [item.task, item]))}
        searchChips={filter.chips}
        onOpen={openEvent}
        onFilter={filter.toggleChip}
        onNavigate={onNavigate}
      />
    </Stack>
  );
}
