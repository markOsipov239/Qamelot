import { Box, Button, Stack, Typography } from "@mui/material";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { ChatMarkdown } from "../shell/ChatMarkdown.tsx";

const RichMarkdownEditor = lazy(() => import("./RichMarkdownEditor"));
const MarkdownCodeTokens = lazy(() => import("./MarkdownCodeTokens"));

function renderMarkdownCode(text: string, language: string) {
  if (!language || language === "text") return <code>{text}</code>;
  return <Suspense fallback={<code>{text}</code>}>
    <MarkdownCodeTokens text={text} language={language} />
  </Suspense>;
}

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
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const commitPromiseRef = useRef<Promise<boolean> | null>(null);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const startEditing = async () => {
    if (disabled) return;
    if (!await coordinator.request(id, save)) return;
    setDraft(value);
    setEditing(true);
  };
  const cancel = () => {
    setDraft(value);
    setEditing(false);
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
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    if (next instanceof Element && next.closest(".mdxeditor-popup-container")) return;
    void save();
  }} onKeyDownCapture={(event) => {
    if (event.shiftKey && event.key === "Enter") {
      event.preventDefault();
      void save();
    }
  }}>
    <Suspense fallback={<Typography variant="body2" color="text.secondary">Loading editor…</Typography>}>
      <RichMarkdownEditor label={label} markdown={draft} readOnly={saving || disabled} onChange={setDraft} />
    </Suspense>
    <Stack direction="row" alignItems="center" spacing={1}>
      <Typography variant="caption" color="text.secondary">Shift + Enter to save</Typography>
      <Box sx={{ flex: 1 }} />
      <Button size="small" disabled={saving || disabled} onClick={cancel}>Cancel</Button>
    </Stack>
  </Stack>;

  if (!value) return <Typography variant="body2" color="text.secondary" sx={{ cursor: editable ? "text" : undefined, minHeight: "1.25em" }}
    onClick={editable && !disabled ? startEditing : undefined}>{editable ? `Add ${label.toLowerCase()}` : "—"}</Typography>;
  return <Box sx={{ minWidth: 0, cursor: editable ? "text" : undefined }} onClick={(event) => {
    if (!editable || disabled || (event.target as HTMLElement).closest("a")) return;
    void startEditing();
  }}><ChatMarkdown text={value} renderCode={renderMarkdownCode} /></Box>;
}
