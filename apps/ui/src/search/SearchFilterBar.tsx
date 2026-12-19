import { Button, IconButton, InputAdornment, Stack, TextField } from "@mui/material";
import { RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { fetchSearchFilter } from "../api";
import { filterIdFromSearch, filterParamFromSearch, looksLikeFilterId, searchWithFilter } from "./savedFilter";

export function SearchFilterBar({
  path,
  search,
  text,
  onTextChange,
  before,
  extra,
  applyLabel = "Refresh",
  onNavigate,
  onApplyText,
  onApplySaved,
  onError,
  textHref,
  fieldLabel = "Filter",
}: {
  path: string;
  search: string;
  text: string;
  onTextChange: (value: string) => void;
  before?: ReactNode;
  extra?: ReactNode;
  applyLabel?: string;
  fieldLabel?: string;
  textHref?: (value: string) => string;
  onNavigate: (href: string) => void;
  onApplyText: (value: string) => void;
  onApplySaved: (payload: unknown, filterId: string, name: string, authorName: string) => void;
  onError?: (message: string | null) => void;
}) {
  const applySaved = useRef(onApplySaved);
  const changeText = useRef(onTextChange);
  const fail = useRef(onError);
  const [hover, setHover] = useState(false);
  applySaved.current = onApplySaved;
  changeText.current = onTextChange;
  fail.current = onError;

  useEffect(() => {
    const raw = filterParamFromSearch(search);
    if (!raw) {
      fail.current?.(null);
      return;
    }
    changeText.current(raw);
    const filterId = filterIdFromSearch(search);
    if (!filterId) {
      fail.current?.("Could not load filter");
      return;
    }
    void fetchSearchFilter(filterId)
      .then((filter) => applySaved.current(filter.payload, filter.id, filter.name, filter.authorName))
      .catch((error: unknown) => {
        fail.current?.(error instanceof Error ? error.message : "Could not load filter");
      });
  }, [search]);

  function apply() {
    const value = text.trim();
    if (looksLikeFilterId(value)) {
      if (filterIdFromSearch(search) === value) {
        onApplyText(value);
        return;
      }
      onNavigate(searchWithFilter(path, value));
      return;
    }
    if (textHref) {
      onNavigate(textHref(value));
    } else if (filterParamFromSearch(search)) {
      onNavigate(path);
    }
    onApplyText(value);
  }

  function clear() {
    onTextChange("");
    if (textHref) {
      onNavigate(textHref(""));
    } else if (filterParamFromSearch(search)) {
      onNavigate(path);
    }
    onApplyText("");
  }

  return (
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
      {before}
      <TextField
        label={fieldLabel}
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            apply();
          }
        }}
        slotProps={{
          input: {
            endAdornment:
              hover && text.length > 0 ? (
                <InputAdornment position="end">
                  <IconButton aria-label="Clear filter" size="small" onClick={clear} edge="end">
                    <X size={16} aria-hidden />
                  </IconButton>
                </InputAdornment>
              ) : null,
          },
        }}
      />
      {extra}
      <Button variant="contained" aria-label={applyLabel} onClick={apply} sx={{ minWidth: 40, px: 1 }}>
        <RefreshCw size={18} aria-hidden />
      </Button>
    </Stack>
  );
}
