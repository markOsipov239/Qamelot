import { z } from "zod";

import { ruleTextSchema } from "./agent.js";

export const projectNameLimit = 120;
export const projectDescriptionLimit = 2000;
export const projectAvatarLimit = 200_000;

export const projectIdSchema = z.number().int().positive();

export function parseProjectId(value: string): number | null {
  if (!/^[1-9][0-9]*$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

export const projectWriteSchema = z.object({
  name: z.string().trim().min(1).max(projectNameLimit),
  description: z.string().trim().max(projectDescriptionLimit),
  avatar: z.string().max(projectAvatarLimit),
  rules: ruleTextSchema,
});

export const projectSchema = projectWriteSchema.extend({
  id: projectIdSchema,
});

export const projectListSchema = z.object({
  projects: z.array(projectSchema),
});

export type ProjectWrite = z.infer<typeof projectWriteSchema>;
export type Project = z.infer<typeof projectSchema>;
