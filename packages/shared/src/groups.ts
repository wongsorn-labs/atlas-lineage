/** Trim and collapse internal whitespace, so "เพื่อน  มัธยม " and "เพื่อน มัธยม" are one group. */
export function normalizeGroupName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Identity used for uniqueness: normalized and case-insensitive. */
export function groupKey(name: string): string {
  return normalizeGroupName(name).toLowerCase();
}
