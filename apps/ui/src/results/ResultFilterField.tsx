import { Box, IconButton } from "@mui/material";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";

export function ResultFilterField({
  active,
  clearLabel,
  onClear,
  children,
  clearRight = 28,
}: {
  active: boolean;
  clearLabel: string;
  onClear: () => void;
  children: ReactNode;
  clearRight?: number;
}) {
  const [hover, setHover] = useState(false);
  const showClear = hover && active;
  const clearPad = `${clearRight + 30}px`;
  return (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        "& > *:not(button)": { width: "100%" },
        ...(showClear
          ? {
              "& .MuiSelect-select": { pr: clearPad },
              "& .MuiInputBase-input": { pr: clearPad, overflow: "hidden", textOverflow: "ellipsis" },
            }
          : {}),
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {children}
      {showClear ? (
        <IconButton
          aria-label={clearLabel}
          size="small"
          disableRipple
          onClick={(event) => {
            event.stopPropagation();
            onClear();
          }}
          sx={{
            position: "absolute",
            right: clearRight,
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: 1,
            width: 22,
            height: 22,
            p: 0,
            color: "text.secondary",
            bgcolor: "transparent",
            "&:hover": { bgcolor: "transparent", color: "text.primary" },
          }}
        >
          <X size={14} aria-hidden />
        </IconButton>
      ) : null}
    </Box>
  );
}
