export type ContextPolicy = {
  window: number;
  output: number;
  threshold: number;
  parallel: number;
  queue: number;
  outputParameter: "max_tokens" | "max_completion_tokens";
  requestsPerMinute: number;
  userDailyTokens: number;
  totalDailyTokens: number;
};

function integer(value: string | undefined, fallback: number, min: number, max: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid LLM limit: expected an integer between ${min} and ${max}`);
  }
  return parsed;
}

export function contextPolicy(env: NodeJS.ProcessEnv = process.env): ContextPolicy {
  const window = integer(env.LLM_CONTEXT_WINDOW, 16384, 2048, 2_000_000);
  const output = integer(env.LLM_MAX_OUTPUT_TOKENS, Math.min(2048, Math.floor(window / 4)), 128, Math.floor(window / 2));
  const outputParameter = env.LLM_OUTPUT_TOKEN_PARAMETER ?? "max_tokens";
  if (outputParameter !== "max_tokens" && outputParameter !== "max_completion_tokens") {
    throw new Error("Invalid LLM_OUTPUT_TOKEN_PARAMETER");
  }
  return {
    window, output, outputParameter,
    requestsPerMinute: integer(env.LLM_USER_REQUESTS_PER_MINUTE, 12, 0, 10000),
    userDailyTokens: integer(env.LLM_USER_DAILY_TOKENS, 0, 0, 1_000_000_000),
    totalDailyTokens: integer(env.LLM_TOTAL_DAILY_TOKENS, 0, 0, 1_000_000_000),
    threshold: Math.floor(window * 0.75),
    parallel: integer(env.LLM_MAX_CONCURRENT_REQUESTS, 1, 1, 128),
    queue: integer(env.LLM_MAX_QUEUE, 32, 0, 10000),
  };
}

/** Conservative estimate for mixed text and JSON. Provider usage remains authoritative. */
export function estimateTokens(value: unknown): number {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return Math.ceil(Math.max(text.length / 2, Buffer.byteLength(text, "utf8") / 3)) + 8;
}

export function clipText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars) + "\n[Content truncated]";
}

export function fitText(text: string, budget: number): string {
  if (estimateTokens(text) <= budget) return text;
  let low = 0, high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (estimateTokens(text.slice(0, mid) + "\n[Truncated]") <= budget) low = mid;
    else high = mid - 1;
  }
  return text.slice(0, low) + "\n[Truncated]";
}

export class AgentLimitError extends Error {
  retrySafe: boolean;
  usage?: { input: number; output: number };
  constructor(public readonly code: "context_limit" | "queue_full" | "conversation_busy" | "request_failed" | "provider_limit" | "tool_limit" | "output_limit" | "quota_limit" | "rate_limit" | "usage_unavailable", message: string) {
    super(message);
    this.name = "AgentLimitError";
    this.retrySafe = code === "queue_full" || code === "provider_limit" || code === "quota_limit" || code === "rate_limit";
  }
}

/** Per-process admission control. Waiting requests are bounded. */
export class ModelGate {
  private active = 0;
  private waiting: (() => void)[] = [];
  constructor(private readonly parallel: number, private readonly maxQueue: number) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.active >= this.parallel) {
      if (this.waiting.length >= this.maxQueue) {
        throw new AgentLimitError("queue_full", "Merlin is busy. The request queue is full. Try again later.");
      }
      await new Promise<void>((resolve, reject) => {
        const resume = () => { clearTimeout(timer); resolve(); };
        const timer = setTimeout(() => {
          const index = this.waiting.indexOf(resume);
          if (index >= 0) this.waiting.splice(index, 1);
          reject(new AgentLimitError("queue_full", "The model queue wait timed out. Try again later."));
        }, 30_000);
        this.waiting.push(resume);
      });
    } else {
      this.active++;
    }
    try {
      return await work();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }
}
