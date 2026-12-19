import { accessFrom, adminRoleKey, effectiveRole, projectAdminRoleKey, type CurrentUser } from "@qamelot/contracts";

import { hashSessionToken, newSessionToken } from "./token.js";
import type { AuthStore } from "./auth.store.js";

const sessionDays = 7;

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid username or password");
  }
}

export type LoginResult = {
  token: string;
  expiresAt: Date;
  user: CurrentUser;
};

export type OpenSession = {
  userId: string;
  rules: string;
  user: CurrentUser;
};

type Passwords = {
  verify(password: string, stored: string): Promise<boolean>;
};

export class AuthService {
  constructor(
    private readonly store: AuthStore,
    private readonly passwords: Passwords,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async login(username: string, password: string): Promise<LoginResult> {
    const user = await this.store.findLocalUser(username);
    const matches = user ? await this.passwords.verify(password, user.passwordHash) : false;
    if (!user || !matches) {
      throw new InvalidCredentialsError();
    }

    const token = newSessionToken();
    const expiresAt = new Date(this.now().getTime() + sessionDays * 24 * 60 * 60 * 1000);
    await this.store.createSession(user.id, hashSessionToken(token), expiresAt);
    const current = await this.currentUser(token);
    if (!current) {
      throw new Error("Сессия не сохранилась");
    }
    return { token, expiresAt, user: current };
  }

  async openSession(token: string): Promise<OpenSession | null> {
    const session = await this.store.findSession(hashSessionToken(token), this.now());
    if (!session) {
      return null;
    }
    const fromRoles = accessFrom(session.assignments);
    const access = {
      ...fromRoles,
      memberProjectIds: [...new Set([...fromRoles.memberProjectIds, ...session.memberProjectIds])],
    };
    const role = effectiveRole(session.assignments);
    const effective =
      role ??
      (access.globalAdmin
        ? { scope: "global" as const, roleKey: access.superadmin ? "superadmin" : adminRoleKey }
        : access.projectIds.length > 0
          ? { scope: "project" as const, roleKey: projectAdminRoleKey }
          : null);
    return {
      userId: session.userId,
      rules: session.rules,
      user: {
        id: session.userId,
        username: session.username,
        displayName: session.displayName || session.username,
        avatar: session.avatar,
        effectiveRole: effective ? { scope: effective.scope, roleKey: effective.roleKey } : null,
        access,
      },
    };
  }

  async currentUser(token: string): Promise<CurrentUser | null> {
    const session = await this.openSession(token);
    return session?.user ?? null;
  }

  async saveRules(token: string, rules: string): Promise<string | null> {
    const session = await this.openSession(token);
    if (!session) {
      return null;
    }
    await this.store.saveUserRules(session.userId, rules);
    return rules;
  }

  async logout(token: string): Promise<void> {
    await this.store.deleteSession(hashSessionToken(token));
  }
}
