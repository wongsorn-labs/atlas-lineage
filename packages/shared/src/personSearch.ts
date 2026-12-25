// Person search, shared by the web app and the MCP server so both find the same people.

import { phoneMatches, type ContactChannelType } from './contactChannels';
import type { FieldDefinition } from './family';
import { groupLabel } from './groups';
import type { KnowledgePeriod, Person } from './types';

/** What a person matched on, so the UI can say why they are in the results. */
export type MatchReason =
  | { kind: 'nickname' }
  | { kind: 'name'; value: string }
  | { kind: 'birthPlace'; value: string }
  | { kind: 'jobTitle'; value: string }
  | { kind: 'contact'; type: ContactChannelType; value: string }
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

/**
 * The distinct groups each person is known through, in first-seen order. A subgroup carries its
 * parent's name, so the parent alone is left out when the person is also in one of its subgroups.
 */
export function groupNamesByPerson(periods: KnowledgePeriod[]): Map<number, string[]> {
  const byPerson = new Map<number, string[]>();
  const viaSubgroup = new Set(periods.filter((p) => p.parentGroupId != null).map((p) => `${p.personId}:${p.parentGroupId}`));
  for (const period of periods) {
    if (viaSubgroup.has(`${period.personId}:${period.groupId}`)) continue;
    const names = byPerson.get(period.personId) ?? [];
    const label = groupLabel(period.groupName, period.parentGroupName);
    if (!names.includes(label)) names.push(label);
    byPerson.set(period.personId, names);
  }
  return byPerson;
}

/** The distinct group ids each person is known through. Someone in a subgroup is in its parent too. */
export function groupIdsByPerson(periods: KnowledgePeriod[]): Map<number, Set<number>> {
  const byPerson = new Map<number, Set<number>>();
  for (const period of periods) {
    const ids = byPerson.get(period.personId) ?? new Set<number>();
    ids.add(period.groupId);
    if (period.parentGroupId != null) ids.add(period.parentGroupId);
    byPerson.set(period.personId, ids);
  }
  return byPerson;
}

/**
 * Why `person` matches `query`, or null when it does not. Checks the nickname
 * first, then full name, birth place, job title, contact details, custom-field
 * values and group names, and reports the first that matches. An empty query matches everyone by nickname.
 */
export function matchPerson(person: Person, query: string, ctx: SearchContext): MatchReason | null {
  const q = normalize(query);
  if (!q) return { kind: 'nickname' };
  const has = (value: string | null | undefined) => value != null && normalize(value).includes(q);

  // A person without a nickname is shown by full name, so that counts as the nickname.
  if (has(displayName(person))) return { kind: 'nickname' };
  if (has(person.name)) return { kind: 'name', value: person.name };
  if (has(person.birthPlace)) return { kind: 'birthPlace', value: person.birthPlace as string };
  if (has(person.jobTitle)) return { kind: 'jobTitle', value: person.jobTitle as string };

  const channel = (person.contactChannels ?? []).find(({ type, value, label }) =>
    has(value) || has(label) || ((type === 'phone' || type === 'whatsapp') && phoneMatches(value, query)));
  if (channel) return { kind: 'contact', type: channel.type, value: channel.value };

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

const RANK: Record<MatchReason['kind'], number> = {
  nickname: 0, name: 1, birthPlace: 2, jobTitle: 3, contact: 4, field: 5, group: 6,
};

export function displayName(person: Person): string {
  return person.nickname ?? person.name;
}

/** Sorts by nickname (falling back to full name), in the user's language. */
export function compareByNickname(a: Person, b: Person): number {
  return displayName(a).localeCompare(displayName(b), undefined, { sensitivity: 'base' });
}

/**
 * The order of search results: nickname matches first (those that start with
 * the query before those that only contain it), then full name, birth place,
 * job title, contact details, field values and groups; ties are sorted by nickname.
 */
export function comparePersonMatches(query: string): (a: PersonMatch, b: PersonMatch) => number {
  const q = normalize(query);
  const startsWith = (p: Person) => normalize(displayName(p)).startsWith(q);
  return (a, b) => {
    const rank = RANK[a.reason.kind] - RANK[b.reason.kind];
    if (rank !== 0) return rank;
    if (q && a.reason.kind === 'nickname') {
      const prefix = Number(startsWith(b.person)) - Number(startsWith(a.person));
      if (prefix !== 0) return prefix;
    }
    return compareByNickname(a.person, b.person);
  };
}

/** Everyone who matches `query`, best matches first. */
export function searchPeople(persons: Person[], query: string, ctx: SearchContext): PersonMatch[] {
  const matches: PersonMatch[] = [];
  for (const person of persons) {
    const reason = matchPerson(person, query, ctx);
    if (reason) matches.push({ person, reason });
  }
  return matches.sort(comparePersonMatches(query));
}
