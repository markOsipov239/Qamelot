import { Bot, Cable, ChartColumn, ClipboardList, Database, DoorClosedLocked, FolderKanban, Play, ScrollText, Users } from "lucide-react";

import { shellMetrics } from "./layout";

export function navItemIcon(id: string) {
  const size = shellMetrics.navIcon;
  if (id === "ai") {
    return <CpuAiIcon size={size} />;
  }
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

function CpuAiIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 20v2" />
      <path d="M12 2v2" />
      <path d="M16 9v6" />
      <path d="M17 20v2" />
      <path d="M17 2v2" />
      <path d="M2 12h2" />
      <path d="M2 17h2" />
      <path d="M2 7h2" />
      <path d="M20 12h2" />
      <path d="M20 17h2" />
      <path d="M20 7h2" />
      <path d="M7 20v2" />
      <path d="M7 2v2" />
      <path d="M8 13h4" />
      <path d="M8 15v-4a2 2 0 0 1 4 0v4" />
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  );
}
