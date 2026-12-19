import { looksLikeJson, prettyJson } from "../json/prettyJson.ts";

const httpJsonPattern = /^(.*?\s\d{3}\s+)([\[{][\s\S]*)$/;

export function formatLogMessage(message: string): string {
  const split = splitLogJson(message);
  if (!split) {
    return message;
  }
  const pretty = prettyJson(split.json);
  return pretty ? `${split.prefix}${pretty}` : message;
}

function splitLogJson(message: string): { prefix: string; json: string } | null {
  const http = httpJsonPattern.exec(message);
  if (http?.[1] && http[2]) {
    return { prefix: http[1], json: http[2] };
  }
  const trimmed = message.trim();
  if (looksLikeJson(trimmed)) {
    const start = message.indexOf(trimmed[0] ?? "");
    return { prefix: message.slice(0, start), json: trimmed };
  }
  return null;
}
