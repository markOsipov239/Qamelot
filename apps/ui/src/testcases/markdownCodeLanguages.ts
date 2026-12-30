import type { LanguageDescription, LanguageSupport } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { useEffect, useState } from "react";

export type MarkdownCodeLanguage = {
  id: string;
  label: string;
  aliases: readonly string[];
  grammar?: LanguageDescription;
};

export const plainTextLanguage: MarkdownCodeLanguage = {
  id: "text",
  label: "Plain text",
  aliases: ["plain", "plaintext", "plain-text", "txt", "none"],
};

export const markdownCodeLanguages: MarkdownCodeLanguage[] = [
  plainTextLanguage,
  ...languages.map((grammar) => ({
    id: grammar.name.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")
      .replaceAll("#", "sharp").replace(/[^\w+-]+/g, "-"),
    label: grammar.name,
    aliases: [...grammar.alias, ...grammar.extensions],
    grammar,
  })).sort((a, b) => a.label.localeCompare(b.label)),
];

const languageById = new Map(markdownCodeLanguages.map((language) => [language.id, language]));
for (const language of markdownCodeLanguages) {
  for (const alias of [language.label, ...language.aliases]) {
    const key = alias.toLowerCase();
    if (!languageById.has(key)) languageById.set(key, language);
  }
}

export function findMarkdownCodeLanguage(id: string) {
  const key = id.trim().toLowerCase();
  return key ? languageById.get(key) : plainTextLanguage;
}

export function useMarkdownCodeGrammar(grammar: LanguageDescription | undefined) {
  const [loaded, setLoaded] = useState<{ grammar: LanguageDescription; support: LanguageSupport }>();

  useEffect(() => {
    if (!grammar) return;
    let active = true;
    void grammar.load().then((support) => {
      if (active) setLoaded({ grammar, support });
    }).catch(() => {
      if (active) setLoaded(undefined);
    });
    return () => { active = false; };
  }, [grammar]);

  return loaded?.grammar === grammar ? loaded?.support : undefined;
}
