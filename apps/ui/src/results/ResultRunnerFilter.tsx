import { Box, Menu, MenuItem, MenuList, Paper, Popper, Stack, TextField } from "@mui/material";
import type { TestResultRunnerFacet } from "@qamelot/contracts";
import { ChevronRight } from "lucide-react";
import { useRef, useState } from "react";

import { resultFilterFontSize } from "./resultFilterUi";
import { ResultRunnerIcon, ResultThreadIcon } from "./ResultMetaIcons";

function nodeInside(node: EventTarget | null, root: HTMLElement | null) {
  return node instanceof Node && Boolean(root?.contains(node));
}

export function ResultRunnerFilter({
  runner,
  thread,
  runners,
  onChange,
}: {
  runner?: string;
  thread?: string;
  runners: TestResultRunnerFacet[];
  onChange: (runner: string | undefined, thread?: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [threadAnchor, setThreadAnchor] = useState<HTMLElement | null>(null);
  const [openRunner, setOpenRunner] = useState<string | null>(null);
  const closeTimer = useRef<number | null>(null);
  const threadPaper = useRef<HTMLDivElement | null>(null);
  const value = thread && runner ? `${runner} / ${thread}` : (runner ?? "");
  const threads = runners.find((item) => item.runner === openRunner)?.threads ?? [];

  function cancelClose() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function closeThreads() {
    cancelClose();
    setThreadAnchor(null);
    setOpenRunner(null);
  }

  function scheduleCloseThreads() {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      closeThreads();
    }, 160);
  }

  function close() {
    closeThreads();
    setAnchor(null);
  }

  function openThreads(item: TestResultRunnerFacet, element: HTMLElement) {
    cancelClose();
    if (item.threads.length === 0) {
      closeThreads();
      return;
    }
    setOpenRunner(item.runner);
    setThreadAnchor(element);
  }

  return (
    <>
      <TextField
        size="small"
        fullWidth
        label="Runner / Thread"
        value={value}
        onClick={(event) => setAnchor(event.currentTarget)}
        slotProps={{ input: { readOnly: true } }}
        sx={{ "& .MuiInputBase-input": { fontSize: resultFilterFontSize, cursor: "pointer" } }}
      />
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={close}>
        {runners.length === 0 ? <MenuItem disabled>No runners yet</MenuItem> : null}
        {runners.map((item) => (
          <MenuItem
            key={item.runner}
            selected={runner === item.runner && !thread}
            onMouseEnter={(event) => openThreads(item, event.currentTarget)}
            onMouseLeave={(event) => {
              if (nodeInside(event.relatedTarget, threadPaper.current)) {
                return;
              }
              scheduleCloseThreads();
            }}
            onClick={() => {
              onChange(item.runner);
              close();
            }}
            sx={{ pr: 1, gap: 1 }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
              <ResultRunnerIcon />
              <Box sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{item.runner}</Box>
            </Stack>
            {item.threads.length > 0 ? <ChevronRight size={16} aria-hidden /> : null}
          </MenuItem>
        ))}
      </Menu>
      <Popper
        open={Boolean(threadAnchor)}
        anchorEl={threadAnchor}
        placement="right-start"
        sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
      >
        <Paper
          ref={threadPaper}
          elevation={8}
          onMouseEnter={cancelClose}
          onMouseLeave={(event) => {
            if (nodeInside(event.relatedTarget, threadAnchor)) {
              return;
            }
            scheduleCloseThreads();
          }}
        >
          <MenuList autoFocusItem={false}>
            {threads.map((item) => (
              <MenuItem
                key={item}
                selected={runner === openRunner && thread === item}
                onClick={() => {
                  if (openRunner) {
                    onChange(openRunner, item);
                  }
                  close();
                }}
                sx={{ gap: 1 }}
              >
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                  <ResultThreadIcon />
                  <Box sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{item}</Box>
                </Stack>
              </MenuItem>
            ))}
          </MenuList>
        </Paper>
      </Popper>
    </>
  );
}
