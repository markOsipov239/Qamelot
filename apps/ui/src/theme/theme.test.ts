import assert from "node:assert/strict";
import test from "node:test";

import {
  activeTheme,
  createAppTheme,
  headingGap,
  surfacePadding,
  textInputPadding,
  themeColors,
} from "./theme.ts";

test("the base theme is dark and drives the application theme", () => {
  assert.equal(activeTheme, "dark");
  const theme = createAppTheme();
  assert.equal(theme.palette.mode, "dark");
  assert.equal(theme.palette.primary.main, themeColors().primary);
  assert.equal(theme.palette.background.default, themeColors().background);
});

test("text inputs share one padding", () => {
  const outlined = createAppTheme().components?.MuiOutlinedInput?.styleOverrides as {
    input: { padding: string };
  };
  assert.equal(outlined.input.padding, `${textInputPadding.block}px ${textInputPadding.inline}px`);
  assert.ok(textInputPadding.block < 16);
});

test("combobox inputs use the same padding as text fields", () => {
  const autocomplete = createAppTheme().components?.MuiAutocomplete?.styleOverrides as {
    root: { "& .MuiOutlinedInput-root .MuiAutocomplete-input": { padding: string } };
  };
  assert.equal(
    autocomplete.root["& .MuiOutlinedInput-root .MuiAutocomplete-input"].padding,
    `${textInputPadding.block}px ${textInputPadding.inline}px`,
  );
});

test("content surfaces stay compact and headings keep a little more room", () => {
  assert.equal(surfacePadding, 16);
  assert.ok(surfacePadding < 32);
  assert.equal(headingGap, 20);
  assert.ok(headingGap > 12);
});

test("the other palette stays available behind the same switch", () => {
  const light = createAppTheme("light");
  assert.equal(light.palette.mode, "light");
  assert.notEqual(light.palette.background.default, themeColors("dark").background);
  assert.equal(light.palette.primary.main, themeColors("light").primary);
});
