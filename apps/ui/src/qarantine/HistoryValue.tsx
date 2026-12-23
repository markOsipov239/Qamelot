import { Box, Menu, MenuItem } from "@mui/material";
import { useState, type ReactNode } from "react";

import { nameHoverHighlightSx } from "../nameHover";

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
          color: "inherit",
          font: "inherit",
          cursor: "pointer",
          ...nameHoverHighlightSx,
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
