import { screen, waitFor, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { takeSignInReturn } from '../lib/signInReturn';
import { ConsentPage } from './ConsentPage';

const mocks = vi.hoisted(() => ({ request: vi.fn(), decide: vi.fn(), auth: { user: null as object | null, isLoading: false } }));

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ ...mocks.auth, signIn: vi.fn(), signInWithGoogle: vi.fn() }) }));
vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: { oauth: { request: mocks.request, decide: mocks.decide } },
}));

const assign = vi.fn();
const claude = { clientName: 'Claude', redirectHost: 'claude.ai', email: 'a@example.com' };

function open(search = '?authorization_id=a1') {
  Object.defineProperty(window, 'location', {
    writable: true, value: { pathname: '/oauth/consent', search, assign },
  });
  render(<QueryClientProvider client={new QueryClient()}><ConsentPage /></QueryClientProvider>);
}

describe('ConsentPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.auth = { user: { id: 'u' }, isLoading: false };
    mocks.request.mockResolvedValue(claude);
  });

  it('asks a visitor to sign in first, and remembers the way back', async () => {
    mocks.auth.user = null;
    open();
    expect(screen.getByRole('button', { name: /google/i })).toBeVisible();
    expect(mocks.request).not.toHaveBeenCalled();
    expect(takeSignInReturn()).toBe('/oauth/consent?authorization_id=a1');
  });

  it('shows which app asks and where it returns to, and approves only on the click', async () => {
    mocks.decide.mockResolvedValue({ redirectUrl: 'https://claude.ai/cb?code=x' });
    open();
    expect(await screen.findByRole('heading', { name: /claude/i })).toBeVisible();
    expect(screen.getByText('claude.ai')).toBeVisible();
    expect(mocks.decide).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Allow' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://claude.ai/cb?code=x'));
    expect(mocks.decide).toHaveBeenCalledWith('a1', 'approve');
  });

  it('refuses', async () => {
    mocks.decide.mockResolvedValue({ redirectUrl: 'https://claude.ai/cb?error=access_denied' });
    open();
    await userEvent.click(await screen.findByRole('button', { name: "Don't allow" }));
    await waitFor(() => expect(mocks.decide).toHaveBeenCalledWith('a1', 'deny'));
  });

  it('goes straight back when the app was allowed before', async () => {
    mocks.request.mockResolvedValue({ redirectUrl: 'https://claude.ai/cb?code=y' });
    open();
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://claude.ai/cb?code=y'));
  });

  it.each([['?authorization_id=old', new ApiError('gone', 404)], ['', null]])(
    'says to start again when the request is gone (%s)', async (search, error) => {
      if (error) mocks.request.mockRejectedValue(error);
      open(search);
      expect(await screen.findByRole('alert')).toHaveTextContent(/expired/i);
    },
  );
});

describe('takeSignInReturn', () => {
  it.each(['https://evil.example', '//evil.example', '/settings'])('ignores %s', (path) => {
    sessionStorage.setItem('signInReturn', path);
    expect(takeSignInReturn()).toBe('/');
  });
});
