const branchInputSplit = /[,\s]+/;

export function parseBranchFilter(value: string): string[] {
  return value
    .split(branchInputSplit)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function formatBranchFilter(tokens: readonly string[]): string {
  return tokens.map((item) => item.trim()).filter(Boolean).join("\n");
}

export function removeBranchToken(tokens: readonly string[], index: number): string[] {
  return tokens.filter((_, current) => current !== index);
}

export function moveBranchToken(tokens: readonly string[], from: number, to: number): string[] {
  if (from === to || from < 0 || to < 0 || from >= tokens.length || to >= tokens.length) {
    return [...tokens];
  }
  const next = [...tokens];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function addBranchToken(tokens: readonly string[], value: string): string[] {
  const next = value.trim();
  if (!next || tokens.includes(next)) {
    return [...tokens];
  }
  return [...tokens, next];
}

export function takeBranchInput(
  tokens: readonly string[],
  raw: string,
): { tokens: string[]; rest: string } {
  if (!branchInputSplit.test(raw)) {
    return { tokens: [...tokens], rest: raw };
  }
  const endsWithDelimiter = /[,\s]$/.test(raw);
  const parts = raw.split(branchInputSplit);
  const rest = endsWithDelimiter ? "" : (parts.pop() ?? "");
  let next = [...tokens];
  for (const part of parts) {
    next = addBranchToken(next, part);
  }
  return { tokens: next, rest };
}
