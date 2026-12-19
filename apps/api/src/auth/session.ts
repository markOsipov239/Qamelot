import { ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import type { Access } from "@qamelot/contracts";

import { isDatabaseUnavailable } from "../db/unavailable.js";
import type { AuthService, OpenSession } from "./auth.service.js";
import { readCookie, sessionCookieName } from "./cookies.js";

export async function requireSession(auth: AuthService, cookie: string | undefined): Promise<OpenSession> {
  const token = readCookie(cookie, sessionCookieName);
  if (!token) {
    throw new UnauthorizedException();
  }
  try {
    const session = await auth.openSession(token);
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

export function requireGlobalAdmin(access: Access): void {
  if (!access.globalAdmin) {
    throw new UnauthorizedException("Global admin only");
  }
}
