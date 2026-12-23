import { Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { ChevronLeft } from "lucide-react";
import { canViewProject, testResultStatuses, type TestResultStatus } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchTestrunTimeline } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { TimelineChart } from "./TimelineChart";
import { readResultLocation, replaceResultSearch, resultSearch } from "./resultLocation";
import { timelineItems } from "./timelineData";

function TestNameFilter({ value, onCommit }: { value: string; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft === value) return;
    const timer = window.setTimeout(() => onCommit(draft), 500);
    return () => window.clearTimeout(timer);
  }, [draft, value, onCommit]);
  return <TextField size="small" label="Filter tests" value={draft} onChange={(e) => setDraft(e.target.value.slice(0, 500))}
    onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) onCommit(draft); }} />;
}

export function TestrunTimelinePage({ user, projectId, testRunId, search, onNavigate }: {
  user: AppUser;
  projectId: number;
  testRunId: string;
  search: string;
  onNavigate: (href: string) => void;
}) {
  const location = useMemo(() => readResultLocation(search), [search]);
  const [searchReset, setSearchReset] = useState(0);
  const timeline = useQuery({
    queryKey: ["testrun-timeline", projectId, testRunId],
    queryFn: () => fetchTestrunTimeline(projectId, testRunId),
    enabled: canViewProject(user.access, projectId), retry: false,
  });
  const items = useMemo(() => timeline.data ? timelineItems(timeline.data, location.filters) : [], [timeline.data, location.filters]);
  const runners = useMemo(() => [...new Set(timeline.data?.threads.map((thread) => thread.runner) ?? [])].sort(), [timeline.data]);
  const threads = useMemo(() => [...new Set(timeline.data?.threads
    .filter((thread) => !location.filters.runner || thread.runner === location.filters.runner).map((thread) => thread.thread) ?? [])].sort(), [timeline.data, location.filters.runner]);
  const filters = useCallback((next: Partial<typeof location.filters>) => {
    replaceResultSearch({ ...location, result: null, retry: undefined, filters: { ...location.filters, ...next } });
  }, [location]);
  const commitSearch = useCallback((value: string) => filters({ search: value || undefined }), [filters]);
  if (!canViewProject(user.access, projectId)) return <Typography>This page is available to a project member.</Typography>;
  return <Stack spacing={2} sx={{ minWidth: 0 }}>
    <Stack direction="row" justifyContent="space-between" alignItems="center">
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>Timeline {testRunId}</Typography>
      <Button startIcon={<ChevronLeft size={16} />} onClick={() => onNavigate(`/projects/${projectId}/runs/${testRunId}` + resultSearch(location))}>Back</Button>
    </Stack>
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
      <TestNameFilter key={searchReset} value={location.filters.search ?? ""} onCommit={commitSearch} />
      <TextField select size="small" label="Runner" value={location.filters.runner ?? ""} onChange={(e) => filters({ runner: e.target.value || undefined, thread: undefined })} sx={{ minWidth: 150 }}>
        <MenuItem value="">All runners</MenuItem>
        {runners.map((runner) => <MenuItem key={runner} value={runner}>{runner}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Thread" value={location.filters.thread ?? ""} onChange={(e) => filters({ thread: e.target.value || undefined })} sx={{ minWidth: 130 }}>
        <MenuItem value="">All threads</MenuItem>
        {threads.map((thread) => <MenuItem key={thread} value={thread}>{thread}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Status" value={location.filters.statuses}
        slotProps={{ inputLabel: { shrink: true }, select: { multiple: true, displayEmpty: true, renderValue: (value) => {
          const selected = value as string[];
          return selected.length > 1 ? `${selected.length} selected` : selected[0] || "All statuses";
        } } }}
        onChange={(e) => filters({ statuses: (typeof e.target.value === "string" ? e.target.value.split(",") : e.target.value) as TestResultStatus[] })} sx={{ minWidth: 130 }}>
        {testResultStatuses.map((status) => <MenuItem key={status} value={status}>{status}</MenuItem>)}
      </TextField>
      <Button onClick={() => {
        setSearchReset((previous) => previous + 1);
        replaceResultSearch({ ...location, result: null, retry: undefined, filters: { statuses: [], resolutions: [], skip: 0, limit: 200 } });
      }}>Clear</Button>
    </Stack>
    {(location.filters.resolutions.length > 0 || location.filters.reviewed || location.filters.retried || location.filters.blocked || location.filters.tag) &&
      <Typography variant="caption" color="text.secondary">Additional result filters are preserved when returning to the results view.</Typography>}
    {timeline.error && <DataError message={timeline.error.message} />}
    {timeline.data && <TimelineChart timeline={timeline.data} items={items} location={location} projectId={projectId} runId={testRunId} onNavigate={onNavigate}
      onGroupFilter={(runner, thread) => {
        if (thread) {
          filters({ runner, thread: location.filters.runner === runner && location.filters.thread === thread ? undefined : thread });
        } else {
          filters({ runner: location.filters.runner === runner ? undefined : runner, thread: undefined });
        }
      }}
      onTimelineGroupChange={(timelineGroup) => replaceResultSearch({ ...location, timelineGroup })}
      onDurationGroupChange={(durationGroup) => replaceResultSearch({ ...location, durationGroup })} />}
  </Stack>;
}
