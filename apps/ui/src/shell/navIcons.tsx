import { Bot, Cable, ChartColumn, ClipboardList, Database, DoorClosedLocked, FolderKanban, Play, ScrollText, Users } from "lucide-react";

import { shellMetrics } from "./layout";

export function navItemIcon(id: string) {
  const size = shellMetrics.navIcon;
  if (id === "projects") {
    return <FolderKanban size={size} aria-hidden />;
  }
  if (id === "users") {
    return <Users size={size} aria-hidden />;
  }
  if (id === "database") {
    return <Database size={size} aria-hidden />;
  }
  if (id === "logs") {
    return <ScrollText size={size} aria-hidden />;
  }
  if (id === "integrations") {
    return <Cable size={size} aria-hidden />;
  }
  if (id === "qarantine") {
    return <DoorClosedLocked size={size} aria-hidden />;
  }
  if (id === "testcases") {
    return <ClipboardList size={size} aria-hidden />;
  }
  if (id === "stats") {
    return <ChartColumn size={size} aria-hidden />;
  }
  if (id === "testruns") {
    return <Play size={size} aria-hidden />;
  }
  return <Bot size={size} aria-hidden />;
}
