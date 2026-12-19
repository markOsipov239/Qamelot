import { createTheme } from "@mui/material";

export const themeNames = ["dark", "light"] as const;

export type ThemeName = (typeof themeNames)[number];

/** One switch for the whole application. */
export const activeTheme: ThemeName = "dark";

/** Padding of every text input. */
export const textInputPadding = {
  block: 8,
  inline: 12,
};

/** Inner padding of a content surface. Was the MUI `p: 4` default of 32px. */
export const surfacePadding = 16;

/** Space under a page heading. Slightly more than the old `gutterBottom`. */
export const headingGap = 20;

type ThemeColors = {
  primary: string;
  secondary: string;
  background: string;
  paper: string;
  text: string;
  textMuted: string;
  error: string;
  divider: string;
};

const themes: Record<ThemeName, ThemeColors> = {
  dark: {
    primary: "#8ab4f8",
    secondary: "#c4a1ff",
    background: "#121417",
    paper: "#1c2128",
    text: "#e8eaed",
    textMuted: "#9aa0a6",
    error: "#f28b82",
    divider: "#30363d",
  },
  light: {
    primary: "#1a56db",
    secondary: "#6d28d9",
    background: "#f6f8fa",
    paper: "#ffffff",
    text: "#1f2328",
    textMuted: "#59636e",
    error: "#d1242f",
    divider: "#d0d7de",
  },
};

export function themeColors(name: ThemeName = activeTheme): ThemeColors {
  return themes[name];
}

function inputPadding(): string {
  return `${textInputPadding.block}px ${textInputPadding.inline}px`;
}

export function createAppTheme(name: ThemeName = activeTheme) {
  const colors = themeColors(name);
  const padding = inputPadding();
  const labelOffset = `${textInputPadding.inline}px`;
  return createTheme({
    palette: {
      mode: name,
      primary: { main: colors.primary },
      secondary: { main: colors.secondary },
      background: { default: colors.background, paper: colors.paper },
      text: { primary: colors.text, secondary: colors.textMuted },
      error: { main: colors.error },
      divider: colors.divider,
    },
    components: {
      MuiOutlinedInput: {
        styleOverrides: {
          input: { padding },
          inputSizeSmall: { padding },
          multiline: { padding: 0 },
        },
      },
      MuiFilledInput: {
        styleOverrides: {
          input: { padding },
          inputSizeSmall: { padding },
        },
      },
      MuiInput: {
        styleOverrides: {
          input: { padding: `${textInputPadding.block}px 0` },
          inputSizeSmall: { padding: `${textInputPadding.block}px 0` },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          outlined: {
            transform: `translate(${labelOffset}, ${textInputPadding.block}px) scale(1)`,
            "&.MuiInputLabel-shrink": {
              transform: `translate(${labelOffset}, -9px) scale(0.75)`,
            },
          },
        },
      },
      MuiAutocomplete: {
        styleOverrides: {
          root: {
            "& .MuiOutlinedInput-root": {
              paddingTop: 0,
              paddingBottom: 0,
              paddingLeft: 0,
            },
            "& .MuiOutlinedInput-root .MuiAutocomplete-input": {
              padding,
            },
          },
        },
      },
    },
  });
}
