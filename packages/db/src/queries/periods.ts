import { and, asc, eq } from 'drizzle-orm';
import { db } from '../client';
import { knowledgeGroups, knowledgePeriods } from '../schema';
import type { KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';

export async function findPeriods(treeId: number): Promise<KnowledgePeriod[]> {
  const rows = await db
    .select({ period: knowledgePeriods, groupName: knowledgeGroups.name })
    .from(knowledgePeriods)
    .innerJoin(knowledgeGroups, eq(knowledgePeriods.groupId, knowledgeGroups.id))
    .where(eq(knowledgePeriods.treeId, treeId))
    .orderBy(asc(knowledgePeriods.fromYear), asc(knowledgePeriods.id));
  return rows.map(({ period, groupName }) => ({
    id: period.id,
    treeId: period.treeId,
    personId: period.personId,
    groupId: period.groupId,
    groupName,
    fromYear: period.fromYear,
    toYear: period.toYear ?? null,
    createdAt: period.createdAt?.toISOString() ?? '',
  }));
}

export async function createPeriod(input: {
  treeId: number;
  personId: number;
  groupId: number;
  fromYear: number;
  toYear?: number | null;
}): Promise<{ id: number }> {
  const [row] = await db
    .insert(knowledgePeriods)
    .values({
      treeId: input.treeId,
      personId: input.personId,
      groupId: input.groupId,
      fromYear: input.fromYear,
      toYear: input.toYear ?? null,
    })
    .returning({ id: knowledgePeriods.id });
  return row;
}

export async function deletePeriod(id: number, treeId: number): Promise<boolean> {
  const [row] = await db
    .delete(knowledgePeriods)
    .where(and(eq(knowledgePeriods.id, id), eq(knowledgePeriods.treeId, treeId)))
    .returning();
  return !!row;
}
