import { Box, IconButton, List, ListItemButton, ListItemText, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { Globe, Star, User } from "lucide-react";
import { useEffect, useState } from "react";

import type { TestrunFormPreset } from "@qamelot/contracts";

import { splitTestrunFormPresets } from "./formState";

export function PresetList({
  presets,
  selectedId,
  canFavorite,
  resetKey,
  onSelectDefault,
  onSelectPreset,
  onToggleFavorite,
}: {
  presets: TestrunFormPreset[];
  selectedId: "default" | string;
  canFavorite: boolean;
  resetKey?: boolean;
  onSelectDefault: () => void;
  onSelectPreset: (preset: TestrunFormPreset) => void;
  onToggleFavorite: (preset: TestrunFormPreset) => void;
}) {
  const [query, setQuery] = useState("");
  const groups = splitTestrunFormPresets(presets, query);

  useEffect(() => {
    if (resetKey) {
      setQuery("");
    }
  }, [resetKey]);

  return (
    <Box
      sx={{
        width: { xs: "100%", md: 260 },
        flexShrink: 0,
        borderRight: { md: 1 },
        borderBottom: { xs: 1, md: 0 },
        borderColor: "divider",
        pr: { md: 1.5 },
        pb: { xs: 1, md: 0 },
        mr: { md: 0.5 },
        overflowY: "auto",
        maxHeight: { xs: 220, md: "none" },
        alignSelf: "stretch",
      }}
    >
      <Typography variant="overline" color="text.secondary" sx={{ px: 1, letterSpacing: 0.6 }}>
        Presets
      </Typography>
      <List dense disablePadding>
        <ListItemButton selected={selectedId === "default"} onClick={onSelectDefault} sx={{ borderRadius: 1 }}>
          <ListItemText primary="Default" secondary="Project form" />
        </ListItemButton>
        {groups.favorites.length > 0 ? (
          <PresetSection
            title="Favorites"
            presets={groups.favorites}
            selectedId={selectedId}
            canFavorite={canFavorite}
            onSelectPreset={onSelectPreset}
            onToggleFavorite={onToggleFavorite}
          />
        ) : null}
        <TextField
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter presets"
          inputProps={{ "aria-label": "Filter presets" }}
          sx={{ mt: 1.25, mb: 0.5, px: 0.5, width: "100%" }}
        />
        {groups.personal.length > 0 ? (
          <PresetSection
            title="Personal"
            presets={groups.personal}
            selectedId={selectedId}
            canFavorite={canFavorite}
            onSelectPreset={onSelectPreset}
            onToggleFavorite={onToggleFavorite}
          />
        ) : null}
        {groups.public.length > 0 ? (
          <PresetSection
            title="Public"
            presets={groups.public}
            selectedId={selectedId}
            canFavorite={canFavorite}
            onSelectPreset={onSelectPreset}
            onToggleFavorite={onToggleFavorite}
          />
        ) : null}
      </List>
    </Box>
  );
}

function PresetSection({
  title,
  presets,
  selectedId,
  canFavorite,
  onSelectPreset,
  onToggleFavorite,
}: {
  title: string;
  presets: TestrunFormPreset[];
  selectedId: "default" | string;
  canFavorite: boolean;
  onSelectPreset: (preset: TestrunFormPreset) => void;
  onToggleFavorite: (preset: TestrunFormPreset) => void;
}) {
  return (
    <>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", px: 1, pt: 1.25, pb: 0.25 }}>
        {title}
      </Typography>
      {presets.map((preset) => (
        <PresetRow
          key={preset.id}
          preset={preset}
          selected={selectedId === preset.id}
          canFavorite={canFavorite}
          onSelect={() => onSelectPreset(preset)}
          onToggleFavorite={() => onToggleFavorite(preset)}
        />
      ))}
    </>
  );
}

function PresetRow({
  preset,
  selected,
  canFavorite,
  onSelect,
  onToggleFavorite,
}: {
  preset: TestrunFormPreset;
  selected: boolean;
  canFavorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
}) {
  const source = preset.visibility === "public" ? "Public" : "Personal";
  const SourceIcon = preset.visibility === "public" ? Globe : User;
  return (
    <ListItemButton selected={selected} onClick={onSelect} sx={{ borderRadius: 1, pr: 0.5 }}>
      <Tooltip title={source}>
        <Box sx={{ display: "flex", color: "text.secondary", mr: 1 }}>
          <SourceIcon size={14} aria-hidden />
        </Box>
      </Tooltip>
      <ListItemText primary={preset.name} />
      <Stack direction="row">
        <Tooltip title={preset.favorite ? "Remove from favorites" : "Add to favorites"}>
          <span>
            <IconButton
              size="small"
              disabled={!canFavorite}
              aria-label={preset.favorite ? "Remove from favorites" : "Add to favorites"}
              onClick={(event) => {
                event.stopPropagation();
                onToggleFavorite();
              }}
              sx={{ color: preset.favorite ? "warning.main" : "text.secondary" }}
            >
              <Star size={16} fill={preset.favorite ? "currentColor" : "none"} aria-hidden />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    </ListItemButton>
  );
}
