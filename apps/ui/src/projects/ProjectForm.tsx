import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { ruleTextLimit, type ProjectWrite } from "@qamelot/contracts";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { rulesTextareaSx } from "../rules/rulesTextarea";
import { AvatarCropDialog } from "./AvatarCropDialog";
import { ProjectAvatar } from "./ProjectAvatar";

export const emptyProject: ProjectWrite = { name: "", description: "", avatar: "", rules: "" };

export function ProjectForm({
  value,
  pending,
  error,
  submitLabel,
  projectId,
  onChange,
  onSubmit,
  onDelete,
}: {
  value: ProjectWrite;
  pending: boolean;
  error: string | null;
  submitLabel: string;
  projectId?: number;
  onChange: (value: ProjectWrite) => void;
  onSubmit: () => void;
  onDelete?: () => void;
}) {
  const fileInput = useRef<HTMLInputElement | null>(null);
  const cropSrcRef = useRef<string | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (cropSrcRef.current) {
        URL.revokeObjectURL(cropSrcRef.current);
        cropSrcRef.current = null;
      }
    };
  }, []);

  function closeCrop() {
    if (cropSrcRef.current) {
      URL.revokeObjectURL(cropSrcRef.current);
      cropSrcRef.current = null;
    }
    setCropSrc(null);
    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap alignItems="center" sx={{ py: 0.5, width: "100%" }}>
        <ProjectAvatar name={value.name} avatar={value.avatar} />
        <Button component="label" variant="outlined">
          Change
          <input
            ref={fileInput}
            hidden
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) {
                return;
              }
              if (cropSrcRef.current) {
                URL.revokeObjectURL(cropSrcRef.current);
              }
              const next = URL.createObjectURL(file);
              cropSrcRef.current = next;
              setCropSrc(next);
            }}
          />
        </Button>
        {value.avatar ? (
          <Button
            variant="contained"
            disabled={pending}
            aria-label="Remove avatar"
            onClick={() => onChange({ ...value, avatar: "" })}
            sx={{
              minWidth: 40,
              px: 1,
              color: "#fff",
              bgcolor: "#bc4545",
              "&:hover": { bgcolor: "#a33a3a" },
            }}
          >
            <Trash2 size={18} fill="#fff" color="#fff" aria-hidden />
          </Button>
        ) : null}
        {projectId != null ? (
          <Typography sx={{ ml: "auto", whiteSpace: "nowrap", flexShrink: 0 }}>
            Project ID: {projectId}
          </Typography>
        ) : null}
      </Stack>
      <TextField
        label="Name"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
      />
      <TextField
        label="Description"
        value={value.description}
        multiline
        minRows={3}
        onChange={(event) => onChange({ ...value, description: event.target.value })}
        slotProps={{ input: { inputComponent: "textarea" } }}
        sx={rulesTextareaSx}
      />
      <AvatarCropDialog
        src={cropSrc}
        onCancel={closeCrop}
        onApply={(avatar) => {
          onChange({ ...value, avatar });
          closeCrop();
        }}
      />
      <TextField
        label="Project rules"
        helperText="These rules apply when the chat is opened from this project. Up to 2000 characters."
        value={value.rules}
        multiline
        rows={4}
        onChange={(event) => onChange({ ...value, rules: event.target.value })}
        slotProps={{
          htmlInput: { maxLength: ruleTextLimit },
          input: { inputComponent: "textarea" },
        }}
        sx={rulesTextareaSx}
      />
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Stack direction="row" spacing={1}>
        <Button
          variant="contained"
          disabled={pending || value.name.trim().length === 0}
          onClick={onSubmit}
        >
          {submitLabel}
        </Button>
        {onDelete ? (
          <Button color="error" disabled={pending} onClick={onDelete}>
            Delete
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}
