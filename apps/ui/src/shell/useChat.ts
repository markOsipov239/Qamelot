import type { ChatMessage, ChatView } from "@qamelot/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { sendChat } from "../api";
import { outgoingMessages, readDraft, stepHistory, userDrafts } from "./chat";
import { storageKeys } from "./layout";

export function useChat(view: ChatView, crown: boolean) {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraftState] = useState(() => readDraft(localStorage, storageKeys.chatDraft));
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const liveDraft = useRef(draft);
  const viewRef = useRef(view);
  const crownRef = useRef(crown);
  viewRef.current = view;
  crownRef.current = crown;

  useEffect(() => {
    localStorage.setItem(storageKeys.chatDraft, draft);
  }, [draft]);

  const send = useMutation({
    mutationFn: (next: ChatMessage[]) => sendChat(next, viewRef.current, crownRef.current),
    onSuccess: (reply) => {
      setMessages((current) => [...current, reply.message]);
      void queryClient.invalidateQueries();
    },
  });

  function setDraft(value: string) {
    setHistoryIndex(null);
    liveDraft.current = value;
    setDraftState(value);
  }

  function recall(direction: "older" | "newer"): boolean {
    const stepped = stepHistory(userDrafts(messages), historyIndex, direction, liveDraft.current);
    if (!stepped) {
      return false;
    }
    if (historyIndex === null && direction === "older") {
      liveDraft.current = draft;
    }
    setHistoryIndex(stepped.index);
    setDraftState(stepped.text);
    return true;
  }

  function submit() {
    const next = outgoingMessages(messages, draft);
    if (!next || send.isPending) {
      return;
    }
    setMessages(next);
    setHistoryIndex(null);
    liveDraft.current = "";
    setDraftState("");
    send.mutate(next);
  }

  function retry() {
    if (send.isPending || messages.length === 0) {
      return;
    }
    send.mutate(messages);
  }

  return {
    messages,
    draft,
    setDraft,
    recall,
    pending: send.isPending,
    error: send.error,
    submit,
    retry,
  };
}
