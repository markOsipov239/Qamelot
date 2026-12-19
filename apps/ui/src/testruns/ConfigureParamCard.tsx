import {
  Box,
  Checkbox,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
} from "@mui/material";
import { GripVertical, Plus, Trash2, X } from "lucide-react";
import type { DragEvent } from "react";

import {
  formatTestrunMultiSelect,
  parseTestrunMultiSelect,
  testrunParamRoles,
  testrunParamTypes,
  type TestrunFormParam,
  type TestrunParamRole,
  type TestrunParamType,
} from "@qamelot/contracts";

import { testrunParamRoleLabels, testrunParamTypeLabels } from "./formState";
import { testrunCardSurface, testrunTextareaSx } from "./testrunUi";

export function ConfigureParamCard({
  param,
  index,
  dragging,
  dropTarget,
  onChange,
  onRemove,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: {
  param: TestrunFormParam;
  index: number;
  dragging: boolean;
  dropTarget: boolean;
  onChange: (patch: Partial<TestrunFormParam>) => void;
  onRemove: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: (event: DragEvent) => void;
  onDrop: () => void;
}) {
  const title = param.name.trim() || `Param ${index + 1}`;
  return (
    <Box
      onDragOver={onDragOver}
      onDrop={onDrop}
      sx={{
        border: 1,
        borderColor: dropTarget || dragging ? "primary.main" : "divider",
        borderRadius: 1.5,
        p: 1.5,
        bgcolor: testrunCardSurface,
        opacity: dragging ? 0.55 : 1,
      }}
    >
      <Stack direction="row" spacing={1} alignItems="flex-start">
        <Tooltip title="Drag to reorder">
          <IconButton
            size="small"
            draggable
            aria-label={`Reorder ${title}`}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(index));
              onDragStart();
            }}
            onDragEnd={onDragEnd}
            sx={{ cursor: "grab", mt: 0.5, color: "text.secondary" }}
          >
            <GripVertical size={18} aria-hidden />
          </IconButton>
        </Tooltip>
        <Stack spacing={1.25} sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
            <TextField
              size="small"
              label="Name"
              value={param.name}
              onChange={(event) => onChange({ name: event.target.value })}
              sx={{ flex: 1.4 }}
            />
            <FormControl size="small" sx={{ minWidth: 140, flex: 1 }}>
              <InputLabel>Type</InputLabel>
              <Select
                label="Type"
                value={param.type}
                onChange={(event) => onChange({ type: event.target.value as TestrunParamType })}
              >
                {testrunParamTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {testrunParamTypeLabels[type]}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 150, flex: 1 }}>
              <InputLabel>Role</InputLabel>
              <Select
                label="Role"
                value={param.role}
                onChange={(event) => onChange({ role: event.target.value as TestrunParamRole })}
              >
                {testrunParamRoles.map((role) => (
                  <MenuItem key={role} value={role}>
                    {testrunParamRoleLabels[role]}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Tooltip title="Remove param">
              <IconButton aria-label="Remove param" onClick={onRemove} sx={{ alignSelf: "center" }}>
                <Trash2 size={16} aria-hidden />
              </IconButton>
            </Tooltip>
          </Stack>
          <DefaultValueEditor param={param} onChange={onChange} />
          <TextField
            size="small"
            label="Description"
            value={param.description}
            onChange={(event) => onChange({ description: event.target.value })}
            multiline
            minRows={1}
            fullWidth
            sx={testrunTextareaSx}
          />
          <Stack direction="row" spacing={2} alignItems="center">
            <Tooltip title="Keep the default value on the start form">
              <FormControlLabel
                control={<Switch checked={param.readOnly} onChange={(event) => onChange({ readOnly: event.target.checked })} />}
                label="Readonly"
              />
            </Tooltip>
            <Tooltip title="Hide the field and leave it out of the start payload">
              <FormControlLabel
                control={<Switch checked={param.muted} onChange={(event) => onChange({ muted: event.target.checked })} />}
                label="Muted"
              />
            </Tooltip>
          </Stack>
        </Stack>
      </Stack>
    </Box>
  );
}

function DefaultValueEditor({
  param,
  onChange,
}: {
  param: TestrunFormParam;
  onChange: (patch: Partial<TestrunFormParam>) => void;
}) {
  if (param.type === "textArea") {
    return (
      <TextField
        size="small"
        label="Default value"
        value={param.defaultValue}
        onChange={(event) => onChange({ defaultValue: event.target.value })}
        multiline
        minRows={2}
        fullWidth
        sx={testrunTextareaSx}
      />
    );
  }
  if (param.type === "boolean") {
    return (
      <FormControl size="small" sx={{ maxWidth: 220 }}>
        <InputLabel>Default value</InputLabel>
        <Select
          label="Default value"
          value={param.defaultValue === "true" ? "true" : "false"}
          onChange={(event) => onChange({ defaultValue: event.target.value })}
        >
          <MenuItem value="true">true</MenuItem>
          <MenuItem value="false">false</MenuItem>
        </Select>
      </FormControl>
    );
  }
  if (param.type === "select" || param.type === "multiSelect") {
    return (
      <Stack spacing={1}>
        {param.type === "select" ? (
          <FormControl size="small" sx={{ maxWidth: 320 }}>
            <InputLabel>Default value</InputLabel>
            <Select
              label="Default value"
              value={param.options.includes(param.defaultValue) ? param.defaultValue : ""}
              onChange={(event) => onChange({ defaultValue: event.target.value })}
            >
              {param.options.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        ) : (
          <FormControl size="small" sx={{ maxWidth: 320 }}>
            <InputLabel>Default value</InputLabel>
            <Select
              multiple
              label="Default value"
              value={parseTestrunMultiSelect(param.defaultValue, param.options)}
              renderValue={(value) => formatTestrunMultiSelect(value)}
              onChange={(event) => {
                const next = typeof event.target.value === "string" ? event.target.value.split(",") : event.target.value;
                onChange({ defaultValue: formatTestrunMultiSelect(next) });
              }}
            >
              {param.options.map((option) => (
                <MenuItem key={option} value={option}>
                  <Checkbox checked={parseTestrunMultiSelect(param.defaultValue, param.options).includes(option)} />
                  <ListItemText primary={option} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        <Stack spacing={1}>
          {param.options.map((option, optionIndex) => (
            <Stack key={`option-${optionIndex}`} direction="row" spacing={1} alignItems="center">
              <TextField
                size="small"
                label={`Option ${optionIndex + 1}`}
                value={option}
                onChange={(event) => {
                  const options = param.options.slice();
                  options[optionIndex] = event.target.value;
                  onChange({ options });
                }}
                sx={{ maxWidth: 280 }}
              />
              <IconButton
                size="small"
                aria-label={`Remove option ${optionIndex + 1}`}
                onClick={() => onChange({ options: param.options.filter((_, current) => current !== optionIndex) })}
              >
                <X size={16} aria-hidden />
              </IconButton>
            </Stack>
          ))}
          <Box>
            <IconButton
              size="small"
              aria-label="Add option"
              onClick={() => onChange({ options: [...param.options, `Option ${param.options.length + 1}`] })}
            >
              <Plus size={16} aria-hidden />
            </IconButton>
          </Box>
        </Stack>
      </Stack>
    );
  }
  return (
    <TextField
      size="small"
      label="Default value"
      value={param.defaultValue}
      onChange={(event) => onChange({ defaultValue: event.target.value })}
      fullWidth
    />
  );
}
