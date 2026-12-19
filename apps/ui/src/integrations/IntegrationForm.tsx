import { Alert, Box, Button, Link, Stack, TextField, Typography } from "@mui/material";
import {
  defaultTemplates,
  integrationSystem,
  type IntegrationSystem,
  type IntegrationTemplates,
  type IntegrationWrite,
} from "@qamelot/contracts";
import { useEffect, useState } from "react";

import { DeleteButton } from "../confirm/DeleteButton";
import { IntegrationIcon } from "./IntegrationIcon";
import { SystemCombobox } from "./SystemCombobox";
import { integrationSystemOptionLabel, matchIntegrationSystem } from "./systemOptions";

export type IntegrationDraft = {
  name: string;
  system: IntegrationSystem | "";
  values: Record<string, string>;
  templates: IntegrationTemplates;
};

export const emptyIntegration: IntegrationDraft = {
  name: "",
  system: "",
  values: {},
  templates: {},
};

export function draftFromSystem(system: IntegrationSystem, name = ""): IntegrationDraft {
  const def = integrationSystem(system);
  return {
    name,
    system,
    values: {},
    templates: def ? defaultTemplates(def) : {},
  };
}

export function writeFromDraft(draft: IntegrationDraft): IntegrationWrite | null {
  if (!draft.system) {
    return null;
  }
  const def = integrationSystem(draft.system);
  if (!def) {
    return null;
  }
  const config: Record<string, string> = {};
  const secrets: Record<string, string> = {};
  for (const field of def.globalFields) {
    const value = draft.values[field.key] ?? "";
    if (field.kind === "secret") {
      secrets[field.key] = value;
    } else {
      config[field.key] = value;
    }
  }
  return { name: draft.name, system: draft.system, config, secrets, templates: draft.templates };
}

export function IntegrationForm({
  value,
  secretsSet,
  pending,
  error,
  checkMessage,
  checkOk,
  submitLabel,
  onChange,
  onSubmit,
  onCheck,
  onCancel,
  onDelete,
}: {
  value: IntegrationDraft;
  secretsSet?: Record<string, boolean>;
  pending: boolean;
  error: string | null;
  checkMessage: string | null;
  checkOk: boolean | null;
  submitLabel: string;
  onChange: (value: IntegrationDraft) => void;
  onSubmit: () => void;
  onCheck: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const def = value.system ? integrationSystem(value.system) : null;
  const [systemInput, setSystemInput] = useState(def ? integrationSystemOptionLabel(def) : "");
  const matchedSystem = matchIntegrationSystem(systemInput);
  const systemInvalid = systemInput.trim().length > 0 && !matchedSystem;
  const canUseSystem = Boolean(matchedSystem) && matchedSystem === value.system;

  useEffect(() => {
    if (!value.system) {
      return;
    }
    const next = integrationSystem(value.system);
    if (next && matchIntegrationSystem(systemInput) !== value.system) {
      setSystemInput(integrationSystemOptionLabel(next));
    }
  }, [systemInput, value.system]);

  function changeSystemInput(next: string) {
    setSystemInput(next);
    const matched = matchIntegrationSystem(next);
    if (matched) {
      if (matched !== value.system) {
        onChange(draftFromSystem(matched, value.name));
      }
      return;
    }
    if (value.system) {
      onChange({ ...value, system: "" });
    }
  }

  return (
    <Stack spacing={1.5}>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {checkMessage ? <Alert severity={checkOk ? "success" : "error"}>{checkMessage}</Alert> : null}
      <SystemCombobox
        inputValue={systemInput}
        disabled={pending}
        invalid={systemInvalid}
        onInputValue={changeSystemInput}
      />
      {def ? (
        <>
          <Stack direction="row" spacing={1} alignItems="center">
            <IntegrationIcon system={def.id} />
            <Typography>{def.label}</Typography>
            {def.docsUrl ? (
              <Link href={def.docsUrl} target="_blank" rel="noreferrer">
                Documentation
              </Link>
            ) : null}
          </Stack>
          <TextField
            label="Name"
            name="integration-name"
            autoComplete="off"
            value={value.name}
            placeholder="JIRA_1"
            onChange={(event) => onChange({ ...value, name: event.target.value })}
          />
          {def.globalFields.map((field) => (
            <TextField
              key={field.key}
              label={field.label}
              name={`integration-${field.key}`}
              type={field.kind === "secret" ? "password" : "text"}
              autoComplete={field.kind === "secret" ? "new-password" : "off"}
              value={value.values[field.key] ?? ""}
              placeholder={
                field.kind === "secret" && secretsSet?.[field.key]
                  ? "Leave blank to keep the current secret"
                  : field.placeholder
              }
              onChange={(event) =>
                onChange({ ...value, values: { ...value.values, [field.key]: event.target.value } })
              }
              slotProps={{
                htmlInput: {
                  autoComplete: field.kind === "secret" ? "new-password" : "off",
                  "data-lpignore": "true",
                  "data-1p-ignore": "true",
                },
              }}
            />
          ))}
          {Object.entries(def.templates).map(([key, fallback]) => (
            <TextField
              key={key}
              label={`${key} URL template`}
              name={`integration-template-${key}`}
              autoComplete="off"
              value={value.templates[key as keyof IntegrationTemplates] ?? fallback ?? ""}
              placeholder={fallback}
              onChange={(event) =>
                onChange({
                  ...value,
                  templates: { ...value.templates, [key]: event.target.value },
                })
              }
            />
          ))}
          {def.id === "qamelot" ? (
            <Typography color="text.secondary">Qamelot is its own TMS. No connection settings are needed.</Typography>
          ) : null}
        </>
      ) : null}
      <Stack direction="row" spacing={1} alignItems="center">
        {onCancel ? (
          <Button disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        {onCancel ? <Box sx={{ flex: 1 }} /> : null}
        {onDelete ? (
          <DeleteButton
            disabled={pending}
            title="Delete integration"
            message={`Delete ${value.name || "this integration"}? This cannot be undone.`}
            onConfirm={onDelete}
          />
        ) : null}
        <Button variant="outlined" disabled={pending || !canUseSystem} onClick={onCheck}>
          Check connection
        </Button>
        <Button variant="contained" disabled={pending || !canUseSystem || !value.name.trim()} onClick={onSubmit}>
          {submitLabel}
        </Button>
      </Stack>
    </Stack>
  );
}
