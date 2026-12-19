import {
  Box,
  IconButton,
  Link,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { BlockedTest, ProjectIntegrationRecord, TaskStatus } from "@qamelot/contracts";
import { replaceShortTestName } from "@qamelot/contracts";
import { LockOpen } from "lucide-react";
import { useState } from "react";

import { BranchFilterField } from "./BranchFilterField";
import { CommentBox } from "./CommentBox";
import { BranchFilterHelpButton } from "./BranchFilterHelp";
import { EditableBlockedField } from "./EditableBlockedField";
import {
  blockedTestCaseUrl,
  blockedTestPageSizes,
  blockedTestStatsHref,
  daysSinceBlock,
  formatBlockedTestDate,
  pageBlockedTests,
} from "./qarantineView";
import { TaskCell } from "./TaskCell";
import { useAuthorProfiles } from "./useAuthorProfiles";

export function BlockedTestsTable({
  projectId,
  tests,
  integrations,
  statuses,
  canEdit,
  onEdit,
  onUnblock,
  onFilterTask,
  onChanged,
  onNavigate,
  searchChips,
  onToggleSearchChip,
}: {
  projectId: number;
  tests: BlockedTest[];
  integrations: ProjectIntegrationRecord[];
  statuses: Record<string, TaskStatus>;
  canEdit: boolean;
  onEdit: (test: BlockedTest) => void;
  onUnblock: (test: BlockedTest) => void;
  onFilterTask: (task: string) => void;
  onChanged: () => Promise<void>;
  onNavigate: (href: string) => void;
  searchChips: readonly string[];
  onToggleSearchChip: (token: string) => void;
}) {
  const [showFullName, setShowFullName] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const rows = pageBlockedTests(tests, page, rowsPerPage);
  const authors = useAuthorProfiles(tests.map((test) => test.commentAuthorId));

  return (
    <Stack spacing={1.5}>
      <TableContainer sx={{ overflowX: "auto" }}>
        <Table size="small" sx={{ minWidth: 1080 }}>
          <TableHead>
            <TableRow>
              <TableCell>№</TableCell>
              <TableCell />
              <TableCell>Trial</TableCell>
              <TableCell>
                <Stack direction="row" spacing={0.25} alignItems="center">
                  <Typography variant="body2">Branches</Typography>
                  <BranchFilterHelpButton />
                </Stack>
              </TableCell>
              <TableCell>Testcase</TableCell>
              <TableCell>Teams</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Switch
                    size="small"
                    checked={showFullName}
                    onChange={(event) => setShowFullName(event.target.checked)}
                    inputProps={{ "aria-label": showFullName ? "Full name" : "Short name" }}
                  />
                  <Typography variant="body2">{showFullName ? "Full name" : "Short name"}</Typography>
                </Stack>
              </TableCell>
              <TableCell>Comment</TableCell>
              <TableCell>Tasks</TableCell>
              <TableCell>Block date</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((test, index) => {
              const caseUrl = blockedTestCaseUrl(integrations, test.testcaseId);
              return (
                <TableRow key={test.id}>
                  <TableCell>{page * Math.max(rowsPerPage, 0) + index + 1}</TableCell>
                  <TableCell>
                    {canEdit ? (
                      <Tooltip title="Unblock">
                        <IconButton aria-label={`Unblock ${test.shortName}`} onClick={() => onUnblock(test)}>
                          <LockOpen size={18} aria-hidden />
                        </IconButton>
                      </Tooltip>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={test.allowTrialRuns}
                      disabled={!canEdit}
                      onChange={(event) => onEdit({ ...test, allowTrialRuns: event.target.checked })}
                    />
                  </TableCell>
                  <TableCell sx={{ minWidth: 180 }}>
                    <BranchFilterField
                      value={test.branchFilter}
                      disabled={!canEdit}
                      activeFilters={searchChips}
                      onChipClick={onToggleSearchChip}
                      onChange={(branchFilter) => onEdit({ ...test, branchFilter })}
                    />
                  </TableCell>
                  <TableCell>
                    <EditableBlockedField
                      value={test.testcaseId}
                      disabled={!canEdit}
                      display={
                        caseUrl ? (
                          <Link
                            href={caseUrl}
                            target={caseUrl.startsWith("http") ? "_blank" : undefined}
                            rel="noreferrer"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {test.testcaseId}
                          </Link>
                        ) : (
                          test.testcaseId
                        )
                      }
                      onSave={(testcaseId) => onEdit({ ...test, testcaseId })}
                    />
                  </TableCell>
                  <TableCell sx={{ minWidth: 160 }}>
                    <BranchFilterField
                      value={test.team}
                      disabled={!canEdit}
                      emptyLabel="—"
                      inputLabel="Team"
                      activeFilters={searchChips}
                      onChipClick={onToggleSearchChip}
                      onChange={(team) => onEdit({ ...test, team })}
                    />
                  </TableCell>
                  <BlockedTestNameCell
                    projectId={projectId}
                    test={test}
                    showFullName={showFullName}
                    canEdit={canEdit}
                    onEdit={onEdit}
                    onNavigate={onNavigate}
                  />
                  <TableCell sx={{ minWidth: 180 }}>
                    <CommentBox
                      comment={test.comment}
                      authorId={test.commentAuthorId}
                      authorName={test.commentAuthorName}
                      avatar={authors[test.commentAuthorId]?.avatar ?? ""}
                    >
                      <EditableBlockedField
                        value={test.comment}
                        disabled={!canEdit}
                        multiline
                        onSave={(comment) => onEdit({ ...test, comment })}
                      />
                    </CommentBox>
                  </TableCell>
                  <TaskCell
                    projectId={projectId}
                    test={test}
                    integrations={integrations}
                    statuses={statuses}
                    canEdit={canEdit}
                    onEdit={onEdit}
                    onFilterTask={onFilterTask}
                    onChanged={onChanged}
                  />
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    <Typography>{formatBlockedTestDate(test.blockDate)}</Typography>
                    <Typography color="text.secondary">{daysSinceBlock(test.blockDate)} days</Typography>
                  </TableCell>
                </TableRow>
              );
            })}
            {tests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10}>
                  <Typography color="text.secondary">No blocked tests.</Typography>
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={tests.length}
        page={page}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[...blockedTestPageSizes]}
        onPageChange={(_event, next) => setPage(next)}
        onRowsPerPageChange={(event) => {
          setRowsPerPage(Number(event.target.value));
          setPage(0);
        }}
      />
    </Stack>
  );
}

function BlockedTestNameCell({
  projectId,
  test,
  showFullName,
  canEdit,
  onEdit,
  onNavigate,
}: {
  projectId: number;
  test: BlockedTest;
  showFullName: boolean;
  canEdit: boolean;
  onEdit: (test: BlockedTest) => void;
  onNavigate: (href: string) => void;
}) {
  const name = showFullName ? test.fullName : test.shortName;
  const href = blockedTestStatsHref(projectId, test.testcaseId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);

  if (editing) {
    return (
      <TableCell sx={{ minWidth: 180 }}>
        <TextField
          value={draft}
          autoFocus
          size="small"
          fullWidth
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            setEditing(false);
            if (draft !== name) {
              onEdit({
                ...test,
                fullName: showFullName ? draft : replaceShortTestName(test.fullName, test.shortName, draft),
              });
            }
          }}
        />
      </TableCell>
    );
  }

  return (
    <TableCell
      sx={{ minWidth: 180, cursor: canEdit ? "text" : "default" }}
      onClick={() => {
        if (!canEdit) {
          return;
        }
        setDraft(name);
        setEditing(true);
      }}
    >
      <TestNameTile href={href} name={name} onNavigate={onNavigate} />
    </TableCell>
  );
}

function TestNameTile({
  href,
  name,
  onNavigate,
}: {
  href: string | null;
  name: string;
  onNavigate: (href: string) => void;
}) {
  return (
    <Box
      component={href ? "a" : "span"}
      href={href ?? undefined}
      onClick={(event) => {
        event.stopPropagation();
        if (!href) {
          return;
        }
        event.preventDefault();
        onNavigate(href);
      }}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        minHeight: 28,
        px: 1,
        borderRadius: 1,
        bgcolor: "transparent",
        color: "text.primary",
        textDecoration: "none",
        cursor: href ? "pointer" : "default",
        maxWidth: "100%",
        "&:hover": href
          ? {
              bgcolor: (theme) =>
                theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.12)",
            }
          : undefined,
      }}
    >
      {name}
    </Box>
  );
}
