import { Box, ButtonBase, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { ChevronDown, ChevronRight, FolderTree, List, Ruler } from "lucide-react";
import type { TestrunTimeline } from "@qamelot/contracts";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { resultStatusColor, resultStatusLabel } from "./resultUi";
import { resultLink, type DurationGroup, type TimelineGroup } from "./resultLocation";
import { durationPlates, shortRunner, timelineRange, type TimelineItem } from "./timelineData";
import type { readResultLocation } from "./resultLocation";
import { ResultDurationIcon, ResultRunnerIcon, ResultThreadIcon } from "./ResultMetaIcons";
import { TimelinePlot, timelineGap, timelineLabelWidth } from "./TimelinePlot";

type Location = ReturnType<typeof readResultLocation>;

function GroupName({ icon, name, active, onFilter }: { icon: ReactNode; name: string; active: boolean; onFilter: () => void }) {
  return <Tooltip title={`${active ? "Remove filter for" : "Filter by"} ${name}`}>
    <ButtonBase onClick={onFilter} aria-pressed={active} sx={{ display: "inline-flex", gap: 0.5, minWidth: 0, color: active ? "primary.main" : "inherit",
      borderRadius: 0.5, "&:hover": { color: "primary.main" }, "& svg": { flexShrink: 0 } }}>
      {icon}<Typography component="span" variant="inherit" noWrap>{name}</Typography>
    </ButtonBase>
  </Tooltip>;
}

function GroupToggle({ collapsed, name, onToggle }: { collapsed: boolean; name: string; onToggle: () => void }) {
  return <IconButton size="small" aria-label={`${collapsed ? "Expand" : "Collapse"} ${name}`}
    aria-expanded={!collapsed} onClick={onToggle} sx={{ p: 0.25, flexShrink: 0 }}>
    {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
  </IconButton>;
}

function color(status: string) {
  if (status === "WAITING") return resultStatusColor.WAITING;
  if (status === "SUCCESS") return resultStatusColor.SUCCESS;
  if (status === "SKIPPED") return resultStatusColor.SKIPPED;
  if (status === "PROCESSING") return resultStatusColor.PROCESSING;
  return resultStatusColor.FAILURE;
}

function statusLabel(status: string) {
  if (status === "WAITING" || status === "PROCESSING" || status === "SUCCESS" || status === "FAILURE" || status === "SKIPPED") {
    return resultStatusLabel(status);
  }
  return status;
}

function TimelineTestTooltip({ item, children }: { item: TimelineItem; children: ReactElement }) {
  return <Tooltip describeChild placement="top" enterDelay={150} title={
    <Stack spacing={0.75} sx={{ py: 0.5 }}>
      <Typography variant="caption" fontWeight={600} sx={{ overflowWrap: "anywhere" }}>{item.fullName}</Typography>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ minHeight: 20 }}>
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 20, lineHeight: "20px",
          bgcolor: color(item.status), color: "#202124", px: 0.75, borderRadius: 0.75, fontWeight: 600 }}>
          {statusLabel(item.status)}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ lineHeight: "20px" }}>Try {item.attempt}</Typography>
      </Stack>
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minHeight: 20, "& svg": { display: "block", flexShrink: 0 } }}>
        <ResultRunnerIcon /><Typography variant="caption" sx={{ lineHeight: "20px", overflowWrap: "anywhere" }}>{item.runner || "Unknown runner"}</Typography>
      </Stack>
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minHeight: 20, "& svg": { display: "block", flexShrink: 0 } }}>
        <ResultThreadIcon /><Typography variant="caption" sx={{ lineHeight: "20px" }}>{item.thread || "Unknown agent"}</Typography>
      </Stack>
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minHeight: 20, "& svg": { display: "block", flexShrink: 0 } }}>
        <ResultDurationIcon /><Typography variant="caption" sx={{ lineHeight: "20px" }}>{(item.durationMs / 1000).toFixed(2)}s</Typography>
      </Stack>
    </Stack>
  } slotProps={{ tooltip: { sx: {
    bgcolor: "background.paper", color: "text.primary", border: 1, borderColor: "divider",
    borderRadius: 1, boxShadow: 3, maxWidth: 340, px: 1.25, py: 0.75,
  } } }}>
    {children}
  </Tooltip>;
}

export function TimelineChart({ timeline, items, location, projectId, runId, onNavigate, onDurationGroupChange, onTimelineGroupChange, onGroupFilter }: {
  timeline: TestrunTimeline;
  items: TimelineItem[];
  location: Location;
  projectId: number;
  runId: string;
  onNavigate: (href: string) => void;
  onDurationGroupChange: (group: DurationGroup) => void;
  onTimelineGroupChange: (group: TimelineGroup) => void;
  onGroupFilter: (runner: string, thread?: string) => void;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [showRuler, setShowRuler] = useState(false);
  const groupKey = (...parts: string[]) => JSON.stringify(parts);
  const toggle = (key: string) => setCollapsed((previous) => {
    const next = new Set(previous);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const chart = useRef<HTMLDivElement>(null);
  const highlighted = useRef<Element[]>([]);
  const activeHighlight = useRef<string | null>(null);
  const clearFrame = useRef<number | null>(null);
  const clearHighlight = useCallback(() => {
    if (clearFrame.current !== null) cancelAnimationFrame(clearFrame.current);
    clearFrame.current = null;
    for (const element of highlighted.current) element.removeAttribute("data-highlighted");
    highlighted.current = [];
    activeHighlight.current = null;
    chart.current?.removeAttribute("data-highlighting");
  }, []);
  const highlight = (id: string | null) => {
    if (!id) {
      if (clearFrame.current === null) clearFrame.current = requestAnimationFrame(clearHighlight);
      return;
    }
    if (!chart.current || !/^[0-9a-f-]{36}$/i.test(id)) return;
    if (clearFrame.current !== null) cancelAnimationFrame(clearFrame.current);
    clearFrame.current = null;
    if (activeHighlight.current === id) return;
    for (const element of highlighted.current) element.removeAttribute("data-highlighted");
    highlighted.current = [...chart.current.querySelectorAll(`[data-timeline-result="${id}"]`)];
    for (const element of highlighted.current) element.setAttribute("data-highlighted", "");
    activeHighlight.current = id;
    chart.current.setAttribute("data-highlighting", "");
  };
  useEffect(() => {
    clearHighlight();
    return clearHighlight;
  }, [items, clearHighlight]);
  const range = useMemo(() => timelineRange(timeline), [timeline]);
  const plates = useMemo(() => durationPlates(items, location.durationGroup), [items, location.durationGroup]);
  const durationCardMinWidth = useMemo(() => {
    if (location.durationGroup !== "runner") return 380;
    const largestGroup = plates.reduce((max, plate) => Math.max(max, plate.items.length), 0);
    return Math.max(380, Math.min(1200, largestGroup * 4 + 64));
  }, [plates, location.durationGroup]);
  const lanes = useMemo(() => {
    const groups = new Map<string, { runner: string; thread: string; items: TimelineItem[] }>();
    for (const item of items) {
      const key = JSON.stringify([item.runner, item.thread]);
      const lane = groups.get(key) ?? { runner: item.runner, thread: item.thread, items: [] };
      lane.items.push(item);
      groups.set(key, lane);
    }
    return [...groups.values()].sort((a, b) => a.runner.localeCompare(b.runner) || a.thread.localeCompare(b.thread, undefined, { numeric: true }));
  }, [items]);
  const maxDuration = items.reduce((max, item) => Math.max(max, item.durationMs), 1);
  const elapsed = range.end - range.start;
  const runners = [...new Set(lanes.map((lane) => lane.runner))];
  const linkProps = (item: TimelineItem) => {
    const href = resultLink(projectId, runId, location, item.resultId, item.attempt);
    return {
      href,
      "data-timeline-result": item.resultId,
      onMouseEnter: () => highlight(item.resultId),
      onMouseLeave: () => highlight(null),
      onFocus: () => highlight(item.resultId),
      onBlur: () => highlight(null),
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          onNavigate(href);
        }
      },
      "aria-label": `${item.fullName}, try ${item.attempt}, ${item.durationMs} ms`,
    };
  };
  const laneRow = (lane: typeof lanes[number], grouped: boolean) => {
    return (
    <Box key={JSON.stringify([lane.runner, lane.thread])} sx={{ display: "grid", gridTemplateColumns: `${timelineLabelWidth}px minmax(0, 1fr)`, alignItems: "center", gap: `${timelineGap}px` }}>
      <Stack direction="row" spacing={0.5} alignItems="center" title={`${lane.runner} / ${lane.thread}`}
        sx={{ minWidth: 0, pl: grouped ? 2 : 0, color: "text.secondary", typography: "caption" }}>
        {!grouped && <GroupName icon={<ResultRunnerIcon />} name={shortRunner(lane.runner)} active={location.filters.runner === lane.runner} onFilter={() => onGroupFilter(lane.runner)} />}
        {!grouped && <span>/</span>}
        <GroupName icon={<ResultThreadIcon />} name={lane.thread || "Unknown thread"} active={location.filters.runner === lane.runner && location.filters.thread === lane.thread} onFilter={() => onGroupFilter(lane.runner, lane.thread)} />
      </Stack>
      <Box sx={{ position: "relative", height: 22, bgcolor: "action.hover", borderRadius: 0.5 }}>
        {lane.items.map((item) => {
          const left = Math.max(0, Math.min(100, (Date.parse(item.startedAt) - range.start) / elapsed * 100)) || 0;
          const width = Math.max(0, Math.min(100 - left, (Date.parse(item.endedAt) - Date.parse(item.startedAt)) / elapsed * 100)) || 0;
          return <TimelineTestTooltip key={`${item.resultId}:${item.attempt}`} item={item}><Box component="a" {...linkProps(item)} sx={{
            position: "absolute", top: 3, bottom: 3, left: `calc(${left}% + 1px)`, width: `max(1px, calc(${width}% - 2px))`,
            bgcolor: color(item.status), borderRadius: 0.4,
            "&:focus-visible": { outline: "2px solid", outlineColor: "text.primary", zIndex: 1 },
          }} /></TimelineTestTooltip>;
        })}
      </Box>
    </Box>
    );
  };
  const renderLanes = (group: TimelineGroup) => group === "thread" ? lanes.map((lane) => laneRow(lane, false)) :
    runners.map((runner) => {
      const key = groupKey("timeline-runner", runner);
      const hidden = collapsed.has(key);
      return <Stack key={runner} spacing={0.75}>
        <Stack direction="row" spacing={0.5} alignItems="center" title={runner} sx={{ typography: "subtitle2" }}>
          <GroupName icon={<ResultRunnerIcon />} name={shortRunner(runner)} active={location.filters.runner === runner} onFilter={() => onGroupFilter(runner)} />
          <GroupToggle collapsed={hidden} name={runner} onToggle={() => toggle(key)} />
        </Stack>
        {!hidden && lanes.filter((lane) => lane.runner === runner).map((lane) => laneRow(lane, true))}
      </Stack>;
    });

  return <Stack ref={chart} spacing={3} className="run-timeline-charts" sx={{
    "&[data-highlighting] [data-timeline-result]:not([data-highlighted])": { opacity: 0.22 },
  }}>
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="h6">Timeline</Typography>
        <Stack direction="row" alignItems="center">
          <Tooltip title={showRuler ? "Hide ruler" : "Show ruler"}>
            <IconButton size="small" aria-label="Timeline ruler" aria-pressed={showRuler}
              color={showRuler ? "primary" : "default"} onClick={() => setShowRuler((previous) => !previous)} sx={{ mr: 1 }}>
              <Ruler size={16} aria-hidden />
            </IconButton>
          </Tooltip>
          {([
            { group: "thread", label: "Flat threads", icon: List },
            { group: "runner", label: "Group by runner", icon: FolderTree },
          ] as const).map(({ group, label, icon: Icon }) => <Tooltip key={group} title={label}>
            <IconButton size="small" aria-label={label} aria-pressed={location.timelineGroup === group}
              color={location.timelineGroup === group ? "primary" : "default"} onClick={() => onTimelineGroupChange(group)}>
              <Icon size={16} aria-hidden />
            </IconButton>
          </Tooltip>)}
        </Stack>
      </Stack>
      {!items.length && <Typography color="text.secondary">No matching attempts</Typography>}
      {items.length > 0 && <TimelinePlot start={range.start} end={range.end} showRuler={showRuler} origin={Number.isFinite(Date.parse(timeline.startedAt ?? "")) ? Date.parse(timeline.startedAt!) : range.start}>
        <Stack spacing={1.5}>
          {renderLanes(location.timelineGroup)}
        </Stack>
      </TimelinePlot>}
    </Stack>
    <Stack spacing={2}>
      <Typography variant="h6">Duration</Typography>
      <TextField select size="small" label="Group by" value={location.durationGroup} sx={{ alignSelf: "flex-start", minWidth: 160 }}
        onChange={(event) => onDurationGroupChange(event.target.value as DurationGroup)}>
        <MenuItem value="none">None</MenuItem>
        <MenuItem value="runner">Runner</MenuItem>
        <MenuItem value="thread">Thread</MenuItem>
      </TextField>
      <Box sx={{
        display: "grid", gap: 2, alignItems: "start",
        gridTemplateColumns: location.durationGroup === "none"
          ? "minmax(0, 1fr)"
          : `repeat(auto-fill, minmax(min(100%, ${durationCardMinWidth}px), 1fr))`,
      }}>
      {plates.map((plate) => {
        const key = groupKey("duration", location.durationGroup, plate.key);
        const hidden = collapsed.has(key);
        const group = plate.items[0];
        return <Stack key={plate.key} spacing={1} sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          {location.durationGroup !== "none" && <>
            <GroupName icon={<ResultRunnerIcon />} name={shortRunner(group.runner)} active={location.filters.runner === group.runner} onFilter={() => onGroupFilter(group.runner)} />
          </>}
          {location.durationGroup === "thread" && <>
            <span>/</span>
            <GroupName icon={<ResultThreadIcon />} name={group.thread || "Unknown thread"} active={location.filters.runner === group.runner && location.filters.thread === group.thread} onFilter={() => onGroupFilter(group.runner, group.thread)} />
          </>}
          {location.durationGroup !== "none" && <GroupToggle collapsed={hidden} name={plate.title} onToggle={() => toggle(key)} />}
          {location.durationGroup === "none" && <Typography variant="subtitle1">{plate.title}</Typography>}
          <Typography variant="caption" color="text.secondary">· {new Set(plate.items.map((item) => item.resultId)).size} tests</Typography>
        </Stack>
        {(location.durationGroup === "none" || !hidden) && <Box sx={{ display: "flex", gap: 1 }}>
          <Stack justifyContent="space-between" sx={{ height: 240, flexShrink: 0 }}>
            {[1, 0.5, 0].map((fraction) => <Typography key={fraction} variant="caption" color="text.secondary">
              {((maxDuration * fraction) / 1000).toFixed(1)}s
            </Typography>)}
          </Stack>
          <Box sx={{ overflowX: "auto", overflowY: "hidden", flex: 1, minWidth: 0, borderLeft: 1, borderBottom: 1, borderColor: "divider" }}>
            <Box sx={{ display: "flex", alignItems: "end", height: 240, width: "100%",
              minWidth: plate.items.length * (location.durationGroup === "runner" ? 3 : 4),
              gap: location.durationGroup === "runner" ? "1px" : "2px" }}>
              {plate.items.map((item) => <TimelineTestTooltip key={`${item.resultId}:${item.attempt}`} item={item}><Box component="a" {...linkProps(item)} sx={{
                display: "block", height: `max(2px, ${item.durationMs / maxDuration * 100}%)`, flex: "1 0 2px", maxWidth: 12,
                bgcolor: color(item.status), borderRadius: "2px 2px 0 0",
                "&:focus-visible": { outline: "2px solid", outlineColor: "text.primary" },
              }} /></TimelineTestTooltip>)}
            </Box>
          </Box>
        </Box>}
      </Stack>;
      })}
      </Box>
    </Stack>
  </Stack>;
}
