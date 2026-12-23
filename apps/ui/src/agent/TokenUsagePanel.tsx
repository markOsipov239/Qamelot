import { Alert, Autocomplete, Button, Link, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel, TextField, Typography, useTheme } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import type { EChartsOption } from "echarts";
import { useEffect, useMemo, useState } from "react";

import { ChartCanvas } from "../charts/ChartCanvas";
import { ProjectAvatar } from "../projects/ProjectAvatar";

type Counts = { input: number; output: number; requests: number; estimatedCostUsd?: number | null };
type Report = { total: Counts; users: (Counts & { userId: string; displayName: string; avatar: string })[]; daily: { day: string; input: number; output: number }[] };
type Period = { from: string; to: string };
type Person = { id: string; username: string; displayName: string; avatar: string; email: string };
type UsageRow = Report["users"][number];
type SortColumn = "user" | "input" | "output" | "total" | "requests";
type SortDirection = "asc" | "desc";

const columns: { key: SortColumn; label: string }[] = [
  { key: "user", label: "User" },
  { key: "input", label: "Input" },
  { key: "output", label: "Output" },
  { key: "total", label: "Total" },
  { key: "requests", label: "Calls" },
];

function numericValue(row: UsageRow, column: Exclude<SortColumn, "user">): number {
  return column === "total" ? row.input + row.output : row[column];
}

function dateText(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function initialPeriod(): Period {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  return { from: dateText(start), to: dateText(end) };
}

function boundary(value: string, nextDay: boolean): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + (nextDay ? 1 : 0));
}

async function fetchUsage(period: Period, userId?: string): Promise<Report> {
  const params = new URLSearchParams({
    from: boundary(period.from, false).toISOString(),
    to: boundary(period.to, true).toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (userId) params.set("userId", userId);
  const response = await fetch(`/api/v1/agent/usage?${params}`);
  if (!response.ok) throw new Error("Could not load token usage");
  return await response.json() as Report;
}

async function searchPeople(query: string): Promise<Person[]> {
  const response = await fetch(`/api/v1/agent/usage/users?${new URLSearchParams({ q: query })}`);
  if (!response.ok) throw new Error("Could not search users");
  return await response.json() as Person[];
}

const format = (value: number) => value.toLocaleString();

export function TokenUsagePanel() {
  const theme = useTheme();
  const [period, setPeriod] = useState(initialPeriod);
  const [applied, setApplied] = useState(period);
  const [selected, setSelected] = useState<Person | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ column: SortColumn; direction: SortDirection } | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  const people = useQuery({ queryKey: ["token-usage-users", query], queryFn: () => searchPeople(query), enabled: query.length > 0 && query.length <= 100, retry: false });
  const valid = Boolean(period.from && period.to && period.from <= period.to &&
    boundary(period.to, true).getTime() - boundary(period.from, false).getTime() <= 367 * 86400000);
  const report = useQuery({ queryKey: ["token-usage", applied, selected?.id], queryFn: () => fetchUsage(applied, selected?.id), retry: false });
  const sortedUsers = useMemo(() => {
    const users = [...(report.data?.users ?? [])];
    if (!sort) return users;
    const { column, direction } = sort;
    return users.sort((a, b) => {
      const difference = column === "user"
        ? a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base", numeric: true })
        : numericValue(a, column) - numericValue(b, column);
      return direction === "asc" ? difference : -difference;
    });
  }, [report.data, sort]);
  const option = useMemo<EChartsOption>(() => {
    const days: string[] = [];
    const date = new Date(`${applied.from}T00:00:00Z`);
    while (date.toISOString().slice(0, 10) <= applied.to) {
      days.push(date.toISOString().slice(0, 10));
      date.setUTCDate(date.getUTCDate() + 1);
    }
    const counts = new Map(report.data?.daily.map((row) => [row.day, row]));
    return {
      color: [theme.palette.primary.main, theme.palette.secondary.main],
      tooltip: { trigger: "axis" },
      legend: { textStyle: { color: theme.palette.text.primary } },
      grid: { left: 12, right: 16, top: 40, bottom: 12, containLabel: true },
      xAxis: { type: "category", data: days, axisLabel: { color: theme.palette.text.secondary, hideOverlap: true } },
      yAxis: { type: "value", min: 0, axisLabel: { color: theme.palette.text.secondary }, splitLine: { lineStyle: { color: theme.palette.divider } } },
      series: [
        { name: "Input", type: "bar", stack: "tokens", data: days.map((day) => counts.get(day)?.input ?? 0) },
        { name: "Output", type: "bar", stack: "tokens", data: days.map((day) => counts.get(day)?.output ?? 0) },
      ],
    };
  }, [applied, report.data, theme]);
  return (
    <Stack spacing={2} sx={{ width: "100%", pt: 4 }}>
      <Typography variant="h6">Token usage</Typography>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1} alignItems={{ md: "center" }} sx={{ width: "100%" }}>
      <Autocomplete<Person>
        sx={{
          flex: { xs: "0 0 auto", md: "1 1 0" },
          minWidth: 0,
          width: { xs: "100%", md: "auto" },
          "& .MuiAutocomplete-clearIndicator": { opacity: 0 },
          "&:hover .MuiAutocomplete-clearIndicator, &.Mui-focused .MuiAutocomplete-clearIndicator": { opacity: 1 },
          "@media (hover: none)": { "& .MuiAutocomplete-clearIndicator": { opacity: 1 } },
        }}
        clearText="Clear user filter"
        value={selected}
        options={people.data ?? []}
        filterOptions={(options) => options}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        getOptionLabel={(person) => person.displayName}
        loading={people.isFetching}
        onInputChange={(_, value, reason) => { if (reason === "input" || reason === "clear") setSearch(value); }}
        onChange={(_, value) => { setSelected(value); setSearch(""); }}
        renderValue={(person) => <Stack direction="row" spacing={1} alignItems="center" sx={{ ml: 1 }}><ProjectAvatar name={person.displayName} avatar={person.avatar} size={28} /> <span>{person.displayName}</span></Stack>}
        renderOption={(props, person) => <li {...props} key={person.id}><Stack direction="row" spacing={1} alignItems="center">
          <ProjectAvatar name={person.displayName} avatar={person.avatar} size={32} />
          <Stack><span>{person.displayName}</span><Typography variant="caption" color="text.secondary">{person.username}{person.email ? ` · ${person.email}` : ""}</Typography></Stack>
        </Stack></li>}
        renderInput={(params) => <TextField {...params} label="Filter by user" error={Boolean(people.error)} helperText={people.error?.message} />}
      />
        <TextField label="From" sx={{ width: { xs: "100%", md: 160 }, flexShrink: 0 }} type="date" value={period.from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField label="To" sx={{ width: { xs: "100%", md: 160 }, flexShrink: 0 }} type="date" value={period.to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
        <Button sx={{ flexShrink: 0 }} variant="contained" disabled={!valid} onClick={() => setApplied({ ...period })}>Apply</Button>
      </Stack>
      {!valid && <Alert severity="warning">Select a valid period of up to one year.</Alert>}
      {report.isLoading && <Typography>Loading usage…</Typography>}
      {report.error && <Alert severity="error">{report.error.message}</Alert>}
      {report.data && <>
        <ChartCanvas option={option} height={260} />
        <Typography>Total tokens {format(report.data.total.input + report.data.total.output)} · Input {format(report.data.total.input)} · Output {format(report.data.total.output)} · Calls {format(report.data.total.requests)}</Typography>
        {report.data.total.estimatedCostUsd != null && <Typography color="text.secondary">
          Estimated cost {report.data.total.estimatedCostUsd.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 4 })}
        </Typography>}
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table size="small" aria-label="Token usage by user">
            <TableHead><TableRow>{columns.map(({ key, label }) => <TableCell
              key={key}
              align={key === "user" ? "left" : "center"}
              sortDirection={sort?.column === key ? sort.direction : false}
            >
              <TableSortLabel
                sx={{ flexDirection: "row" }}
                active={sort?.column === key}
                direction={sort?.column === key ? sort.direction : "asc"}
                onClick={() => setSort((current) => ({
                  column: key,
                  direction: current?.column === key && current.direction === "asc" ? "desc" : "asc",
                }))}
              >{label}</TableSortLabel>
            </TableCell>)}</TableRow></TableHead>
            <TableBody>{sortedUsers.map((user) => <TableRow key={user.userId}>
              <TableCell><Link href={`/users/${encodeURIComponent(user.userId)}`} sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
                <ProjectAvatar name={user.displayName} avatar={user.avatar} size={32} />{user.displayName}
              </Link></TableCell><TableCell align="center">{format(user.input)}</TableCell><TableCell align="center">{format(user.output)}</TableCell><TableCell align="center">{format(user.input + user.output)}</TableCell><TableCell align="center">{format(user.requests)}</TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </TableContainer>
        {report.data.users.length === 0 && <Typography color="text.secondary">No recorded usage for this period.</Typography>}
      </>}
      <Typography variant="caption" color="text.secondary">Counts include recorded chat calls after usage tracking was enabled.</Typography>
    </Stack>
  );
}
