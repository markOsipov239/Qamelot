import { Link, Stack, Typography } from "@mui/material";

import { ProjectAvatar } from "../projects/ProjectAvatar";
import { authorProfileHref } from "./qarantineView";

export function AuthorBadge({
  authorId,
  authorName,
  avatar,
  stopClicks = true,
}: {
  authorId: string;
  authorName: string;
  avatar: string;
  stopClicks?: boolean;
}) {
  if (!authorName) {
    return <Typography color="text.secondary">—</Typography>;
  }
  const href = authorProfileHref(authorId);
  return (
    <Stack
      direction="row"
      spacing={0.75}
      alignItems="center"
      onClick={stopClicks ? (event) => event.stopPropagation() : undefined}
      sx={{ minWidth: 0 }}
    >
      <ProjectAvatar name={authorName} avatar={avatar} size={20} />
      {href ? (
        <Link href={href} target="_blank" rel="noreferrer" underline="hover" sx={{ font: "inherit" }}>
          {authorName}
        </Link>
      ) : (
        <Typography variant="body2">{authorName}</Typography>
      )}
    </Stack>
  );
}
