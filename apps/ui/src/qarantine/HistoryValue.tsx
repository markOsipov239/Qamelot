import { Box, Menu, MenuItem } from "@mui/material";
import { useState, type ReactNode } from "react";

export type HistoryValueAction = {
  id: string;
  label: string;
  run: () => void;
};

export function HistoryValue({
  children,
  actions,
}: {
  children: ReactNode;
  actions: HistoryValueAction[];
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (actions.length === 0) {
    return <>{children}</>;
  }
  return (
    <>
      <Box
        component="button"
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          if (actions.length === 1) {
            actions[0]?.run();
            return;
          }
          setAnchor(event.currentTarget);
        }}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          minHeight: 28,
          px: 0.75,
          border: 0,
          borderRadius: 1,
          bgcolor: "transparent",
          color: "inherit",
          font: "inherit",
          cursor: "pointer",
          "&:hover": {
            bgcolor: (theme) =>
              theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.12)",
          },
        }}
      >
        {children}
      </Box>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        onClick={(event) => event.stopPropagation()}
      >
        {actions.map((action) => (
          <MenuItem
            key={action.id}
            onClick={(event) => {
              event.stopPropagation();
              setAnchor(null);
              action.run();
            }}
          >
            {action.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
