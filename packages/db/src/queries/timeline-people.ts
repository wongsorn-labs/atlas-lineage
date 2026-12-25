import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '../client';
import { familyTrees, fieldDefinitions, persons, personTrees, treeMembers } from '../schema';
import { mapPerson } from './persons';
import type { TimelinePerson, TreeRole } from '@wongsorn-labs/atlas-lineage-shared';

/** Subquery: the trees a user is a member of, contacts space included, leaving out the trash. */
function memberTreeIds(userId: string) {
  return db
    .select({ id: treeMembers.treeId })
    .from(treeMembers)
    .innerJoin(familyTrees, eq(treeMembers.treeId, familyTrees.id))
    .where(and(eq(treeMembers.userId, userId), isNull(familyTrees.deletedAt)));
}

/** Subquery: everyone the user can see, in their own trees or through an approved link into one. */
export function visiblePersonIds(userId: string) {
  const linkedIds = db
    .select({ id: personTrees.personId })
    .from(personTrees)
    .innerJoin(persons, eq(personTrees.personId, persons.id))
    .innerJoin(familyTrees, eq(persons.treeId, familyTrees.id))
    .where(and(
      eq(personTrees.status, 'approved'),
      isNull(familyTrees.deletedAt),
      inArray(personTrees.treeId, memberTreeIds(userId)),
    ));
  return db
    .select({ id: persons.id })
    .from(persons)
    .where(or(inArray(persons.treeId, memberTreeIds(userId)), inArray(persons.id, linkedIds)));
}

export async function isPersonVisibleToUser(personId: number, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: persons.id })
    .from(persons)
    .where(and(eq(persons.id, personId), inArray(persons.id, visiblePersonIds(userId))))
    .limit(1);
  return !!row;
}

/**
 * Everyone the user can put on their timeline, with the Family they are seen through.
 * Restricted custom fields are left out unless the user can edit the person's own Family.
 */
export async function findTimelinePeople(userId: string): Promise<TimelinePerson[]> {
  const trees = await db
    .select({ id: familyTrees.id, name: familyTrees.name, kind: familyTrees.kind, role: treeMembers.role })
    .from(treeMembers)
    .innerJoin(familyTrees, eq(treeMembers.treeId, familyTrees.id))
    .where(and(eq(treeMembers.userId, userId), isNull(familyTrees.deletedAt)));
  const treeById = new Map(trees.map((tree) => [tree.id, tree]));

  const rows = await db.select().from(persons).where(inArray(persons.id, visiblePersonIds(userId)));

  // Someone from a Family the user is not in: named by the user's Family they are linked to.
  const outsideIds = rows.filter((row) => !treeById.has(row.treeId)).map((row) => row.id);
  const links = outsideIds.length === 0 ? [] : await db
    .select({ personId: personTrees.personId, treeId: personTrees.treeId })
    .from(personTrees)
    .where(and(eq(personTrees.status, 'approved'), inArray(personTrees.personId, outsideIds)));
  const linkedTree = new Map(links.filter((l) => treeById.has(l.treeId)).map((l) => [l.personId, treeById.get(l.treeId)!]));

  const canEdit = (treeId: number) => {
    const role = treeById.get(treeId)?.role as TreeRole | undefined;
    return role === 'owner' || role === 'editor';
  };
  const readOnlyTreeIds = [...new Set(rows.map((row) => row.treeId))].filter((id) => !canEdit(id));
  const restricted = readOnlyTreeIds.length === 0 ? [] : await db
    .select({ treeId: fieldDefinitions.treeId, key: fieldDefinitions.key })
    .from(fieldDefinitions)
    .where(and(eq(fieldDefinitions.visibility, 'restricted'), inArray(fieldDefinitions.treeId, readOnlyTreeIds)));
  const hidden = new Set(restricted.map((d) => `${d.treeId}:${d.key}`));

  return rows.flatMap((row) => {
    const tree = treeById.get(row.treeId) ?? linkedTree.get(row.id);
    if (!tree) return []; // The access was lost between the queries.
    const isContact = tree.kind === 'contacts';
    const person = mapPerson(row);
    return {
      ...person,
      attributes: Object.fromEntries(Object.entries(person.attributes).filter(([key]) => !hidden.has(`${row.treeId}:${key}`))),
      viaTreeId: tree.id,
      familyName: isContact ? null : tree.name,
      isContact,
    };
  });
}
