/** One read-only block: the always-on rules, then the crown rules and when they apply. */
export function systemPrompts(hardcodedRules: string, crownRules: string): string {
  const builtIn = hardcodedRules.trim();
  const crown = crownRules.trim();
  if (!builtIn && !crown) {
    return "";
  }
  const crownBlock = crown ? `Crown, when the crown in the agent chat is on:\n${crown}` : "";
  return [builtIn, crownBlock].filter((part) => part.length > 0).join("\n\n");
}
