import { CssBaseline, ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { AlertProvider } from "./alerts/AlertProvider";
import { App } from "./App";
import { createAppTheme } from "./theme/theme";

const theme = createAppTheme();
const queryClient = new QueryClient();
const root = document.getElementById("root");

if (!root) {
  throw new Error("Не найден корневой элемент");
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        <AlertProvider>
          <App />
        </AlertProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
