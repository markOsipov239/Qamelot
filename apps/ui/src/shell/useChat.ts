import type { ChatMessage, ChatView } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { stepHistory, userDrafts } from "./chat";
import { conversationNotice, createConversation, listConversations, readConversation, sendConversation } from "./conversation-api";

type Pending = { content: string; requestId: string; userId: string };

export function useChat(view: ChatView, crown: boolean, userId: string) {
  const client = useQueryClient();
  const key = "merlin.conversation." + userId;
  const draftKey = "merlin.draft." + userId;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraftState] = useState(() => localStorage.getItem(draftKey) ?? "");
  const [notices, setNotices] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const active = useRef<string | null>(null);
  const pending = useRef<Pending | null>(null);
  const generation = useRef(0);
  const liveDraft = useRef(draft);
  const viewRef = useRef(view);
  const crownRef = useRef(crown);
  viewRef.current = view;
  crownRef.current = crown;

  const history = useQuery({
    queryKey: ["merlin-conversations", userId], queryFn: listConversations, enabled: historyOpen, retry: false,
  });
  const send = useMutation({
    mutationFn: async (request: Pending) => {
      if (!active.current) {
        const id = await createConversation();
        active.current = id;
        localStorage.setItem(key, id);
      }
      return sendConversation(active.current, request.requestId, request.content, viewRef.current, crownRef.current);
    },
    onSuccess: (reply, request) => {
      if (request.userId !== userId) return;
      setMessages((current) => [...current, reply.message]);
      setNotices((reply.notices ?? []).map(conversationNotice));
      pending.current = null;
      void client.invalidateQueries({ queryKey: ["merlin-conversations", userId] });
    },
  });

  async function load(id: string | null) {
    const current = ++generation.current;
    active.current = id;
    pending.current = null;
    setMessages([]);
    setNotices([]);
    setLoadError(null);
    send.reset();
    setLoading(Boolean(id));
    if (id) {
      try {
        const items = await readConversation(id);
        if (current === generation.current) {
          setMessages(items);
          if (items.length === 200) setNotices(["Показаны последние 200 сообщений."]);
        }
      } catch (error) {
        if (current === generation.current) setLoadError(error instanceof Error ? error.message : "Не удалось загрузить диалог.");
      } finally { if (current === generation.current) setLoading(false); }
    }
  }

  useEffect(() => {
    setDraftState(localStorage.getItem(draftKey) ?? "");
    liveDraft.current = localStorage.getItem(draftKey) ?? "";
    void load(localStorage.getItem(key));
    return () => { generation.current++; };
    // The storage keys change with the signed-in user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, draftKey]);

  function setDraft(value: string) {
    setHistoryIndex(null);
    liveDraft.current = value;
    setDraftState(value);
    localStorage.setItem(draftKey, value);
  }

  function recall(direction: "older" | "newer"): boolean {
    const stepped = stepHistory(userDrafts(messages), historyIndex, direction, liveDraft.current);
    if (!stepped) return false;
    setHistoryIndex(stepped.index);
    setDraftState(stepped.text);
    return true;
  }

  function submit() {
    const content = draft.trim();
    if (!content || loading || send.isPending || pending.current || content.length > 12000) return;
    const request = { content, requestId: crypto.randomUUID(), userId };
    pending.current = request;
    setMessages((current) => [...current, { role: "user", content }]);
    setNotices([]);
    setDraft("");
    send.mutate(request);
  }

  function retry() {
    if (!send.isPending && pending.current) send.mutate(pending.current);
  }

  function editFailed() {
    if (send.isPending || !pending.current) return;
    setDraft(pending.current.content);
    setMessages((current) => current.slice(0, -1));
    pending.current = null;
    send.reset();
    setNotices(["Перед повторной отправкой проверьте, не были ли уже выполнены действия."]);
  }

  function select(id: string | null) {
    if (send.isPending) return;
    if (id) localStorage.setItem(key, id);
    else localStorage.removeItem(key);
    setHistoryOpen(false);
    void load(id);
  }

  return {
    messages, draft, setDraft, recall, submit, retry, editFailed, select,
    pending: send.isPending || loading, error: send.error,
    notices, loadError, history, historyOpen, setHistoryOpen,
  };
}
