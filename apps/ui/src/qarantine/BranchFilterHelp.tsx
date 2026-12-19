import { Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { CircleHelp } from "lucide-react";
import { useState } from "react";

export function BranchFilterHelpButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Tooltip title="How branch filters work">
        <IconButton
          size="small"
          aria-label="How branch filters work"
          onClick={(event) => {
            event.stopPropagation();
            setOpen(true);
          }}
        >
          <CircleHelp size={16} aria-hidden />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Branch filter</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <Typography>
              Each chip is a branch name or a pattern. An empty filter blocks the test on every branch.
            </Typography>
            <Typography>
              A plain name matches that branch exactly. Names are case-sensitive. +: includes a match and -: excludes it.
              The +: prefix can be omitted.
            </Typography>
            <Typography>
              * matches one or more characters. +:feature-* matches feature-login and does not match feature. +:* matches
              every branch. -:&lt;default&gt; excludes the default branch.
            </Typography>
            <Typography>
              If several rules match the same branch, the most specific last rule wins. An exact name beats a wildcard.
            </Typography>
            <Typography>
              Click the Branches cell to edit it. Chips come first, then the cursor. A comma, space, or line break turns
              the typed text into a chip. Enter also turns the text into a chip, saves the field, and leaves edit mode.
              Drag chips to change the order. Hover a chip and use the cross to remove it.
            </Typography>
          </Stack>
        </DialogContent>
      </Dialog>
    </>
  );
}
