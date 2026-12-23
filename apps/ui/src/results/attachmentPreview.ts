import type { TestResultAttachment } from "@qamelot/contracts";

export type AttachmentPreviewKind = "image" | "text" | "file";

const imageExtensions = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico"]);
const textExtensions = new Set([
  "txt",
  "json",
  "html",
  "htm",
  "xml",
  "csv",
  "md",
  "markdown",
  "log",
  "yml",
  "yaml",
  "css",
  "js",
  "ts",
  "tsx",
  "jsx",
  "py",
  "ini",
  "toml",
  "env",
]);

export function attachmentExtension(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) {
    return "";
  }
  return base.slice(dot + 1).toLowerCase();
}

export function attachmentPreviewKind(
  file: Pick<TestResultAttachment, "fileName" | "contentType" | "kind">,
): AttachmentPreviewKind {
  const ext = attachmentExtension(file.fileName);
  if (imageExtensions.has(ext)) {
    return "image";
  }
  if (textExtensions.has(ext)) {
    return "text";
  }
  const type = file.contentType.trim().toLowerCase();
  if (type.startsWith("image/")) {
    return "image";
  }
  if (type.startsWith("text/") || type.includes("json") || type.includes("xml") || type.includes("javascript")) {
    return "text";
  }
  if (!ext && file.kind === "image") {
    return "image";
  }
  if (!ext && (file.kind === "text" || file.kind === "log")) {
    return "text";
  }
  return "file";
}

export function attachmentCanPreview(kind: AttachmentPreviewKind): boolean {
  return kind === "image" || kind === "text";
}

export function resultPanelLogs(attachments: readonly TestResultAttachment[]): TestResultAttachment[] {
  return attachments.filter((file) => file.kind === "log");
}

export function resultPanelAttachments(attachments: readonly TestResultAttachment[]): TestResultAttachment[] {
  return attachments.filter((file) => file.kind !== "log");
}

export function formatAttachmentText(fileName: string, text: string): string {
  if (attachmentExtension(fileName) !== "json") {
    return text;
  }
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export function attachmentPreviewSnippet(text: string, limit = 280): string {
  const value = text.replace(/\s+/g, " ").trim();
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, limit)}…`;
}

export function attachmentHref(projectId: number, id: string): string {
  return `/api/v1/projects/${projectId}/attachments/${id}`;
}
