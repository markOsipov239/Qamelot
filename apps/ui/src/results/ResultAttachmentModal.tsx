import { Box, Dialog, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import type { TestResultAttachment } from "@qamelot/contracts";
import { Download, ExternalLink, X } from "lucide-react";
import { useEffect, useState } from "react";

import { fetchAttachmentText } from "../api";
import {
  attachmentHref,
  attachmentPreviewKind,
  formatAttachmentText,
} from "./attachmentPreview";

export function ResultAttachmentModal({
  projectId,
  file,
  onClose,
}: {
  projectId: number;
  file: TestResultAttachment | null;
  onClose: () => void;
}) {
  const href = file ? attachmentHref(projectId, file.id) : "";
  const kind = file ? attachmentPreviewKind(file) : "file";
  const [text, setText] = useState("");

  useEffect(() => {
    if (!file || kind !== "text") {
      setText("");
      return;
    }
    let cancelled = false;
    setText("Loading…");
    fetchAttachmentText(projectId, file.id)
      .then((value) => {
        if (!cancelled) {
          setText(formatAttachmentText(file.fileName, value) || "Empty file");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setText("Could not load the attachment");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [file, kind, projectId]);

  return (
    <Dialog open={file != null} onClose={onClose} maxWidth="lg" fullWidth>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1, borderBottom: 1, borderColor: "divider" }}>
        <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
          {file?.fileName ?? ""}
        </Typography>
        <Tooltip title="Open in new tab">
          <IconButton
            aria-label="Open in new tab"
            size="small"
            onClick={() => {
              if (href) {
                window.open(href, "_blank", "noopener,noreferrer");
              }
            }}
          >
            <ExternalLink size={16} aria-hidden />
          </IconButton>
        </Tooltip>
        <Tooltip title="Download">
          <IconButton
            aria-label="Download"
            size="small"
            component="a"
            href={href || undefined}
            download={file?.fileName}
          >
            <Download size={16} aria-hidden />
          </IconButton>
        </Tooltip>
        <Tooltip title="Close">
          <IconButton aria-label="Close" size="small" onClick={onClose}>
            <X size={16} aria-hidden />
          </IconButton>
        </Tooltip>
      </Stack>
      <Box sx={{ p: 2, minHeight: 240, maxHeight: "80vh", overflow: "auto", bgcolor: "background.default" }}>
        {kind === "image" && href ? (
          <Box component="img" src={href} alt={file?.fileName ?? ""} sx={{ maxWidth: "100%", display: "block", mx: "auto" }} />
        ) : (
          <Box
            component="pre"
            sx={{
              m: 0,
              fontSize: 12,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {text}
          </Box>
        )}
      </Box>
    </Dialog>
  );
}
