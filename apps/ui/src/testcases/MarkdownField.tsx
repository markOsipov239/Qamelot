import { Box, Button, IconButton, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { Eye, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ChatMarkdown } from "../shell/ChatMarkdown";

export type MarkdownEditorCoordinator = {
  request: (id: string, commit: () => Promise<boolean>) => Promise<boolean>;
  register: (id: string, commit: () => Promise<boolean>) => void;
  finish: (id: string) => void;
};

export function InlineMarkdown({ id, coordinator, value, label, editable, disabled = false, onSave }: {
  id: string;
  coordinator: MarkdownEditorCoordinator;
  value: string;
  label: string;
  editable: boolean;
  disabled?: boolean;
  onSave: (value: string) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const commitPromiseRef = useRef<Promise<boolean> | null>(null);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const startEditing = async () => {
    if (disabled) return;
    if (!await coordinator.request(id, save)) return;
    setDraft(value);
    setPreview(false);
    setEditing(true);
  };
  const cancel = () => {
    setDraft(value);
    setEditing(false);
    setPreview(false);
    coordinator.finish(id);
  };
  const save = (): Promise<boolean> => {
    if (commitPromiseRef.current) return commitPromiseRef.current;
    if (draft === value) { setEditing(false); coordinator.finish(id); return Promise.resolve(true); }
    setSaving(true);
    const commit = Promise.resolve()
      .then(() => onSave(draft))
      .then(() => { setEditing(false); coordinator.finish(id); return true; })
      .catch(() => false)
      .finally(() => {
        setSaving(false);
        if (commitPromiseRef.current === commit) commitPromiseRef.current = null;
      });
    commitPromiseRef.current = commit;
    return commit;
  };

  useEffect(() => {
    if (editing) coordinator.register(id, save);
  }, [coordinator, draft, editing, id, saving, value]);

  if (editing) return <Stack spacing={0.75} sx={{ minWidth: 0 }} onBlur={(event) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    void save();
  }}>
    {preview
      ? <Box sx={{ minHeight: 88, minWidth: 0, border: 1, borderColor: "divider", borderRadius: 1, p: 1 }}>
        {draft ? <ChatMarkdown text={draft} /> : <Typography variant="body2" color="text.secondary">Nothing to preview.</Typography>}
      </Box>
      : <TextField autoFocus fullWidth size="small" multiline minRows={4} maxRows={20} label={label} value={draft} disabled={saving || disabled}
        placeholder="Markdown, links, or fenced code blocks" onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.shiftKey && event.key === "Enter") {
            event.preventDefault();
            void save();
          }
        }} />}
    <Stack direction="row" alignItems="center" spacing={0.25}>
      <Tooltip title="Write Markdown"><IconButton size="small" aria-label="Write Markdown" aria-pressed={!preview} color={!preview ? "primary" : "default"}
        onClick={() => setPreview(false)}><Pencil size={16} /></IconButton></Tooltip>
      <Tooltip title="Preview Markdown"><IconButton size="small" aria-label="Preview Markdown" aria-pressed={preview} color={preview ? "primary" : "default"}
        onClick={() => setPreview(true)}><Eye size={16} /></IconButton></Tooltip>
      <Box sx={{ flex: 1 }} />
      <Button size="small" disabled={saving || disabled} onClick={cancel}>Cancel</Button>
    </Stack>
  </Stack>;

  if (!value) return <Typography variant="body2" color="text.secondary" sx={{ cursor: editable ? "text" : undefined, minHeight: "1.25em" }}
    onClick={editable && !disabled ? startEditing : undefined}>{editable ? `Add ${label.toLowerCase()}` : "—"}</Typography>;
  return <Box sx={{ minWidth: 0, cursor: editable ? "text" : undefined }} onClick={(event) => {
    if (!editable || disabled || (event.target as HTMLElement).closest("a")) return;
    startEditing();
  }}><ChatMarkdown text={value} /></Box>;
}
