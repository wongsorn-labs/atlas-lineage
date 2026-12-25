import { and, eq, inArray, or } from 'drizzle-orm';
import { randomBytes } from 'crypto';
import { db } from '../client';
import { carryAttributes } from '../carry-attributes';
import { familyTrees, fieldDefinitions, persons, personTrees, relationships, treeMembers } from '../schema';
import { decodePersonAttributes, encodePersonAttributes, mapPerson } from './persons';
import type { Person, TreeKind } from '@wongsorn-labs/atlas-lineage-shared';

export async function findTreeKind(treeId: number): Promise<TreeKind | null> {
  const [row] = await db.select({ kind: familyTrees.kind }).from(familyTrees).where(eq(familyTrees.id, treeId)).limit(1);
  return row?.kind ?? null;
}

/** The id of the user's private contacts space, creating it the first time. */
export async function ensureContactsSpace(userId: string): Promise<number> {
  const find = async () => {
    const [row] = await db
      .select({ id: familyTrees.id })
      .from(familyTrees)
      .where(and(eq(familyTrees.ownerId, userId), eq(familyTrees.kind, 'contacts')))
      .limit(1);
    return row?.id ?? null;
  };
  const existing = await find();
  if (existing !== null) return existing;

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(familyTrees)
      .values({ name: 'Contacts', kind: 'contacts', ownerId: userId })
      .onConflictDoNothing()
      .returning({ id: familyTrees.id });
    if (!row) return null;
    await tx.insert(treeMembers).values({ treeId: row.id, userId, role: 'owner' });
    return row.id;
  });
  // Null: another request of the same user made it first.
  return created ?? (await find())!;
}

export type MovePersonResult =
  | { ok: true; person: Person }
  | { ok: false; reason: 'not_found' | 'has_relationships' | 'linked' };

/**
 * Moves a person between a Family and a contacts space, keeping their id, details, photo
 * and periods, and defining any custom field the destination lacks. Someone with a
 * relationship or a link to another Family is part of a lineage and stays.
 * The caller has checked the user's rights on both sides.
 */
export async function movePerson(
  personId: number,
  fromTreeId: number,
  to: { treeId: number } | { newFamilyName: string },
  userId: string,
): Promise<MovePersonResult> {
  return db.transaction(async (tx): Promise<MovePersonResult> => {
    const [row] = await tx
      .select()
      .from(persons)
      .where(and(eq(persons.id, personId), eq(persons.treeId, fromTreeId)))
      .for('update');
    if (!row) return { ok: false, reason: 'not_found' };

    const [relationship] = await tx
      .select({ id: relationships.id })
      .from(relationships)
      .where(or(eq(relationships.personId, personId), eq(relationships.relatedPersonId, personId)))
      .limit(1);
    if (relationship) return { ok: false, reason: 'has_relationships' };
    const [link] = await tx
      .select({ id: personTrees.id })
      .from(personTrees)
      .where(eq(personTrees.personId, personId))
      .limit(1);
    if (link) return { ok: false, reason: 'linked' };

    let toTreeId: number;
    if ('treeId' in to) {
      toTreeId = to.treeId;
    } else {
      const [family] = await tx
        .insert(familyTrees)
        .values({ name: to.newFamilyName, ownerId: userId })
        .returning({ id: familyTrees.id });
      await tx.insert(treeMembers).values({ treeId: family.id, userId, role: 'owner' });
      toTreeId = family.id;
    }

    const definitions = await tx
      .select()
      .from(fieldDefinitions)
      .where(inArray(fieldDefinitions.treeId, [fromTreeId, toTreeId]));
    const { attributes, create } = carryAttributes(
      decodePersonAttributes(row.attributes),
      definitions.filter((d) => d.treeId === fromTreeId),
      definitions.filter((d) => d.treeId === toTreeId),
      () => `f_${randomBytes(5).toString('hex')}`,
    );
    if (create.length > 0) {
      await tx.insert(fieldDefinitions).values(create.map((field) => ({ ...field, treeId: toTreeId, createdBy: userId })));
    }

    const [moved] = await tx
      .update(persons)
      .set({ treeId: toTreeId, attributes: encodePersonAttributes(attributes), updatedAt: new Date() })
      .where(eq(persons.id, personId))
      .returning();
    return { ok: true, person: mapPerson(moved) };
  });
}
