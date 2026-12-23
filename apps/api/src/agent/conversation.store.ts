import { randomUUID } from "node:crypto";
import type { ChatMessage, ChatReply } from "@qamelot/contracts";
import type { Pool } from "pg";
import { AgentLimitError, contextPolicy, type ContextPolicy } from "./context-budget.js";

export class ConversationNotFound extends Error {}

type StoredMessage = ChatMessage & { id: string };

export class ConversationStore {
  constructor(private readonly pool: Pool, private readonly policy: ContextPolicy = contextPolicy()) {}

  private async admit(userId: string) {
    const { requestsPerMinute, userDailyTokens, totalDailyTokens } = this.policy;
    if (userDailyTokens || totalDailyTokens) {
      const usage = await this.pool.query<{ personal: string; total: string }>(`
        SELECT COALESCE(SUM(input_tokens + output_tokens) FILTER (WHERE user_id = $1), 0)::text AS personal,
          COALESCE(SUM(input_tokens + output_tokens), 0)::text AS total
        FROM llm_token_usage WHERE created_at >= (date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`, [userId]);
      const row = usage.rows[0];
      if ((userDailyTokens && Number(row.personal) >= userDailyTokens) || (totalDailyTokens && Number(row.total) >= totalDailyTokens)) {
        throw new AgentLimitError("quota_limit", "The daily token budget has been reached. Try again after the UTC day resets.");
      }
    }
    if (requestsPerMinute) {
      const rate = await this.pool.query(`INSERT INTO agent_rate_windows(user_id, minute, requests)
        VALUES ($1, date_trunc('minute', now()), 1)
        ON CONFLICT (user_id, minute) DO UPDATE SET requests = agent_rate_windows.requests + 1
        WHERE agent_rate_windows.requests < $2 RETURNING requests`, [userId, requestsPerMinute]);
      if (!rate.rowCount) throw new AgentLimitError("rate_limit", "The per-minute request limit has been reached. Try again next minute.");
      await this.pool.query("DELETE FROM agent_rate_windows WHERE user_id = $1 AND minute < now() - interval '2 days'", [userId]);
    }
  }

  async create(userId: string): Promise<string> {
    const id = randomUUID();
    await this.pool.query("INSERT INTO agent_conversations(id, user_id) VALUES ($1, $2)", [id, userId]);
    return id;
  }

  async list(userId: string) {
    const result = await this.pool.query<{ id: string; title: string }>(`
      SELECT c.id, COALESCE((SELECT left(m.content, 80) FROM agent_conversation_messages m
        WHERE m.conversation_id = c.id AND m.role = 'user' ORDER BY m.id LIMIT 1), 'New chat') AS title
      FROM agent_conversations c WHERE c.user_id = $1 ORDER BY c.updated_at DESC LIMIT 30`, [userId]);
    return result.rows;
  }

  private async owned(id: string, userId: string) {
    const result = await this.pool.query<{ summary: string; summary_through: string }>(
      "SELECT summary, summary_through FROM agent_conversations WHERE id = $1 AND user_id = $2", [id, userId],
    );
    if (!result.rows[0]) throw new ConversationNotFound();
    return result.rows[0];
  }

  async display(id: string, userId: string) {
    await this.owned(id, userId);
    const result = await this.pool.query<StoredMessage>(
      `SELECT * FROM (SELECT id, role, content FROM agent_conversation_messages
        WHERE conversation_id = $1 ORDER BY id DESC LIMIT 200) recent ORDER BY id`, [id],
    );
    return { messages: result.rows.map(({ role, content }) => ({ role, content })), displayLimit: 200 };
  }

  async respond(
    id: string, userId: string, requestId: string, content: string,
    reply: (messages: ChatMessage[], summary: string, compact: (summary: string, consumed: number) => Promise<void>) => Promise<ChatReply>,
  ): Promise<ChatReply> {
    await this.owned(id, userId);
    const prior = await this.pool.query<{ status: string; response: ChatReply | null }>(
      "SELECT status, response FROM agent_conversation_requests WHERE conversation_id = $1 AND request_id = $2", [id, requestId],
    );
    if (prior.rows[0]?.status === "done" && prior.rows[0].response) return prior.rows[0].response;
    if (prior.rows[0]?.status === "failed") {
      throw new AgentLimitError("request_failed", "This request failed previously. Check whether any actions completed before sending it again.");
    }
    // Recover abandoned requests after the maximum model and tool deadline.
    await this.pool.query(`UPDATE agent_conversation_requests SET status = 'failed'
      WHERE conversation_id = $1 AND status = 'processing' AND created_at < now() - interval '30 minutes'`, [id]);
    const claim = await this.pool.query(`INSERT INTO agent_conversation_requests(conversation_id, request_id, status)
      VALUES ($1, $2, 'processing') ON CONFLICT DO NOTHING RETURNING request_id`, [id, requestId]);
    if (!claim.rowCount) throw new AgentLimitError("conversation_busy", "This conversation is already processing a request. Wait for it to finish.");
    try {
      try { await this.admit(userId); }
      catch (error) {
        if (error instanceof AgentLimitError && (error.code === "quota_limit" || error.code === "rate_limit")) {
          await this.pool.query("DELETE FROM agent_conversation_requests WHERE conversation_id = $1 AND request_id = $2", [id, requestId]);
        }
        throw error;
      }
      const conversation = await this.owned(id, userId);
      const history = await this.pool.query<StoredMessage>(`SELECT id, role, content FROM agent_conversation_messages
        WHERE conversation_id = $1 AND id > $2 ORDER BY id LIMIT 1001`, [id, conversation.summary_through]);
      if (history.rows.length > 1000) throw new AgentLimitError("context_limit", "This conversation is too long. Start a new chat.");
      const messages: ChatMessage[] = history.rows.map(({ role, content: text }) => ({ role, content: text }));
      messages.push({ role: "user", content });
      const result = await reply(messages, conversation.summary, async (summary, consumed) => {
        const through = history.rows[consumed - 1]?.id;
        if (!through) return;
        await this.pool.query("UPDATE agent_conversations SET summary = $2, summary_through = $3 WHERE id = $1", [id, summary, through]);
      });
      const client = await this.pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`INSERT INTO agent_conversation_messages(conversation_id, role, content)
          VALUES ($1, 'user', $2), ($1, 'assistant', $3)`, [id, content, result.message.content]);
        await client.query("UPDATE agent_conversations SET updated_at = now() WHERE id = $1", [id]);
        await client.query(`UPDATE agent_conversation_requests SET status = 'done', response = $3::jsonb
          WHERE conversation_id = $1 AND request_id = $2`, [id, requestId, JSON.stringify(result)]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally { client.release(); }
      return result;
    } catch (error) {
      if (error instanceof AgentLimitError && error.retrySafe) {
        await this.pool.query("DELETE FROM agent_conversation_requests WHERE conversation_id = $1 AND request_id = $2 AND status = 'processing'", [id, requestId]);
      } else {
        await this.pool.query(`UPDATE agent_conversation_requests SET status = 'failed'
          WHERE conversation_id = $1 AND request_id = $2 AND status = 'processing'`, [id, requestId]);
      }
      throw error;
    }
  }
}
