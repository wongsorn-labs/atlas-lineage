import { http, HttpResponse } from 'msw';
import { server } from '../test/mocks/server';
import { api } from './client';

describe('api.auth.login', () => {
  it('reports a wrong password without trying to refresh a session', async () => {
    const refresh = vi.fn();
    server.use(
      http.post('/api/auth/login', () =>
        HttpResponse.json({ statusCode: 401, message: 'Invalid login credentials' }, { status: 401 })),
      http.post('/api/auth/refresh', () => {
        refresh();
        return HttpResponse.json({ ok: true });
      }),
    );

    await expect(api.auth.login('a@example.com', 'wrong')).rejects.toMatchObject({
      message: 'Invalid login credentials',
      status: 401,
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
