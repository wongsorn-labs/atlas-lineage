import type { FieldDefinition, KnowledgePeriod, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { describeMatch, groupIdsByPerson, groupNamesByPerson, matchPerson, normalize, searchPeople, type SearchContext } from './personSearch';

const person = (id: number, nickname: string | null, extra: Partial<Person> = {}): Person =>
  ({ id, treeId: 1, name: `Full ${id}`, nickname, attributes: {}, photo: null, birthPlace: null, ...extra }) as Person;

const field = (key: string, label: string): FieldDefinition =>
  ({ id: 1, treeId: 1, key, label, category: 'general', valueType: 'text', visibility: 'members', createdBy: null, createdAt: '' });

const period = (personId: number, groupName: string): KnowledgePeriod =>
  ({ id: personId, treeId: 1, personId, groupId: 1, groupName, fromYear: 2010, toYear: null, createdAt: '' });

const ctx = (periods: KnowledgePeriod[] = [], fields: FieldDefinition[] = []): SearchContext => ({
  fieldDefinitions: fields,
  groupsByPerson: groupNamesByPerson(periods),
});

describe('normalize', () => {
  it('lower-cases and collapses whitespace', () => {
    expect(normalize('  Siam   BANK ')).toBe('siam bank');
  });
});

describe('groupNamesByPerson', () => {
  it('lists each group once per person, in first-seen order', () => {
    const map = groupNamesByPerson([period(1, 'Uni'), period(1, 'Work'), period(1, 'Uni'), period(2, 'Work')]);
    expect(map.get(1)).toEqual(['Uni', 'Work']);
    expect(map.get(2)).toEqual(['Work']);
  });
});

describe('groupIdsByPerson', () => {
  it('collects the distinct group ids each person is known through', () => {
    const p = (personId: number, groupId: number) => ({ ...period(personId, 'x'), groupId });
    const map = groupIdsByPerson([p(1, 10), p(1, 11), p(1, 10), p(2, 11)]);
    expect([...map.get(1)!]).toEqual([10, 11]);
    expect([...map.get(2)!]).toEqual([11]);
  });
});

describe('subgroups', () => {
  const work = { ...period(1, 'Work'), groupId: 10 };
  const echo = { ...period(1, 'Echo'), groupId: 11, parentGroupId: 10, parentGroupName: 'Work' };

  it('names a subgroup with its group, and does not repeat the group', () => {
    expect(groupNamesByPerson([work, echo]).get(1)).toEqual(['Work › Echo']);
  });

  it('counts someone in a subgroup as in the group too', () => {
    expect([...groupIdsByPerson([echo]).get(1)!]).toEqual([11, 10]);
  });
});

describe('matchPerson', () => {
  it('matches the nickname first', () => {
    expect(matchPerson(person(1, 'Nok', { name: 'Nok Siri' }), 'nok', ctx())).toEqual({ kind: 'nickname' });
  });

  it('treats the full name as the nickname when there is none', () => {
    expect(matchPerson(person(1, null, { name: 'Ada' }), 'ada', ctx())).toEqual({ kind: 'nickname' });
  });

  it('matches the job title and contact details', () => {
    const p = person(1, 'Nok', {
      jobTitle: 'Accountant',
      contactChannels: [{ type: 'email', value: 'nok@siam.test', label: 'Work' }, { type: 'phone', value: '081-234 5678', label: null }],
    });
    expect(matchPerson(p, 'account', ctx())).toEqual({ kind: 'jobTitle', value: 'Accountant' });
    expect(matchPerson(p, 'siam.test', ctx())).toEqual({ kind: 'contact', type: 'email', value: 'nok@siam.test' });
    const phone = { kind: 'contact', type: 'phone', value: '081-234 5678' };
    expect(matchPerson(p, '0812345678', ctx())).toEqual(phone);
    expect(matchPerson(p, '+66 81 234 5678', ctx())).toEqual(phone);
    expect(matchPerson(p, '0899', ctx())).toBeNull();
  });

  it('matches full name and birth place', () => {
    expect(matchPerson(person(1, 'Nok', { name: 'Siriporn' }), 'siri', ctx())).toEqual({ kind: 'name', value: 'Siriporn' });
    expect(matchPerson(person(1, 'Nok', { birthPlace: 'Chiang Mai' }), 'chiang', ctx())).toEqual({
      kind: 'birthPlace',
      value: 'Chiang Mai',
    });
  });

  it('matches custom-field values, labelled by the field definition', () => {
    const p = person(1, 'Nok', { attributes: { work: 'Siam Bank', age: 34 } });
    expect(matchPerson(p, 'SIAM', ctx([], [field('work', 'Work')]))).toEqual({ kind: 'field', label: 'Work', value: 'Siam Bank' });
    expect(matchPerson(p, '34', ctx([], [field('age', 'Age')]))).toEqual({ kind: 'field', label: 'Age', value: '34' });
  });

  it('ignores values whose field has no definition in this tree', () => {
    const p = person(1, 'Nok', { attributes: { salary: 50000, work: 'Siam Bank' } });
    expect(matchPerson(p, '50000', ctx([], [field('work', 'Work')]))).toBeNull();
    expect(matchPerson(p, 'siam', ctx())).toBeNull();
  });

  it('matches the groups a person is known through', () => {
    expect(matchPerson(person(1, 'Nok'), 'univ', ctx([period(1, 'University friends')]))).toEqual({
      kind: 'group',
      value: 'University friends',
    });
    expect(matchPerson(person(2, 'Beam'), 'univ', ctx([period(1, 'University friends')]))).toBeNull();
  });

  it('matches Thai text', () => {
    expect(matchPerson(person(1, 'นก', { attributes: { work: 'ธนาคารสยาม' } }), 'สยาม', ctx([], [field('work', 'งาน')]))).toMatchObject({ kind: 'field' });
  });

  it('matches everyone on an empty query', () => {
    expect(matchPerson(person(1, 'Nok'), '  ', ctx())).toEqual({ kind: 'nickname' });
  });
});

describe('searchPeople', () => {
  it('ranks nickname prefix, nickname, then other matches, each sorted by nickname', () => {
    const people = [
      person(1, 'Zed', { attributes: { work: 'Ann Corp' } }),
      person(2, 'Joann'),
      person(3, 'Anna'),
      person(4, 'Bo', { name: 'Ann Bo' }),
      person(5, 'Ann'),
    ];
    expect(searchPeople(people, 'ann', ctx([], [field('work', 'Work')])).map((m) => m.person.nickname)).toEqual(['Ann', 'Anna', 'Joann', 'Bo', 'Zed']);
  });

  it('sorts everyone by nickname on an empty query', () => {
    const people = [person(1, 'Ploy'), person(2, 'beam'), person(3, 'Nok')];
    expect(searchPeople(people, '', ctx()).map((m) => m.person.nickname)).toEqual(['beam', 'Nok', 'Ploy']);
  });
});

describe('describeMatch', () => {
  const t = ((key: string, opts: Record<string, string>) => `${key}:${Object.values(opts).join()}`) as never;

  it('says nothing for a nickname match and names the rest', () => {
    expect(describeMatch({ kind: 'nickname' }, t)).toBeNull();
    expect(describeMatch({ kind: 'name', value: 'Siriporn' }, t)).toBe('Siriporn');
    expect(describeMatch({ kind: 'field', label: 'Work', value: 'Siam Bank' }, t)).toBe('Work: Siam Bank');
    expect(describeMatch({ kind: 'group', value: 'Uni' }, t)).toBe('people.matchGroup:Uni');
    expect(describeMatch({ kind: 'birthPlace', value: 'Nan' }, t)).toBe('people.matchBirthPlace:Nan');
  });
});
