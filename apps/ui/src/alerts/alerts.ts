export const alertTimeoutMs = 10_000;

export const alertSeverities = ["success", "error", "warning", "info"] as const;

export type AlertSeverity = (typeof alertSeverities)[number];

export type AppAlert = {
  id: string;
  title: string;
  severity: AlertSeverity;
};

export function addAlert(alerts: AppAlert[], alert: AppAlert): AppAlert[] {
  return [...alerts, alert];
}

export function removeAlert(alerts: AppAlert[], id: string): AppAlert[] {
  return alerts.filter((alert) => alert.id !== id);
}
