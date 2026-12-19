import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Post,
  Put,
  ServiceUnavailableException,
} from "@nestjs/common";
import { chatRequestSchema, rulesSchema } from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { readCookie, sessionCookieName } from "../auth/cookies.js";
import { requireSession } from "../auth/session.js";
import { AgentService, AgentUnavailableError } from "./agent.service.js";

@Controller("agent")
export class AgentController {
  constructor(
    private readonly agent: AgentService,
    private readonly auth: AuthService,
  ) {}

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

  @Post("chat")
  async chat(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await this.requireSession(cookie);
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    try {
      return await this.agent.reply({
        session,
        token: readCookie(cookie, sessionCookieName) ?? "",
        role: session.user.effectiveRole?.roleKey ?? "none",
        userRules: session.rules,
        messages: parsed.data.messages,
        view: parsed.data.view,
        crown: parsed.data.crown,
      });
    } catch (error) {
      if (error instanceof AgentUnavailableError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }

  private requireSession(cookie: string | undefined) {
    return requireSession(this.auth, cookie);
  }
}
