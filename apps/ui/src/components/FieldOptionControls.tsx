import { Box, Button, Chip, IconButton, Pagination, Popover, Stack, TextField, Tooltip, Typography, type ChipProps } from "@mui/material";
import type { TestcaseFieldOption } from "@qamelot/contracts";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type IconComponentMap = Map<string, LucideIcon>;
let iconComponents: IconComponentMap | null = null;
let iconComponentsPromise: Promise<IconComponentMap> | null = null;

function toKebabIconName(name: string) {
  return name
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
}

export function normalizeLucideIconName(name: string): string {
  if (!name) return "";
  return toKebabIconName(name);
}

function loadIconComponents() {
  if (iconComponents) return Promise.resolve(iconComponents);
  if (!iconComponentsPromise) {
    iconComponentsPromise = import("lucide-react").then((module) => {
      const loaded = new Map<string, LucideIcon>();
      for (const [exportName, component] of Object.entries(module)) {
        const iconName = toKebabIconName(exportName);
        const isComponent = typeof component === "function" ||
          (typeof component === "object" && component !== null && "$$typeof" in component);
        if (exportName !== "createLucideIcon" && !exportName.endsWith("Icon") && !exportName.startsWith("Lucide") && isComponent) {
          loaded.set(iconName, component as LucideIcon);
        }
      }
      iconComponents = loaded;
      return loaded;
    });
  }
  return iconComponentsPromise;
}

function IconGlyph({ name, size, className }: { name: string; size: number; className?: string }) {
  const [Component, setComponent] = useState<LucideIcon | null>(() => iconComponents?.get(name) ?? null);

  useEffect(() => {
    let active = true;
    if (!name) {
      setComponent(null);
      return () => { active = false; };
    }
    const cached = iconComponents?.get(name);
    if (cached) {
      setComponent(() => cached);
      return () => { active = false; };
    }
    setComponent(null);
    void loadIconComponents().then((components) => {
      if (active) setComponent(() => components.get(name) ?? null);
    });
    return () => { active = false; };
  }, [name]);

  return Component ? <Component className={className} size={size} strokeWidth={2} /> : null;
}

export function FieldOptionBadge({ option, chipProps }: {
  option: Pick<TestcaseFieldOption, "label" | "icon" | "color">;
  chipProps?: ChipProps;
}) {
  const badgeSx = {
    color: option.color,
    borderColor: option.color,
    "& .MuiChip-icon": { color: "inherit", marginLeft: "3px", marginRight: 0 },
    "& .MuiChip-label": { paddingLeft: "4px" },
  };
  const extraSx = chipProps?.sx;
  const chipSx = Array.isArray(extraSx) ? extraSx : [extraSx ?? {}];
  const iconName = normalizeLucideIconName(option.icon);
  return <Chip {...chipProps} size={chipProps?.size ?? "small"} variant="outlined"
    icon={iconName ? <IconGlyph name={iconName} size={14} /> : undefined}
    label={option.label} sx={[badgeSx, ...chipSx]} />;
}

export function IconPicker({ value, disabled, onChange }: {
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [search, setSearch] = useState("");
  const [availableNames, setAvailableNames] = useState<string[]>(() => iconComponents ? [...iconComponents.keys()] : []);
  const [loadingIcons, setLoadingIcons] = useState(false);
  const [page, setPage] = useState(1);
  const normalizedSearch = search.trim().toLowerCase().replaceAll(" ", "-");
  const filteredNames = useMemo(() => {
    return normalizedSearch
      ? availableNames.filter((name) => name.includes(normalizedSearch))
      : availableNames;
  }, [availableNames, normalizedSearch]);
  const pageSize = 60;
  const pageCount = Math.max(1, Math.ceil(filteredNames.length / pageSize));
  const matches = filteredNames.slice((page - 1) * pageSize, page * pageSize);
  const iconName = normalizeLucideIconName(value);
  const matchCount = filteredNames.length;

  useEffect(() => {
    if (!anchor) return;
    if (iconComponents) {
      setAvailableNames([...iconComponents.keys()].sort());
      return;
    }
    let active = true;
    setLoadingIcons(true);
    void loadIconComponents().then((components) => {
      if (!active) return;
      setAvailableNames([...components.keys()].sort());
      setLoadingIcons(false);
    });
    return () => { active = false; };
  }, [anchor]);

  return <>
    <Stack direction="row" alignItems="center" spacing={0.25}>
      <Tooltip title={value ? `Icon: ${value}` : "No icon selected"}>
        <span>
          <Button size="small" variant="outlined" disabled={disabled} onClick={(event) => {
            setAnchor(event.currentTarget);
            setSearch("");
            setPage(1);
          }} sx={{ minWidth: 42, width: 42, height: 40, px: 0 }} aria-label={value ? `Choose icon, current ${value}` : "Choose icon, none selected"}>
            {iconName ? <IconGlyph name={iconName} size={18} /> : <Typography component="span" variant="body2" aria-hidden>∅</Typography>}
          </Button>
        </span>
      </Tooltip>
    </Stack>
    <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }} transformOrigin={{ vertical: "top", horizontal: "left" }}>
      <Box sx={{ width: { xs: 320, sm: 390 }, maxWidth: "calc(100vw - 32px)", p: 1.25 }}>
        <TextField autoFocus fullWidth size="small" label="Search icons" placeholder="Try circle-check or arrow"
          value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.75, mb: 0.5 }}>
          <Button size="small" variant={!value ? "contained" : "text"} onClick={() => { onChange(""); setAnchor(null); }}>
            ∅ No icon
          </Button>
          <Typography variant="caption" color="text.secondary">
            {loadingIcons ? "Loading icons…" : normalizedSearch ? `${matches.length} shown · ${matchCount} matches` : `${availableNames.length} icons · page ${page} of ${pageCount}`}
          </Typography>
        </Stack>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 0.25, maxHeight: 280, overflow: "auto" }}>
          {matches.map((name) => <Tooltip key={name} title={name}>
            <IconButton size="small" aria-label={name}
              sx={name === iconName ? { color: "primary.main", bgcolor: "action.selected" } : undefined}
              onClick={() => { onChange(name); setAnchor(null); }}>
              <IconGlyph name={name} size={18} />
            </IconButton>
          </Tooltip>)}
        </Box>
        {!loadingIcons && matches.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: "center" }}>
          No icons match this search.
        </Typography>}
        {pageCount > 1 && <Pagination count={pageCount} page={page} size="small" color="primary"
          onChange={(_, nextPage) => setPage(nextPage)} sx={{ display: "flex", justifyContent: "center", mt: 1 }} />}
      </Box>
    </Popover>
  </>;
}
