import { Test } from '@nestjs/testing';
import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { FieldDefinition, KnowledgePeriod, Relationship, TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
import { AuthService } from '../auth/auth.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { McpAuthGuard } from './mcp-auth.guard';
import { McpController } from './mcp.controller';
import { McpDataService } from './mcp-data.service';
import { PersonsService } from '../persons/persons.service';

jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  findAllPersons: jest.fn(), findAllRelationships: jest.fn(), findFieldDefinitions: jest.fn(), findGroups: jest.fn(),
  findMemberRole: jest.fn(), findPeriods: jest.fn(), findTimelinePeople: jest.fn(), findTreesByUser: jest.fn(),
  ensureContactsSpace: jest.fn(), createPerson: jest.fn(), updatePerson: jest.fn(), findPersonById: jest.fn(), deletePerson: jest.fn(),
}));
const db = jest.requireMock('@wongsorn-labs/atlas-lineage-db') as Record<string, jest.Mock>;

const FAMILY = 1;
const OTHER_FAMILY = 2;
const CONTACTS = 9;

const person = (id: number, nickname: string, extra: Partial<TimelinePerson> = {}): TimelinePerson => ({
  id, nickname, name: '', treeId: FAMILY, viaTreeId: FAMILY, familyName: 'Srisuk', isContact: false, attributes: {}, jobTitle: null, contactChannels: [], photo: null,
  gender: null, birthYear: null, birthMonth: null, birthDay: null, birthTime: null, deathYear: null, deathMonth: null,
  deathDay: null, deathTime: null, birthLat: null, birthLng: null, birthPlace: null, notes: null, createdAt: '', updatedAt: '', ...extra,
});
const contact = { treeId: CONTACTS, viaTreeId: CONTACTS, familyName: null, isContact: true };
const field = (treeId: number, key: string, label: string) =>
  ({ id: 1, treeId, key, label, category: 'general', valueType: 'text', visibility: 'members', createdBy: null, createdAt: '' }) as FieldDefinition;
const period = (personId: number, groupId: number, groupName: string, fromYear: number, toYear: number | null): KnowledgePeriod =>
  ({ id: personId, personId, groupId, groupName, parentGroupId: null, parentGroupName: null, fromYear, toYear, createdAt: '' });

describe('MCP server', () => {
  let app: INestApplication;
  const getOAuthClientUser = jest.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [McpController],
      providers: [McpDataService, PersonsService, McpAuthGuard, { provide: AuthService, useValue: { getOAuthClientUser } }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(() => app.close());

  beforeEach(() => {
    jest.resetAllMocks();
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    getOAuthClientUser.mockImplementation(async (token: string) => {
      if (token !== 'good') throw new UnauthorizedException('Invalid or expired token');
      return { userId: 'user-1', clientId: 'claude', expiresAt: 4_000_000_000 };
    });
    db.findTimelinePeople.mockResolvedValue([
      person(1, 'Nok', { attributes: { work: 'Siam Bank', stale: 'left over' }, photo: 'data:image/jpeg;base64,AAAA', birthYear: 1960, birthMonth: 5 }),
      person(2, 'Beam', { treeId: OTHER_FAMILY, viaTreeId: OTHER_FAMILY, familyName: 'Wong', attributes: { work: 'Siam Bank' } }),
      person(3, 'Win', { ...contact, birthPlace: 'Chiang Mai', notes: 'Plays chess' }),
      person(4, 'Mae', { gender: 'female' }),
    ]);
    db.findFieldDefinitions.mockImplementation(async (treeId: number) => (treeId === FAMILY ? [field(FAMILY, 'work', 'Work')] : []));
    db.findPeriods.mockResolvedValue([period(3, 5, 'KBank office', 2016, 2019), period(2, 6, 'School', 2001, null)]);
    db.findGroups.mockResolvedValue([{ id: 5, name: 'KBank office', sortOrder: 0 }, { id: 6, name: 'School', sortOrder: 1 }]);
    db.findTreesByUser.mockResolvedValue([{ id: FAMILY, name: 'Srisuk', role: 'viewer' }]);
    db.findMemberRole.mockImplementation(async (treeId: number) => (treeId === FAMILY ? 'viewer' : null));
  });

  const rpc = (method: string, params: object, token = 'good') => request(app.getHttpServer())
    .post('/api/mcp')
    .set({ Authorization: `Bearer ${token}`, Accept: 'application/json, text/event-stream' })
    .send({ jsonrpc: '2.0', id: 1, method, params });

  async function call(name: string, args: object = {}) {
    const res = await rpc('tools/call', { name, arguments: args });
    expect(res.status).toBe(200);
    const body = res.body.result ? res.body : JSON.parse(/^data: (.*)$/m.exec(res.text)![1]);
    const text = body.result.content[0].text as string;
    return body.result.isError ? { error: text } : JSON.parse(text);
  }
  const names = (result: { people: { nickname: string }[] }) => result.people.map((p) => p.nickname);

  describe('sign-in', () => {
    it('answers 401 with the way to sign in, for no token and for a refused one', async () => {
      const none = await request(app.getHttpServer()).post('/api/mcp').set('Host', 'app.example').set('X-Forwarded-Proto', 'https').send({});
      expect(none.status).toBe(401);
      expect(none.headers['www-authenticate']).toBe(
        'Bearer scope="email", resource_metadata="https://app.example/api/mcp/oauth-protected-resource"',
      );
      const refused = await rpc('tools/list', {}, 'bad');
      expect(refused.status).toBe(401);
      expect(refused.headers['www-authenticate']).toContain('error="invalid_token"');
      expect(db.findTimelinePeople).not.toHaveBeenCalled();
    });

    it('does not send the client to sign in again when the token check itself fails', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      getOAuthClientUser.mockRejectedValue(new Error('down'));
      const res = await rpc('tools/list', {});
      expect(res.status).toBe(500);
      expect(res.headers['www-authenticate']).toBeUndefined();
    });

    it('names Supabase Auth as the authorization server, without a token', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/mcp/oauth-protected-resource').set('X-Forwarded-Host', 'app.example').set('X-Forwarded-Proto', 'https');
      expect(res.body).toMatchObject({
        resource: 'https://app.example/api/mcp', authorization_servers: ['https://example.supabase.co/auth/v1'],
      });
    });
  });

  it('marks which tools read and which write, and offers no delete', async () => {
    const res = await rpc('tools/list', {});
    const body = res.body.result ? res.body : JSON.parse(/^data: (.*)$/m.exec(res.text)![1]);
    const tools = body.result.tools as { name: string; annotations: { readOnlyHint: boolean; destructiveHint?: boolean } }[];
    const named = (readOnly: boolean) => tools.filter((t) => t.annotations.readOnlyHint === readOnly).map((t) => t.name);
    expect(named(true)).toEqual(['list_families', 'search_people', 'get_person', 'get_relatives', 'get_timeline']);
    expect(named(false)).toEqual(['add_person', 'update_person']);
  });

  it('reads as the user of the token', async () => {
    const result = await call('list_families');
    expect(db.findTimelinePeople).toHaveBeenCalledWith('user-1');
    expect(result).toEqual({
      families: [{ id: FAMILY, name: 'Srisuk', yourRole: 'viewer', peopleCount: 2 }],
      contactsCount: 1,
      timelineGroups: ['KBank office', 'School'],
    });
  });

  describe('search_people', () => {
    it('finds by nickname, place and group, and says why', async () => {
      expect((await call('search_people', { query: 'nok' })).people).toMatchObject([{ id: 1, matchedOn: 'nickname' }]);
      expect((await call('search_people', { query: 'chiang' })).people).toMatchObject([{ id: 3, contact: true }]);
      expect((await call('search_people', { query: 'kbank' })).people).toMatchObject([{ id: 3, matchedOn: 'known through: KBank office' }]);
    });

    it("matches a custom detail only through a field of the person's own Family", async () => {
      expect((await call('search_people', { query: 'siam bank' })).people).toMatchObject([{ id: 1, matchedOn: 'Work: Siam Bank' }]);
      expect((await call('search_people', { query: 'left over' })).total).toBe(0);
    });

    it('filters and pages', async () => {
      expect(names(await call('search_people', { contactsOnly: true }))).toEqual(['Win']);
      expect(names(await call('search_people', { familyId: OTHER_FAMILY }))).toEqual(['Beam']);
      expect(names(await call('search_people', { group: 'school' }))).toEqual(['Beam']);
      const page = await call('search_people', { limit: 1, offset: 1 });
      expect(page.total).toBe(4);
      expect(names(page)).toEqual(['Mae']);
    });
  });

  it('gives one person with labelled details, and never the photo itself', async () => {
    const result = await call('get_person', { personId: 1 });
    expect(result).toMatchObject({
      nickname: 'Nok', born: { year: 1960, month: 5 }, hasPhoto: true, details: [{ label: 'Work', value: 'Siam Bank' }],
    });
    expect(JSON.stringify(result)).not.toContain('base64');
    expect((await call('get_person', { personId: 3 })).knownThrough).toEqual([{ group: 'KBank office', fromYear: 2016, toYear: 2019 }]);
  });

  it('does not tell a person the user cannot see from one that does not exist', async () => {
    for (const tool of ['get_person', 'get_relatives']) {
      expect(await call(tool, { personId: 77 })).toEqual({ error: 'Person #77 not found' });
    }
  });

  describe('get_relatives', () => {
    beforeEach(() => {
      db.findAllPersons.mockResolvedValue([person(1, 'Nok'), person(4, 'Mae', { gender: 'female' })]);
      db.findAllRelationships.mockResolvedValue([
        { id: 1, treeId: FAMILY, personId: 4, relatedPersonId: 1, type: 'parent', side: null, createdAt: '' } as Relationship,
      ]);
    });

    it('names each relative by what they are to the person', async () => {
      expect((await call('get_relatives', { personId: 1 })).relatives).toEqual([
        { id: 4, nickname: 'Mae', relation: 'parent', thaiTerm: 'แม่', generation: -1 },
      ]);
    });

    it('refuses a Family the user is not in, and has none for a contact', async () => {
      expect(await call('get_relatives', { personId: 1, familyId: OTHER_FAMILY })).toEqual({ error: 'Family #2 not found' });
      expect((await call('get_relatives', { personId: 3 })).relatives).toEqual([]);
      expect(db.findAllPersons).not.toHaveBeenCalled();
    });
  });

  it('reads and searches the job title and contacts', async () => {
    db.findTimelinePeople.mockResolvedValue([person(3, 'Win', {
      ...contact, jobTitle: 'Accountant', contactChannels: [{ type: 'phone', value: '081-234-5678', label: null }],
    })]);
    expect(await call('get_person', { personId: 3 })).toMatchObject({
      jobTitle: 'Accountant', contacts: [{ type: 'phone', value: '081-234-5678' }],
    });
    expect((await call('search_people', { query: 'accountant' })).people[0].matchedOn).toBe('job title: Accountant');
    expect((await call('search_people', { query: '0812345678' })).people[0].matchedOn).toBe('phone: 081-234-5678');
  });

  it('lists who was known in given years, counting ongoing periods', async () => {
    const in2018 = await call('get_timeline', { fromYear: 2018, toYear: 2018 });
    expect(in2018.groups).toEqual([
      { name: 'KBank office', people: [{ id: 3, nickname: 'Win', fromYear: 2016, toYear: 2019 }] },
      { name: 'School', people: [{ id: 2, nickname: 'Beam', fromYear: 2001, toYear: 'ongoing' }] },
    ]);
    expect((await call('get_timeline', { fromYear: 2020 })).groups.map((g: { name: string }) => g.name)).toEqual(['School']);
  });

  it('names a subgroup with its parent, and finds its people by either', async () => {
    db.findGroups.mockResolvedValue([
      { id: 5, name: 'KBank office', sortOrder: 0, parentId: null }, { id: 7, name: 'Echo', sortOrder: 1, parentId: 5 },
    ]);
    db.findPeriods.mockResolvedValue([{ ...period(3, 7, 'Echo', 2016, null), parentGroupId: 5, parentGroupName: 'KBank office' }]);
    expect((await call('list_families')).timelineGroups).toEqual(['KBank office', 'KBank office › Echo']);
    for (const group of ['kbank', 'echo']) {
      expect((await call('search_people', { group })).people[0].knownThrough).toEqual(['KBank office › Echo']);
      expect((await call('get_timeline', { group })).groups).toEqual([
        { name: 'KBank office › Echo', people: [{ id: 3, nickname: 'Win', fromYear: 2016, toYear: 'ongoing' }] },
      ]);
    }
  });

  it('keeps an unexpected failure out of the answer', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    db.findTimelinePeople.mockRejectedValue(new Error('password=hunter2'));
    expect((await call('get_person', { personId: 1 })).error).toBe('Atlas Lineage could not answer. Try again later.');
  });

  describe('writing', () => {
    const asEditor = () => db.findTreesByUser.mockResolvedValue([{ id: FAMILY, name: 'Srisuk', role: 'editor' }]);
    beforeEach(() => {
      db.ensureContactsSpace.mockResolvedValue(CONTACTS);
      db.createPerson.mockResolvedValue({ id: 3 });
      db.updatePerson.mockResolvedValue({});
      db.findPersonById.mockImplementation(async (id: number, treeId: number) => ({ id, treeId }));
    });

    it('adds a contact unless a Family is named, and pins a Thai place', async () => {
      const added = await call('add_person', { nickname: ' Win ', birthPlace: 'เชียงใหม่', birthYear: 1990 });
      expect(added).toMatchObject({ id: 3, contact: true });
      expect(db.createPerson).toHaveBeenCalledWith(expect.objectContaining({
        treeId: CONTACTS, nickname: 'Win', birthYear: 1990, birthPlace: 'เชียงใหม่', birthLat: 18.7883, birthLng: 98.9853,
      }));
      await call('add_person', { nickname: 'Oh', birthPlace: 'ม่วงยาย, เวียงแก่น, เชียงราย' });
      expect(db.createPerson).toHaveBeenLastCalledWith(expect.objectContaining({ birthLat: 20.1132, birthLng: 100.5407 }));
      asEditor();
      await call('add_person', { nickname: 'Fah', familyId: FAMILY, details: [{ label: 'work', value: 'SCB' }] });
      expect(db.createPerson).toHaveBeenLastCalledWith(expect.objectContaining({ treeId: FAMILY, attributes: { work: 'SCB' } }));
    });

    it('writes nothing to a Family the user only views or is not in', async () => {
      const viewing = 'You can only view Srisuk, not change it';
      expect((await call('add_person', { nickname: 'X', familyId: FAMILY })).error).toBe(viewing);
      expect((await call('update_person', { personId: 1, notes: 'x' })).error).toBe(viewing);
      expect((await call('add_person', { nickname: 'X', familyId: OTHER_FAMILY })).error).toMatch(/not found/);
      expect((await call('update_person', { personId: 2, notes: 'x' })).error).toMatch(/not found/);
      expect((await call('update_person', { personId: 77, notes: 'x' })).error).toBe('Person #77 not found');
      expect(db.createPerson).not.toHaveBeenCalled();
      expect(db.updatePerson).not.toHaveBeenCalled();
    });

    it('changes only what is given, and keeps the other custom details', async () => {
      asEditor();
      db.findFieldDefinitions.mockResolvedValue([field(FAMILY, 'work', 'Work'), field(FAMILY, 'school', 'School')]);
      await call('update_person', { personId: 1, birthDay: null, details: [{ label: 'SCHOOL', value: 2001 }] });
      expect(db.updatePerson).toHaveBeenCalledWith(1, FAMILY, { birthDay: null, attributes: { work: 'Siam Bank', school: '2001' } });
    });

    it('replaces the contacts and job title only when they are given', async () => {
      const contacts = [{ type: 'phone', value: '081 234 5678', label: 'work' }, { type: 'phone', value: '02 000 0000' }];
      await call('update_person', { personId: 3, jobTitle: 'Accountant', contacts });
      expect(db.updatePerson).toHaveBeenCalledWith(3, CONTACTS, { jobTitle: 'Accountant', contactChannels: contacts });
      expect((await call('update_person', { personId: 3, contacts: [{ type: 'facebook', value: 'Win' }] })).error).toContain('link to the profile');
      await call('update_person', { personId: 3, contacts: [] });
      expect(db.updatePerson).toHaveBeenLastCalledWith(3, CONTACTS, { contactChannels: [] });
      await call('add_person', { nickname: 'Fah', contacts });
      expect(db.createPerson).toHaveBeenCalledWith(expect.objectContaining({ nickname: 'Fah', contactChannels: contacts }));
    });

    it('drops a pin that came from the old birthplace, and renames a copied full name', async () => {
      db.findTimelinePeople.mockResolvedValue([
        person(3, 'Win', { ...contact, name: 'Win', birthPlace: 'Chiang Mai', birthLat: 18.7883, birthLng: 98.9853 }),
      ]);
      await call('update_person', { personId: 3, nickname: 'Wynn', birthPlace: 'Osaka' });
      expect(db.updatePerson).toHaveBeenCalledWith(3, CONTACTS, {
        nickname: 'Wynn', name: 'Wynn', birthPlace: 'Osaka', birthLat: null, birthLng: null,
      });
    });

    it('refuses an unknown detail, an empty change and a Buddhist year', async () => {
      asEditor();
      expect((await call('update_person', { personId: 1, details: [{ label: 'Blood', value: 'O' }] })).error).toContain('Available: Work');
      expect((await call('update_person', { personId: 1 })).error).toBe('Nothing to change');
      expect((await call('update_person', { personId: 1, birthYear: 2530 })).error).toContain('subtracting 543');
      expect(db.updatePerson).not.toHaveBeenCalled();
    });
  });
});
