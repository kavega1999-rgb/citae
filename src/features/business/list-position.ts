/** Hidden ordering: edits retain their position and new records follow the current list. */
export function listPosition(existing: unknown, rows: ReadonlyArray<{ display_order?: unknown }>) {
  if (typeof existing === 'number' && Number.isInteger(existing) && existing >= 0) return existing;
  return rows.reduce((max, row) => typeof row.display_order === 'number' ? Math.max(max, row.display_order) : max, -1) + 1;
}