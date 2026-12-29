import { looksLikeJson, prettyValidJson } from "../json/prettyJson.ts";
import { pageForPath, pageTitle, projectIdFromPath } from "./layout.ts";

export type ChatInline =
  | { type: "text"; text: string }
  | { type: "strong"; children: ChatInline[] }
  | { type: "em"; children: ChatInline[] }
  | { type: "code"; text: string }
  | { type: "link"; href: string; children: ChatInline[] };

export type ChatBlock =
  | { type: "paragraph"; children: ChatInline[] }
  | { type: "heading"; level: 1 | 2 | 3; children: ChatInline[] }
  | { type: "list"; ordered: boolean; items: ChatInline[][] }
  | { type: "code"; language: string; text: string }
  | { type: "json"; text: string };

export type ChatLinkTarget = { internal: boolean; href: string };

const fenceOpen = /^(`{3,}|~{3,})[ \t]*([^\s`~]*)(?:[ \t]+[^`~]*)?$/;
const headingLine = /^(#{1,3})\s+(.+)$/;
const unorderedItem = /^[-*]\s+(.+)$/;
const orderedItem = /^\d+\.\s+(.+)$/;
const autolinkPattern =
  /(https?:\/\/[^\s<>()]+)|(?<=^|[\s(])(\/[A-Za-z0-9][A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*)/g;

export function parseChatMarkdown(source: string, { preserveCodeBlocks = false } = {}): ChatBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ChatBlock[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (line.trim() === "") {
      index += 1;
      continue;
    }
    const fence = fenceOpen.exec(line);
    if (fence) {
      const marker = fence[1]!;
      const fenceClose = new RegExp(`^${marker[0]}{${marker.length},}\\s*$`);
      const language = (fence[2] ?? "").toLowerCase();
      index += 1;
      const body: string[] = [];
      while (index < lines.length && !fenceClose.test(lines[index] ?? "")) {
        body.push(lines[index] ?? "");
        index += 1;
      }
      if (index < lines.length) {
        index += 1;
      }
      const text = body.join("\n");
      blocks.push(preserveCodeBlocks ? { type: "code", language, text } : codeBlock(language, text));
      continue;
    }
    const heading = headingLine.exec(line);
    if (heading?.[1] && heading[2]) {
      blocks.push({
        type: "heading",
        level: heading[1].length as 1 | 2 | 3,
        children: parseInline(heading[2]),
      });
      index += 1;
      continue;
    }
    if (unorderedItem.test(line) || orderedItem.test(line)) {
      const ordered = orderedItem.test(line);
      const items: ChatInline[][] = [];
      while (index < lines.length) {
        const itemLine = lines[index] ?? "";
        const item = ordered ? orderedItem.exec(itemLine) : unorderedItem.exec(itemLine);
        if (!item?.[1]) {
          break;
        }
        items.push(parseInline(item[1]));
        index += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length) {
      const next = lines[index] ?? "";
      if (next.trim() === "" || isBlockStart(next)) {
        break;
      }
      paragraph.push(next);
      index += 1;
    }
    const text = paragraph.join("\n");
    const json = jsonBlock(text);
    blocks.push(json ?? { type: "paragraph", children: parseInline(text) });
  }
  return blocks;
}

export function parseInline(source: string): ChatInline[] {
  const parts: ChatInline[] = [];
  let index = 0;
  let text = "";
  const flush = () => {
    if (text.length > 0) {
      parts.push(...autolinkText(text));
      text = "";
    }
  };
  while (index < source.length) {
    if (source[index] === "`") {
      const end = source.indexOf("`", index + 1);
      if (end > index) {
        flush();
        parts.push({ type: "code", text: source.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }
    if (source[index] === "[") {
      const link = readMarkdownLink(source, index);
      if (link) {
        flush();
        const href = safeChatHref(link.href);
        if (href) {
          parts.push({ type: "link", href, children: parseInline(link.label) });
        } else {
          parts.push(...parseInline(link.label));
        }
        index = link.end;
        continue;
      }
    }
    if (source.startsWith("**", index) || source.startsWith("__", index)) {
      const mark = source.slice(index, index + 2);
      const end = source.indexOf(mark, index + 2);
      if (end > index + 2) {
        flush();
        parts.push({ type: "strong", children: parseInline(source.slice(index + 2, end)) });
        index = end + 2;
        continue;
      }
    }
    const mark = source[index];
    if ((mark === "*" || mark === "_") && source[index + 1] !== mark) {
      const end = closingEmphasis(source, index + 1, mark);
      if (end > index + 1) {
        flush();
        parts.push({ type: "em", children: parseInline(source.slice(index + 1, end)) });
        index = end + 1;
        continue;
      }
    }
    text += source[index];
    index += 1;
  }
  flush();
  return parts;
}

export function safeChatHref(raw: string): string | null {
  const href = raw.trim();
  if (!href) {
    return null;
  }
  if (href.startsWith("/") && !href.startsWith("//")) {
    return href;
  }
  try {
    const url = new URL(href);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function chatLinkLabel(href: string, visible: string, origin: string): string {
  const text = visible.trim();
  if (text && !looksLikeLinkText(text, href)) {
    return text;
  }
  return shortChatLinkLabel(href, origin);
}

export function chatLinkTarget(href: string, origin: string): ChatLinkTarget | null {
  const safe = safeChatHref(href);
  if (!safe) {
    return null;
  }
  if (safe.startsWith("/")) {
    return { internal: true, href: safe };
  }
  try {
    const url = new URL(safe);
    if (url.origin === origin) {
      return { internal: true, href: `${url.pathname}${url.search}${url.hash}` };
    }
  } catch {
    return null;
  }
  return { internal: false, href: safe };
}

function codeBlock(language: string, text: string): ChatBlock {
  if (language === "json" || looksLikeJson(text)) {
    const pretty = prettyValidJson(text.trim());
    if (pretty) {
      return { type: "json", text: pretty };
    }
  }
  return { type: "code", language, text };
}

function jsonBlock(text: string): ChatBlock | null {
  const trimmed = text.trim();
  if (!looksLikeJson(trimmed)) {
    return null;
  }
  const pretty = prettyValidJson(trimmed);
  return pretty ? { type: "json", text: pretty } : null;
}

function isBlockStart(line: string): boolean {
  return fenceOpen.test(line) || headingLine.test(line) || unorderedItem.test(line) || orderedItem.test(line);
}

function readMarkdownLink(source: string, start: number): { label: string; href: string; end: number } | null {
  const labelEnd = source.indexOf("]", start + 1);
  if (labelEnd < 0 || source[labelEnd + 1] !== "(") {
    return null;
  }
  let depth = 1;
  let index = labelEnd + 2;
  while (index < source.length && depth > 0) {
    if (source[index] === "(") {
      depth += 1;
    } else if (source[index] === ")") {
      depth -= 1;
    }
    if (depth === 0) {
      break;
    }
    index += 1;
  }
  if (depth !== 0) {
    return null;
  }
  return {
    label: source.slice(start + 1, labelEnd),
    href: source.slice(labelEnd + 2, index),
    end: index + 1,
  };
}

function closingEmphasis(source: string, from: number, mark: string): number {
  for (let index = from; index < source.length; index += 1) {
    if (source[index] === mark && source[index - 1] !== " " && source[index + 1] !== mark) {
      return index;
    }
  }
  return -1;
}

function autolinkText(text: string): ChatInline[] {
  const parts: ChatInline[] = [];
  let last = 0;
  for (const match of text.matchAll(autolinkPattern)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const href = trimAutolink(raw);
    const safe = safeChatHref(href);
    if (!safe) {
      continue;
    }
    if (start > last) {
      parts.push({ type: "text", text: text.slice(last, start) });
    }
    parts.push({ type: "link", href: safe, children: [{ type: "text", text: href }] });
    last = start + href.length;
  }
  if (last < text.length) {
    parts.push({ type: "text", text: text.slice(last) });
  }
  return parts.length > 0 ? parts : [{ type: "text", text }];
}

function trimAutolink(raw: string): string {
  return raw.replace(/[.,;:!?]+$/g, "");
}

function looksLikeLinkText(visible: string, href: string): boolean {
  if (visible === href) {
    return true;
  }
  return visible.startsWith("/") || /^https?:\/\//i.test(visible);
}

function shortChatLinkLabel(href: string, origin: string): string {
  const internal = internalChatPath(href, origin);
  if (internal) {
    return shortInternalLabel(internal);
  }
  try {
    const url = new URL(href);
    const host = url.hostname.replace(/^www\./, "");
    const rest = `${url.pathname}${url.search}`.replace(/\/$/, "");
    if (!rest) {
      return host;
    }
    const compact = `${host}${rest}`;
    return compact.length > 32 ? host : compact;
  } catch {
    return href;
  }
}

function internalChatPath(href: string, origin: string): string | null {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return href;
  }
  try {
    const url = new URL(href);
    if (url.origin === origin) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
  } catch {
    return null;
  }
  return null;
}

function shortInternalLabel(path: string): string {
  const pathname = path.split("?")[0]?.split("#")[0] ?? path;
  const projectId = projectIdFromPath(pathname);
  if (projectId) {
    return `Project ${projectId}`;
  }
  const page = pageForPath(pathname);
  if (page !== "missing") {
    return pageTitle(page);
  }
  const parts = pathname.split("/").filter((part) => part.length > 0);
  return parts.at(-1) ?? pathname;
}
