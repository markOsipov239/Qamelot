import {
  Autocomplete,
  Box,
  Checkbox,
  FormControl,
  IconButton,
  InputLabel,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { CircleHelp, Lock } from "lucide-react";
import type { ReactNode } from "react";

import {
  blockedTestsFieldValue,
  formatTestrunMultiSelect,
  parseTestrunMultiSelect,
  type TestrunStartField,
} from "@qamelot/contracts";

import { testrunFieldActionSlot, testrunTextareaSx } from "./testrunUi";

export function TestrunFormFields({
  branch,
  branches,
  fields,
  selectedTestListIndex,
  blockedNames,
  disabled,
  onBranchChange,
  onFieldChange,
}: {
  branch: string;
  branches: string[];
  fields: TestrunStartField[];
  selectedTestListIndex?: number;
  blockedNames: string[];
  disabled?: boolean;
  onBranchChange: (branch: string) => void;
  onFieldChange: (index: number, value: string) => void;
}) {
  const reserveActionSlot = fields.some((field) => field.role === "testList" && !field.readOnly);

  return (
    <Stack spacing={2} sx={{ minWidth: 0, flex: 1 }}>
      <FieldRow label="Branch" reserveActionSlot={reserveActionSlot}>
        <Autocomplete
          freeSolo
          options={branches}
          value={branch}
          disabled={disabled}
          onChange={(_event, next) => onBranchChange(next ?? "")}
          onInputChange={(_event, next) => onBranchChange(next)}
          renderInput={(params) => <TextField {...params} size="small" autoComplete="off" />}
        />
      </FieldRow>
      {fields.map((field, index) => (
        <FieldRow
          key={`${field.name}-${index}`}
          label={field.name}
          description={field.description}
          reserveActionSlot={reserveActionSlot}
          action={
            field.role === "testList" && !field.readOnly ? (
              <Tooltip title="Add blocked tests">
                <span>
                  <IconButton
                    size="small"
                    disabled={disabled || blockedNames.length === 0}
                    aria-label="Add blocked tests"
                    onClick={() => onFieldChange(index, blockedTestsFieldValue(blockedNames))}
                  >
                    <Lock size={16} aria-hidden />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null
          }
        >
          <StartFieldControl
            field={field}
            showSelectedTests={index === selectedTestListIndex}
            disabled={disabled}
            onChange={(value) => onFieldChange(index, value)}
          />
        </FieldRow>
      ))}
    </Stack>
  );
}

function FieldRow({
  label,
  description,
  action,
  reserveActionSlot,
  children,
}: {
  label: string;
  description?: string;
  action?: ReactNode;
  reserveActionSlot?: boolean;
  children: ReactNode;
}) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "flex-start" }}>
      <Stack
        direction="row"
        spacing={0.5}
        alignItems="center"
        sx={{ width: { sm: 180 }, flexShrink: 0, minHeight: 40, justifyContent: { sm: "flex-end" } }}
      >
        <Typography sx={{ textAlign: { sm: "right" }, wordBreak: "break-word" }}>{label}</Typography>
        {description ? (
          <Tooltip title={description}>
            <CircleHelp size={14} aria-label={description} />
          </Tooltip>
        ) : null}
      </Stack>
      <Stack direction="row" spacing={0.5} alignItems="flex-start" sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
        {reserveActionSlot ? (
          <Box
            sx={{
              width: testrunFieldActionSlot,
              flexShrink: 0,
              display: "flex",
              justifyContent: "center",
              pt: 0.25,
            }}
          >
            {action}
          </Box>
        ) : null}
      </Stack>
    </Stack>
  );
}

function StartFieldControl({
  field,
  showSelectedTests,
  disabled,
  onChange,
}: {
  field: TestrunStartField;
  showSelectedTests?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const locked = disabled || field.readOnly;
  if (showSelectedTests) {
    return <TextField size="small" value={field.value} disabled={locked} onChange={(event) => onChange(event.target.value)}
      multiline minRows={Math.min(8, Math.max(2, field.value.split("\n").length))} fullWidth sx={testrunTextareaSx} />;
  }
  if (field.readOnly && (field.type === "select" || field.type === "multiSelect" || field.type === "boolean")) {
    return <TextField size="small" value={field.value} disabled fullWidth />;
  }
  if (field.type === "textArea") {
    return (
      <TextField
        size="small"
        value={field.value}
        disabled={locked}
        onChange={(event) => onChange(event.target.value)}
        multiline
        minRows={2}
        fullWidth
        sx={testrunTextareaSx}
      />
    );
  }
  if (field.type === "select") {
    return (
      <FormControl size="small" fullWidth disabled={locked}>
        <InputLabel>{field.name}</InputLabel>
        <Select label={field.name} value={field.value} onChange={(event) => onChange(event.target.value)}>
          {field.options.map((option) => (
            <MenuItem key={option} value={option}>
              {option}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    );
  }
  if (field.type === "multiSelect") {
    const selected = parseTestrunMultiSelect(field.value, field.options);
    return (
      <FormControl size="small" fullWidth disabled={locked}>
        <InputLabel>{field.name}</InputLabel>
        <Select
          multiple
          label={field.name}
          value={selected}
          renderValue={(value) => formatTestrunMultiSelect(value)}
          onChange={(event) => {
            const next = typeof event.target.value === "string" ? event.target.value.split(",") : event.target.value;
            onChange(formatTestrunMultiSelect(next));
          }}
        >
          {field.options.map((option) => (
            <MenuItem key={option} value={option}>
              <Checkbox checked={selected.includes(option)} />
              <ListItemText primary={option} />
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    );
  }
  if (field.type === "boolean") {
    return (
      <FormControl size="small" fullWidth disabled={locked}>
        <InputLabel>{field.name}</InputLabel>
        <Select label={field.name} value={field.value || "false"} onChange={(event) => onChange(event.target.value)}>
          <MenuItem value="true">true</MenuItem>
          <MenuItem value="false">false</MenuItem>
        </Select>
      </FormControl>
    );
  }
  return (
    <TextField
      size="small"
      value={field.value}
      disabled={locked}
      onChange={(event) => onChange(event.target.value)}
      fullWidth
    />
  );
}
