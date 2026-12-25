/** Trim and collapse internal whitespace, so "เพื่อน  มัธยม " and "เพื่อน มัธยม" are one group. */
export function normalizeGroupName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Identity used for uniqueness: normalized and case-insensitive. */
export function groupKey(name: string): string {
  return normalizeGroupName(name).toLowerCase();
}

/** How a group is named away from the timeline, where its parent is not in sight: "AXONS › Echo". */
export function groupLabel(name: string, parentName?: string | null): string {
  return parentName ? `${parentName} › ${name}` : name;
}

export interface GroupNode<T> {
  group: T;
  children: T[];
}

/**
 * Subgroups under their parent, in the order given. A group whose parent is missing or is itself
 * a subgroup is listed at the top, so no group can ever drop out of sight.
 */
export function groupTree<T extends { id: number; parentId?: number | null }>(groups: T[]): GroupNode<T>[] {
  const topIds = new Set(groups.filter((g) => g.parentId == null).map((g) => g.id));
  const isChild = (g: T) => g.parentId != null && topIds.has(g.parentId);
  return groups
    .filter((g) => !isChild(g))
    .map((group) => ({ group, children: groups.filter((g) => isChild(g) && g.parentId === group.id) }));
}
