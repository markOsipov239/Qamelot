import type { BlockedTestHistoryItem } from "@qamelot/contracts";
import { Lock, LockOpen, Pencil } from "lucide-react";

export function HistoryEventIcon({ event }: { event: BlockedTestHistoryItem["event"] }) {
  if (event === "block") {
    return <Lock size={16} aria-label="Blocked" />;
  }
  if (event === "unblock") {
    return <LockOpen size={16} aria-label="Unblocked" />;
  }
  return <Pencil size={16} aria-label="Edited" />;
}
