import { and, asc, eq, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../client';
import { knowledgeGroups, knowledgePeriods } from '../schema';
import { visiblePersonIds } from './timeline-people';
import type { KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';

/** The user's periods whose person they can still see. The others stay stored and come back with the access. */
export async function findPeriods(ownerId: string): Promise<KnowledgePeriod[]> {
  const parents = alias(knowledgeGroups, 'parent_groups');
  const rows = await db
    .select({ period: knowledgePeriods, groupName: knowledgeGroups.name, parentGroupId: parents.id, parentGroupName: parents.name })
    .from(knowledgePeriods)
    .innerJoin(knowledgeGroups, eq(knowledgePeriods.groupId, knowledgeGroups.id))
    .leftJoin(parents, eq(knowledgeGroups.parentId, parents.id))
    .where(and(eq(knowledgePeriods.ownerId, ownerId), inArray(knowledgePeriods.personId, visiblePersonIds(ownerId))))
    .orderBy(asc(knowledgePeriods.fromYear), asc(knowledgePeriods.id));
  return rows.map(({ period, groupName, parentGroupId, parentGroupName }) => ({
    id: period.id,
    personId: period.personId,
    groupId: period.groupId,
    groupName,
    parentGroupId,
    parentGroupName,
    fromYear: period.fromYear,
    toYear: period.toYear ?? null,
    createdAt: period.createdAt?.toISOString() ?? '',
  }));
}

export async function createPeriod(input: {
  ownerId: string;
  personId: number;
  groupId: number;
  fromYear: number;
  toYear?: number | null;
}): Promise<{ id: number }> {
  const [row] = await db
    .insert(knowledgePeriods)
    .values({
      ownerId: input.ownerId,
      personId: input.personId,
      groupId: input.groupId,
      fromYear: input.fromYear,
      toYear: input.toYear ?? null,
    })
    .returning({ id: knowledgePeriods.id });
  return row;
}

/** Whether the user can see this period: it is theirs, and so is a view of its person. */
export async function isPeriodVisibleToOwner(id: number, ownerId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: knowledgePeriods.id })
    .from(knowledgePeriods)
    .where(
      and(
        eq(knowledgePeriods.id, id),
        eq(knowledgePeriods.ownerId, ownerId),
        inArray(knowledgePeriods.personId, visiblePersonIds(ownerId)),
      ),
    );
  return !!row;
}

export async function updatePeriod(
  id: number,
  ownerId: string,
  input: { groupId: number; fromYear: number; toYear: number | null },
): Promise<boolean> {
  const [row] = await db
    .update(knowledgePeriods)
    .set({ groupId: input.groupId, fromYear: input.fromYear, toYear: input.toYear })
    .where(and(eq(knowledgePeriods.id, id), eq(knowledgePeriods.ownerId, ownerId)))
    .returning({ id: knowledgePeriods.id });
  return !!row;
}

export async function deletePeriod(id: number, ownerId: string): Promise<boolean> {
  const [row] = await db
    .delete(knowledgePeriods)
    .where(and(eq(knowledgePeriods.id, id), eq(knowledgePeriods.ownerId, ownerId)))
    .returning();
  return !!row;
}
