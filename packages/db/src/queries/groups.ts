import { and, asc, eq, inArray, max } from 'drizzle-orm';
import { db } from '../client';
import { knowledgeGroups, knowledgePeriods } from '../schema';
import { groupKey, normalizeGroupName, type KnowledgeGroup } from '@wongsorn-labs/atlas-lineage-shared';

function mapGroup(row: typeof knowledgeGroups.$inferSelect): KnowledgeGroup {
  return { id: row.id, name: row.name, sortOrder: row.sortOrder, parentId: row.parentId ?? null };
}

export async function findGroups(ownerId: string): Promise<KnowledgeGroup[]> {
  const rows = await db
    .select()
    .from(knowledgeGroups)
    .where(eq(knowledgeGroups.ownerId, ownerId))
    .orderBy(asc(knowledgeGroups.sortOrder), asc(knowledgeGroups.id));
  return rows.map(mapGroup);
}

export async function findGroupById(id: number, ownerId: string): Promise<KnowledgeGroup | null> {
  const [row] = await db
    .select()
    .from(knowledgeGroups)
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.ownerId, ownerId)))
    .limit(1);
  return row ? mapGroup(row) : null;
}

/** Returns the existing group for this name, or creates it. Names that differ only by case or spacing are the same group. */
export async function findOrCreateGroup(ownerId: string, name: string): Promise<KnowledgeGroup> {
  const normalized = normalizeGroupName(name);
  const key = groupKey(name);
  const [existing] = await db
    .select()
    .from(knowledgeGroups)
    .where(and(eq(knowledgeGroups.ownerId, ownerId), eq(knowledgeGroups.key, key)))
    .limit(1);
  if (existing) return mapGroup(existing);
  const [created] = await db
    .insert(knowledgeGroups)
    .values({ ownerId, name: normalized, key })
    .onConflictDoNothing()
    .returning();
  if (created) return mapGroup(created);
  // Lost a race with another insert of the same name: read the winner.
  const [winner] = await db
    .select()
    .from(knowledgeGroups)
    .where(and(eq(knowledgeGroups.ownerId, ownerId), eq(knowledgeGroups.key, key)))
    .limit(1);
  return mapGroup(winner);
}

/**
 * Creates a subgroup, last in the order, and moves the listed periods of its parent into it.
 * Returns null when the user already has a group with this name.
 */
export async function createSubgroup(
  ownerId: string,
  input: { name: string; parentId: number; periodIds: number[] },
): Promise<KnowledgeGroup | null> {
  return db.transaction(async (tx) => {
    const [last] = await tx
      .select({ sortOrder: max(knowledgeGroups.sortOrder) })
      .from(knowledgeGroups)
      .where(eq(knowledgeGroups.ownerId, ownerId));
    const [created] = await tx
      .insert(knowledgeGroups)
      .values({
        ownerId,
        name: normalizeGroupName(input.name),
        key: groupKey(input.name),
        parentId: input.parentId,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      })
      .onConflictDoNothing()
      .returning();
    if (!created) return null;
    if (input.periodIds.length > 0) {
      await tx
        .update(knowledgePeriods)
        .set({ groupId: created.id })
        .where(
          and(
            inArray(knowledgePeriods.id, input.periodIds),
            eq(knowledgePeriods.groupId, input.parentId),
            eq(knowledgePeriods.ownerId, ownerId),
          ),
        );
    }
    return mapGroup(created);
  });
}

/** Makes a group a subgroup of `parentId`, or a group of its own when null. */
export async function setGroupParent(id: number, ownerId: string, parentId: number | null): Promise<KnowledgeGroup | null> {
  const [row] = await db
    .update(knowledgeGroups)
    .set({ parentId })
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.ownerId, ownerId)))
    .returning();
  return row ? mapGroup(row) : null;
}

export async function renameGroup(id: number, ownerId: string, name: string): Promise<KnowledgeGroup | null> {
  const [row] = await db
    .update(knowledgeGroups)
    .set({ name: normalizeGroupName(name), key: groupKey(name) })
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.ownerId, ownerId)))
    .returning();
  return row ? mapGroup(row) : null;
}

export async function setGroupSortOrder(id: number, ownerId: string, sortOrder: number): Promise<KnowledgeGroup | null> {
  const [row] = await db
    .update(knowledgeGroups)
    .set({ sortOrder })
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.ownerId, ownerId)))
    .returning();
  return row ? mapGroup(row) : null;
}

/**
 * Moves every period of `fromId` into `toId`, then removes `fromId`. Its subgroups go along: under
 * `toId`, or beside it when that is a subgroup of another group, so nothing nests two deep.
 */
export async function mergeGroups(fromId: number, toId: number, ownerId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const owned = (id: number) => and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.ownerId, ownerId));
    const [target] = await tx.select({ parentId: knowledgeGroups.parentId }).from(knowledgeGroups).where(owned(toId)).limit(1);
    if (target?.parentId === fromId) {
      await tx.update(knowledgeGroups).set({ parentId: null }).where(owned(toId));
      target.parentId = null;
    }
    await tx
      .update(knowledgeGroups)
      .set({ parentId: target?.parentId ?? toId })
      .where(and(eq(knowledgeGroups.parentId, fromId), eq(knowledgeGroups.ownerId, ownerId)));
    await tx
      .update(knowledgePeriods)
      .set({ groupId: toId })
      .where(and(eq(knowledgePeriods.groupId, fromId), eq(knowledgePeriods.ownerId, ownerId)));
    await tx
      .delete(knowledgeGroups)
      .where(and(eq(knowledgeGroups.id, fromId), eq(knowledgeGroups.ownerId, ownerId)));
  });
}

/** Saves a new order: each listed group gets sortOrder = its position. Runs in one transaction. */
export async function reorderGroups(ownerId: string, orderedIds: number[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (let index = 0; index < orderedIds.length; index++) {
      await tx
        .update(knowledgeGroups)
        .set({ sortOrder: index })
        .where(and(eq(knowledgeGroups.id, orderedIds[index]), eq(knowledgeGroups.ownerId, ownerId)));
    }
  });
}

/** Counts periods whose person the owner can no longer see too, so deleting never loses one unnoticed. */
export async function countPeriodsInGroup(groupId: number, ownerId: string): Promise<number> {
  const rows = await db
    .select({ id: knowledgePeriods.id })
    .from(knowledgePeriods)
    .where(and(eq(knowledgePeriods.groupId, groupId), eq(knowledgePeriods.ownerId, ownerId)));
  return rows.length;
}

export async function deleteGroup(id: number, ownerId: string): Promise<boolean> {
  const [row] = await db
    .delete(knowledgeGroups)
    .where(and(eq(knowledgeGroups.id, id), eq(knowledgeGroups.ownerId, ownerId)))
    .returning();
  return !!row;
}
