import { parseBlockedTokens } from "@qamelot/contracts";

export function coloredBlockedTokens(
  items: readonly { branchFilter: string; team: string }[],
): Set<string> {
  return new Set(items.flatMap((item) => [...parseBlockedTokens(item.branchFilter), ...parseBlockedTokens(item.team)]));
}

export function tokenChipColor(token: string): { bgcolor: string; color: string } {
  let hash = 5381;
  for (let index = 0; index < token.length; index += 1) {
    hash = ((hash << 5) + hash + token.charCodeAt(index)) >>> 0;
  }
  const hue = hash % 360;
  return {
    bgcolor: `hsl(${hue} 46% 34%)`,
    color: "#f4f6f8",
  };
}
