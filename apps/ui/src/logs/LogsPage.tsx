import { Checkbox, ListItemText, MenuItem, Stack, TextField, Typography } from "@mui/material";
import {
  logLevels,
  logsFilterPayloadSchema,
  normalizeLogsFilterPayload,
  type LogLevel,
  type LogsFilterPayload,
} from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { fetchLogs } from "../api";
import { DataError } from "../DataError";
import { SearchFilterBar } from "../search/SearchFilterBar";
import { looksLikeFilterId } from "../search/savedFilter";
import { headingGap } from "../theme/theme";
import { LogsTable } from "./LogsTable";

const limits = [50, 100, 200, 500, 999];
const defaultLimit = 500;

function rowOptions(limit: number): number[] {
  return limits.includes(limit) ? limits : [...limits, limit].sort((left, right) => left - right);
}

export function LogsPage({
  search,
  onNavigate,
}: {
  search: string;
  onNavigate: (href: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [levels, setLevels] = useState<LogLevel[]>([]);
  const [limit, setLimit] = useState(defaultLimit);
  const [applied, setApplied] = useState({ query: "", levels: [] as LogLevel[], limit: defaultLimit, at: 0 });
  const [filterError, setFilterError] = useState<string | null>(null);
  const [saved, setSaved] = useState<LogsFilterPayload | null>(null);
  const logs = useQuery({
    queryKey: ["logs", applied.query, applied.levels, applied.limit, applied.at],
    queryFn: () => fetchLogs(applied.query, applied.limit, applied.levels),
    retry: false,
  });

  function applyText(value: string) {
    setFilterError(null);
    if (looksLikeFilterId(value) && saved) {
      setApplied({ query: saved.q, levels, limit, at: Date.now() });
      return;
    }
    setSaved(null);
    setApplied({ query: value, levels, limit, at: Date.now() });
  }

  function applySaved(payload: unknown, _filterId: string, name: string) {
    const parsed = logsFilterPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      setFilterError("Could not load filter");
      return;
    }
    const next = normalizeLogsFilterPayload(parsed.data);
    setFilterError(null);
    setSaved(next);
    setQuery(name || next.q);
    setLevels(next.levels);
    setLimit(next.limit);
    setApplied({ query: next.q, levels: next.levels, limit: next.limit, at: Date.now() });
  }

  return (
    <Stack spacing={2} sx={{ minWidth: 0, maxWidth: "100%" }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Logs
      </Typography>
      <SearchFilterBar
        path="/admin/logs"
        search={search}
        text={query}
        onTextChange={setQuery}
        onNavigate={onNavigate}
        onApplyText={applyText}
        onApplySaved={applySaved}
        onError={setFilterError}
        before={
          <TextField
            select
            label="Level"
            value={levels}
            onChange={(event) => {
              const value = event.target.value;
              setLevels((typeof value === "string" ? value.split(",") : value) as LogLevel[]);
            }}
            SelectProps={{
              multiple: true,
              renderValue: (selected) =>
                (selected as LogLevel[]).map((level) => level.toUpperCase()).join(", ") || "All",
            }}
            sx={{ minWidth: 180 }}
          >
            {logLevels.map((level) => (
              <MenuItem key={level} value={level}>
                <Checkbox checked={levels.includes(level)} />
                <ListItemText primary={level.toUpperCase()} />
              </MenuItem>
            ))}
          </TextField>
        }
        extra={
          <>
            <TextField
              select
              label="Rows"
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
              sx={{ width: 120 }}
            >
              {rowOptions(limit).map((item) => (
                <MenuItem key={item} value={item}>
                  {item}
                </MenuItem>
              ))}
            </TextField>
          </>
        }
      />
      {filterError ? <DataError message={filterError} /> : null}
      {logs.error ? <DataError message={logs.error.message} /> : null}
      <LogsTable lines={logs.data ?? []} />
    </Stack>
  );
}
