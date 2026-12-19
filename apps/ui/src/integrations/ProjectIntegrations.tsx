import { Alert, Autocomplete, Box, Button, Collapse, IconButton, Stack, TextField, Typography } from "@mui/material";
import { integrationSystem, type IntegrationRecord, type ProjectIntegrationRecord } from "@qamelot/contracts";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { checkProjectIntegration, deleteProjectIntegration } from "../api";
import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { DataError } from "../DataError";
import { integrationsAvailableToAdd } from "../projects/projectIntegrationDrafts";
import { IntegrationIcon } from "./IntegrationIcon";

export function ProjectIntegrations({
  projectId,
  catalog,
  bound,
  addedIds,
  drafts,
  catalogError,
  boundError,
  pending,
  onDrafts,
  onAdd,
  onRemoved,
}: {
  projectId: number;
  catalog: IntegrationRecord[];
  bound: ProjectIntegrationRecord[];
  addedIds: string[];
  drafts: Record<string, Record<string, string>>;
  catalogError: string | null;
  boundError: string | null;
  pending: boolean;
  onDrafts: (drafts: Record<string, Record<string, string>>) => void;
  onAdd: (integrationId: string) => void;
  onRemoved: (integrationId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<IntegrationRecord | null>(null);
  const available = integrationsAvailableToAdd(catalog, addedIds);
  const added = addedIds
    .map((id) => catalog.find((item) => item.id === id))
    .filter((item): item is IntegrationRecord => item != null);

  return (
    <Stack spacing={1.5} sx={{ mt: 2 }}>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <IconButton
          size="small"
          aria-label={open ? "Hide integrations" : "Show integrations"}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
        </IconButton>
        <Typography variant="h6" sx={{ cursor: "pointer" }} onClick={() => setOpen((current) => !current)}>
          Integrations
        </Typography>
      </Stack>
      <Collapse in={open}>
        <Stack spacing={1.5}>
          {catalogError ? <DataError message={catalogError} /> : null}
          {boundError ? <DataError message={boundError} /> : null}
          {catalog.length === 0 ? (
            <Typography color="text.secondary">No global integrations are configured yet.</Typography>
          ) : null}
          {catalog.length > 0 && added.length === 0 ? (
            <Typography color="text.secondary">No integrations on this project yet.</Typography>
          ) : null}
          {added.map((item) => (
            <ProjectIntegrationCard
              key={item.id}
              projectId={projectId}
              integration={item}
              config={drafts[item.id] ?? {}}
              bound={bound.some((entry) => entry.integrationId === item.id)}
              pending={pending}
              onChange={(config) => onDrafts({ ...drafts, [item.id]: config })}
              onRemoved={() => onRemoved(item.id)}
            />
          ))}
          {available.length > 0 ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <Autocomplete
                sx={{ flex: 1 }}
                options={available}
                value={picked}
                disabled={pending}
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                filterOptions={(options, state) => {
                  const needle = state.inputValue.trim().toLowerCase();
                  if (!needle) {
                    return options;
                  }
                  return options.filter(
                    (item) =>
                      item.name.toLowerCase().includes(needle) || item.system.toLowerCase().includes(needle),
                  );
                }}
                onChange={(_event, next) => setPicked(next)}
                renderInput={(params) => <TextField {...params} label="Integration" autoComplete="off" />}
                renderOption={(props, option) => (
                  <li {...props} key={option.id}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <IntegrationIcon system={option.system} size={22} />
                      {option.name}
                    </Stack>
                  </li>
                )}
              />
              <Button
                size="small"
                variant="contained"
                startIcon={<Plus size={16} aria-hidden />}
                disabled={pending || picked == null}
                onClick={() => {
                  if (!picked) {
                    return;
                  }
                  onAdd(picked.id);
                  setPicked(null);
                }}
              >
                Add
              </Button>
            </Stack>
          ) : null}
        </Stack>
      </Collapse>
    </Stack>
  );
}

function ProjectIntegrationCard({
  projectId,
  integration,
  config,
  bound,
  pending,
  onChange,
  onRemoved,
}: {
  projectId: number;
  integration: IntegrationRecord;
  config: Record<string, string>;
  bound: boolean;
  pending: boolean;
  onChange: (config: Record<string, string>) => void;
  onRemoved: () => void;
}) {
  const system = integrationSystem(integration.system);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [checkOk, setCheckOk] = useState<boolean | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteProjectIntegration(projectId, integration.id),
    onSuccess: onRemoved,
  });
  const check = useMutation({
    mutationFn: () => checkProjectIntegration(projectId, integration.id, config),
    onSuccess: (result) => {
      setCheckOk(result.ok);
      setCheckMessage(result.ok ? "Connection succeeded" : result.reason);
    },
    onError: (error) => {
      setCheckOk(false);
      setCheckMessage(error instanceof Error ? error.message : "Connection failed");
    },
  });

  if (!system) {
    return null;
  }

  return (
    <Stack spacing={1} sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 1 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <IntegrationIcon system={integration.system} />
        <Typography sx={{ flex: 1 }}>{integration.name}</Typography>
        <Typography color="text.secondary">{system.label}</Typography>
      </Stack>
      {remove.error instanceof Error ? <Alert severity="error">{remove.error.message}</Alert> : null}
      {checkMessage ? <Alert severity={checkOk ? "success" : "error"}>{checkMessage}</Alert> : null}
      {system.projectFields.map((field) => (
        <TextField
          key={field.key}
          label={field.label}
          value={config[field.key] ?? ""}
          placeholder={field.placeholder}
          disabled={pending}
          onChange={(event) => onChange({ ...config, [field.key]: event.target.value })}
        />
      ))}
      {system.projectFields.length === 0 ? (
        <Typography color="text.secondary">This integration needs no project fields.</Typography>
      ) : null}
      <Stack direction="row" spacing={1} alignItems="center">
        <Button
          size="small"
          variant="outlined"
          disabled={pending || check.isPending}
          onClick={() => check.mutate()}
        >
          Check connection
        </Button>
        <Box sx={{ flex: 1 }} />
        <IconButton
          size="small"
          color="error"
          aria-label={`Remove ${integration.name}`}
          disabled={pending || remove.isPending}
          onClick={() => setConfirmRemove(true)}
        >
          <Trash2 size={18} aria-hidden />
        </IconButton>
      </Stack>
      <ConfirmDeleteDialog
        open={confirmRemove}
        title="Remove integration"
        message={`Remove ${integration.name} from this project?`}
        confirmLabel="Remove"
        pending={pending || remove.isPending}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          if (bound) {
            remove.mutate();
            return;
          }
          onRemoved();
        }}
      />
    </Stack>
  );
}
