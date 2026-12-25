import { readOAuthClientClaims } from './access-token';

const jwt = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;

describe('readOAuthClientClaims', () => {
  it('reads the client id and expiry of a token issued to an OAuth client', () => {
    expect(readOAuthClientClaims(jwt({ sub: 'u', client_id: 'claude', exp: 123 }))).toEqual({ clientId: 'claude', expiresAt: 123 });
  });

  it.each([jwt({ sub: 'u', exp: 123 }), jwt({ client_id: '' }), 'opaque', 'a.b.c', ''])(
    'is null for a token that is not one: %s',
    (token) => expect(readOAuthClientClaims(token)).toBeNull(),
  );
});
