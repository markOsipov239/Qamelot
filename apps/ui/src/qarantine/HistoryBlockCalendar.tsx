import { Box, Stack, Tooltip, Typography } from "@mui/material";

import { historyCalendarDays, historyCalendarWeeks, type HistoryGroup } from "./historyGroups";

const weekdayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];
const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function HistoryBlockCalendar({
  groups,
  days,
}: {
  groups: readonly HistoryGroup[];
  days: number;
}) {
  const calendar = historyCalendarDays(groups, days);
  const weeks = historyCalendarWeeks(calendar);

  return (
    <Stack spacing={0.75}>
      <Box sx={{ overflowX: "auto" }}>
        <Box sx={{ display: "inline-flex", gap: 0.5, alignItems: "flex-start" }}>
          <Stack spacing="3px" sx={{ pt: "18px" }}>
            {weekdayLabels.map((label, index) => (
              <Typography
                key={index}
                variant="caption"
                color="text.secondary"
                sx={{ height: 11, lineHeight: "11px", fontSize: 10 }}
              >
                {label}
              </Typography>
            ))}
          </Stack>
          <Stack direction="row" spacing="3px">
            {weeks.map((week, weekIndex) => {
              const firstDay = week.find((day) => day != null);
              const showMonth = Boolean(firstDay && (weekIndex === 0 || firstDay.day <= 7));
              return (
                <Stack key={weekIndex} spacing="3px">
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ height: 15, lineHeight: "15px", fontSize: 10 }}
                  >
                    {showMonth && firstDay ? monthLabels[firstDay.month] : ""}
                  </Typography>
                  {week.map((day, dayIndex) =>
                    day ? (
                      <Tooltip
                        key={day.key}
                        title={`${day.day}.${String(day.month + 1).padStart(2, "0")}.${day.year}: ${day.blocked ? "Blocked" : "Not blocked"}`}
                      >
                        <Box
                          sx={{
                            width: 11,
                            height: 11,
                            borderRadius: "2px",
                            bgcolor: (theme) =>
                              day.blocked
                                ? theme.palette.mode === "dark"
                                  ? "#3fb950"
                                  : "#2da44e"
                                : theme.palette.mode === "dark"
                                  ? "rgba(255, 255, 255, 0.08)"
                                  : "rgba(0, 0, 0, 0.08)",
                          }}
                        />
                      </Tooltip>
                    ) : (
                      <Box key={`empty-${weekIndex}-${dayIndex}`} sx={{ width: 11, height: 11 }} />
                    ),
                  )}
                </Stack>
              );
            })}
          </Stack>
        </Box>
      </Box>
    </Stack>
  );
}
