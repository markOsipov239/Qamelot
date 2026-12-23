import { chatReplySchema, type ChatMessage, type ChatView } from "@qamelot/contracts";

const messages: Record<string, string> = {
  context_limit: "Контекст переполнен. Сократите запрос или начните новый чат.",
  queue_full: "Очередь Мерлика заполнена. Попробуйте позже.",
  conversation_busy: "Этот диалог уже обрабатывается. Дождитесь завершения.",
  provider_limit: "Провайдер модели перегружен или достигнут лимит запросов. Попробуйте позже.",
  tool_limit: "Достигнут лимит вызовов инструментов. Уточните запрос и проверьте выполненные действия.",
  request_failed: "Предыдущая попытка не завершилась. Проверьте выполненные действия перед повтором.",
  model_unavailable: "Модель недоступна. Проверьте подключение и выполненные действия перед повтором.",
  invalid_message: "Сообщение должно содержать от 1 до 12 000 символов.",
  output_limit: "Модель достигла лимита ответа. Уточните задачу или попросите более короткий ответ. Проверьте выполненные действия.",
  quota_limit: "Достигнут дневной бюджет токенов. Повторите после 00:00 UTC или обратитесь к администратору.",
  rate_limit: "Слишком много запросов за минуту. Повторите в следующую минуту.",
  usage_unavailable: "Сервер не смог получить или записать расход токенов. Дневной лимит требует этих данных. Обратитесь к администратору.",
};

async function request(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try { response = await fetch("/api/v1/agent/conversations" + path, init); }
  catch { throw new Error("Нет связи с сервером. Повторите запрос с тем же идентификатором."); }
  const body = await response.json().catch(() => null) as { code?: string; message?: string } | null;
  if (!response.ok) throw new Error((body?.code && messages[body.code]) || body?.message || "Не удалось выполнить запрос.");
  return body;
}

export function conversationNotice(text: string): string {
  const translations: Record<string, string> = {
    "Earlier messages were summarized to keep the conversation within the context limit.": "Ранние сообщения сжаты в резюме из-за ограничения контекста. Полная история сохранена.",
    "History was shortened using excerpts because automatic summarization was unavailable.": "Модель не смогла создать резюме. Вместо него использованы сокращённые фрагменты истории.",
    "Some tool results were shortened. Narrow the search for more detail.": "Часть результатов поиска сокращена. Уточните запрос для получения деталей.",
  };
  return translations[text] ?? text;
}

export async function createConversation(): Promise<string> {
  const body = await request("", { method: "POST" }) as { id: string };
  return body.id;
}

export async function listConversations(): Promise<{ id: string; title: string }[]> {
  return await request("") as { id: string; title: string }[];
}

export async function readConversation(id: string): Promise<ChatMessage[]> {
  const body = await request("/" + encodeURIComponent(id)) as { messages: ChatMessage[] };
  return body.messages;
}

export async function sendConversation(id: string, requestId: string, content: string, view: ChatView, crown: boolean) {
  return chatReplySchema.parse(await request("/" + encodeURIComponent(id) + "/messages", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ requestId, content, view, crown }),
  }));
}
