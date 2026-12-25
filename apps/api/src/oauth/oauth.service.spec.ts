import { BadGatewayException, BadRequestException, NotFoundException } from '@nestjs/common';
import { OAuthService } from './oauth.service';

const fetchMock = jest.fn();
const answer = (status: number, body: unknown) => fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('OAuthService', () => {
  const service = new OAuthService();
  const realFetch = global.fetch;

  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'secret';
    fetchMock.mockReset();
    global.fetch = fetchMock;
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => { global.fetch = realFetch; });

  it('asks Supabase as the user, and says which app asks and where it returns to', async () => {
    answer(200, {
      authorization_id: 'a1', client: { name: 'Claude' }, user: { email: 'a@example.com' }, scope: 'email',
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
    });
    await expect(service.getRequest('a1', 'token')).resolves.toEqual({
      clientName: 'Claude', redirectHost: 'claude.ai', email: 'a@example.com',
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://example.supabase.co/auth/v1/oauth/authorizations/a1');
    expect(init.headers.Authorization).toBe('Bearer token');
  });

  it('sends a user who already allowed the app straight back', async () => {
    answer(200, { redirect_url: 'https://claude.ai/cb?code=x' });
    await expect(service.getRequest('a1', 'token')).resolves.toEqual({ redirectUrl: 'https://claude.ai/cb?code=x' });
  });

  it('passes the decision on', async () => {
    answer(200, { redirect_url: 'https://claude.ai/cb?error=access_denied' });
    await service.decide('a1', 'deny', 'token');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://example.supabase.co/auth/v1/oauth/authorizations/a1/consent');
    expect(JSON.parse(init.body)).toEqual({ action: 'deny' });
  });

  it.each(['..', '../x', 'a?b'])('never sends an id that would change the address: %s', async (id) => {
    await expect(service.getRequest(id, 'token')).rejects.toThrow(NotFoundException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses an address the browser would run as code', async () => {
    answer(200, { redirect_url: 'javascript:alert(1)' });
    await expect(service.decide('a1', 'approve', 'token')).rejects.toThrow(BadRequestException);
  });

  it('tells an expired request from an outage', async () => {
    answer(404, { msg: 'authorization not found' });
    await expect(service.getRequest('a1', 'token')).rejects.toThrow(NotFoundException);
    answer(503, {});
    await expect(service.getRequest('a1', 'token')).rejects.toThrow(BadGatewayException);
  });
});
