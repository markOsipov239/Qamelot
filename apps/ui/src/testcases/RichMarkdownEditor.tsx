import { Box, Typography, useTheme } from "@mui/material";
import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  codeBlockPlugin,
  CodeToggle,
  CreateLink,
  headingsPlugin,
  InsertCodeBlock,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  ListsToggle,
  markdownShortcutPlugin,
  MDXEditor,
  toolbarPlugin,
  UndoRedo,
  type MDXEditorMethods,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import { useEffect, useMemo, useRef, type CSSProperties } from "react";

import { MarkdownCodeBlockEditor } from "./MarkdownCodeBlockEditor";
import { plainTextLanguage } from "./markdownCodeLanguages";
import "./MarkdownField.css";

export default function RichMarkdownEditor({ label, markdown, readOnly, onChange }: {
  label: string;
  markdown: string;
  readOnly: boolean;
  onChange: (markdown: string) => void;
}) {
  const theme = useTheme();
  const initialMarkdown = useRef(markdown);
  const editorRef = useRef<MDXEditorMethods>(null);
  const editorPlugins = useMemo(() => [
    headingsPlugin({ allowedHeadingLevels: [1, 2, 3] }),
    listsPlugin(),
    linkPlugin(),
    linkDialogPlugin(),
    codeBlockPlugin({ defaultCodeBlockLanguage: plainTextLanguage.id, codeBlockEditorDescriptors: [
      { priority: 0, match: () => true, Editor: MarkdownCodeBlockEditor },
    ] }),
    markdownShortcutPlugin(),
    toolbarPlugin({
      toolbarClassName: "qamelot-markdown-toolbar",
      toolbarContents: () => <>
        <UndoRedo />
        <BlockTypeSelect />
        <BoldItalicUnderlineToggles options={["Bold", "Italic"]} />
        <CodeToggle />
        <ListsToggle />
        <CreateLink />
        <InsertCodeBlock />
      </>,
    }),
  ], []);
  const editorStyle = {
    fontFamily: theme.typography.fontFamily,
    color: theme.palette.text.primary,
    "--qamelot-markdown-font-size": theme.typography.body1.fontSize,
  } as CSSProperties;
  useEffect(() => { editorRef.current?.focus(); }, []);

  return <Box className="qamelot-markdown-editor-frame" style={editorStyle} sx={{ minWidth: 0 }}>
    <Typography className="qamelot-markdown-editor-label" variant="caption" color="text.secondary">{label}</Typography>
    <MDXEditor
      ref={editorRef}
      className={`qamelot-markdown-editor qamelot-markdown-editor-${theme.palette.mode}`}
      contentEditableClassName="qamelot-markdown-content"
      markdown={initialMarkdown.current}
      plugins={editorPlugins}
      readOnly={readOnly}
      onChange={onChange}
      aria-label={label}
    />
  </Box>;
}
