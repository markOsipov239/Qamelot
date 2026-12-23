import { IconButton, Stack, Tooltip, Typography } from "@mui/material";
import type { TestResultListMode } from "@qamelot/contracts";
import { FolderTree, List } from "lucide-react";

const modes: { mode: TestResultListMode; label: string; icon: typeof List }[] = [
  { mode: "flat", label: "List", icon: List },
  { mode: "tree", label: "Tree", icon: FolderTree },
];

export function ResultListModeSwitch({
  mode,
  count,
  onMode,
}: {
  mode: TestResultListMode;
  count: string;
  onMode: (mode: TestResultListMode) => void;
}) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      sx={{ px: 1, py: 0.5, borderTop: 1, borderColor: "divider", flexShrink: 0 }}
    >
      {modes.map((item) => {
        const Icon = item.icon;
        return (
          <Tooltip key={item.mode} title={item.label}>
            <IconButton
              size="small"
              aria-label={item.label}
              aria-pressed={mode === item.mode}
              color={mode === item.mode ? "primary" : "default"}
              onClick={() => onMode(item.mode)}
            >
              <Icon size={16} aria-hidden />
            </IconButton>
          </Tooltip>
        );
      })}
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 0, textAlign: "right" }}>
        {count}
      </Typography>
    </Stack>
  );
}
