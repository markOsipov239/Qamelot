import { z } from "zod";

export const ruleTextLimit = 2000;

export const ruleTextSchema = z.string().trim().max(ruleTextLimit);

export const rulesSchema = z.object({
  rules: ruleTextSchema,
});

export const agentSettingsUpdateSchema = z.object({
  chatModel: z.string().trim(),
  embeddingModel: z.string().trim(),
});

export const agentSettingsSchema = agentSettingsUpdateSchema.extend({
  configured: z.boolean(),
  rules: ruleTextSchema,
  hardcodedRules: z.string(),
  crownRules: z.string(),
});

export const chatRoles = ["user", "assistant"] as const;

export const chatMessageSchema = z.object({
  role: z.enum(chatRoles),
  content: z.string().trim().min(1),
});

export const chatViewSchema = z.object({
  path: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
  projectId: z.string().trim().min(1).max(64).optional(),
});

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(40),
  view: chatViewSchema,
  crown: z.boolean().default(false),
});

export const chatReplySchema = z.object({
  message: chatMessageSchema,
  notices: z.array(z.string()).optional(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatReply = z.infer<typeof chatReplySchema>;
export type ChatView = z.infer<typeof chatViewSchema>;
export type RulesText = z.infer<typeof rulesSchema>;

export type AgentSettingsUpdate = z.infer<typeof agentSettingsUpdateSchema>;
export type AgentSettings = z.infer<typeof agentSettingsSchema>;

/** The chat panel is shown only when a dialog model is set. */
export function agentIsConfigured(chatModel: string): boolean {
  return chatModel.trim().length > 0;
}
