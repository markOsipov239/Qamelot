import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Put,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { loginRequestSchema, rulesSchema, userWriteSchema } from "@qamelot/contracts";
import type { Response } from "express";

import { isDatabaseUnavailable } from "../db/unavailable.js";
import { DirectoryStore, UsernameTakenError } from "../directory/directory.store.js";
import { AuthService, InvalidCredentialsError } from "./auth.service.js";
import { clearSessionCookie, readCookie, sessionCookie, sessionCookieName } from "./cookies.js";
import { hashPassword } from "./password.js";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly directory: DirectoryStore,
  ) {}

  @Post("login")
  @HttpCode(200)
  async login(@Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    const parsed = loginRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Некорректный запрос");
    }
    try {
      const session = await this.auth.login(parsed.data.username, parsed.data.password);
      response.append("Set-Cookie", sessionCookie(session.token, session.expiresAt));
      return session.user;
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        throw new UnauthorizedException("Invalid username or password");
      }
      if (isDatabaseUnavailable(error)) {
        throw new ServiceUnavailableException("Database unavailable");
      }
      throw error;
    }
  }

  @Get("me")
  async me(@Headers("cookie") cookie: string | undefined) {
    const session = await this.open(cookie);
    return session.user;
  }

  @Put("me")
  async saveMe(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await this.open(cookie);
    const parsed = userWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`).join("; "));
    }
    try {
      const password = parsed.data.password?.trim() ? await hashPassword(parsed.data.password) : undefined;
      const profile = await this.directory.updateUser(session.userId, parsed.data, password);
      if (!profile) {
        throw new UnauthorizedException();
      }
      const current = await this.auth.currentUser(this.token(cookie));
      return current ?? profile;
    } catch (error) {
      if (error instanceof UsernameTakenError) {
        throw new BadRequestException(error.message);
      }
      if (isDatabaseUnavailable(error)) {
        throw new ServiceUnavailableException("Database unavailable");
      }
      throw error;
    }
  }

  @Get("me/roles")
  async myRoles(@Headers("cookie") cookie: string | undefined) {
    const session = await this.open(cookie);
    const roles = await this.directory.getUserRoles(session.userId);
    if (!roles) {
      throw new UnauthorizedException();
    }
    return roles;
  }

  @Get("rules")
  async rules(@Headers("cookie") cookie: string | undefined) {
    const session = await this.open(cookie);
    return { rules: session.rules };
  }

  @Put("rules")
  async saveRules(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await this.open(cookie);
    const parsed = rulesSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    const rules = await this.auth.saveRules(this.token(cookie), parsed.data.rules);
    if (rules === null) {
      throw new UnauthorizedException();
    }
    return { rules };
  }

  @Post("logout")
  @HttpCode(200)
  async logout(
    @Headers("cookie") cookie: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = readCookie(cookie, sessionCookieName);
    if (token) {
      await this.auth.logout(token);
    }
    response.append("Set-Cookie", clearSessionCookie());
    return { ok: true };
  }

  private token(cookie: string | undefined): string {
    const token = readCookie(cookie, sessionCookieName);
    if (!token) {
      throw new UnauthorizedException();
    }
    return token;
  }

  private async open(cookie: string | undefined) {
    try {
      const session = await this.auth.openSession(this.token(cookie));
      if (!session) {
        throw new UnauthorizedException();
      }
      return session;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      if (isDatabaseUnavailable(error)) {
        throw new ServiceUnavailableException("Database unavailable");
      }
      throw error;
    }
  }
}
