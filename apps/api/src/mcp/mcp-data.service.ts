import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ensureContactsSpace, findAllPersons, findAllRelationships, findFieldDefinitions, findGroups, findMemberRole, findPeriods,
  findTimelinePeople, findTreesByUser,
} from '@wongsorn-labs/atlas-lineage-db';
import {
  buildHierarchy, comparePersonMatches, displayName, groupLabel, groupNamesByPerson, groupTree, matchPerson, normalize,
  pinForBirthPlace,
} from '@wongsorn-labs/atlas-lineage-shared';
import type {
  ContactChannelInput, FieldDefinition, KnowledgePeriod, MatchReason, PersonAttributes, PersonMatch, TimelinePerson, UpdatePersonInput,
} from '@wongsorn-labs/atlas-lineage-shared';
import { PersonsService } from '../persons/persons.service';

export interface SearchFilter {
  query?: string;
  familyId?: number;
  contactsOnly?: boolean;
  group?: string;
  limit: number;
  offset: number;
}

export interface TimelineFilter {
  group?: string;
  fromYear?: number;
  toYear?: number;
}

/** What a connected app may set. Photos and map coordinates are left to the app. */
export interface PersonChanges extends Pick<
  UpdatePersonInput,
  'nickname' | 'name' | 'gender' | 'birthYear' | 'birthMonth' | 'birthDay' | 'deathYear' | 'deathMonth' | 'deathDay' | 'birthPlace' | 'jobTitle' | 'notes'
> {
  /** The whole list of phones, emails and social accounts; it replaces the old one. */
  contacts?: ContactChannelInput[];
  /** Custom fields by the label the user knows them by; null empties one. */
  details?: { label: string; value: string | number | null }[];
}

/** Drops empty values, so an answer holds only what is known. */
function known<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value != null && value !== '')) as Partial<T>;
}

function partialDate(year: number | null, month: number | null, day: number | null, time: string | null) {
  const date = known({ year, month, day, time });
  return Object.keys(date).length > 0 ? date : null;
}

function describeReason(reason: MatchReason): string {
  switch (reason.kind) {
    case 'nickname': return 'nickname';
    case 'name': return 'full name';
    case 'birthPlace': return `birth place: ${reason.value}`;
    case 'jobTitle': return `job title: ${reason.value}`;
    case 'contact': return `${reason.type}: ${reason.value}`;
    case 'field': return `${reason.label}: ${reason.value}`;
    case 'group': return `known through: ${reason.value}`;
  }
}

const years = (period: KnowledgePeriod) => ({ fromYear: period.fromYear, toYear: period.toYear ?? 'ongoing' });

/**
 * What a connected app may read and change, always as one user. Everyone comes from `findTimelinePeople`:
 * the people of that user's Families and their contacts, with the custom fields their role
 * may not see already left out. Photos are never sent, only whether there is one.
 */
@Injectable()
export class McpDataService {
  constructor(private readonly persons: PersonsService) {}

  async listFamilies(userId: string) {
    const [families, people, groups] = await Promise.all([
      findTreesByUser(userId), findTimelinePeople(userId), findGroups(userId),
    ]);
    return {
      families: families.map((family) => ({
        ...known({ id: family.id, name: family.name, description: family.description, yourRole: family.role }),
        peopleCount: people.filter((p) => p.viaTreeId === family.id).length,
      })),
      contactsCount: people.filter((p) => p.isContact).length,
      timelineGroups: groupTree(groups).flatMap(({ group, children }) => [group.name, ...children.map((g) => groupLabel(g.name, group.name))]),
    };
  }

  async searchPeople(userId: string, filter: SearchFilter) {
    const [everyone, periods] = await Promise.all([findTimelinePeople(userId), findPeriods(userId)]);
    const groupsByPerson = groupNamesByPerson(periods);
    const groupsOf = (id: number) => groupsByPerson.get(id) ?? [];
    const group = filter.group ? normalize(filter.group) : null;
    const people = everyone.filter((p) =>
      (filter.familyId === undefined || p.viaTreeId === filter.familyId)
      && (!filter.contactsOnly || p.isContact)
      && (!group || groupsOf(p.id).some((name) => normalize(name).includes(group))));

    // Each person is matched on the custom fields of the Family they belong to.
    const query = filter.query ?? '';
    const fields = query ? await this.fieldsByTree(people) : new Map<number, FieldDefinition[]>();
    const matches: (PersonMatch & { person: TimelinePerson })[] = [];
    for (const person of people) {
      const reason = matchPerson(person, query, { fieldDefinitions: fields.get(person.treeId) ?? [], groupsByPerson });
      if (reason) matches.push({ person, reason });
    }
    matches.sort(comparePersonMatches(query));

    return {
      total: matches.length,
      people: matches.slice(filter.offset, filter.offset + filter.limit).map(({ person, reason }) => ({
        ...this.summary(person),
        ...known({ birthYear: person.birthYear, birthPlace: person.birthPlace, jobTitle: person.jobTitle }),
        knownThrough: groupsOf(person.id),
        ...(query ? { matchedOn: describeReason(reason) } : {}),
      })),
    };
  }

  async getPerson(userId: string, personId: number) {
    const [people, periods] = await Promise.all([findTimelinePeople(userId), findPeriods(userId)]);
    const person = this.pick(people, personId);
    const fields = await findFieldDefinitions(person.treeId);
    return {
      ...this.summary(person),
      ...known({
        gender: person.gender === 'unspecified' ? null : person.gender,
        born: partialDate(person.birthYear, person.birthMonth, person.birthDay, person.birthTime),
        died: partialDate(person.deathYear, person.deathMonth, person.deathDay, person.deathTime),
        birthPlace: person.birthPlace,
        jobTitle: person.jobTitle,
        notes: person.notes,
      }),
      contacts: person.contactChannels.map((channel) => known(channel)),
      hasPhoto: person.photo !== null,
      details: fields.flatMap((field) => {
        const value = person.attributes[field.key];
        return value == null || value === '' ? [] : [{ label: field.label, value }];
      }),
      knownThrough: periods.filter((p) => p.personId === person.id).map((p) => ({ group: groupLabel(p.groupName, p.parentGroupName), ...years(p) })),
    };
  }

  async getRelatives(userId: string, personId: number, familyId?: number) {
    const person = this.pick(await findTimelinePeople(userId), personId);
    if (person.isContact) return { person: this.summary(person), relatives: [] };

    const treeId = familyId ?? person.viaTreeId;
    if (!(await findMemberRole(treeId, userId))) throw new NotFoundException(`Family #${treeId} not found`);
    const [people, relationships] = await Promise.all([findAllPersons(treeId), findAllRelationships(treeId)]);
    const byId = new Map(people.map((p) => [p.id, p]));
    if (!byId.has(personId)) throw new NotFoundException(`Person #${personId} is not in Family #${treeId}`);
    return {
      person: this.summary(person),
      relatives: buildHierarchy(personId, people, relationships)
        .filter((node) => node.role !== 'self')
        .map((node) => {
          const relative = byId.get(node.personId)!;
          return {
            ...known({ id: relative.id, nickname: relative.nickname, name: relative.name }),
            relation: node.role,
            thaiTerm: node.label,
            generation: node.generation,
          };
        }),
    };
  }

  async getTimeline(userId: string, filter: TimelineFilter) {
    const [people, periods, groups] = await Promise.all([findTimelinePeople(userId), findPeriods(userId), findGroups(userId)]);
    const byId = new Map(people.map((p) => [p.id, p]));
    const group = filter.group ? normalize(filter.group) : null;
    const shown = periods.filter((p) =>
      (filter.toYear === undefined || p.fromYear <= filter.toYear)
      && (filter.fromYear === undefined || p.toYear === null || p.toYear >= filter.fromYear));
    return {
      groups: groupTree(groups)
        .flatMap(({ group: top, children }) => [top, ...children.map((g) => ({ ...g, name: groupLabel(g.name, top.name) }))])
        .filter((g) => !group || normalize(g.name).includes(group))
        .map((g) => ({
          name: g.name,
          people: shown.flatMap((p) => {
            const person = p.groupId === g.id ? byId.get(p.personId) : undefined;
            return person ? [{ id: person.id, nickname: displayName(person), ...years(p) }] : [];
          }),
        }))
        .filter((g) => g.people.length > 0),
    };
  }

  /** Adds someone to the user's contacts, or to a Family they can edit. */
  async addPerson(userId: string, { familyId, details, contacts, ...values }: PersonChanges & { nickname: string; familyId?: number }) {
    if (familyId !== undefined) await this.assertCanEditFamily(userId, familyId);
    const treeId = familyId ?? (await ensureContactsSpace(userId));
    const created = await this.persons.create({
      ...values,
      treeId,
      ...(contacts ? { contactChannels: contacts } : {}),
      ...(values.birthPlace ? await pinForBirthPlace(values.birthPlace, '', { birthLat: null, birthLng: null }) : {}),
      ...(details ? { attributes: await this.withDetails({}, details, treeId) } : {}),
    });
    return this.getPerson(userId, created.id);
  }

  /** Changes only what is given; everything else about the person stays. */
  async updatePerson(userId: string, personId: number, { details, contacts, ...values }: PersonChanges) {
    const person = this.pick(await findTimelinePeople(userId), personId);
    if (!person.isContact) await this.assertCanEditFamily(userId, person.treeId);
    if (details === undefined && contacts === undefined && Object.values(values).every((value) => value === undefined)) {
      throw new BadRequestException('Nothing to change');
    }
    await this.persons.update(personId, person.treeId, {
      // The full name of someone added by nickname alone is a copy of it, so the two change together.
      ...(values.nickname && person.name === person.nickname ? { name: values.nickname } : {}),
      ...Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)),
      ...(contacts ? { contactChannels: contacts } : {}),
      ...(values.birthPlace !== undefined ? await pinForBirthPlace(values.birthPlace ?? '', person.birthPlace ?? '', person) : {}),
      ...(details ? { attributes: await this.withDetails(person.attributes, details, person.treeId) } : {}),
    });
    return this.getPerson(userId, personId);
  }

  /** PersonsService leaves the role to the route guard, which an MCP call does not go through. */
  private async assertCanEditFamily(userId: string, familyId: number) {
    const family = (await findTreesByUser(userId)).find((f) => f.id === familyId);
    if (!family) throw new NotFoundException(`Family #${familyId} not found, or this person belongs to a Family you are not in`);
    if (family.role === 'viewer') throw new ForbiddenException(`You can only view ${family.name}, not change it`);
  }

  /** The person's custom fields with `details` applied. A save replaces them all, so the others are carried over. */
  private async withDetails(
    current: PersonAttributes, details: NonNullable<PersonChanges['details']>, treeId: number,
  ): Promise<PersonAttributes> {
    const fields = await findFieldDefinitions(treeId);
    const result = Object.fromEntries(fields.filter((f) => current[f.key] != null).map((f) => [f.key, current[f.key]]));
    for (const { label, value } of details) {
      const field = fields.find((f) => normalize(f.label) === normalize(label));
      if (!field) {
        const labels = fields.map((f) => f.label).join(', ');
        throw new BadRequestException(`There is no custom detail called "${label}". ${labels ? `Available: ${labels}` : 'None are set up here'}. Use notes instead`);
      }
      result[field.key] = typeof value === 'number' && field.valueType !== 'number' ? String(value) : value;
    }
    return result;
  }

  private pick(people: TimelinePerson[], personId: number): TimelinePerson {
    const person = people.find((p) => p.id === personId);
    if (!person) throw new NotFoundException(`Person #${personId} not found`);
    return person;
  }

  private summary(person: TimelinePerson) {
    return {
      ...known({ id: person.id, nickname: person.nickname, name: person.name }),
      ...(person.isContact ? { contact: true } : { family: { id: person.viaTreeId, name: person.familyName } }),
    };
  }

  private async fieldsByTree(people: TimelinePerson[]): Promise<Map<number, FieldDefinition[]>> {
    const treeIds = [...new Set(people.map((p) => p.treeId))];
    return new Map(await Promise.all(treeIds.map(async (id) => [id, await findFieldDefinitions(id)] as const)));
  }
}
