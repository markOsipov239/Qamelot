import { Box, Collapse, IconButton, Stack, Typography } from "@mui/material";
import type { BlockedTestHistoryItem, ProjectIntegrationRecord, TaskStatus } from "@qamelot/contracts";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

import { HistoryEventsTable } from "./HistoryEventsTable";
import { blockedDaysForGroup, historyCountLabel, type HistoryGroup } from "./historyGroups";
import { formatBlockedTestDate } from "./qarantineView";

export function HistoryEventGroup({
  projectId,
  group,
  days,
  integrations,
  authors,
  statuses,
  selectedId,
  searchChips,
  onOpen,
  onFilter,
  onNavigate,
  showFullName,
  onShowFullNameChange,
}: {
  projectId: number;
  group: HistoryGroup;
  days: number;
  integrations: ProjectIntegrationRecord[];
  authors: Record<string, { avatar: string }>;
  statuses: Record<string, TaskStatus>;
  selectedId: string;
  searchChips: readonly string[];
  onOpen: (item: BlockedTestHistoryItem) => void;
  onFilter: (value: string) => void;
  onNavigate: (href: string) => void;
  showFullName: boolean;
  onShowFullNameChange: (value: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const daysBlocked = blockedDaysForGroup(group, days);

  return (
    <Box
      sx={{
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1,
        p: 1.5,
      }}
    >
      <Stack direction="row" spacing={0.5} alignItems="center">
        <IconButton
          size="small"
          aria-label={open ? "Hide group" : "Show group"}
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
        </IconButton>
        <Typography sx={{ cursor: "pointer" }} onClick={() => setOpen((current) => !current)}>
          {formatBlockedTestDate(group.startedAt)}
          {" — "}
          {group.endedAt ? formatBlockedTestDate(group.endedAt) : "Still blocked"}
        </Typography>
        <Typography color="text.secondary">{historyCountLabel(daysBlocked, "day", "days")}</Typography>
        <Typography color="text.secondary">{historyCountLabel(group.events.length, "event", "events")}</Typography>
      </Stack>
      <Collapse in={open}>
        <Box sx={{ mt: 1 }}>
          <HistoryEventsTable
            projectId={projectId}
            events={[...group.events].reverse()}
            integrations={integrations}
            authors={authors}
            statuses={statuses}
            selectedId={selectedId}
            searchChips={searchChips}
            onOpen={onOpen}
            onFilter={onFilter}
            onNavigate={onNavigate}
            showFullName={showFullName}
            onShowFullNameChange={onShowFullNameChange}
          />
        </Box>
      </Collapse>
    </Box>
  );
}
