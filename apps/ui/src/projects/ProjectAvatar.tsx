import { Avatar } from "@mui/material";

export function ProjectAvatar({
  name,
  avatar,
  size,
}: {
  name: string;
  avatar: string;
  size?: number;
}) {
  return (
    <Avatar src={avatar || undefined} sx={size ? { width: size, height: size, fontSize: size * 0.45 } : undefined}>
      {name.slice(0, 1)}
    </Avatar>
  );
}
