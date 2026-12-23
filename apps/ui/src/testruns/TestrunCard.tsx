import { Box, Chip, IconButton, Paper, Stack, Tooltip, Typography } from "@mui/material";
import {
  Ban,
  CalendarCheck,
  CalendarPlus,
  Check,
  createLucideIcon,
  Ellipsis,
  GitCommit,
  GitFork,
  Globe,
  Hourglass,
  Monitor,
  RotateCcw,
  Skull,
  Square,
  Tag,
  Timer,
  Trash2,
  Workflow,
} from "lucide-react";
import type { Testrun, TestrunFilter, TestrunStatus } from "@qamelot/contracts";
import type { ReactNode } from "react";

import {
  testrunCardEnvironment,
  testrunCardProgress,
  testrunCardTiming,
  testrunStatusLabel,
  toggleTestrunField,
  toggleTestrunStatus,
} from "./testrunList";
import { testrunCardSurface } from "./testrunUi";

const statusColor: Record<TestrunStatus, string> = {
  CREATED: "#9aa0a6",
  PROCESSING: "#8ab4f8",
  FINISHED: "#81c995",
  CANCELED: "#fdd663",
  ERROR: "#f28b82",
};

const progressBarWidth = 280;
const progressCountGap = 8;
const environmentSlotWidth = 360;
const flexSlotSx = { flex: "1 1 0", minWidth: 0 } as const;
const centerFlexSlotSx = { flex: "0.5 1 0", minWidth: 0 } as const;
const rightFlexSlotSx = { flex: "0.7 1 0", minWidth: 0 } as const;

const CalendarChevronsRight = createLucideIcon("calendar-chevrons-right", [
  ["path", { d: "M8 2v4", key: "cal-stem-left" }],
  ["path", { d: "M16 2v4", key: "cal-stem-right" }],
  ["path", { d: "M21 12.6V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.5", key: "cal-body" }],
  ["path", { d: "M3 10h18", key: "cal-rule" }],
  ["path", { d: "m13 21 3-3-3-3", key: "chevron-left" }],
  ["path", { d: "m19 21 3-3-3-3", key: "chevron-right" }],
]);

export function TestrunCard({
  run,
  filter,
  canAct,
  canDelete,
  onFilter,
  onOpen,
  onRerun,
  onCancel,
  onDelete,
  overview = false,
}: {
  run: Testrun;
  filter: TestrunFilter;
  canAct: boolean;
  canDelete: boolean;
  onFilter: (filter: TestrunFilter) => void;
  onOpen: (run: Testrun) => void;
  onRerun: (run: Testrun) => void;
  onCancel: (run: Testrun) => void;
  onDelete: (run: Testrun) => void;
  overview?: boolean;
}) {
  const timing = testrunCardTiming(run);
  const progress = testrunCardProgress(run);
  const environment = testrunCardEnvironment(run);

  return (
    <Paper
      sx={{
        px: 1.5,
        py: 1.25,
        bgcolor: testrunCardSurface,
        backgroundImage: "none",
      }}
    >
      <Stack spacing={0.75}>
        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
            <Tooltip title={testrunStatusLabel(run.status)}>
              <Box
                component="button"
                type="button"
                disabled={overview}
                aria-label={testrunStatusLabel(run.status)}
                onClick={overview ? undefined : () => onFilter(toggleTestrunStatus(filter, run.status))}
                sx={{
                  display: "grid",
                  placeItems: "center",
                  width: 22,
                  height: 22,
                  p: 0,
                  border: "1px solid",
                  borderColor: statusColor[run.status],
                  borderRadius: "50%",
                  bgcolor: "transparent",
                  color: statusColor[run.status],
                  cursor: overview ? "default" : "pointer",
                }}
              >
                <StatusMark status={run.status} />
              </Box>
            </Tooltip>
            <Typography
              component={overview ? "h1" : "span"}
              variant={overview ? "h5" : "body1"}
              onClick={overview ? undefined : () => onOpen(run)}
              sx={{ fontVariantNumeric: "tabular-nums", fontWeight: 600, letterSpacing: 0.2, cursor: overview ? "default" : "pointer" }}
            >
              {run.id}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
            {run.tags.map((tag) => (
              <Chip
                key={tag}
                size="small"
                icon={<Tag size={12} aria-hidden />}
                label={tag}
                onClick={overview ? undefined : () => onFilter(toggleTestrunField(filter, "tag", tag))}
                variant={filter.tag === tag ? "filled" : "outlined"}
                sx={{ height: 22 }}
              />
            ))}
          </Stack>
        </Stack>

        <Box sx={{ display: "flex", alignItems: "center", width: "100%", minHeight: 36 }}>
          <Box
            data-testrun-slot="1"
            sx={{
              ...flexSlotSx,
              minWidth: "min-content",
              display: "flex",
              justifyContent: "flex-end",
              mr: `${progressCountGap}px`,
            }}
          >
            <Typography
              sx={{
                fontVariantNumeric: "tabular-nums",
                color: "text.secondary",
                whiteSpace: "nowrap",
              }}
            >
              {progress.label}
            </Typography>
          </Box>
          <Box
            data-testrun-progress=""
            data-testrun-slot="2"
            sx={{
              display: "flex",
              flex: "0 0 auto",
              width: progressBarWidth,
              height: 8,
              overflow: "hidden",
              borderRadius: 1,
              bgcolor: "#30363d",
            }}
          >
            <Box sx={{ width: `${(progress.widths.success / 220) * 100}%`, bgcolor: "#81c995" }} />
            <Box sx={{ width: `${(progress.widths.fails / 220) * 100}%`, bgcolor: "#f28b82" }} />
          </Box>
          <Box
            data-testrun-slot="3"
            sx={{
              ...centerFlexSlotSx,
              minWidth: "min-content",
              display: "flex",
              alignItems: "center",
              ml: `${progressCountGap}px`,
            }}
          >
            <Stack direction="row" spacing={`${progressCountGap}px`} alignItems="center" sx={{ flexShrink: 0 }}>
              {progress.successCount > 0 ? (
                <Typography sx={{ color: "#81c995", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
                  {progress.successCount}
                </Typography>
              ) : null}
              {progress.failsCount > 0 ? (
                <Typography sx={{ color: "#f28b82", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
                  {progress.failsCount}
                </Typography>
              ) : null}
            </Stack>
          </Box>
          <Stack
            data-testrun-slot="4"
            direction="row"
            spacing={1.25}
            alignItems="center"
            useFlexGap
            flexWrap="wrap"
            sx={{
              flex: "0 1 auto",
              width: environmentSlotWidth,
              maxWidth: "100%",
              color: "text.secondary",
              minWidth: 0,
            }}
          >
            <EnvValue
              title="Branch"
              icon={<GitFork size={14} aria-hidden />}
              value={environment.branch}
              active={filter.branch === run.branch && Boolean(run.branch)}
              onClick={overview ? undefined : () => run.branch && onFilter(toggleTestrunField(filter, "branch", run.branch))}
            />
            <EnvValue
              title="Commit"
              icon={<GitCommit size={14} aria-hidden />}
              value={environment.commit}
              active={filter.commit === run.commit && Boolean(run.commit)}
              onClick={overview ? undefined : () => run.commit && onFilter(toggleTestrunField(filter, "commit", run.commit))}
            />
            <EnvValue title="Runners" icon={<Monitor size={14} aria-hidden />} value={String(environment.runners)} />
            <EnvValue title="Threads" icon={<Workflow size={14} aria-hidden />} value={String(environment.threads)} />
            <EnvValue title="Retries" icon={<RotateCcw size={14} aria-hidden />} value={String(environment.retries)} />
            <EnvValue
              title="Environment"
              icon={<Globe size={14} aria-hidden />}
              value={environment.environment}
              active={filter.environment === run.environment && Boolean(run.environment)}
              onClick={overview ? undefined : () => run.environment && onFilter(toggleTestrunField(filter, "environment", run.environment))}
            />
          </Stack>
          <Box data-testrun-slot="5" sx={rightFlexSlotSx} />
        </Box>

        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
          <Stack
            direction="row"
            spacing={1.75}
            alignItems="center"
            useFlexGap
            flexWrap="wrap"
            sx={{ minWidth: 0, fontVariantNumeric: "tabular-nums" }}
          >
            <TimingLine
              label={timing.primaryLabel}
              icon={timing.primaryLabel === "Created" ? <CalendarPlus size={14} aria-hidden /> : <CalendarChevronsRight size={14} aria-hidden />}
              value={timing.primaryValue}
            />
            <TimingLine
              label="Finished"
              icon={<CalendarCheck size={14} aria-hidden />}
              value={timing.endedValue || "—"}
              muted={!timing.endedValue}
            />
            <TimingLine
              label="Duration"
              icon={<Timer size={14} aria-hidden />}
              value={timing.durationValue || "—"}
              muted={!timing.durationValue}
            />
          </Stack>
          <Stack direction="row" justifyContent="flex-end">
            {canAct ? (
              <Tooltip title="Rerun">
                <IconButton size="small" onClick={() => onRerun(run)}>
                  <RotateCcw size={16} aria-hidden />
                </IconButton>
              </Tooltip>
            ) : null}
            {canAct && run.status === "PROCESSING" ? (
              <Tooltip title="Cancel">
                <IconButton size="small" onClick={() => onCancel(run)}>
                  <Square size={16} aria-hidden />
                </IconButton>
              </Tooltip>
            ) : null}
            {canDelete ? (
              <Tooltip title="Delete">
                <IconButton size="small" color="error" onClick={() => onDelete(run)}>
                  <Trash2 size={16} aria-hidden />
                </IconButton>
              </Tooltip>
            ) : null}
          </Stack>
        </Stack>
      </Stack>
    </Paper>
  );
}

function StatusMark({ status }: { status: TestrunStatus }) {
  if (status === "CREATED") {
    return <Ellipsis size={14} aria-hidden />;
  }
  if (status === "PROCESSING") {
    return <Hourglass size={14} aria-hidden />;
  }
  if (status === "FINISHED") {
    return <Check size={14} aria-hidden />;
  }
  if (status === "CANCELED") {
    return <Ban size={14} aria-hidden />;
  }
  return <Skull size={14} aria-hidden />;
}

function TimingLine({
  label,
  icon,
  value,
  muted = false,
}: {
  label: string;
  icon: ReactNode;
  value: string;
  muted?: boolean;
}) {
  return (
    <Tooltip title={label}>
      <Stack direction="row" spacing={0.75} alignItems="center" aria-label={label} sx={{ minWidth: 0, color: "text.secondary" }}>
        {icon}
        <Typography variant="body2" sx={{ color: muted ? "text.disabled" : "text.primary", whiteSpace: "nowrap" }}>
          {value}
        </Typography>
      </Stack>
    </Tooltip>
  );
}

function EnvValue({
  title,
  icon,
  value,
  active = false,
  onClick,
}: {
  title: string;
  icon: ReactNode;
  value: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <Tooltip title={title}>
      <Stack
        direction="row"
        spacing={0.5}
        alignItems="center"
        onClick={onClick}
        sx={{
          cursor: onClick ? "pointer" : "default",
          px: 0.5,
          borderRadius: 0.5,
          outline: active ? "1px solid" : "none",
          outlineColor: "text.primary",
        }}
      >
        {icon}
        <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>
          {value}
        </Typography>
      </Stack>
    </Tooltip>
  );
}
