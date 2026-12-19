import { z } from "zod";

import { projectIdSchema } from "./projects.js";

export const directoryUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  globalAdmin: z.boolean(),
  superadmin: z.boolean(),
  projectIds: z.array(projectIdSchema),
  adminProjectIds: z.array(projectIdSchema),
});

export const directorySchema = z.object({
  users: z.array(directoryUserSchema),
});

export const createUserSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(200),
});

export const globalAdminSchema = z.object({
  globalAdmin: z.boolean(),
});

export const groupSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  memberIds: z.array(z.string().uuid()),
  globalAdmin: z.boolean(),
  projectIds: z.array(projectIdSchema),
});

export const groupListSchema = z.object({
  groups: z.array(groupSchema),
});

export const groupWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const groupGrantSchema = z.object({
  globalAdmin: z.boolean(),
  projectIds: z.array(projectIdSchema),
});

export const groupMemberSchema = z.object({
  userId: z.string().uuid(),
});

export type DirectoryUser = z.infer<typeof directoryUserSchema>;
export type GroupRecord = z.infer<typeof groupSchema>;
