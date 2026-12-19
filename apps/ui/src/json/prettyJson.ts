export function prettyJson(text: string): string | null {
  const clipped = text.endsWith("…");
  const source = clipped ? text.slice(0, -1) : text;
  const pretty = prettyValidJson(source);
  if (pretty) {
    return clipped ? `${pretty}…` : pretty;
  }
  return indentJsonLike(source, clipped);
}

export function prettyValidJson(text: string): string | null {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return null;
  }
}

export function looksLikeJson(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function indentJsonLike(source: string, clipped: boolean): string | null {
  if (!source.startsWith("{") && !source.startsWith("[")) {
    return null;
  }
  let indent = 0;
  let inString = false;
  let escaped = false;
  let out = "";
  for (const char of source) {
    if (inString) {
      out += char;
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
      continue;
    }
    if (char === "{" || char === "[") {
      indent += 1;
      out += `${char}\n${"  ".repeat(indent)}`;
      continue;
    }
    if (char === "}" || char === "]") {
      indent = Math.max(0, indent - 1);
      out += `\n${"  ".repeat(indent)}${char}`;
      continue;
    }
    if (char === ",") {
      out += `,\n${"  ".repeat(indent)}`;
      continue;
    }
    if (char === ":") {
      out += ": ";
      continue;
    }
    if (char !== " " && char !== "\n" && char !== "\t") {
      out += char;
    }
  }
  return clipped ? `${out}…` : out;
}
