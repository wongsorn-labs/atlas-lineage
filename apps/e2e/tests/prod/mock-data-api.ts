/**
 * In-memory stand-in for the whole API, installed as Playwright route handlers
 * on a browser context. It answers with a signed-in session, one tree, and
 * people and relationships kept in the store; every other /api call is refused,
 * so a signed-in smoke test never reaches the real API or real data. Each test
 * gets its own store (see fixtures.ts), so state never leaks between tests.
 */
import type { BrowserContext, Route } from '@playwright/test';
import { buildHierarchy } from '@wongsorn-labs/atlas-lineage-shared';
import type {
  Person,
  Relationship,
  CreatePersonInput,
  UpdatePersonInput,
  CreateRelationshipInput,
  FamilyTreeMembership,
} from '@wongsorn-labs/atlas-lineage-shared';

export interface MockDataStore {
  signedIn: boolean;
  persons: Person[];
  relationships: Relationship[];
}

export function createMockDataStore(): MockDataStore {
  return { signedIn: true, persons: [], relationships: [] };
}

function json(route: Route, status: number, body?: unknown) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });
}

function notFound(route: Route, message: string) {
  return json(route, 404, { statusCode: 404, message });
}

const USER = { id: 'prod-smoke-user', email: 'prod-smoke@atlaslineage.test', defaultCountry: null, primaryTreeId: null, contactsTreeId: null };

const TREE: FamilyTreeMembership = {
  id: 1,
  name: 'Smoke tree',
  description: null,
  ownerId: USER.id,
  deletedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  role: 'owner',
};

export async function installMockDataApi(context: BrowserContext, store: MockDataStore) {
  let nextPersonId = 1;
  let nextRelationshipId = 1;

  // Playwright tries the newest route first, so this catches only what nothing below handles.
  await context.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => json(route, 403, { statusCode: 403, message: 'Not available in the prod smoke suite' }),
  );

  await context.route('**/api/auth/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/me' && store.signedIn) return json(route, 200, USER);
    if (path === '/api/auth/logout') {
      store.signedIn = false;
      return json(route, 200, { ok: true });
    }
    return json(route, 401, { statusCode: 401, message: 'Unauthorized' });
  });

  for (const [path, body] of [
    ['/api/trees', [TREE]],
    ['/api/trees/trash', []],
    ['/api/person-links/pending', []],
  ] as const) {
    await context.route(
      (url) => url.pathname === path,
      (route) => (route.request().method() === 'GET' ? json(route, 200, body) : route.fallback()),
    );
  }

  await context.route('**/api/persons**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const idMatch = url.pathname.match(/\/api\/persons\/(\d+)$/);

    if (method === 'GET' && !idMatch) {
      const treeId = Number(url.searchParams.get('treeId'));
      return json(route, 200, store.persons.filter((p) => p.treeId === treeId));
    }
    if (method === 'GET' && idMatch) {
      const person = store.persons.find((p) => p.id === Number(idMatch[1]));
      return person ? json(route, 200, person) : notFound(route, 'Person not found');
    }
    if (method === 'POST') {
      const body = req.postDataJSON() as CreatePersonInput;
      const now = new Date().toISOString();
      const person: Person = {
        id: nextPersonId++,
        treeId: body.treeId,
        name: body.name?.trim() || body.nickname,
        nickname: body.nickname,
        attributes: body.attributes ?? {},
        jobTitle: body.jobTitle ?? null,
        contactChannels: (body.contactChannels ?? []).map((c) => ({ ...c, label: c.label ?? null })),
        photo: body.photo ?? null,
        gender: body.gender ?? null,
        birthMonth: body.birthMonth ?? null,
        birthDay: body.birthDay ?? null,
        birthTime: body.birthTime ?? null,
        deathMonth: body.deathMonth ?? null,
        deathDay: body.deathDay ?? null,
        deathTime: body.deathTime ?? null,
        birthYear: body.birthYear ?? null,
        deathYear: body.deathYear ?? null,
        birthLat: body.birthLat ?? null,
        birthLng: body.birthLng ?? null,
        birthPlace: body.birthPlace ?? null,
        notes: body.notes ?? null,
        createdAt: now,
        updatedAt: now,
      };
      store.persons.push(person);
      return json(route, 201, person);
    }
    if (method === 'PATCH' && idMatch) {
      const person = store.persons.find((p) => p.id === Number(idMatch[1]));
      if (!person) return notFound(route, 'Person not found');
      Object.assign(person, req.postDataJSON() as UpdatePersonInput, { updatedAt: new Date().toISOString() });
      return json(route, 200, person);
    }
    if (method === 'DELETE' && idMatch) {
      const id = Number(idMatch[1]);
      store.persons = store.persons.filter((p) => p.id !== id);
      store.relationships = store.relationships.filter((r) => r.personId !== id && r.relatedPersonId !== id);
      return json(route, 204);
    }

    return route.fallback();
  });

  await context.route('**/api/relationships**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const byPersonMatch = url.pathname.match(/\/api\/relationships\/person\/(\d+)$/);
    const idMatch = !byPersonMatch && url.pathname.match(/\/api\/relationships\/(\d+)$/);

    if (method === 'GET' && url.pathname.endsWith('/api/relationships/hierarchy')) {
      const rootId = Number(url.searchParams.get('rootId'));
      const root = store.persons.find((p) => p.id === rootId);
      if (!root) return notFound(route, `Person #${rootId} not found`);
      const nodes = buildHierarchy(
        rootId,
        store.persons.map((p) => ({ id: p.id, name: p.name, nickname: p.nickname, gender: p.gender })),
        store.relationships,
      );
      return json(
        route,
        200,
        nodes.map((n) => {
          const person = store.persons.find((p) => p.id === n.personId)!;
          return { ...n, name: person.name, nickname: person.nickname, photo: person.photo };
        }),
      );
    }
    if (method === 'GET' && byPersonMatch) {
      const personId = Number(byPersonMatch[1]);
      return json(
        route,
        200,
        store.relationships.filter((r) => r.personId === personId || r.relatedPersonId === personId),
      );
    }
    if (method === 'GET' && !idMatch) {
      const treeId = Number(url.searchParams.get('treeId'));
      return json(route, 200, store.relationships.filter((r) => r.treeId === treeId));
    }
    if (method === 'POST') {
      const body = req.postDataJSON() as CreateRelationshipInput;
      const relationship: Relationship = {
        id: nextRelationshipId++,
        treeId: body.treeId,
        personId: body.personId,
        relatedPersonId: body.relatedPersonId,
        type: body.type,
        side: body.side ?? null,
        createdAt: new Date().toISOString(),
      };
      store.relationships.push(relationship);
      return json(route, 201, relationship);
    }
    if (method === 'DELETE' && idMatch) {
      const id = Number(idMatch[1]);
      store.relationships = store.relationships.filter((r) => r.id !== id);
      return json(route, 204);
    }

    return route.fallback();
  });

  // The timeline's people: here, everyone in the one Family.
  await context.route('**/api/timeline/people', (route) =>
    json(route, 200, store.persons.map((p) => ({ ...p, viaTreeId: TREE.id, familyName: TREE.name, isContact: false }))),
  );

  // Custom fields, groups and periods are not part of this smoke suite: reads answer with an
  // empty list so the views render, writes fall through to the refusal above.
  for (const path of ['field-definitions', 'groups', 'periods']) {
    await context.route(`**/api/${path}**`, (route) =>
      route.request().method() === 'GET' ? json(route, 200, []) : route.fallback(),
    );
  }
}
