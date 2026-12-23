import { Stack } from "@mui/material";
import { Lock, LockOpen } from "lucide-react";

export function ResultBlockedLabel({ blocked }: { blocked: boolean }) {
  const Icon = blocked ? Lock : LockOpen;
  return (
    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
      <Icon size={14} aria-hidden />
      <span>{blocked ? "Blocked" : "Unblocked"}</span>
    </Stack>
  );
}
