export const testrunTextareaSx = {
  "& textarea": {
    resize: "vertical",
    overflowY: "auto",
  },
} as const;

/** Width reserved to the right of every start field so the TESTS lock sits beside the input. */
export const testrunFieldActionSlot = 36;

/** Extra paper width so start fields keep their size after the lock slot is added. */
export const testrunStartDialogMaxWidth = 1240;

/** Dialog, cards, and fields stay in the same restrained paper range as the rest of the app. */
export const testrunSurface = "#1c2128";
export const testrunCardSurface = "#1b2026";
export const testrunFieldSurface = "#181d23";

export const testrunDialogPaperSx = {
  maxHeight: "90vh",
  bgcolor: testrunSurface,
  backgroundImage: "none",
  "& .MuiOutlinedInput-root": {
    bgcolor: testrunFieldSurface,
  },
} as const;
