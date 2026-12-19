import {
  Alert,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import type { TestrunFormPreset, TestrunFormPresetVisibility } from "@qamelot/contracts";

export type ConfigureSaveTarget = "default" | "preset" | "new";

export function ConfigureSaveBar({
  saved,
  canAdmin,
  saveTarget,
  selectedPreset,
  presetName,
  visibility,
  onSaveTarget,
  onPresetName,
  onVisibility,
}: {
  saved: boolean;
  canAdmin: boolean;
  saveTarget: ConfigureSaveTarget;
  selectedPreset: TestrunFormPreset | undefined;
  presetName: string;
  visibility: TestrunFormPresetVisibility;
  onSaveTarget: (target: ConfigureSaveTarget) => void;
  onPresetName: (name: string) => void;
  onVisibility: (visibility: TestrunFormPresetVisibility) => void;
}) {
  return (
    <Stack spacing={1} sx={{ borderTop: 1, borderColor: "divider", px: 3, py: 1 }}>
      {!saved ? (
        <Alert severity="info">The first form for this project is saved as the default.</Alert>
      ) : (
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ md: "center" }}
          useFlexGap
          flexWrap="wrap"
        >
          <Typography variant="subtitle2" sx={{ mr: 0.5 }}>
            Save
          </Typography>
          <RadioGroup row value={saveTarget} onChange={(event) => onSaveTarget(event.target.value as ConfigureSaveTarget)}>
            {canAdmin ? <FormControlLabel value="default" control={<Radio />} label="Default form" /> : null}
            {selectedPreset ? (
              <FormControlLabel value="preset" control={<Radio />} label={`Preset “${selectedPreset.name}”`} />
            ) : null}
            <FormControlLabel value="new" control={<Radio />} label="New named preset" />
          </RadioGroup>
          {saveTarget !== "default" ? (
            <>
              <TextField
                size="small"
                label="Preset name"
                value={presetName}
                onChange={(event) => onPresetName(event.target.value)}
                sx={{ minWidth: 200, ml: { md: "auto" } }}
              />
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel>Visibility</InputLabel>
                <Select
                  label="Visibility"
                  value={visibility}
                  onChange={(event) => onVisibility(event.target.value as TestrunFormPresetVisibility)}
                >
                  <MenuItem value="personal">Personal</MenuItem>
                  <MenuItem value="public" disabled={!canAdmin}>
                    Public
                  </MenuItem>
                </Select>
              </FormControl>
            </>
          ) : null}
        </Stack>
      )}
    </Stack>
  );
}
