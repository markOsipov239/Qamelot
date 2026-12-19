import type { SuperadminStore } from "./auth.store.js";

export async function ensureSuperadmin(
  store: SuperadminStore,
  credentials: { username: string; password: string },
  hashPassword: (password: string) => Promise<string>,
): Promise<{ created: boolean }> {
  const existing = await store.findLocalUser(credentials.username);
  if (existing) {
    return { created: false };
  }
  await store.createLocalSuperadmin({
    username: credentials.username,
    passwordHash: await hashPassword(credentials.password),
  });
  return { created: true };
}
