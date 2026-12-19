import { Alert, CircularProgress, Container } from "@mui/material";
import { useQuery } from "@tanstack/react-query";

import { fetchCurrentUser } from "./api";
import { Frame } from "./Frame";
import { LoginForm } from "./LoginForm";
import { Shell } from "./shell/Shell";
import { screenFor, showsShell } from "./shell/layout";
import { appUser, degradedAdmin } from "./user/user";

export function App() {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: fetchCurrentUser,
    retry: false,
    refetchInterval: (query) =>
      query.state.error instanceof Error && query.state.error.message === "Database unavailable" ? 5000 : false,
  });
  const databaseDown = me.error instanceof Error && me.error.message === "Database unavailable";
  const screen = screenFor({
    loading: me.isPending,
    error: Boolean(me.error),
    signedIn: Boolean(me.data),
    databaseDown,
  });

  if (screen === "loading") {
    return (
      <Container sx={{ display: "grid", minHeight: "100vh", placeItems: "center" }}>
        <CircularProgress />
      </Container>
    );
  }
  if (screen === "error") {
    return (
      <Frame title="Qamelot">
        <Alert severity="error">{me.error?.message}</Alert>
      </Frame>
    );
  }
  if (databaseDown) {
    return <Shell user={degradedAdmin} />;
  }
  if (!showsShell(screen) || !me.data) {
    return <LoginForm />;
  }
  return <Shell user={appUser(me.data)} />;
}
