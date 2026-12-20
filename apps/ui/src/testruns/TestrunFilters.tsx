import { Button, Checkbox, FormControl, InputLabel, ListItemText, MenuItem, Paper, Select, Stack } from "@mui/material";
import { Search } from "lucide-react";
import { testrunStatusLabels, testrunStatuses, type TestrunFilter, type TestrunStatus } from "@qamelot/contracts";

import { TestrunFilterChipField } from "./TestrunFilterChipField";
import { testrunCardSurface, testrunFieldSurface } from "./testrunUi";

const chipFields = [
  { field: "tag", label: "Tag", width: 140 },
  { field: "branch", label: "Branch", width: 150 },
  { field: "commit", label: "Commit", width: 140 },
  { field: "environment", label: "Environment", width: 150 },
] as const;

export function TestrunFilters({
  filter,
  applied,
  loading,
  onChange,
  onSearch,
  onClear,
  onClearChip,
}: {
  filter: TestrunFilter;
  applied: TestrunFilter;
  loading: boolean;
  onChange: (filter: TestrunFilter) => void;
  onSearch: (filter: TestrunFilter) => void;
  onClear: () => void;
  onClearChip: (field: "tag" | "branch" | "commit" | "environment") => void;
}) {
  return (
    <Paper sx={{ p: 1.5, bgcolor: testrunCardSurface, backgroundImage: "none" }}>
      <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
        <FormControl size="small" sx={{ minWidth: 168 }}>
          <InputLabel>Status</InputLabel>
          <Select
            multiple
            label="Status"
            value={filter.statuses}
            onChange={(event) =>
              onChange({
                ...filter,
                statuses: (typeof event.target.value === "string"
                  ? event.target.value.split(",")
                  : event.target.value) as TestrunStatus[],
              })
            }
            renderValue={(selected) => selected.map((status) => testrunStatusLabels[status]).join(", ")}
            sx={{ bgcolor: testrunFieldSurface }}
          >
            {testrunStatuses.map((status) => (
              <MenuItem key={status} value={status}>
                <Checkbox checked={filter.statuses.includes(status)} />
                <ListItemText primary={testrunStatusLabels[status]} />
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {chipFields.map(({ field, label, width }) => (
          <TestrunFilterChipField
            key={field}
            label={label}
            value={filter[field]}
            chip={filter[field] && filter[field] === applied[field] ? applied[field] : ""}
            width={width}
            onChange={(value) => onChange({ ...filter, [field]: value })}
            onCommit={() => onSearch(filter)}
            onClearChip={() => onClearChip(field)}
          />
        ))}
        <Button
          variant="contained"
          size="small"
          endIcon={<Search size={16} aria-hidden />}
          disabled={loading}
          onClick={() => onSearch(filter)}
        >
          Search
        </Button>
        <Button variant="contained" color="error" size="small" disabled={loading} onClick={onClear}>
          Clear
        </Button>
      </Stack>
    </Paper>
  );
}
