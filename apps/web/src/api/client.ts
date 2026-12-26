import type {
  Person,
  Relationship,
  CreatePersonInput,
  UpdatePersonInput,
  CreateRelationshipInput,
  FamilyTree,
  FamilyTreeMembership,
  CreateTreeInput,
  UpdateTreeInput,
  AddTreeMemberInput,
  TreeMember,
  TreeMemberDetail,
  TreeMembersOverview,
  InviteTreeMemberInput,
  InviteTreeMemberResult,
  TreeRole,
  PersonTreeLink,
  UpdateProfileSettingsInput,
  FieldDefinition,
  HierarchyNode,
  OAuthConsentRequest,
  CalendarFeed,
  CalendarFeedSettings,
  KnowledgePeriod,
  MoveToFamilyInput,
  TimelinePerson,
  CreatePeriodInput,
  UpdatePeriodInput,
  CreateSubgroupInput,
  KnowledgeGroup,
} from '@wongsorn-labs/atlas-lineage-shared';

const BASE = '/api';
let refreshPromise: Promise<boolean> | null = null;

export type CreatePersonRequest = Omit<CreatePersonInput, 'treeId'>;
export type CreateRelationshipRequest = Omit<CreateRelationshipInput, 'treeId'>;
export interface CreateFieldDefinitionRequest {
  label: string;
  category?: string;
  valueType?: FieldDefinition['valueType'];
  visibility?: FieldDefinition['visibility'];
}
export type HierarchyEntry = HierarchyNode & { name: string; nickname: string | null; photo: string | null };

function refreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/** A failed request; `status` is the HTTP status so callers can tell e.g. a 409 apart. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(url: string, options?: RequestInit, retry = true): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    credentials: 'include',
    ...options,
  });

  if (res.status === 401 && retry) {
    // Concurrent 401s share the same in-flight refresh instead of each
    // issuing their own; every caller (including the initial session check
    // on app boot) just sees a rejected promise on failure and reacts to
    // that — there's no dedicated /login route to force-navigate to, the
    // app already renders LandingPage whenever `user` is null.
    const refreshed = await refreshSession();
    if (refreshed) return request<T>(url, options, false);
    throw new Error('Session expired');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError((err as { message?: string }).message ?? 'Request failed', res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export interface AuthUser {
  id: string;
  email: string;
  defaultCountry: string | null;
  primaryTreeId: number | null;
  /** The user's private space for people who belong to no Family. */
  contactsTreeId: number | null;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      // A 401 here means a wrong password, not an expired session: don't refresh, show it.
      request<{ user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }, false),
    logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
    me: () => request<AuthUser>('/auth/me'),
    oauthSession: (accessToken: string, refreshToken: string) =>
      request<{ user: AuthUser }>('/auth/oauth/session', {
        method: 'POST',
        body: JSON.stringify({ accessToken, refreshToken }),
      }),
    updateProfile: (data: UpdateProfileSettingsInput) =>
      request<AuthUser>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },
  oauth: {
    request: (id: string) => request<OAuthConsentRequest>(`/oauth/authorizations/${encodeURIComponent(id)}`),
    decide: (id: string, action: 'approve' | 'deny') =>
      request<{ redirectUrl: string }>(`/oauth/authorizations/${encodeURIComponent(id)}/consent`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      }),
  },
  trees: {
    list: () => request<FamilyTreeMembership[]>('/trees'),
    trash: () => request<FamilyTree[]>('/trees/trash'),
    create: (data: CreateTreeInput) =>
      request<FamilyTree>('/trees', { method: 'POST', body: JSON.stringify(data) }),
    update: (treeId: number, data: UpdateTreeInput) =>
      request<FamilyTree>(`/trees/${treeId}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (treeId: number) => request<FamilyTree>(`/trees/${treeId}`, { method: 'DELETE' }),
    restore: (treeId: number) => request<FamilyTree>(`/trees/${treeId}/restore`, { method: 'POST' }),
    purge: (treeId: number) => request<{ deleted: boolean }>(`/trees/${treeId}/purge`, { method: 'DELETE' }),
    addMember: (treeId: number, data: AddTreeMemberInput) =>
      request<TreeMember>(`/trees/${treeId}/members`, { method: 'POST', body: JSON.stringify(data) }),
    members: (treeId: number) => request<TreeMembersOverview>(`/trees/${treeId}/members`),
    invite: (treeId: number, data: InviteTreeMemberInput) =>
      request<InviteTreeMemberResult>(`/trees/${treeId}/invitations`, { method: 'POST', body: JSON.stringify(data) }),
    cancelInvitation: (treeId: number, invitationId: number) =>
      request<{ deleted: boolean }>(`/trees/${treeId}/invitations/${invitationId}`, { method: 'DELETE' }),
    updateMemberRole: (treeId: number, userId: string, role: TreeRole) =>
      request<TreeMemberDetail>(`/trees/${treeId}/members/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    removeMember: (treeId: number, userId: string) =>
      request<{ deleted: boolean }>(`/trees/${treeId}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  },
  personLinks: {
    request: (treeId: number, personId: number) =>
      request<PersonTreeLink>(`/trees/${treeId}/person-links`, {
        method: 'POST',
        body: JSON.stringify({ personId }),
      }),
    forPerson: (treeId: number, personId: number) =>
      request<PersonTreeLink | null>(`/trees/${treeId}/person-links/${personId}`),
    pending: () => request<PersonTreeLink[]>('/person-links/pending'),
    approve: (id: number) => request<PersonTreeLink>(`/person-links/${id}/approve`, { method: 'POST' }),
    reject: (id: number) => request<{ deleted: boolean }>(`/person-links/${id}/reject`, { method: 'POST' }),
    unlink: (id: number) => request<{ deleted: boolean }>(`/person-links/${id}`, { method: 'DELETE' }),
  },
  persons: {
    list: (treeId: number) => request<Person[]>(`/persons?treeId=${treeId}`),
    get: (id: number, treeId: number) => request<Person>(`/persons/${id}?treeId=${treeId}`),
    create: (data: CreatePersonRequest, treeId: number) =>
      request<Person>('/persons', {
        method: 'POST',
        body: JSON.stringify({ ...data, treeId }),
      }),
    update: (id: number, data: UpdatePersonInput, treeId: number) =>
      request<Person>(`/persons/${id}?treeId=${treeId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (id: number, treeId: number) => request<void>(`/persons/${id}?treeId=${treeId}`, { method: 'DELETE' }),
    moveToContacts: (id: number, treeId: number) =>
      request<Person>(`/persons/${id}/move-to-contacts?treeId=${treeId}`, { method: 'POST' }),
    moveToFamily: (id: number, treeId: number, to: MoveToFamilyInput) =>
      request<Person>(`/persons/${id}/move-to-family?treeId=${treeId}`, { method: 'POST', body: JSON.stringify(to) }),
  },
  relationships: {
    list: (treeId: number) => request<Relationship[]>(`/relationships?treeId=${treeId}`),
    byPerson: (personId: number, treeId: number) =>
      request<Relationship[]>(`/relationships/person/${personId}?treeId=${treeId}`),
    create: (data: CreateRelationshipRequest, treeId: number) =>
      request<Relationship>('/relationships', {
        method: 'POST',
        body: JSON.stringify({ ...data, treeId }),
      }),
    delete: (id: number, treeId: number) => request<void>(`/relationships/${id}?treeId=${treeId}`, { method: 'DELETE' }),
    hierarchy: (treeId: number, rootId: number) =>
      request<HierarchyEntry[]>(`/relationships/hierarchy?treeId=${treeId}&rootId=${rootId}`),
  },
  groups: {
    list: () => request<KnowledgeGroup[]>('/groups'),
    createSubgroup: (data: CreateSubgroupInput) =>
      request<KnowledgeGroup>('/groups', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: { name?: string; sortOrder?: number; parentId?: number | null }) =>
      request<{ merged: boolean; group: KnowledgeGroup }>(`/groups/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    reorder: (groupIds: number[]) =>
      request<KnowledgeGroup[]>('/groups/order', {
        method: 'PATCH',
        body: JSON.stringify({ groupIds }),
      }),
    delete: (id: number) =>
      request<void>(`/groups/${id}`, { method: 'DELETE' }),
  },
  timeline: {
    people: () => request<TimelinePerson[]>('/timeline/people'),
  },
  calendar: {
    feed: () => request<{ feed: CalendarFeed | null }>('/calendar/feed'),
    save: (data: CalendarFeedSettings) =>
      request<{ feed: CalendarFeed }>('/calendar/feed', { method: 'PUT', body: JSON.stringify(data) }),
    replaceLink: () => request<{ feed: CalendarFeed }>('/calendar/feed/replace-link', { method: 'POST' }),
    turnOff: () => request<void>('/calendar/feed', { method: 'DELETE' }),
  },
  periods: {
    list: () => request<KnowledgePeriod[]>('/periods'),
    create: (data: CreatePeriodInput) =>
      request<{ id: number }>('/periods', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: UpdatePeriodInput) =>
      request<{ id: number }>(`/periods/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: number) =>
      request<void>(`/periods/${id}`, { method: 'DELETE' }),
  },
  fieldDefinitions: {
    list: (treeId: number) => request<FieldDefinition[]>(`/field-definitions?treeId=${treeId}`),
    create: (treeId: number, data: CreateFieldDefinitionRequest) =>
      request<FieldDefinition>(`/field-definitions?treeId=${treeId}`, { method: 'POST', body: JSON.stringify(data) }),
    delete: (id: number, treeId: number) =>
      request<void>(`/field-definitions/${id}?treeId=${treeId}`, { method: 'DELETE' }),
  },
};
