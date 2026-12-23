import { Box, Collapse, Stack, Typography } from "@mui/material";
import type { TestResultAttachment } from "@qamelot/contracts";
import { useEffect, useState } from "react";

import { ResultAttachmentCard } from "./ResultAttachmentCard";
import { ResultAttachmentModal } from "./ResultAttachmentModal";
import { ResultSectionHeader } from "./ResultSectionHeader";
import { attachmentsSectionTitle } from "./resultView";

export function ResultAttachmentsPanel({
  projectId,
  files,
  resetKey,
  onOpenChange,
}: {
  projectId: number;
  files: TestResultAttachment[];
  resetKey: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<TestResultAttachment | null>(null);
  useEffect(() => {
    setOpen(false);
    setPreview(null);
    onOpenChange?.(false);
  }, [resetKey]);
  return (
    <Box sx={{ flexShrink: 0 }}>
      <ResultSectionHeader
        title={attachmentsSectionTitle(files.length)}
        open={open}
        onToggle={() => {
          const next = !open;
          if (next) {
            onOpenChange?.(true);
          }
          setOpen(next);
        }}
      />
      <Collapse in={open} onExited={() => onOpenChange?.(false)}>
        {files.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            No attachments
          </Typography>
        ) : (
          <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1.25} sx={{ mt: 0.75 }}>
            {files.map((file) => (
              <ResultAttachmentCard
                key={file.id}
                projectId={projectId}
                file={file}
                loadPreview={open}
                onPreview={setPreview}
              />
            ))}
          </Stack>
        )}
      </Collapse>
      <ResultAttachmentModal projectId={projectId} file={preview} onClose={() => setPreview(null)} />
    </Box>
  );
}
