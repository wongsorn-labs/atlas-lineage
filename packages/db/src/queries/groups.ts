import { and, asc, eq } from 'drizzle-orm';
import { db } from '../client';
import { knowledgeGroups, knowledgePeriods } from '../schema';
import { groupKey, normalizeGroupName, type KnowledgeGroup } from '@wongsorn-labs/atlas-lineage-shared';

function mapGroup(row: typeof knowledgeGroups.$inferSelect): KnowledgeGroup {
  return { id: row.id, treeId: row.treeId, name: row.name, sortOrder: row.sortOrder };
}

export async function findGroups(treeId: number): Promise<KnowledgeGroup[]> {
  const rows = await db
    .select()
    .from(knowledgeGroups)
    .where(eq(knowledgeGroups.treeId, treeId))
    .orderBy(asc(knowledgeGroups.sortOrder), asc(knowledgeGroups.id));
  return rows.map(mapGroup);
}

export async function findGroupById(id: number, treeId: number): Promise<KnowledgeGroup | null> {
  const [row] = await db
    .select()
    .from(knowledgeGroups)
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.treeId, treeId)))
    .limit(1);
  return row ? mapGroup(row) : null;
}

/** Returns the existing group for this name, or creates it. Names that differ only by case or spacing are the same group. */
export async function findOrCreateGroup(treeId: number, name: string): Promise<KnowledgeGroup> {
  const normalized = normalizeGroupName(name);
  const key = groupKey(name);
  const [existing] = await db
    .select()
    .from(knowledgeGroups)
    .where(and(eq(knowledgeGroups.treeId, treeId), eq(knowledgeGroups.key, key)))
    .limit(1);
  if (existing) return mapGroup(existing);
  const [created] = await db
    .insert(knowledgeGroups)
    .values({ treeId, name: normalized, key })
    .onConflictDoNothing()
    .returning();
  if (created) return mapGroup(created);
  // Lost a race with another insert of the same name: read the winner.
  const [winner] = await db
    .select()
    .from(knowledgeGroups)
    .where(and(eq(knowledgeGroups.treeId, treeId), eq(knowledgeGroups.key, key)))
    .limit(1);
  return mapGroup(winner);
}

export async function renameGroup(id: number, treeId: number, name: string): Promise<KnowledgeGroup | null> {
  const [row] = await db
    .update(knowledgeGroups)
    .set({ name: normalizeGroupName(name), key: groupKey(name) })
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.treeId, treeId)))
    .returning();
  return row ? mapGroup(row) : null;
}

export async function setGroupSortOrder(id: number, treeId: number, sortOrder: number): Promise<KnowledgeGroup | null> {
  const [row] = await db
    .update(knowledgeGroups)
    .set({ sortOrder })
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.treeId, treeId)))
    .returning();
  return row ? mapGroup(row) : null;
}

/** Moves every period of `fromId` into `toId`, then removes `fromId`. */
export async function mergeGroups(fromId: number, toId: number, treeId: number): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(knowledgePeriods)
      .set({ groupId: toId })
      .where(and(eq(knowledgePeriods.groupId, fromId), eq(knowledgePeriods.treeId, treeId)));
    await tx
      .delete(knowledgeGroups)
      .where(and(eq(knowledgeGroups.id, fromId), eq(knowledgeGroups.treeId, treeId)));
  });
}

/** Saves a new order: each listed group gets sortOrder = its position. Runs in one transaction. */
export async function reorderGroups(treeId: number, orderedIds: number[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (let index = 0; index < orderedIds.length; index++) {
      await tx
        .update(knowledgeGroups)
        .set({ sortOrder: index })
        .where(and(eq(knowledgeGroups.id, orderedIds[index]), eq(knowledgeGroups.treeId, treeId)));
    }
  });
}

export async function countPeriodsInGroup(groupId: number, treeId: number): Promise<number> {
  const rows = await db
    .select({ id: knowledgePeriods.id })
    .from(knowledgePeriods)
    .where(and(eq(knowledgePeriods.groupId, groupId), eq(knowledgePeriods.treeId, treeId)));
  return rows.length;
}

export async function deleteGroup(id: number, treeId: number): Promise<boolean> {
  const [row] = await db
    .delete(knowledgeGroups)
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.treeId, treeId)))
    .returning();
  return !!row;
}
