import type { TFunction } from 'i18next';
import type { FieldDefinition, KnowledgePeriod, Person } from '@wongsorn-labs/atlas-lineage-shared';

/** What a person matched on, so the UI can say why they are in the results. */
export type MatchReason =
  | { kind: 'nickname' }
  | { kind: 'name'; value: string }
  | { kind: 'birthPlace'; value: string }
  | { kind: 'field'; label: string; value: string }
  | { kind: 'group'; value: string };

export interface PersonMatch {
  person: Person;
  reason: MatchReason;
}

export interface SearchContext {
  /**
   * The tree's custom fields. Only values whose key has a definition here are
   * searched, so a value left over from a deleted field (or one defined only in
   * another tree) never turns up in results it is not shown in.
   */
  fieldDefinitions: FieldDefinition[];
  /** Group names each person is known through, from `groupNamesByPerson`. */
  groupsByPerson: Map<number, string[]>;
}

/** Lower-cased, whitespace-collapsed text, so "  Siam   BANK" and "siam bank" match. */
export function normalize(text: string): string {
  return text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** The distinct group names each person is known through, in first-seen order. */
export function groupNamesByPerson(periods: KnowledgePeriod[]): Map<number, string[]> {
  const byPerson = new Map<number, string[]>();
  for (const period of periods) {
    const names = byPerson.get(period.personId) ?? [];
    if (!names.includes(period.groupName)) names.push(period.groupName);
    byPerson.set(period.personId, names);
  }
  return byPerson;
}

/** The distinct group ids each person is known through. */
export function groupIdsByPerson(periods: KnowledgePeriod[]): Map<number, Set<number>> {
  const byPerson = new Map<number, Set<number>>();
  for (const period of periods) {
    const ids = byPerson.get(period.personId) ?? new Set<number>();
    ids.add(period.groupId);
    byPerson.set(period.personId, ids);
  }
  return byPerson;
}

/**
 * Why `person` matches `query`, or null when it does not. Checks the nickname
 * first, then full name, birth place, custom-field values and group names, and
 * reports the first that matches. An empty query matches everyone by nickname.
 */
export function matchPerson(person: Person, query: string, ctx: SearchContext): MatchReason | null {
  const q = normalize(query);
  if (!q) return { kind: 'nickname' };
  const has = (value: string | null | undefined) => value != null && normalize(value).includes(q);

  // A person without a nickname is shown by full name, so that counts as the nickname.
  if (has(displayName(person))) return { kind: 'nickname' };
  if (has(person.name)) return { kind: 'name', value: person.name };
  if (has(person.birthPlace)) return { kind: 'birthPlace', value: person.birthPlace as string };

  const attributes = person.attributes ?? {};
  for (const { key, label } of ctx.fieldDefinitions) {
    const raw = attributes[key];
    if (raw == null || raw === '') continue;
    const value = String(raw);
    if (has(value)) return { kind: 'field', label, value };
  }

  const group = (ctx.groupsByPerson.get(person.id) ?? []).find((name) => has(name));
  if (group) return { kind: 'group', value: group };
  return null;
}

const RANK: Record<MatchReason['kind'], number> = { nickname: 0, name: 1, birthPlace: 2, field: 3, group: 4 };

export function displayName(person: Person): string {
  return person.nickname ?? person.name;
}

/** Sorts by nickname (falling back to full name), in the user's language. */
export function compareByNickname(a: Person, b: Person): number {
  return displayName(a).localeCompare(displayName(b), undefined, { sensitivity: 'base' });
}

/**
 * Everyone who matches `query`, nickname matches first (those that start with
 * the query before those that only contain it), then full name, birth place,
 * field values and groups; ties are sorted by nickname.
 */
export function searchPeople(persons: Person[], query: string, ctx: SearchContext): PersonMatch[] {
  const q = normalize(query);
  const startsWith = (p: Person) => normalize(displayName(p)).startsWith(q);
  const matches: PersonMatch[] = [];
  for (const person of persons) {
    const reason = matchPerson(person, query, ctx);
    if (reason) matches.push({ person, reason });
  }
  return matches.sort((a, b) => {
    const rank = RANK[a.reason.kind] - RANK[b.reason.kind];
    if (rank !== 0) return rank;
    if (q && a.reason.kind === 'nickname') {
      const prefix = Number(startsWith(b.person)) - Number(startsWith(a.person));
      if (prefix !== 0) return prefix;
    }
    return compareByNickname(a.person, b.person);
  });
}

/** The line shown under a result's nickname, or null when the nickname itself matched. */
export function describeMatch(reason: MatchReason, t: TFunction): string | null {
  switch (reason.kind) {
    case 'nickname':
      return null;
    case 'name':
      return reason.value;
    case 'birthPlace':
      return t('people.matchBirthPlace', { place: reason.value });
    case 'field':
      return `${reason.label}: ${reason.value}`;
    case 'group':
      return t('people.matchGroup', { group: reason.value });
  }
}
