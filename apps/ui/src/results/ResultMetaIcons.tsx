import { Cpu, Monitor, Timer } from "lucide-react";

export function ResultRunnerIcon({ size = 14 }: { size?: number }) {
  return <Monitor size={size} aria-hidden />;
}

export function ResultThreadIcon({ size = 14 }: { size?: number }) {
  return <Cpu size={size} aria-hidden />;
}

export function ResultDurationIcon({ size = 14 }: { size?: number }) {
  return <Timer size={size} aria-hidden />;
}
