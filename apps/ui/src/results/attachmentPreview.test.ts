import assert from "node:assert/strict";
import test from "node:test";

import {
  attachmentCanPreview,
  attachmentExtension,
  attachmentHref,
  attachmentPreviewKind,
  attachmentPreviewSnippet,
  formatAttachmentText,
  resultPanelAttachments,
  resultPanelLogs,
} from "./attachmentPreview.ts";

test("preview kind follows the file extension and then the content type", () => {
  assert.equal(attachmentExtension("shots/Fail.PNG"), "png");
  assert.equal(attachmentPreviewKind({ fileName: "shot-1.png", contentType: "image/png", kind: "image" }), "image");
  assert.equal(attachmentPreviewKind({ fileName: "notes.txt", contentType: "text/plain", kind: "text" }), "text");
  assert.equal(attachmentPreviewKind({ fileName: "data.json", contentType: "application/json", kind: "text" }), "text");
  assert.equal(attachmentPreviewKind({ fileName: "page.html", contentType: "text/html", kind: "text" }), "text");
  assert.equal(attachmentPreviewKind({ fileName: "data.xml", contentType: "application/xml", kind: "text" }), "text");
  assert.equal(attachmentPreviewKind({ fileName: "report.csv", contentType: "text/csv", kind: "text" }), "text");
  assert.equal(attachmentPreviewKind({ fileName: "blob.bin", contentType: "application/octet-stream", kind: "text" }), "file");
  assert.equal(
    attachmentPreviewKind({ fileName: "archive.zip", contentType: "application/zip", kind: "image" }),
    "file",
  );
  assert.equal(attachmentPreviewKind({ fileName: "screenshot", contentType: "image/png", kind: "image" }), "image");
  assert.equal(attachmentPreviewKind({ fileName: "notes", contentType: "text/plain", kind: "text" }), "text");
  assert.equal(attachmentCanPreview("image"), true);
  assert.equal(attachmentCanPreview("text"), true);
  assert.equal(attachmentCanPreview("file"), false);
});

test("unknown files stay download-only when neither name nor type is previewable", () => {
  assert.equal(
    attachmentPreviewKind({
      fileName: "payload.bin",
      contentType: "application/octet-stream",
      kind: "image",
    }),
    "file",
  );
  assert.equal(
    attachmentPreviewKind({
      fileName: "payload",
      contentType: "application/octet-stream",
      kind: "text",
    }),
    "text",
  );
});

test("logs stay in the log panel and other files go to attachments", () => {
  const files = [
    { id: "1", kind: "log" as const, fileName: "TestLog.txt", contentType: "text/plain", size: 10 },
    { id: "2", kind: "image" as const, fileName: "shot-1.png", contentType: "image/png", size: 20 },
    { id: "3", kind: "text" as const, fileName: "data.json", contentType: "application/json", size: 30 },
  ];
  assert.deepEqual(
    resultPanelLogs(files).map((file) => file.fileName),
    ["TestLog.txt"],
  );
  assert.deepEqual(
    resultPanelAttachments(files).map((file) => file.fileName),
    ["shot-1.png", "data.json"],
  );
});

test("json preview is pretty-printed and a long snippet is cut", () => {
  assert.equal(formatAttachmentText("data.json", "{\"ok\":true}"), "{\n  \"ok\": true\n}");
  assert.equal(formatAttachmentText("notes.txt", "{\"ok\":true}"), "{\"ok\":true}");
  assert.equal(formatAttachmentText("data.json", "not-json"), "not-json");
  assert.equal(attachmentPreviewSnippet("one   two"), "one two");
  assert.equal(attachmentPreviewSnippet("abcdef", 4), "abcd…");
  assert.equal(attachmentHref(7, "att-1"), "/api/v1/projects/7/attachments/att-1");
});
