import { Avatar } from "@mui/material";

export function ProjectAvatar({ name, avatar }: { name: string; avatar: string }) {
  return <Avatar src={avatar || undefined}>{name.slice(0, 1)}</Avatar>;
}
