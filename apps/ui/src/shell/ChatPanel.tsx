import { Alert, Box, Button, IconButton, TextField, Tooltip, Typography } from "@mui/material";
import { Crown, MessageSquare, PanelRight, PanelRightClose, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { ChatMarkdown } from "./ChatMarkdown";
import {
  chatWidthAfterDrag,
  clampChatWidth,
  composerHeightAfterDrag,
  clampComposerHeight,
  readComposerHeight,
  shellMetrics,
  storageKeys,
  type ChatMode,
} from "./layout";
import type { useChat } from "./useChat";

const modes: { mode: ChatMode; label: string; icon: ReactNode }[] = [
  { mode: "docked", label: "Dock", icon: <PanelRight size={16} aria-hidden /> },
  { mode: "overlay", label: "Overlay", icon: <Square size={16} aria-hidden /> },
  { mode: "hidden", label: "Hide", icon: <PanelRightClose size={16} aria-hidden /> },
];

export function ChatPanel({
  mode,
  overlay,
  width,
  chat,
  crown,
  onMode,
  onWidth,
  onCrown,
  onNavigate,
}: {
  mode: ChatMode;
  overlay: boolean;
  width: number;
  chat: ReturnType<typeof useChat>;
  crown: boolean;
  onMode: (mode: ChatMode) => void;
  onWidth: (width: number) => void;
  onCrown: (crown: boolean) => void;
  onNavigate: (href: string) => void;
}) {
  const [composerHeight, setComposerHeight] = useState(() =>
    readComposerHeight(localStorage, storageKeys.composerHeight),
  );

  function changeComposerHeight(height: number) {
    localStorage.setItem(storageKeys.composerHeight, String(height));
    setComposerHeight(height);
  }

  return (
    <Box
      component="aside"
      aria-label="Merlin chat"
      sx={{
        position: overlay ? "absolute" : "relative",
        width,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        borderLeft: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        ...(overlay
          ? {
              top: 0,
              right: 0,
              bottom: 0,
              zIndex: 2,
              boxShadow: 4,
            }
          : {}),
      }}
    >
      <ChatResize width={width} onWidth={onWidth} />
      <Box sx={{ display: "flex", alignItems: "center", px: 1.5, py: 1, gap: 0.5 }}>
        <Typography sx={{ fontWeight: 700 }}>Merlin</Typography>
        <Tooltip title={crown ? "Historical mode on" : "Historical mode off"}>
          <IconButton
            size="small"
            aria-label={crown ? "Historical mode on" : "Historical mode off"}
            aria-pressed={crown}
            onClick={() => onCrown(!crown)}
            sx={{ color: crown ? "primary.main" : "text.secondary" }}
          >
            <Crown size={16} aria-hidden />
          </IconButton>
        </Tooltip>
        <Box sx={{ flex: 1 }} />
        {modes.map((item) => (
          <Tooltip key={item.mode} title={item.label}>
            <IconButton
              size="small"
              aria-label={item.label}
              color={mode === item.mode ? "primary" : "default"}
              onClick={() => onMode(item.mode)}
            >
              {item.icon}
            </IconButton>
          </Tooltip>
        ))}
      </Box>
      <ChatTranscript messages={chat.messages} pending={chat.pending} onNavigate={onNavigate} />
      {chat.error ? (
        <Alert
          severity="error"
          sx={{ mx: 1.5, mb: 1 }}
          action={
            <Button color="inherit" size="small" onClick={chat.retry} disabled={chat.pending}>
              Retry
            </Button>
          }
        >
          {chat.error.message}
        </Alert>
      ) : null}
      <Box
        component="form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          chat.submit();
        }}
        sx={{
          position: "relative",
          display: "flex",
          alignItems: "stretch",
          gap: 1,
          flexShrink: 0,
          height: composerHeight,
          px: 1.5,
          pb: 1.5,
          pt: 1.5,
          borderTop: 1,
          borderColor: (theme) =>
            theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.23)" : "rgba(0, 0, 0, 0.23)",
        }}
      >
        <ComposerResize height={composerHeight} onHeight={changeComposerHeight} />
        <TextField
          fullWidth
          multiline
          placeholder="Message"
          value={chat.draft}
          onChange={(event) => chat.setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              chat.submit();
              return;
            }
            const field = event.target;
            if (!(field instanceof HTMLTextAreaElement)) {
              return;
            }
            if (event.key === "ArrowUp" && field.selectionStart === 0 && field.selectionEnd === 0) {
              if (chat.recall("older")) {
                event.preventDefault();
              }
              return;
            }
            if (
              event.key === "ArrowDown" &&
              field.selectionStart === field.value.length &&
              field.selectionEnd === field.value.length
            ) {
              if (chat.recall("newer")) {
                event.preventDefault();
              }
            }
          }}
          slotProps={{ input: { inputComponent: "textarea" } }}
          sx={{
            flex: 1,
            minWidth: 0,
            height: "100%",
            "& .MuiInputBase-root": { height: "100%", alignItems: "stretch" },
            "& textarea": { height: "100% !important", overflowY: "auto", resize: "none" },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={chat.pending || chat.draft.trim().length === 0}
          sx={{ alignSelf: "flex-start" }}
        >
          Send
        </Button>
      </Box>
    </Box>
  );
}

function ChatTranscript({
  messages,
  pending,
  onNavigate,
}: {
  messages: ReturnType<typeof useChat>["messages"];
  pending: boolean;
  onNavigate: (href: string) => void;
}) {
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, pending]);

  return (
    <Box sx={{ flex: 1, minHeight: 0, overflow: "auto", px: 1.5, py: 1, display: "flex", flexDirection: "column", gap: 1 }}>
      {messages.length === 0 ? (
        <Typography color="text.secondary">Ask the agent a question.</Typography>
      ) : null}
      {messages.map((message, index) => (
        <Box
          key={`${message.role}-${index}`}
          sx={{
            alignSelf: message.role === "user" ? "flex-end" : "flex-start",
            maxWidth: "90%",
            px: 1.25,
            py: 0.75,
            borderRadius: 1,
            whiteSpace: message.role === "user" ? "pre-wrap" : "normal",
            bgcolor: message.role === "user" ? "primary.main" : "action.hover",
            color: message.role === "user" ? "primary.contrastText" : "text.primary",
          }}
        >
          {message.role === "assistant" ? (
            <ChatMarkdown text={message.content} onNavigate={onNavigate} />
          ) : (
            message.content
          )}
        </Box>
      ))}
      {pending ? <Typography color="text.secondary">…</Typography> : null}
      <Box ref={end} />
    </Box>
  );
}

function ChatResize({ width, onWidth }: { width: number; onWidth: (width: number) => void }) {
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  function stopDrag() {
    drag.current = null;
    setDragging(false);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }

  return (
    <Box
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize agent chat"
      aria-valuemin={shellMetrics.chatMin}
      aria-valuemax={shellMetrics.chatMax}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(event) => {
        drag.current = { startX: event.clientX, startWidth: width };
        setDragging(true);
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!drag.current) {
          return;
        }
        onWidth(chatWidthAfterDrag(drag.current.startWidth, drag.current.startX, event.clientX));
      }}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 48 : 16;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          onWidth(clampChatWidth(width + step));
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          onWidth(clampChatWidth(width - step));
        }
      }}
      sx={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: -4,
        width: 8,
        cursor: "col-resize",
        touchAction: "none",
        "&::after": {
          content: '""',
          position: "absolute",
          top: 0,
          bottom: 0,
          left: "50%",
          width: 2,
          transform: "translateX(-50%)",
          bgcolor: "text.secondary",
          opacity: dragging ? 0.45 : 0,
        },
        "&:hover::after, &:focus-visible::after": { opacity: 0.45 },
      }}
    />
  );
}

function ComposerResize({ height, onHeight }: { height: number; onHeight: (height: number) => void }) {
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  function stopDrag() {
    drag.current = null;
    setDragging(false);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }

  return (
    <Box
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize message field"
      aria-valuemin={shellMetrics.composerMin}
      aria-valuemax={shellMetrics.composerMax}
      aria-valuenow={height}
      tabIndex={0}
      onPointerDown={(event) => {
        drag.current = { startY: event.clientY, startHeight: height };
        setDragging(true);
        document.body.style.cursor = "row-resize";
        document.body.style.userSelect = "none";
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!drag.current) {
          return;
        }
        onHeight(composerHeightAfterDrag(drag.current.startHeight, drag.current.startY, event.clientY));
      }}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 48 : 16;
        if (event.key === "ArrowUp") {
          event.preventDefault();
          onHeight(clampComposerHeight(height + step));
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          onHeight(clampComposerHeight(height - step));
        }
      }}
      sx={{
        position: "absolute",
        top: -4,
        left: 0,
        right: 0,
        height: 8,
        cursor: "row-resize",
        touchAction: "none",
        zIndex: 1,
        "&::after": {
          content: '""',
          position: "absolute",
          left: 0,
          right: 0,
          top: "50%",
          height: 2,
          transform: "translateY(-50%)",
          bgcolor: "text.secondary",
          opacity: dragging ? 0.45 : 0,
        },
        "&:hover::after, &:focus-visible::after": { opacity: 0.45 },
      }}
    />
  );
}

export function ChatReveal({ onOpen }: { onOpen: () => void }) {
  const [visible, setVisible] = useState(false);

  return (
    <Box
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      sx={{
        position: "absolute",
        top: 0,
        right: 0,
        width: 56,
        height: 56,
        zIndex: 3,
      }}
    >
      <Tooltip title="Open agent chat" placement="left">
        <IconButton
          aria-label="Open agent chat"
          onClick={onOpen}
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            opacity: visible ? 1 : 0,
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
          }}
        >
          <MessageSquare size={16} aria-hidden />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
