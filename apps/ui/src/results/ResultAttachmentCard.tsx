import { Box, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import type { TestResultAttachment } from "@qamelot/contracts";
import { Download, File } from "lucide-react";
import { useEffect, useState } from "react";

import { fetchAttachmentText } from "../api";
import {
  attachmentCanPreview,
  attachmentHref,
  attachmentPreviewKind,
  attachmentPreviewSnippet,
  formatAttachmentText,
} from "./attachmentPreview";

export const attachmentCardWidth = 132;
export const attachmentPreviewHeight = 88;

export function ResultAttachmentCard({
  projectId,
  file,
  loadPreview,
  onPreview,
}: {
  projectId: number;
  file: TestResultAttachment;
  loadPreview: boolean;
  onPreview: (file: TestResultAttachment) => void;
}) {
  const href = attachmentHref(projectId, file.id);
  const kind = attachmentPreviewKind(file);
  const canPreview = attachmentCanPreview(kind);
  const [snippet, setSnippet] = useState("");

  useEffect(() => {
    if (!loadPreview || kind !== "text") {
      setSnippet("");
      return;
    }
    let cancelled = false;
    fetchAttachmentText(projectId, file.id)
      .then((value) => {
        if (!cancelled) {
          setSnippet(attachmentPreviewSnippet(formatAttachmentText(file.fileName, value)));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSnippet("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [file.fileName, file.id, kind, loadPreview, projectId]);

  return (
    <Box sx={{ width: attachmentCardWidth, flexShrink: 0 }}>
      <Box
        sx={{
          position: "relative",
          height: attachmentPreviewHeight,
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          overflow: "hidden",
          bgcolor: "background.default",
          cursor: canPreview ? "pointer" : "default",
          transition: "border-color 0.12s linear, box-shadow 0.12s linear",
          "&:hover": {
            borderColor: "primary.main",
            boxShadow: "0 0 0 1px rgba(138, 180, 248, 0.55)",
          },
          "&:hover::after": {
            content: '""',
            position: "absolute",
            inset: 0,
            bgcolor: "rgba(138, 180, 248, 0.16)",
            pointerEvents: "none",
          },
        }}
        onClick={() => {
          if (canPreview) {
            onPreview(file);
          }
        }}
      >
        {kind === "image" ? (
          <Box
            component="img"
            src={href}
            alt={file.fileName}
            sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : kind === "text" ? (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              p: 0.75,
              height: "100%",
              overflow: "hidden",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {snippet || file.fileName}
          </Typography>
        ) : (
          <Stack alignItems="center" justifyContent="center" sx={{ height: "100%", color: "text.secondary" }}>
            <File size={22} aria-hidden />
          </Stack>
        )}
        <Stack
          direction="row"
          spacing={0.25}
          sx={{
            position: "absolute",
            right: 4,
            bottom: 4,
            bgcolor: "rgba(18, 20, 23, 0.78)",
            borderRadius: 1,
            zIndex: 1,
          }}
        >
          <Tooltip title="Download">
            <IconButton
              aria-label={`Download ${file.fileName}`}
              size="small"
              component="a"
              href={href}
              download={file.fileName}
              onClick={(event) => event.stopPropagation()}
            >
              <Download size={14} aria-hidden />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
      <Typography variant="caption" noWrap title={file.fileName} sx={{ display: "block", mt: 0.5 }}>
        {file.fileName}
      </Typography>
    </Box>
  );
}
