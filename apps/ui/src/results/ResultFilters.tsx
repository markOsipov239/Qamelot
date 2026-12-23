import {
  Box,
  Button,
  Checkbox,
  Chip,
  IconButton,
  InputAdornment,
  ListItemText,
  MenuItem,
  type MenuItemProps,
  Popover,
  Stack,
  TextField,
} from "@mui/material";
import {
  qaResolutions,
  testResultStatuses,
  type QaResolution,
  type TestResultListQuery,
  type TestResultRunnerFacet,
  type TestResultStatus,
} from "@qamelot/contracts";
import { ListFilter, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ResultBlockedLabel } from "./ResultBlockedLabel";
import { ResultFilterField } from "./ResultFilterField";
import { ResultResolutionLabel } from "./ResultResolutionLabel";
import { ResultRunnerFilter } from "./ResultRunnerFilter";
import { resultFilterFontSize } from "./resultFilterUi";
import {
  clearResultFilter,
  clearResultSearch,
  resultFilterChips,
  withResultBlocked,
  withResultResolutions,
  withResultRunnerThread,
  withResultSearch,
  withResultStatuses,
} from "./resultFilters";
import { resultResolutionLabel, resultStatusLabel } from "./resultUi";

const compactFieldSx = {
  "& .MuiInputBase-input": { fontSize: resultFilterFontSize },
  "& .MuiInputLabel-root": { fontSize: resultFilterFontSize },
  "& .MuiSelect-select": { fontSize: resultFilterFontSize },
};

function ResultFilterCheckItem({
  checked,
  label,
  ...props
}: MenuItemProps & {
  checked: boolean;
  label: ReactNode;
}) {
  return (
    <MenuItem {...props}>
      <Checkbox size="small" checked={checked} sx={{ p: 0, mr: 1, pointerEvents: "none" }} />
      <ListItemText primary={label} />
    </MenuItem>
  );
}

export function ResultFilters({
  query,
  runners,
  onChange,
}: {
  query: TestResultListQuery;
  runners: TestResultRunnerFacet[];
  onChange: (query: TestResultListQuery) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [searchHover, setSearchHover] = useState(false);
  const chips = resultFilterChips(query);
  const search = query.search ?? "";

  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
        <TextField
          size="small"
          label="Search"
          value={search}
          onChange={(event) => onChange(withResultSearch(query, event.target.value))}
          onMouseEnter={() => setSearchHover(true)}
          onMouseLeave={() => setSearchHover(false)}
          slotProps={{
            input: {
              endAdornment:
                searchHover && search.length > 0 ? (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="Clear search"
                      size="small"
                      edge="end"
                      onClick={() => onChange(clearResultSearch(query))}
                    >
                      <X size={14} aria-hidden />
                    </IconButton>
                  </InputAdornment>
                ) : null,
            },
          }}
          sx={{ minWidth: 0, flex: 1, ...compactFieldSx }}
        />
        <Button
          size="small"
          startIcon={<ListFilter size={14} aria-hidden />}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ fontSize: resultFilterFontSize }}
        >
          Filters
        </Button>
      </Stack>
      {chips.length > 0 ? (
        <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
          {chips.map((chip) => (
            <Chip key={chip.key} size="small" label={chip.label} onDelete={() => onChange(clearResultFilter(query, chip.key))} />
          ))}
        </Stack>
      ) : null}
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "left" }}>
        <Box sx={{ p: 1.5, display: "grid", gap: 1, minWidth: 260 }}>
          <ResultFilterField
            active={query.statuses.length > 0}
            clearLabel="Clear status filter"
            onClear={() => onChange(withResultStatuses(query, []))}
          >
            <TextField
              size="small"
              select
              fullWidth
              label="Status"
              value={query.statuses}
              onChange={(event) =>
                onChange(
                  withResultStatuses(
                    query,
                    (typeof event.target.value === "string"
                      ? event.target.value.split(",")
                      : event.target.value) as TestResultStatus[],
                  ),
                )
              }
              slotProps={{
                select: {
                  multiple: true,
                  renderValue: (selected) =>
                    (selected as TestResultStatus[]).map((status) => resultStatusLabel(status)).join(", "),
                },
              }}
              sx={compactFieldSx}
            >
              {testResultStatuses.map((status) => (
                <ResultFilterCheckItem
                  key={status}
                  value={status}
                  checked={query.statuses.includes(status)}
                  label={resultStatusLabel(status)}
                />
              ))}
            </TextField>
          </ResultFilterField>
          <ResultFilterField
            active={query.resolutions.length > 0}
            clearLabel="Clear review filter"
            onClear={() => onChange(withResultResolutions(query, []))}
          >
            <TextField
              size="small"
              select
              fullWidth
              label="Review"
              value={query.resolutions}
              onChange={(event) =>
                onChange(
                  withResultResolutions(
                    query,
                    (typeof event.target.value === "string"
                      ? event.target.value.split(",")
                      : event.target.value) as QaResolution[],
                  ),
                )
              }
              slotProps={{
                select: {
                  multiple: true,
                  renderValue: (selected) =>
                    (selected as QaResolution[]).map((resolution) => resultResolutionLabel(resolution)).join(", "),
                },
              }}
              sx={compactFieldSx}
            >
              {qaResolutions.map((resolution) => (
                <ResultFilterCheckItem
                  key={resolution}
                  value={resolution}
                  checked={query.resolutions.includes(resolution)}
                  label={<ResultResolutionLabel resolution={resolution} />}
                />
              ))}
            </TextField>
          </ResultFilterField>
          <ResultFilterField
            active={Boolean(query.blocked)}
            clearLabel="Clear blocked filter"
            onClear={() => onChange(withResultBlocked(query, undefined))}
          >
            <TextField
              size="small"
              select
              fullWidth
              label="Blocked"
              value={query.blocked ?? ""}
              onChange={(event) =>
                onChange(
                  withResultBlocked(
                    query,
                    event.target.value === "true" || event.target.value === "false" ? event.target.value : undefined,
                  ),
                )
              }
              slotProps={{
                select: {
                  renderValue: (selected) =>
                    selected === "true" || selected === "false" ? (
                      <ResultBlockedLabel blocked={selected === "true"} />
                    ) : (
                      "All"
                    ),
                },
              }}
              sx={compactFieldSx}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="true">
                <ResultBlockedLabel blocked />
              </MenuItem>
              <MenuItem value="false">
                <ResultBlockedLabel blocked={false} />
              </MenuItem>
            </TextField>
          </ResultFilterField>
          <ResultFilterField
            active={Boolean(query.retried)}
            clearLabel="Clear retries filter"
            onClear={() => onChange({ ...query, retried: undefined, skip: 0 })}
          >
            <TextField
              size="small"
              select
              fullWidth
              label="Retries"
              value={query.retried ?? ""}
              onChange={(event) =>
                onChange({
                  ...query,
                  retried: event.target.value === "true" || event.target.value === "false" ? event.target.value : undefined,
                  skip: 0,
                })
              }
              sx={compactFieldSx}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="true">Retried</MenuItem>
              <MenuItem value="false">No retries</MenuItem>
            </TextField>
          </ResultFilterField>
          <ResultFilterField
            active={Boolean(query.runner)}
            clearLabel="Clear runner filter"
            clearRight={8}
            onClear={() => onChange(withResultRunnerThread(query, undefined))}
          >
            <ResultRunnerFilter
              runner={query.runner}
              thread={query.thread}
              runners={runners}
              onChange={(runner, thread) => onChange(withResultRunnerThread(query, runner, thread))}
            />
          </ResultFilterField>
        </Box>
      </Popover>
    </Stack>
  );
}
