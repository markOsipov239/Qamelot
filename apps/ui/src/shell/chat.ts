import type { ChatMessage } from "@qamelot/contracts";

export function outgoingMessages(history: readonly ChatMessage[], text: string): ChatMessage[] | null {
  const content = text.trim();
  if (!content) {
    return null;
  }
  return [...history, { role: "user", content }];
}

export function userDrafts(messages: readonly ChatMessage[]): string[] {
  return messages.filter((message) => message.role === "user").map((message) => message.content);
}

/** `index` is null while the field still holds the live draft. */
export function stepHistory(
  drafts: readonly string[],
  index: number | null,
  direction: "older" | "newer",
  liveDraft: string,
): { index: number | null; text: string } | null {
  if (drafts.length === 0) {
    return null;
  }
  if (direction === "older") {
    const next = index === null ? drafts.length - 1 : index - 1;
    if (next < 0) {
      return null;
    }
    return { index: next, text: drafts[next] ?? "" };
  }
  if (index === null) {
    return null;
  }
  if (index >= drafts.length - 1) {
    return { index: null, text: liveDraft };
  }
  return { index: index + 1, text: drafts[index + 1] ?? "" };
}

export function readDraft(storage: Pick<Storage, "getItem">, key: string): string {
  return storage.getItem(key) ?? "";
}
