import type { RoleAssignment } from "@qamelot/contracts";

export type LocalUser = {
  id: string;
  username: string;
  passwordHash: string;
};

export type StoredSession = {
  userId: string;
  username: string;
  displayName: string;
  avatar: string;
  rules: string;
  assignments: RoleAssignment[];
  memberProjectIds: number[];
};

export interface AuthStore {
  findLocalUser(username: string): Promise<LocalUser | null>;
  createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findSession(tokenHash: string, now: Date): Promise<StoredSession | null>;
  deleteSession(tokenHash: string): Promise<void>;
  saveUserRules(userId: string, rules: string): Promise<void>;
}

export interface SuperadminStore {
  findLocalUser(username: string): Promise<{ id: string } | null>;
  createLocalSuperadmin(input: { username: string; passwordHash: string }): Promise<void>;
}
