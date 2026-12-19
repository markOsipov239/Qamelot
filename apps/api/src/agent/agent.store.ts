export type StoredAgentSettings = {
  chatModel: string;
  embeddingModel: string;
};

export type StoredAgentRecord = StoredAgentSettings & {
  rules: string;
};

export type AgentStore = {
  get(): Promise<StoredAgentRecord | null>;
  save(settings: StoredAgentSettings): Promise<void>;
  saveRules(rules: string): Promise<void>;
};
