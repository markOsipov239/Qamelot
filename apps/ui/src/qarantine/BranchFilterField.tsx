import { Box, Chip, Typography } from "@mui/material";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { textInputPadding } from "../theme/theme";
import {
  addBranchToken,
  formatBranchFilter,
  moveBranchToken,
  parseBranchFilter,
  removeBranchToken,
  takeBranchInput,
} from "./branchFilter";
import { tokenChipColor } from "./chipColor";

export function BranchFilterField({
  value,
  disabled = false,
  startEditing = false,
  emptyLabel = "All branches",
  inputLabel = "Branch",
  onChange,
  onDone,
  onChipClick,
  activeFilters,
}: {
  value: string;
  disabled?: boolean;
  startEditing?: boolean;
  emptyLabel?: string;
  inputLabel?: string;
  onChange: (value: string) => void;
  onDone?: (value: string) => void;
  onChipClick?: (token: string) => void;
  activeFilters?: readonly string[];
}) {
  const [editing, setEditing] = useState(startEditing);
  const [tokens, setTokens] = useState(() => parseBranchFilter(value));
  const [draft, setDraft] = useState("");
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);

  useEffect(() => {
    if (!editing) {
      setTokens(parseBranchFilter(value));
    }
  }, [editing, value]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
    }
  }, [editing]);

  function commit(next: string[]) {
    setTokens(next);
    onChange(formatBranchFilter(next));
  }

  function finishEdit(nextTokens = tokens, nextDraft = draft) {
    const finished = nextDraft.trim() ? addBranchToken(nextTokens, nextDraft) : nextTokens;
    setDraft("");
    setEditing(false);
    const nextValue = formatBranchFilter(finished);
    if (nextValue !== value) {
      commit(finished);
    } else {
      setTokens(finished);
    }
    onDone?.(nextValue);
  }

  function beginEdit() {
    if (disabled) {
      return;
    }
    setTokens(parseBranchFilter(value));
    setDraft("");
    setEditing(true);
  }

  const shown = editing ? tokens : parseBranchFilter(value);
  const chips = shown.map((token, index) => {
    const colored = Boolean(activeFilters?.includes(token));
    const colors = colored ? tokenChipColor(token) : null;
    return (
    <Chip
      key={`${token}-${index}`}
      size="small"
      label={token}
      draggable={!disabled}
      onClick={(event) => {
        event.stopPropagation();
        if (dragged.current) {
          dragged.current = false;
          return;
        }
        onChipClick?.(token);
      }}
      onDragStart={() => {
        dragged.current = true;
        setDragFrom(index);
      }}
      onDragOver={(event) => {
        if (!disabled) {
          event.preventDefault();
        }
      }}
      onDrop={() => {
        if (disabled || dragFrom == null) {
          return;
        }
        commit(moveBranchToken(shown, dragFrom, index));
        setDragFrom(null);
      }}
      onDragEnd={() => {
        setDragFrom(null);
        window.setTimeout(() => {
          dragged.current = false;
        }, 0);
      }}
      onDelete={
        disabled
          ? undefined
          : (event) => {
              event.stopPropagation();
              commit(removeBranchToken(shown, index));
            }
      }
      deleteIcon={<X size={14} aria-hidden />}
      sx={{
        cursor: onChipClick ? "pointer" : disabled ? "default" : "grab",
        ...(colors ? { bgcolor: colors.bgcolor, color: colors.color } : {}),
        "& .MuiChip-deleteIcon": {
          display: "none",
          color: colors ? colors.color : undefined,
        },
        "&:hover .MuiChip-deleteIcon": {
          display: disabled ? "none" : "flex",
        },
      }}
    />
    );
  });

  return (
    <Box
      ref={rootRef}
      onClick={() => {
        if (!editing) {
          beginEdit();
          return;
        }
        inputRef.current?.focus();
      }}
      sx={{
        minWidth: 160,
        width: "100%",
        display: "flex",
        flexWrap: "wrap",
        gap: 0.5,
        alignItems: "center",
        cursor: disabled ? "default" : "text",
        ...(editing
          ? {
              minHeight: 39,
              boxSizing: "border-box",
              px: `${textInputPadding.inline}px`,
              py: 0,
              border: "1px solid",
              borderColor: (theme) =>
                theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.23)" : "rgba(0, 0, 0, 0.23)",
              borderRadius: 1,
              "&:hover": {
                borderColor: "text.primary",
              },
              "&:focus-within": {
                borderWidth: 2,
                borderColor: "primary.main",
                px: `${textInputPadding.inline - 1}px`,
              },
            }
          : { minHeight: 32 }),
      }}
    >
      {shown.length === 0 && !editing ? (
        <Typography color="text.secondary" variant="body2">
          {emptyLabel}
        </Typography>
      ) : (
        chips
      )}
      {editing ? (
        <Box
          component="input"
          ref={inputRef}
          value={draft}
          aria-label={inputLabel}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => {
            const taken = takeBranchInput(tokens, event.target.value);
            setTokens(taken.tokens);
            setDraft(taken.rest);
            if (formatBranchFilter(taken.tokens) !== formatBranchFilter(tokens)) {
              onChange(formatBranchFilter(taken.tokens));
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              finishEdit();
            }
          }}
          onBlur={() => {
            window.setTimeout(() => {
              if (!rootRef.current?.contains(document.activeElement)) {
                finishEdit();
              }
            }, 0);
          }}
          sx={{
            flex: 1,
            minWidth: 72,
            border: 0,
            outline: "none",
            bgcolor: "transparent",
            color: "text.primary",
            font: "inherit",
            fontSize: 16,
            lineHeight: "23px",
            height: 23,
            p: 0,
          }}
        />
      ) : null}
    </Box>
  );
}
