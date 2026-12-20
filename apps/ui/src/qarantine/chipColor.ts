import { parseBlockedTokens } from "@qamelot/contracts";

export { tokenChipColor } from "../chipColor.ts";

export function coloredBlockedTokens(
  items: readonly { branchFilter: string; team: string }[],
): Set<string> {
  return new Set(items.flatMap((item) => [...parseBlockedTokens(item.branchFilter), ...parseBlockedTokens(item.team)]));
}
