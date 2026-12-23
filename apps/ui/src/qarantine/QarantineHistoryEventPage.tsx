import { Button, Stack, Typography } from "@mui/material";
import { ChevronLeft } from "lucide-react";
import {
  blockedTestHistoryMatches,
  blockedTestIsActive,
  canActInProject,
  canViewProject,
  parseBlockedTasks,
  relatedBlockedTestEvents,
} from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  blockTest,
  fetchBlockedTestHistory,
  fetchBlockedTests,
  fetchProjectIntegrations,
  fetchTaskStatuses,
  unblockTest,
} from "../api";
import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { coloredBlockedTokens } from "./chipColor";
import { HistoryBlockCalendar } from "./HistoryBlockCalendar";
import { HistoryDaysField } from "./HistoryDaysField";
import { HistoryEventGroup } from "./HistoryEventGroup";
import { HistoryBlockAction } from "./HistoryEventSummary";
import { HistoryEventsTable } from "./HistoryEventsTable";
import { blockedTestStatsHref } from "./qarantineView";
import {
  blockedDaysInPeriod,
  groupRelatedHistoryEvents,
  historyEventInDayWindow,
} from "./historyGroups";
import { historyHref } from "./historySearch";
import { QarantineSearchBar } from "./QarantineSearchBar";
import { useAuthorProfiles } from "./useAuthorProfiles";
import { useHistoryFilter } from "./useHistoryFilter";

export function QarantineHistoryEventPage({
  user,
  projectId,
  eventId,
  search,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  eventId: string;
  search: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const history = useQuery({
    queryKey: ["blocked-test-history", projectId],
    queryFn: () => fetchBlockedTestHistory(projectId),
    retry: false,
  });
  const tests = useQuery({
    queryKey: ["blocked-tests", projectId],
    queryFn: () => fetchBlockedTests(projectId),
    retry: false,
  });
  const integrations = useQuery({
    queryKey: ["project-integrations", projectId],
    queryFn: () => fetchProjectIntegrations(projectId),
    retry: false,
  });
  const filter = useHistoryFilter({ projectId, search, eventId, onNavigate });
  const events = history.data ?? [];
  const selected = events.find((item) => item.id === eventId) ?? null;
  const related = selected ? relatedBlockedTestEvents(events, selected.blockedTest) : [];
  const allGroups = groupRelatedHistoryEvents(related);
  const groups = allGroups
    .map((group) => ({
      ...group,
      events: group.events.filter(
        (item) => historyEventInDayWindow(item.date, filter.days) && blockedTestHistoryMatches(item, filter.query),
      ),
    }))
    .filter((group) => group.events.length > 0);
  const daysBlocked = blockedDaysInPeriod(allGroups, filter.days);
  const authors = useAuthorProfiles([
    ...related.map((item) => item.authorId),
    selected?.authorId ?? "",
    selected?.blockedTest.commentAuthorId ?? "",
  ]);
  const active = selected ? blockedTestIsActive(tests.data ?? [], selected.blockedTest) : false;
  const current = (tests.data ?? []).find(
    (item) =>
      item.fullName === selected?.blockedTest.fullName ||
      (selected?.blockedTest.testcaseId && item.testcaseId === selected.blockedTest.testcaseId),
  );
  const tasks = [
    ...new Set(related.flatMap((item) => parseBlockedTasks(item.blockedTest.tmsTask))),
  ];
  const statuses = useQuery({
    queryKey: ["blocked-test-statuses", projectId, tasks],
    queryFn: () => fetchTaskStatuses(projectId, tasks),
    enabled: tasks.length > 0,
    retry: false,
  });
  const statusMap = Object.fromEntries((statuses.data ?? []).map((item) => [item.task, item]));
  const canEdit = canActInProject(user.access, projectId);
  const [confirmUnblock, setConfirmUnblock] = useState(false);
  const [showFullName, setShowFullName] = useState(false);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["blocked-tests", projectId] });
    await queryClient.invalidateQueries({ queryKey: ["blocked-test-history", projectId] });
  };
  const block = useMutation({
    mutationFn: () =>
      blockTest(projectId, {
        fullName: selected!.blockedTest.fullName,
        testcaseId: selected!.blockedTest.testcaseId,
        tmsTask: selected!.blockedTest.tmsTask,
        comment: selected!.blockedTest.comment,
        branchFilter: selected!.blockedTest.branchFilter,
        team: selected!.blockedTest.team,
        allowTrialRuns: selected!.blockedTest.allowTrialRuns,
      }),
    onSuccess: refresh,
  });
  const unblock = useMutation({
    mutationFn: () => unblockTest(projectId, current!.id),
    onSuccess: async () => {
      setConfirmUnblock(false);
      await refresh();
    },
  });

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: `${headingGap}px` }}>
        <Typography
          variant="h5"
          component="h1"
          onClick={() => {
            const href = selected ? blockedTestStatsHref(projectId, selected.blockedTest.testcaseId) : null;
            if (href) {
              onNavigate(href);
            }
          }}
          sx={{
            cursor: selected && blockedTestStatsHref(projectId, selected.blockedTest.testcaseId) ? "pointer" : "default",
          }}
        >
          {selected?.blockedTest.shortName ?? "History event"}
        </Typography>
      <Button startIcon={<ChevronLeft size={16} />} onClick={() => onNavigate(historyHref(projectId, { q: filter.query, days: filter.days }))}>Back</Button>
      </Stack>
      {history.error ? <DataError message={history.error.message} /> : null}
      {history.data && !selected ? <DataError message="Event not found" /> : null}
      {selected ? (
        <Stack spacing={2}>
          <HistoryEventsTable
            projectId={projectId}
            events={[selected]}
            integrations={integrations.data ?? []}
            authors={authors}
            statuses={statusMap}
            snapshot
            searchChips={filter.chips}
            onFilter={filter.toggleChip}
            onNavigate={onNavigate}
            showFullName={showFullName}
            onShowFullNameChange={setShowFullName}
          />
          <Stack spacing={0.75}>
            <Stack direction="row" spacing={1} alignItems="baseline">
              <Typography color="text.secondary">Blocker days</Typography>
              <Typography>
                {daysBlocked} {daysBlocked === 1 ? "day" : "days"}
              </Typography>
            </Stack>
            <Stack direction="row" spacing={2} alignItems="center">
              <HistoryBlockCalendar groups={allGroups} days={filter.days} />
              {canEdit ? (
                <HistoryBlockAction
                  active={active}
                  canUnblock={Boolean(current)}
                  onUnblock={() => setConfirmUnblock(true)}
                  onBlock={() => block.mutate()}
                />
              ) : null}
            </Stack>
          </Stack>
          {block.error ? <DataError message={block.error.message} /> : null}
          {unblock.error ? <DataError message={unblock.error.message} /> : null}
          <Typography color="text.secondary">Related events</Typography>
          <QarantineSearchBar
            path={`/projects/${projectId}/qarantine/history/${eventId}`}
            search={search}
            chips={filter.chips}
            coloredTokens={coloredBlockedTokens(related.map((item) => item.blockedTest))}
            onChipsChange={filter.setChips}
            onNavigate={onNavigate}
            onApplyChips={filter.applyChips}
            textHref={(value) => historyHref(projectId, { q: value, days: filter.days, eventId })}
          >
            <HistoryDaysField days={filter.days} onDaysChange={filter.applyDays} />
          </QarantineSearchBar>
          {groups.map((group) => (
            <HistoryEventGroup
              key={group.id}
              projectId={projectId}
              group={group}
              days={filter.days}
              integrations={integrations.data ?? []}
              authors={authors}
              statuses={statusMap}
              selectedId={selected.id}
              searchChips={filter.chips}
              onOpen={(item) => onNavigate(filter.href(item.id))}
              onFilter={filter.toggleChip}
              onNavigate={onNavigate}
              showFullName={showFullName}
              onShowFullNameChange={setShowFullName}
            />
          ))}
          {groups.length === 0 ? <Typography color="text.secondary">No events.</Typography> : null}
        </Stack>
      ) : null}
      <ConfirmDeleteDialog
        open={confirmUnblock}
        title="Unblock test"
        message={selected ? `Unblock ${selected.blockedTest.fullName}?` : ""}
        confirmLabel="Unblock"
        pending={unblock.isPending}
        onCancel={() => setConfirmUnblock(false)}
        onConfirm={() => unblock.mutate()}
      />
    </Stack>
  );
}
