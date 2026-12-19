import { formatSearchChips, parseSearchChips } from "@qamelot/contracts";

const searchChipSplit = /[,\n]+/;

export function toggleSearchChip(chips: readonly string[], value: string): string[] {
  const chip = value.trim();
  if (!chip) {
    return [...chips];
  }
  return chips.includes(chip) ? chips.filter((item) => item !== chip) : [...chips, chip];
}

export function addSearchChip(chips: readonly string[], value: string): string[] {
  return parseSearchChips([...chips, value.trim()].filter(Boolean).join("\n"));
}

export function takeSearchInput(
  chips: readonly string[],
  raw: string,
): { chips: string[]; rest: string } {
  if (!searchChipSplit.test(raw)) {
    return { chips: [...chips], rest: raw };
  }
  const endsWithDelimiter = /[,\n]$/.test(raw);
  const parts = raw.split(searchChipSplit);
  const rest = endsWithDelimiter ? "" : (parts.pop() ?? "");
  let next = [...chips];
  for (const part of parts) {
    next = addSearchChip(next, part);
  }
  return { chips: next, rest };
}

export function chipsFromSearch(q: string, task = ""): string[] {
  return parseSearchChips([q, task].filter(Boolean).join("\n"));
}

export { formatSearchChips, parseSearchChips };
