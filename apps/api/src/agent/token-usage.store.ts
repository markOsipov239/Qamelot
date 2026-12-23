import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { TokenUsage } from "./chat-client.js";

export class TokenUsageStore {
  private readonly provider: string;
  private readonly prices: { input: number; output: number } | null;

  constructor(private readonly pool: Pool, env: NodeJS.ProcessEnv = process.env) {
    this.provider = env.LLM_PROVIDER?.trim() || "openai-compatible";
    const input = env.LLM_INPUT_USD_PER_MILLION?.trim();
    const output = env.LLM_OUTPUT_USD_PER_MILLION?.trim();
    if (Boolean(input) !== Boolean(output) || (input && (!Number.isFinite(Number(input)) || Number(input) < 0)) ||
      (output && (!Number.isFinite(Number(output)) || Number(output) < 0))) {
      throw new Error("Set both LLM token prices to nonnegative numbers or leave both empty");
    }
    this.prices = input && output ? { input: Number(input), output: Number(output) } : null;
  }

  async record(userId: string, model: string, usage: TokenUsage): Promise<void> {
    await this.pool.query(
      `INSERT INTO llm_token_usage (id, user_id, model, kind, input_tokens, output_tokens, provider, estimated_cost_usd)
       VALUES ($1, $2, $3, 'chat', $4, $5, $6, $7)`,
      [randomUUID(), userId, model, usage.input, usage.output, this.provider,
        this.prices ? (usage.input * this.prices.input + usage.output * this.prices.output) / 1_000_000 : null],
    );
  }

  async findUsers(query: string) {
    const result = await this.pool.query<{ id: string; username: string; display_name: string; avatar: string; email: string }>(
      `SELECT id, username, display_name, avatar, email FROM users
       WHERE strpos(lower(concat_ws(' ', username, display_name, email)), lower($1)) > 0
       ORDER BY display_name, username LIMIT 15`, [query],
    );
    return result.rows.map((row) => ({ id: row.id, username: row.username, displayName: row.display_name || row.username, avatar: row.avatar, email: row.email }));
  }

  async report(from: Date, to: Date, timeZone = "UTC", userId: string | null = null) {
    const result = await this.pool.query<{
      user_id: string; username: string; display_name: string; avatar: string; input_tokens: string; output_tokens: string; requests: string;
      cost: string | null; priced: boolean;
    }>(
      `SELECT t.user_id, u.username, u.display_name, u.avatar, SUM(t.input_tokens)::text AS input_tokens,
              SUM(t.output_tokens)::text AS output_tokens, COUNT(*)::text AS requests,
              SUM(t.estimated_cost_usd)::text AS cost, bool_and(t.estimated_cost_usd IS NOT NULL) AS priced
       FROM llm_token_usage t JOIN users u ON u.id = t.user_id
       WHERE t.created_at >= $1 AND t.created_at < $2 AND ($3::uuid IS NULL OR t.user_id = $3)
       GROUP BY t.user_id, u.username, u.display_name, u.avatar ORDER BY SUM(t.input_tokens + t.output_tokens) DESC`,
      [from, to, userId],
    );
    const users = result.rows.map((row) => ({
      userId: row.user_id, displayName: row.display_name || row.username, avatar: row.avatar,
      input: Number(row.input_tokens), output: Number(row.output_tokens), requests: Number(row.requests),
      estimatedCostUsd: row.priced && row.cost !== null ? Number(row.cost) : null,
    }));
    const total = users.reduce((sum, user) => ({
      input: sum.input + user.input, output: sum.output + user.output, requests: sum.requests + user.requests,
    }), { input: 0, output: 0, requests: 0 });
    const estimatedCostUsd = users.length && users.every((user) => user.estimatedCostUsd !== null)
      ? users.reduce((sum, user) => sum + (user.estimatedCostUsd ?? 0), 0) : null;
    const daily = await this.pool.query<{ day: string; input_tokens: string; output_tokens: string }>(
      `SELECT to_char(created_at AT TIME ZONE $3, 'YYYY-MM-DD') AS day,
              SUM(input_tokens)::text AS input_tokens, SUM(output_tokens)::text AS output_tokens
       FROM llm_token_usage WHERE created_at >= $1 AND created_at < $2 AND ($4::uuid IS NULL OR user_id = $4)
       GROUP BY 1 ORDER BY 1`,
      [from, to, timeZone, userId],
    );
    return { total: { ...total, estimatedCostUsd }, users, daily: daily.rows.map((row) => ({
      day: row.day, input: Number(row.input_tokens), output: Number(row.output_tokens),
    })) };
  }
}
