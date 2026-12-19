import {
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import type { BlockedTestHistoryItem, ProjectIntegrationRecord, TaskStatus } from "@qamelot/contracts";
import { useState } from "react";

import { AuthorBadge } from "./AuthorBadge";
import { BranchFilterField } from "./BranchFilterField";
import { CommentBox } from "./CommentBox";
import {
  historyAuthorActions,
  historyEventActions,
  historyNameActions,
  historyTestcaseActions,
} from "./historyActions";
import { HistoryEventIcon } from "./HistoryEventIcon";
import { HistoryNameSwitch } from "./HistoryNameSwitch";
import { HistoryValue } from "./HistoryValue";
import { formatBlockedTestDate } from "./qarantineView";
import { TaskCell } from "./TaskCell";

export function HistoryEventsTable({
  projectId,
  events,
  integrations,
  authors,
  statuses,
  selectedId,
  snapshot = false,
  searchChips = [],
  onOpen,
  onFilter,
  onNavigate,
  showFullName: showFullNameProp,
  onShowFullNameChange,
}: {
  projectId: number;
  events: BlockedTestHistoryItem[];
  integrations: ProjectIntegrationRecord[];
  authors: Record<string, { avatar: string }>;
  statuses: Record<string, TaskStatus>;
  selectedId?: string;
  snapshot?: boolean;
  searchChips?: readonly string[];
  onOpen?: (item: BlockedTestHistoryItem) => void;
  onFilter: (chip: string) => void;
  onNavigate: (href: string) => void;
  showFullName?: boolean;
  onShowFullNameChange?: (value: boolean) => void;
}) {
  const [localShowFullName, setLocalShowFullName] = useState(false);
  const showFullName = showFullNameProp ?? localShowFullName;
  const setShowFullName = onShowFullNameChange ?? setLocalShowFullName;
  const columnCount = snapshot ? 10 : 11;

  return (
    <TableContainer sx={{ overflowX: "auto" }}>
      <Table size="small" sx={{ minWidth: 1280 }}>
        <TableHead>
          <TableRow>
            {snapshot ? null : <TableCell>№</TableCell>}
            <TableCell>Event</TableCell>
            <TableCell>Trial</TableCell>
            <TableCell>Branches</TableCell>
            <TableCell>Testcase</TableCell>
            <TableCell>Teams</TableCell>
            <TableCell sx={{ whiteSpace: "nowrap" }}>
              <HistoryNameSwitch showFullName={showFullName} onShowFullNameChange={setShowFullName} />
            </TableCell>
            <TableCell>Comment</TableCell>
            <TableCell>Tasks</TableCell>
            <TableCell>Author</TableCell>
            <TableCell>Date</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {events.map((item, index) => (
            <TableRow
              key={item.id}
              hover={!snapshot}
              selected={item.id === selectedId}
              onClick={snapshot || !onOpen ? undefined : () => onOpen(item)}
              sx={{ cursor: snapshot || !onOpen ? "default" : "pointer" }}
            >
              {snapshot ? null : <TableCell>{index + 1}</TableCell>}
              <TableCell>
                <HistoryValue actions={historyEventActions(item, onFilter)}>
                  <HistoryEventIcon event={item.event} />
                </HistoryValue>
              </TableCell>
              <TableCell>
                <Switch checked={item.blockedTest.allowTrialRuns} disabled />
              </TableCell>
              <TableCell sx={{ minWidth: 180 }}>
                <BranchFilterField
                  value={item.blockedTest.branchFilter}
                  disabled
                  activeFilters={searchChips}
                  onChipClick={onFilter}
                  onChange={() => undefined}
                />
              </TableCell>
              <TableCell>
                <HistoryValue actions={historyTestcaseActions(item, integrations, onFilter)}>
                  {item.blockedTest.testcaseId || "—"}
                </HistoryValue>
              </TableCell>
              <TableCell sx={{ minWidth: 160 }}>
                <BranchFilterField
                  value={item.blockedTest.team}
                  disabled
                  emptyLabel="—"
                  inputLabel="Team"
                  activeFilters={searchChips}
                  onChipClick={onFilter}
                  onChange={() => undefined}
                />
              </TableCell>
              <TableCell>
                <HistoryValue actions={historyNameActions(projectId, item, onFilter, onNavigate, showFullName)}>
                  {showFullName ? item.blockedTest.fullName : item.blockedTest.shortName}
                </HistoryValue>
              </TableCell>
              <TableCell sx={{ minWidth: 180 }}>
                <CommentBox
                  comment={item.blockedTest.comment}
                  authorId={item.blockedTest.commentAuthorId}
                  authorName={item.blockedTest.commentAuthorName}
                  avatar={authors[item.blockedTest.commentAuthorId]?.avatar ?? ""}
                />
              </TableCell>
              <TaskCell
                projectId={projectId}
                test={item.blockedTest}
                integrations={integrations}
                statuses={statuses}
                canEdit={false}
                onEdit={() => undefined}
                onFilterTask={onFilter}
                onChanged={async () => undefined}
              />
              <TableCell>
                <HistoryValue actions={historyAuthorActions(item, onFilter)}>
                  <AuthorBadge
                    authorId=""
                    authorName={item.authorName}
                    avatar={authors[item.authorId]?.avatar ?? ""}
                    stopClicks={false}
                  />
                </HistoryValue>
              </TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{formatBlockedTestDate(item.date)}</TableCell>
            </TableRow>
          ))}
          {events.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columnCount}>
                <Typography color="text.secondary">No events.</Typography>
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
