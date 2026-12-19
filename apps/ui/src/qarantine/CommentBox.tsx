import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";

import { AuthorBadge } from "./AuthorBadge";

export const commentBoxSx = {
  border: "1px solid",
  borderColor: "divider",
  borderRadius: 1,
  bgcolor: (theme: { palette: { mode: string } }) =>
    theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.03)",
  px: 1.5,
  py: 1,
  width: "fit-content",
  maxWidth: "100%",
} as const;

export function CommentBox({
  comment,
  authorId,
  authorName,
  avatar,
  children,
}: {
  comment: string;
  authorId: string;
  authorName: string;
  avatar: string;
  children?: ReactNode;
}) {
  return (
    <Box sx={commentBoxSx}>
      {children ?? <Typography sx={{ whiteSpace: "pre-wrap" }}>{comment || "No comment"}</Typography>}
      {comment && authorName ? (
        <Box sx={{ mt: 1 }}>
          <AuthorBadge authorId={authorId} authorName={authorName} avatar={avatar} />
        </Box>
      ) : null}
    </Box>
  );
}
