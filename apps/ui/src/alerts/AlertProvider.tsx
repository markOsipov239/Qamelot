import { Alert, Box, Button, IconButton, Stack } from "@mui/material";
import { CircleAlert, CircleCheck, CircleX, Info, Trash2, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { themeColors } from "../theme/theme";
import {
  addAlert,
  alertTimeoutMs,
  removeAlert,
  type AlertSeverity,
  type AppAlert,
} from "./alerts";

type AlertApi = {
  showAlert: (title: string, severity?: AlertSeverity) => void;
};

const AlertContext = createContext<AlertApi | null>(null);

const alertIconColor: Record<AlertSeverity, string> = {
  success: "#3fb950",
  error: "#ff5c57",
  warning: "#d29922",
  info: themeColors().primary,
};

export function AlertProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState<AppAlert[]>([]);
  const nextId = useRef(1);

  const showAlert = useCallback((title: string, severity: AlertSeverity = "info") => {
    const id = String(nextId.current);
    nextId.current += 1;
    setAlerts((current) => addAlert(current, { id, title, severity }));
  }, []);

  const dismissAlert = useCallback((id: string) => {
    setAlerts((current) => removeAlert(current, id));
  }, []);

  const dismissAll = useCallback(() => {
    setAlerts([]);
  }, []);

  const api = useMemo(() => ({ showAlert }), [showAlert]);

  return (
    <AlertContext.Provider value={api}>
      {children}
      <AlertsView alerts={alerts} onDismiss={dismissAlert} onDismissAll={dismissAll} />
    </AlertContext.Provider>
  );
}

export function useAlerts(): AlertApi {
  const api = useContext(AlertContext);
  if (!api) {
    throw new Error("Alerts are available inside AlertProvider");
  }
  return api;
}

function AlertsView({
  alerts,
  onDismiss,
  onDismissAll,
}: {
  alerts: AppAlert[];
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
}) {
  if (alerts.length === 0) {
    return null;
  }

  return (
    <Stack
      spacing={1}
      sx={{
        position: "fixed",
        right: 30,
        bottom: 20,
        zIndex: 1400,
        width: 350,
        pointerEvents: "none",
        "& > *": { pointerEvents: "auto" },
      }}
    >
      <Stack direction="row" justifyContent="flex-end">
        <Button
          size="small"
          variant="contained"
          endIcon={<Trash2 size={14} aria-hidden />}
          onClick={onDismissAll}
          sx={{
            bgcolor: alertIconColor.error,
            color: "#0d1117",
            "&:hover": { bgcolor: "#ff7570" },
          }}
        >
          Close all
        </Button>
      </Stack>
      {alerts.map((alert) => (
        <AlertToast key={alert.id} alert={alert} onDismiss={onDismiss} />
      ))}
    </Stack>
  );
}

function AlertToast({ alert, onDismiss }: { alert: AppAlert; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(alert.id), alertTimeoutMs);
    return () => window.clearTimeout(timer);
  }, [alert.id, onDismiss]);

  return (
    <Alert
      severity={alert.severity}
      icon={<AlertGlyph severity={alert.severity} />}
      action={
        <IconButton size="small" aria-label="Close" onClick={() => onDismiss(alert.id)}>
          <X size={16} aria-hidden />
        </IconButton>
      }
      sx={{
        alignItems: "center",
        bgcolor: "background.paper",
        color: "text.primary",
        border: 1,
        borderColor: "divider",
        py: 0.75,
        pl: 0.75,
        pr: 1,
        "& .MuiAlert-icon": { p: 0, mr: 1.5 },
      }}
    >
      {alert.title}
    </Alert>
  );
}

function AlertGlyph({ severity }: { severity: AlertSeverity }) {
  const color = alertIconColor[severity];
  const icon =
    severity === "success" ? (
      <CircleCheck size={20} aria-hidden />
    ) : severity === "error" ? (
      <CircleX size={20} aria-hidden />
    ) : severity === "warning" ? (
      <CircleAlert size={20} aria-hidden />
    ) : (
      <Info size={20} aria-hidden />
    );

  return (
    <Box
      sx={{
        width: 40,
        height: 40,
        borderRadius: 1,
        display: "grid",
        placeItems: "center",
        bgcolor: color,
        color: "#0d1117",
      }}
    >
      {icon}
    </Box>
  );
}
