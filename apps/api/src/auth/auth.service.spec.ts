import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

const mockSignInWithPassword = jest.fn();
const mockGetUser = jest.fn();
const mockRefreshSession = jest.fn();

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      getUser: mockGetUser,
      refreshSession: mockRefreshSession,
      admin: { signOut: jest.fn() },
    },
  })),
}));

const mockProfile = {
  id: 'user-1', email: 'a@example.com', displayName: null, avatarUrl: null,
  defaultCountry: null, primaryTreeId: 7, createdAt: '2024-01-01',
};

jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  upsertProfile: jest.fn(),
  claimTreeInvitations: jest.fn(),
  createPersonalTreeIfNeeded: jest.fn(),
  ensureContactsSpace: jest.fn(() => 70),
  findTreeKind: jest.fn((id: number) => (id === 70 ? 'contacts' : 'family')),
  getProfile: jest.fn(() => mockProfile),
  setPrimaryTree: jest.fn(),
  updateProfileSettings: jest.fn(),
}));

const db = jest.requireMock('@wongsorn-labs/atlas-lineage-db') as Record<string, jest.Mock>;

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'secret';
    service = new AuthService();
  });

  it('signIn calls createPersonalTreeIfNeeded and returns primaryTreeId', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: {
        session: { access_token: 'at', refresh_token: 'rt', expires_in: 3600 },
        user: { id: 'user-1', email: 'a@example.com' },
      },
      error: null,
    });

    const result = await service.signIn('a@example.com', 'pw');

    expect(db.createPersonalTreeIfNeeded).toHaveBeenCalledWith('user-1');
    expect(result.user.primaryTreeId).toBe(7);
  });

  it('getUser returns the contacts space, making it for a session that predates it', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1', email: 'a@example.com' } }, error: null });

    await expect(service.getUser('at')).resolves.toMatchObject({ primaryTreeId: 7, contactsTreeId: 70 });
    expect(db.ensureContactsSpace).toHaveBeenCalledWith('user-1');
  });

  it('refuses the contacts space as primary tree', async () => {
    await expect(service.updateProfileSettings('user-1', { primaryTreeId: 70 })).rejects.toThrow(BadRequestException);
    expect(db.setPrimaryTree).not.toHaveBeenCalled();
  });

  it('answers 401 when Supabase refuses the password or the refresh token', async () => {
    const refused = { data: { session: null, user: null }, error: { message: 'Invalid login credentials', status: 400 } };
    mockSignInWithPassword.mockResolvedValue(refused);
    mockRefreshSession.mockResolvedValue(refused);

    await expect(service.signIn('a@example.com', 'wrong')).rejects.toThrow(UnauthorizedException);
    await expect(service.refreshSession('stale')).rejects.toThrow(UnauthorizedException);
    expect(db.upsertProfile).not.toHaveBeenCalled();
  });

  it.each([429, 503, undefined])('does not blame the credentials when Supabase fails with %s', async (status) => {
    mockSignInWithPassword.mockResolvedValue({ data: { session: null, user: null }, error: { message: 'nope', status } });

    await expect(service.signIn('a@example.com', 'pw')).rejects.not.toBeInstanceOf(UnauthorizedException);
  });

  it('exchangeOAuthSession calls createPersonalTreeIfNeeded and returns primaryTreeId', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1', email: 'a@example.com' } }, error: null });

    const result = await service.exchangeOAuthSession('at', 'rt');

    expect(db.createPersonalTreeIfNeeded).toHaveBeenCalledWith('user-1');
    expect(result.user.primaryTreeId).toBe(7);
  });

  it('createPersonalTreeIfNeeded is a no-op for a user who already has a tree (per the db layer\'s own guard)', async () => {
    // AuthService always calls createPersonalTreeIfNeeded; the zero-membership
    // check itself lives in the db layer (see trees.spec.ts) — this test only
    // confirms AuthService triggers it unconditionally on every sign-in.
    mockSignInWithPassword.mockResolvedValue({
      data: {
        session: { access_token: 'at', refresh_token: 'rt', expires_in: 3600 },
        user: { id: 'user-2', email: 'b@example.com' },
      },
      error: null,
    });

    await service.signIn('b@example.com', 'pw');

    expect(db.createPersonalTreeIfNeeded).toHaveBeenCalledTimes(1);
  });

  it('claims invitations for a verified email before making a personal tree', async () => {
    const order: string[] = [];
    db.claimTreeInvitations.mockImplementation(async () => { order.push('claim'); return [4]; });
    db.createPersonalTreeIfNeeded.mockImplementation(async () => { order.push('personal'); });
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-3', email: 'Aunt@example.com', email_confirmed_at: '2026-12-20T00:00:00Z' } },
      error: null,
    });

    await service.exchangeOAuthSession('at', 'rt');

    expect(db.claimTreeInvitations).toHaveBeenCalledWith('user-3', 'Aunt@example.com');
    expect(order).toEqual(['claim', 'personal']);
  });

  it('does not claim invitations for an unverified email', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: {
        session: { access_token: 'at', refresh_token: 'rt', expires_in: 3600 },
        user: { id: 'user-4', email: 'c@example.com', email_confirmed_at: null },
      },
      error: null,
    });

    await service.signIn('c@example.com', 'pw');

    expect(db.claimTreeInvitations).not.toHaveBeenCalled();
  });

  describe('tokens issued to a connected app', () => {
    const appToken = `h.${Buffer.from(JSON.stringify({ sub: 'user-1', client_id: 'claude', exp: 99 })).toString('base64url')}.s`;

    it('identifies the user the app acts for', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1', email: 'a@example.com' } }, error: null });
      await expect(service.getOAuthClientUser(appToken)).resolves.toEqual({ userId: 'user-1', clientId: 'claude', expiresAt: 99 });
    });

    it('refuses a web session token and a revoked one, and does not call an outage a bad token', async () => {
      await expect(service.getOAuthClientUser('web-session')).rejects.toThrow(UnauthorizedException);
      mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: 'session not found', status: 403 } });
      await expect(service.getOAuthClientUser(appToken)).rejects.toThrow(UnauthorizedException);
      mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: 'down', status: 503 } });
      await expect(service.getOAuthClientUser(appToken)).rejects.not.toBeInstanceOf(UnauthorizedException);
    });

    it('never become a web session', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1', email: 'a@example.com' } }, error: null });
      await expect(service.getUser(appToken)).resolves.toBeNull();
      await expect(service.exchangeOAuthSession(appToken, 'rt')).rejects.toThrow(UnauthorizedException);
    });
  });
});
