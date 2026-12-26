/** What saving a reading does wherever it is kept: in an account or in a guest's tab. */

/** Empty notes are saved as none, which is also how editing clears them. */
export const cleanNotes = <Changes extends { notes?: string | null }>(changes: Changes): Changes =>
  changes.notes?.trim() === "" ? { ...changes, notes: null } : changes;

/** Newest first, whatever order they were recorded in. */
export const newestFirst = <Item extends { recorded_at: string }>(readings: Item[]): Item[] =>
  [...readings].sort((a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at));
