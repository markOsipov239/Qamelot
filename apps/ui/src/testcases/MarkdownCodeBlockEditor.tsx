import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, Transaction } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";
import { type CodeBlockEditorProps, useCodeBlockEditorContext } from "@mdxeditor/editor";
import { Autocomplete, createFilterOptions, TextField, useTheme } from "@mui/material";
import { useLayoutEffect, useRef, useState } from "react";

import {
  findMarkdownCodeLanguage,
  markdownCodeLanguages,
  type MarkdownCodeLanguage,
  useMarkdownCodeGrammar,
} from "./markdownCodeLanguages";
import "./MarkdownCode.css";

const filterLanguages = createFilterOptions<MarkdownCodeLanguage>({
  stringify: (option) => [option.label, option.id, ...option.aliases].join(" "),
  trim: true,
});
const languageCompartment = new Compartment();
const readOnlyCompartment = new Compartment();
const codeHighlighting = syntaxHighlighting(classHighlighter);

export function MarkdownCodeBlockEditor({ code, language, focusEmitter }: CodeBlockEditorProps) {
  const { parentEditor, setCode, setLanguage } = useCodeBlockEditorContext();
  const { palette } = useTheme();
  const editorHost = useRef<HTMLDivElement>(null);
  const editorView = useRef<EditorView | null>(null);
  const initialCode = useRef(code);
  const setCodeRef = useRef(setCode);
  const [readOnly, setReadOnly] = useState(!parentEditor.isEditable());
  const selectedLanguage = findMarkdownCodeLanguage(language);
  const selected = selectedLanguage ?? { id: language, label: language, aliases: [] };
  const options = selectedLanguage ? markdownCodeLanguages : [selected, ...markdownCodeLanguages];
  const grammar = useMarkdownCodeGrammar(selectedLanguage?.grammar);

  useLayoutEffect(() => {
    setCodeRef.current = setCode;
  }, [setCode]);

  useLayoutEffect(() => parentEditor.registerEditableListener((editable) => {
    setReadOnly(!editable);
  }), [parentEditor]);

  useLayoutEffect(() => {
    const host = editorHost.current;
    if (!host) return;
    const view = new EditorView({
      parent: host,
      doc: initialCode.current,
      extensions: [
        languageCompartment.of([]),
        readOnlyCompartment.of([]),
        codeHighlighting,
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorState.tabSize.of(2),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "Code block", spellcheck: "false" }),
        EditorView.updateListener.of(({ state, docChanged, transactions }) => {
          if (docChanged && transactions.some((transaction) => transaction.annotation(Transaction.addToHistory) !== false)) {
            setCodeRef.current(state.doc.toString());
          }
        }),
      ],
    });
    const stopKeyPropagation = (event: KeyboardEvent) => event.stopPropagation();
    host.addEventListener("keydown", stopKeyPropagation);
    editorView.current = view;
    return () => {
      host.removeEventListener("keydown", stopKeyPropagation);
      editorView.current = null;
      view.destroy();
    };
  }, []);

  useLayoutEffect(() => {
    focusEmitter.subscribe(() => editorView.current?.focus());
    return () => focusEmitter.subscribe(() => {});
  }, [focusEmitter]);

  useLayoutEffect(() => {
    const view = editorView.current;
    if (view && view.state.doc.toString() !== code) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: code },
        annotations: Transaction.addToHistory.of(false),
      });
    }
  }, [code]);

  useLayoutEffect(() => {
    editorView.current?.dispatch({ effects: languageCompartment.reconfigure(grammar?.extension ?? []) });
  }, [grammar]);

  useLayoutEffect(() => {
    editorView.current?.dispatch({
      effects: readOnlyCompartment.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
    });
  }, [readOnly]);

  return (
    <div className="qamelot-markdown-code-editor" contentEditable={false}
      onKeyDown={(event) => event.nativeEvent.stopImmediatePropagation()}>
      <Autocomplete
        size="small"
        disableClearable
        openOnFocus
        autoHighlight
        disabled={readOnly}
        options={options}
        value={selected}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        filterOptions={filterLanguages}
        onChange={(_, option) => setLanguage(option.id)}
        noOptionsText="No matching languages"
        slotProps={{
          listbox: { sx: { maxHeight: 224, py: 0.25, "& .MuiAutocomplete-option": {
            minHeight: 26, px: 0.75, py: 0.25, fontSize: "0.75rem",
          } } },
          paper: { sx: { "& .MuiAutocomplete-noOptions": { px: 0.75, py: 0.5, fontSize: "0.75rem" } } },
        }}
        sx={{
          width: 152,
          maxWidth: "100%",
          justifySelf: "start",
          "& .MuiOutlinedInput-root.MuiInputBase-sizeSmall": { height: 28, pl: 0.75, py: 0 },
          "& .MuiOutlinedInput-root.MuiInputBase-sizeSmall .MuiAutocomplete-input": { p: 0, fontSize: "0.75rem" },
          "& .MuiAutocomplete-popupIndicator .MuiSvgIcon-root": { fontSize: "1.125rem" },
        }}
        renderInput={(params) => <TextField {...params} placeholder="Find language"
          inputProps={{ ...params.inputProps, "aria-label": "Code language" }} />}
      />
      <div ref={editorHost} className="qamelot-code-input qamelot-code-syntax" data-color-mode={palette.mode} />
    </div>
  );
}
