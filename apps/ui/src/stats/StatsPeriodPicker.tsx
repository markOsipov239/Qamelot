import { Box, Button, IconButton, Popover, Stack, TextField, Typography } from "@mui/material";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { dayText, monthDays, parseDay, validPeriod, type DatePeriod } from "./statsPeriod";

const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function StatsPeriodPicker({ value, onChange }: { value: DatePeriod | null; onChange: (value: DatePeriod | null) => void }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState<DatePeriod>({ from: "", to: "" });
  const [month, setMonth] = useState(() => new Date());
  const [awaitingEnd, setAwaitingEnd] = useState(false);

  function open(element: HTMLElement) {
    setDraft(value ?? { from: "", to: "" });
    setMonth((value && parseDay(value.from)) || new Date());
    setAwaitingEnd(false);
    setAnchor(element);
  }

  function selectDay(day: string) {
    if (!awaitingEnd) {
      setDraft({ from: day, to: "" });
      setAwaitingEnd(true);
    } else {
      setDraft({ from: day < draft.from ? day : draft.from, to: day < draft.from ? draft.from : day });
      setAwaitingEnd(false);
    }
  }

  function moveMonth(delta: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1, 12));
  }

  return <>
    <Button variant="outlined" startIcon={<CalendarDays size={16} />} aria-haspopup="dialog" aria-expanded={Boolean(anchor)}
      onClick={(event) => open(event.currentTarget)} sx={{ whiteSpace: "nowrap" }}>
      {value ? `${value.from} – ${value.to}` : "All dates"}
    </Button>
    <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }} slotProps={{ paper: { role: "dialog", "aria-label": "Select run period" } }}>
      <Stack spacing={1.5} sx={{ p: 2, width: 310, maxWidth: "90vw" }}>
        <Typography variant="subtitle2">Run period</Typography>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <IconButton size="small" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></IconButton>
          <Typography variant="subtitle2">{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Typography>
          <IconButton size="small" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></IconButton>
        </Stack>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.25 }}>
          {weekdays.map((day) => <Typography key={day} variant="caption" color="text.secondary" textAlign="center">{day}</Typography>)}
          {monthDays(month).map((day, i) => day ? (
            <Button key={day} size="small" aria-label={day} aria-pressed={Boolean(draft.from && day >= draft.from && day <= (draft.to || draft.from))}
              onClick={() => selectDay(day)} sx={{ minWidth: 0, p: 0, height: 32,
                bgcolor: day === draft.from || day === draft.to ? "primary.main" : draft.from && day > draft.from && day < draft.to ? "action.selected" : "transparent",
                color: day === draft.from || day === draft.to ? "primary.contrastText" : "text.primary" }}>
              {Number(day.slice(-2))}
            </Button>
          ) : <Box key={`empty-${i}`} />)}
        </Box>
        <Typography variant="caption" color="text.secondary">Select the first and last day, or enter dates below.</Typography>
        <Stack direction="row" spacing={1}>
          {(["from", "to"] as const).map((field) => <TextField key={field} size="small" type="date" label={field === "from" ? "From" : "To"}
            value={draft[field]} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1, minWidth: 0 }}
            onChange={(event) => {
              const date = event.target.value;
              setDraft((current) => ({ ...current, [field]: date }));
              setAwaitingEnd(false);
              const parsed = parseDay(date);
              if (parsed) setMonth(parsed);
            }} />)}
        </Stack>
        <Stack direction="row" justifyContent="space-between">
          <Button onClick={() => { onChange(null); setAnchor(null); }}>All dates</Button>
          <Button variant="contained" disabled={!validPeriod(draft)} onClick={() => { onChange({ ...draft }); setAnchor(null); }}>Apply</Button>
        </Stack>
      </Stack>
    </Popover>
  </>;
}
