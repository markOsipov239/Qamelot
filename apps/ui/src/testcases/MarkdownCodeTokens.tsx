import { classHighlighter, highlightTree } from "@lezer/highlight";
import { useTheme } from "@mui/material";
import { useMemo, type ReactNode } from "react";

import { findMarkdownCodeLanguage, useMarkdownCodeGrammar } from "./markdownCodeLanguages";
import "./MarkdownCode.css";

export default function MarkdownCodeTokens({ text, language }: { text: string; language: string }) {
  const { palette } = useTheme();
  const grammar = useMarkdownCodeGrammar(findMarkdownCodeLanguage(language)?.grammar);
  const tokens = useMemo(() => {
    if (!grammar) return text;
    const parts: ReactNode[] = [];
    let position = 0;
    highlightTree(grammar.language.parser.parse(text), classHighlighter, (from, to, className) => {
      if (from > position) parts.push(text.slice(position, from));
      parts.push(<span key={from} className={className}>{text.slice(from, to)}</span>);
      position = to;
    });
    parts.push(text.slice(position));
    return parts;
  }, [grammar, text]);

  return <code className="qamelot-code-syntax" data-color-mode={palette.mode}>{tokens}</code>;
}
