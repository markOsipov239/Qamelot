import { z } from "zod";

import { roleScopes } from "./roles.js";

export const identityProviders = ["local", "google", "azure", "ad"] as const;

export type IdentityProvider = (typeof identityProviders)[number];

export const implementedIdentityProviders = ["local"] as const;

export type ImplementedIdentityProvider = (typeof implementedIdentityProviders)[number];

export function isImplementedProvider(
  provider: IdentityProvider,
): provider is ImplementedIdentityProvider {
  return (implementedIdentityProviders as readonly string[]).includes(provider);
}

export const loginRequestSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export const effectiveRoleSchema = z.object({
  scope: z.enum(roleScopes),
  roleKey: z.string().min(1),
});

export const accessSchema = z.object({
  superadmin: z.boolean(),
  globalAdmin: z.boolean(),
  projectIds: z.array(z.number().int().positive()),
  editorProjectIds: z.array(z.number().int().positive()).optional(),
  workerProjectIds: z.array(z.number().int().positive()),
  memberProjectIds: z.array(z.number().int().positive()),
});

export const currentUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatar: z.string(),
  effectiveRole: effectiveRoleSchema.nullable(),
  access: accessSchema,
});

export type CurrentUser = z.infer<typeof currentUserSchema>;
