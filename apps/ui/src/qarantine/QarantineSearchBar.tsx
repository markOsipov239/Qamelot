import { Box, Button, Chip, IconButton, Stack } from "@mui/material";
import { RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { fetchSearchFilter } from "../api";
import { filterIdFromSearch, filterParamFromSearch, looksLikeFilterId, searchWithFilter } from "../search/savedFilter";
import { textInputPadding } from "../theme/theme";
import { tokenChipColor } from "./chipColor";
import { addSearchChip, formatSearchChips, takeSearchInput } from "./searchChips";

export function QarantineSearchBar({
  path,
  search,
  chips,
  coloredTokens = new Set(),
  onChipsChange,
  onNavigate,
  onApplyChips,
  onApplySaved,
  onError,
  textHref,
  children,
}: {
  path: string;
  search: string;
  chips: string[];
  coloredTokens?: ReadonlySet<string>;
  onChipsChange: (chips: string[]) => void;
  onNavigate: (href: string) => void;
  onApplyChips: (chips: string[]) => void;
  onApplySaved?: (payload: unknown, filterId: string, name: string, authorName: string) => void;
  onError?: (message: string | null) => void;
  textHref: (value: string) => string;
  children?: ReactNode;
}) {
  const applySaved = useRef(onApplySaved);
  const changeChips = useRef(onChipsChange);
  const fail = useRef(onError);
  const [draft, setDraft] = useState("");
  const [hover, setHover] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  applySaved.current = onApplySaved;
  changeChips.current = onChipsChange;
  fail.current = onError;

  useEffect(() => {
    const raw = filterParamFromSearch(search);
    if (!raw || !applySaved.current) {
      fail.current?.(null);
      return;
    }
    const filterId = filterIdFromSearch(search);
    if (!filterId) {
      fail.current?.("Could not load filter");
      return;
    }
    void fetchSearchFilter(filterId)
      .then((filter) => applySaved.current?.(filter.payload, filter.id, filter.name, filter.authorName))
      .catch((error: unknown) => {
        fail.current?.(error instanceof Error ? error.message : "Could not load filter");
      });
  }, [search]);

  function commitDraft(current = chips, nextDraft = draft): string[] {
    const next = nextDraft.trim() ? addSearchChip(current, nextDraft) : current;
    setDraft("");
    changeChips.current(next);
    return next;
  }

  function apply(next = commitDraft()) {
    const value = formatSearchChips(next);
    if (looksLikeFilterId(value)) {
      if (filterIdFromSearch(search) === value) {
        onApplyChips(next);
        return;
      }
      onNavigate(searchWithFilter(path, value));
      return;
    }
    onNavigate(textHref(value));
    onApplyChips(next);
  }

  function clear() {
    setDraft("");
    onChipsChange([]);
    onNavigate(textHref(""));
    onApplyChips([]);
  }

  function updateChips(next: string[]) {
    onChipsChange(next);
    onNavigate(textHref(formatSearchChips(next)));
    onApplyChips(next);
  }

  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ width: "100%" }}>
      <Box
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => inputRef.current?.focus()}
        sx={{
          flex: 1,
          minWidth: 480,
          minHeight: 39,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 0.5,
          px: `${textInputPadding.inline}px`,
          py: 0.5,
          border: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.23)" : "rgba(0, 0, 0, 0.23)",
          borderRadius: 1,
          cursor: "text",
          "&:hover": { borderColor: "text.primary" },
          "&:focus-within": {
            borderWidth: 2,
            borderColor: "primary.main",
            px: `${textInputPadding.inline - 1}px`,
          },
        }}
      >
        {chips.map((chip) => {
          const colored = coloredTokens.has(chip);
          const colors = colored ? tokenChipColor(chip) : null;
          return (
            <Chip
              key={chip}
              size="small"
              label={chip}
              onDelete={() => updateChips(chips.filter((item) => item !== chip))}
              deleteIcon={<X size={14} aria-hidden />}
              sx={colors ? { bgcolor: colors.bgcolor, color: colors.color } : undefined}
            />
          );
        })}
        <Box
          component="input"
          ref={inputRef}
          value={draft}
          aria-label="Search"
          placeholder={chips.length === 0 ? "Search" : ""}
          onChange={(event) => {
            const taken = takeSearchInput(chips, event.target.value);
            if (taken.chips.length !== chips.length) {
              updateChips(taken.chips);
            }
            setDraft(taken.rest);
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (!/[,\n]/.test(pasted)) {
              return;
            }
            event.preventDefault();
            const taken = takeSearchInput(chips, `${draft}${pasted}`);
            if (taken.chips.length !== chips.length) {
              updateChips(taken.chips);
            }
            setDraft(taken.rest);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply();
            }
            if (event.key === "Backspace" && !draft && chips.length > 0) {
              updateChips(chips.slice(0, -1));
            }
          }}
          sx={{
            flex: 1,
            minWidth: 120,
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
        {hover && (chips.length > 0 || draft) ? (
          <IconButton aria-label="Clear filter" size="small" onClick={clear}>
            <X size={16} aria-hidden />
          </IconButton>
        ) : null}
      </Box>
      {children}
      <Button variant="contained" aria-label="Refresh" onClick={() => apply()} sx={{ minWidth: 40, px: 1 }}>
        <RefreshCw size={18} aria-hidden />
      </Button>
    </Stack>
  );
}
