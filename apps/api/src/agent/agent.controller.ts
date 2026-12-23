import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpException,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  ServiceUnavailableException,
} from "@nestjs/common";
import { chatRequestSchema, rulesSchema } from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { readCookie, sessionCookieName } from "../auth/cookies.js";
import { requireSession } from "../auth/session.js";
import { AgentService, AgentUnavailableError } from "./agent.service.js";
import { TokenUsageStore } from "./token-usage.store.js";
import { ConversationNotFound, ConversationStore } from "./conversation.store.js";
import { AgentLimitError } from "./context-budget.js";

@Controller("agent")
export class AgentController {
  constructor(
    private readonly agent: AgentService,
    private readonly auth: AuthService,
    private readonly usage: TokenUsageStore,
    private readonly conversations: ConversationStore,
  ) {}

  @Post("conversations")
  async createConversation(@Headers("cookie") cookie: string | undefined) {
    const session = await this.requireSession(cookie);
    return { id: await this.conversations.create(session.userId) };
  }

  @Get("conversations")
  async listConversations(@Headers("cookie") cookie: string | undefined) {
    const session = await this.requireSession(cookie);
    return this.conversations.list(session.userId);
  }

  @Get("conversations/:id")
  async readConversation(@Headers("cookie") cookie: string | undefined, @Param("id") id: string) {
    const session = await this.requireSession(cookie);
    this.requireUuid(id);
    try {
      return await this.conversations.display(id, session.userId);
    } catch (error) { return this.conversationError(error); }
  }

  @Post("conversations/:id/messages")
  async sendConversation(@Headers("cookie") cookie: string | undefined, @Param("id") id: string, @Body() body: unknown) {
    const session = await this.requireSession(cookie);
    this.requireUuid(id);
    const data = body as { content?: unknown; requestId?: unknown; view?: unknown; crown?: unknown } | null;
    if (!data || typeof data.content !== "string" || !data.content.trim() || data.content.length > 12000 ||
      typeof data.requestId !== "string") {
      throw new HttpException({ code: "invalid_message", message: "Enter a message of up to 12,000 characters." }, 400);
    }
    this.requireUuid(data.requestId);
    const parsed = chatRequestSchema.safeParse({ messages: [{ role: "user", content: data.content }], view: data.view, crown: data.crown });
    if (!parsed.success) throw new BadRequestException("Invalid request");
    try {
      return await this.conversations.respond(id, session.userId, data.requestId, data.content.trim(),
        (messages, summary, onCompact) => this.agent.reply({
          session, token: readCookie(cookie, sessionCookieName) ?? "",
          role: session.user.effectiveRole?.roleKey ?? "none", userRules: session.rules,
          messages, view: parsed.data.view, crown: parsed.data.crown, summary, onCompact,
        }));
    } catch (error) {
      if (error instanceof AgentUnavailableError) throw new ServiceUnavailableException({
        code: "model_unavailable", message: "Merlin could not reach the model. Check whether any requested actions completed before sending again.",
      });
      return this.conversationError(error);
    }
  }

  private requireUuid(id: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new BadRequestException("Invalid ID");
    }
  }

  private conversationError(error: unknown): never {
    if (error instanceof ConversationNotFound) throw new NotFoundException("Conversation not found");
    if (error instanceof AgentLimitError) {
      throw new HttpException({ code: error.code, message: error.message },
        error.code === "queue_full" || error.code === "provider_limit" || error.code === "quota_limit" ? 429 : 409);
    }
    throw error;
  }

  @Get("usage/users")
  async usageUsers(@Headers("cookie") cookie: string | undefined, @Query("q") query: unknown) {
    const session = await this.requireSession(cookie);
    if (!session.user.access.globalAdmin) throw new ForbiddenException("Global admin only");
    if (typeof query !== "string" || query.trim().length < 1 || query.trim().length > 100) return [];
    return this.usage.findUsers(query.trim());
  }

  @Get("usage")
  async tokenUsage(@Headers("cookie") cookie: string | undefined, @Query("from") from: unknown, @Query("to") to: unknown, @Query("timeZone") zone: unknown, @Query("userId") selectedUser: unknown) {
    const session = await this.requireSession(cookie);
    if (!session.user.access.globalAdmin) throw new ForbiddenException("Global admin only");
    const parse = (value: unknown) => typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)
      ? new Date(value) : new Date(NaN);
    const start = parse(from);
    const end = parse(to);
    const span = end.getTime() - start.getTime();
    if (!Number.isFinite(span) || span <= 0 || span > 367 * 86400000) {
      throw new BadRequestException("Invalid period");
    }
    const timeZone = zone === undefined ? "UTC" : zone;
    if (typeof timeZone !== "string" || timeZone.length > 100) throw new BadRequestException("Invalid time zone");
    try {
      new Intl.DateTimeFormat("en", { timeZone });
    } catch {
      throw new BadRequestException("Invalid time zone");
    }
    if (selectedUser !== undefined && (typeof selectedUser !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selectedUser))) {
      throw new BadRequestException("Invalid user ID");
    }
    return this.usage.report(start, end, timeZone, typeof selectedUser === "string" ? selectedUser : null);
  }

  @Get()
  async get(@Headers("cookie") cookie: string | undefined) {
    await this.requireSession(cookie);
    return this.agent.settings();
  }

  @Put("rules")
  async saveRules(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await this.requireSession(cookie);
    if (!session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    const parsed = rulesSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    return this.agent.saveRules(parsed.data.rules);
  }

  private requireSession(cookie: string | undefined) {
    return requireSession(this.auth, cookie);
  }
}
