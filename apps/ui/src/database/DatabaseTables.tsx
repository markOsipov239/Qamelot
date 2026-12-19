import { Box, Stack, Typography } from "@mui/material";
import type { DatabaseTable } from "@qamelot/contracts";

export function DatabaseTables({
  tables,
  selected,
  onSelect,
}: {
  tables: DatabaseTable[];
  selected: string | null;
  onSelect: (table: DatabaseTable) => void;
}) {
  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 240,
        flex: "0 1 240px",
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.paper",
        minHeight: 240,
        maxHeight: "40vh",
        overflow: "auto",
      }}
    >
      <Typography variant="subtitle2" sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: "divider" }}>
        Tables
      </Typography>
      {tables.length === 0 ? (
        <Typography variant="body2" sx={{ px: 1.5, py: 1.5, color: "text.secondary" }}>
          No tables
        </Typography>
      ) : (
        tables.map((table) => {
          const active = table.name === selected;
          return (
            <Stack
              key={table.name}
              direction="row"
              justifyContent="space-between"
              spacing={1}
              onClick={() => onSelect(table)}
              sx={{
                px: 1.5,
                py: 0.75,
                cursor: "pointer",
                bgcolor: active ? "action.selected" : "transparent",
                "&:hover": { bgcolor: active ? "action.selected" : "action.hover" },
              }}
            >
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                {table.name}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
                {table.rows}
              </Typography>
            </Stack>
          );
        })
      )}
    </Box>
  );
}
