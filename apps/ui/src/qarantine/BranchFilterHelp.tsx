import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { CircleHelp } from "lucide-react";
import { useState, type ReactNode } from "react";

const mono = {
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  fontSize: "0.8125rem",
} as const;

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
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Typography>
              Each chip is a branch name or a pattern. An empty filter blocks the test on every branch.
            </Typography>

            <HelpSection title="Rules">
              <HelpList
                items={[
                  <>
                    A plain name such as <Code>main</Code> matches that branch exactly. Names are case-sensitive, so{" "}
                    <Code>Main</Code> does not match <Code>main</Code>.
                  </>,
                  <>
                    <Code>+:</Code> includes a match and <Code>-:</Code> excludes it. The <Code>+:</Code> prefix can be
                    omitted.
                  </>,
                  <>
                    <Code>*</Code> matches one or more characters. <Code>release*</Code> matches <Code>release/123</Code>{" "}
                    and does not match <Code>release</Code>.
                  </>,
                  <>
                    If several rules match the same branch, an exact name beats a wildcard. Among rules of the same kind,
                    the last one wins.
                  </>,
                ]}
              />
            </HelpSection>

            <HelpSection title="Examples">
              <Stack spacing={1}>
                <Example filter="main" result="Blocks the test only on main." />
                <Example filter="release*" result="Blocks the test on release/123 and release-hotfix." />
                <Example filter="+:* -:release*" result="Blocks the test on every branch except names that start with release." />
                <Example
                  filter="+:feature-* -:feature-old"
                  result="Blocks the test on feature-login, and leaves feature-old unblocked."
                />
                <Example filter="+:* -:main" result="Blocks the test everywhere except main." />
              </Stack>
            </HelpSection>

            <HelpSection title="Editing">
              <HelpList
                items={[
                  "Click the Branches cell to edit it. Chips come first, then the cursor.",
                  "A comma, space, or line break turns the typed text into a chip.",
                  "Enter also turns the text into a chip, saves the field, and leaves edit mode.",
                  "Drag chips to change the order. Hover a chip and use the cross to remove it.",
                ]}
              />
            </HelpSection>
          </Stack>
        </DialogContent>
      </Dialog>
    </>
  );
}

function HelpSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">{title}</Typography>
      {children}
    </Stack>
  );
}

function HelpList({ items }: { items: ReactNode[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {items.map((item, index) => (
        <Typography key={index} component="li" sx={{ mb: 0.75 }}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}

function Example({ filter, result }: { filter: string; result: string }) {
  return (
    <Box
      sx={{
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1,
        px: 1.5,
        py: 1,
      }}
    >
      <Typography component="div" sx={mono}>
        {filter}
      </Typography>
      <Typography color="text.secondary" variant="body2">
        {result}
      </Typography>
    </Box>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <Box
      component="code"
      sx={{
        ...mono,
        px: 0.5,
        py: 0.125,
        borderRadius: 0.5,
        bgcolor: (theme) => (theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)"),
      }}
    >
      {children}
    </Box>
  );
}
