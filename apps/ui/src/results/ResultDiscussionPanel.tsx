import { Box, Button, Collapse, Stack, TextField, Typography } from "@mui/material";
import type { TestResultDetail } from "@qamelot/contracts";
import { useEffect, useState } from "react";

import { nameHoverHighlightSx } from "../nameHover";
import { ProjectAvatar } from "../projects/ProjectAvatar";
import { authorProfileHref } from "../qarantine/qarantineView";
import { ResultSectionHeader } from "./ResultSectionHeader";
import { discussionSectionTitle } from "./resultView";

export function ResultDiscussionPanel({
  comments,
  canAct,
  resetKey,
  onComment,
  onNavigate,
  onOpenChange,
}: {
  comments: TestResultDetail["comments"];
  canAct: boolean;
  resetKey: string;
  onComment: (body: string) => void;
  onNavigate: (href: string) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  useEffect(() => {
    setOpen(false);
    setComment("");
    onOpenChange?.(false);
  }, [resetKey]);
  return (
    <Box sx={{ flexShrink: 0 }}>
      <ResultSectionHeader
        title={discussionSectionTitle(comments.length)}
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
        <Stack spacing={1.5} sx={{ mt: 0.75 }}>
          {comments.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No comments yet
            </Typography>
          ) : (
            comments.map((item) => {
              const href = authorProfileHref(item.authorId);
              const openAuthor = (event: { preventDefault: () => void }) => {
                if (!href) {
                  return;
                }
                event.preventDefault();
                onNavigate(href);
              };
              return (
                <Stack key={item.id} direction="row" spacing={1} alignItems="flex-start">
                  <Box
                    component={href ? "a" : "span"}
                    href={href ?? undefined}
                    onClick={openAuthor}
                    sx={{
                      display: "inline-flex",
                      cursor: href ? "pointer" : "default",
                      textDecoration: "none",
                      borderRadius: "50%",
                    }}
                  >
                    <ProjectAvatar name={item.authorName} avatar="" size={28} />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={0.5} alignItems="center" useFlexGap flexWrap="wrap">
                      <Box
                        component={href ? "a" : "span"}
                        href={href ?? undefined}
                        onClick={openAuthor}
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          px: 0.5,
                          borderRadius: 1,
                          color: "text.secondary",
                          fontSize: 12,
                          lineHeight: 1.66,
                          textDecoration: "none",
                          cursor: href ? "pointer" : "default",
                          ...(href ? nameHoverHighlightSx : {}),
                        }}
                      >
                        {item.authorName}
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        · {formatStamp(item.createdAt)}
                      </Typography>
                    </Stack>
                    <Typography variant="body2">{item.body}</Typography>
                  </Box>
                </Stack>
              );
            })
          )}
          {canAct ? (
            <Stack direction="row" spacing={1} alignItems="flex-end">
              <TextField
                size="small"
                fullWidth
                multiline
                minRows={2}
                label="Comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
              <Button
                onClick={() => {
                  if (comment.trim()) {
                    onComment(comment.trim());
                    setComment("");
                  }
                }}
              >
                Send
              </Button>
            </Stack>
          ) : null}
        </Stack>
      </Collapse>
    </Box>
  );
}

function formatStamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}
