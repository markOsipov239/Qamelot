import { Box, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";

import { fetchAttachmentText } from "../api";
import { logLineGutterPx, splitLogLines } from "./resultView";

export function ResultLogPanel({
  projectId,
  id,
  name,
  selectedLine,
  onText,
}: {
  projectId: number;
  id: string;
  name: string;
  selectedLine: number | null;
  onText?: (text: string) => void;
}) {
  const [text, setText] = useState("Loading log…");
  const selectedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAttachmentText(projectId, id)
      .then((value) => {
        const next = value || "Empty log";
        if (!cancelled) {
          setText(next);
          onText?.(next);
        }
      })
      .catch(() => {
        if (!cancelled) setText("Could not load the log");
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, id, onText]);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "center" });
  }, [selectedLine, text]);

  const lines = splitLogLines(text);
  const gutter = logLineGutterPx(lines.length);
  return (
    <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column", height: "100%" }}>
      <Typography variant="caption">{name}</Typography>
      <Box
        sx={{
          mt: 0.5,
          p: 1,
          bgcolor: "background.default",
          overflow: "auto",
          fontSize: 12,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
          flex: 1,
          minHeight: 160,
        }}
      >
        {lines.map((line, index) => (
          <Box
            key={`${index}-${line}`}
            ref={index === selectedLine ? selectedRef : undefined}
            data-line={String(index + 1)}
            sx={{
              display: "grid",
              gridTemplateColumns: `${gutter}px minmax(0, 1fr)`,
              alignItems: "start",
              bgcolor: index === selectedLine ? "rgba(138, 180, 248, 0.28)" : "transparent",
              "&::before": {
                content: "attr(data-line)",
                userSelect: "none",
                WebkitUserSelect: "none",
                textAlign: "right",
                pr: 1,
                color: "text.secondary",
              },
            }}
          >
            <Box component="span" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", userSelect: "text" }}>
              {line || " "}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
