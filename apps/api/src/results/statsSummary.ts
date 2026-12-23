export function meanTestSuccessRate(rows: readonly { successRate: number }[]): number {
  return rows.length === 0 ? 0 : rows.reduce((sum, row) => sum + row.successRate, 0) / rows.length;
}
