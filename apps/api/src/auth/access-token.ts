import type { Request } from 'express';

/** The web session's access token, from its httpOnly cookie. */
export function readSessionToken(req: Request): string | undefined {
  return req.cookies?.[process.env.COOKIE_ACCESS_TOKEN_NAME ?? 'access_token'];
}

export interface OAuthClientClaims {
  clientId: string;
  /** Seconds since the epoch. */
  expiresAt: number;
}

/**
 * Reads the claims Supabase puts only in tokens it issued to an OAuth client, such as
 * Claude; null for a web session's token. The signature is not checked here: Supabase
 * must have accepted the same token first.
 */
export function readOAuthClientClaims(token: string): OAuthClientClaims | null {
  try {
    const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof claims.client_id !== 'string' || !claims.client_id) return null;
    return { clientId: claims.client_id, expiresAt: Number(claims.exp) };
  } catch {
    return null;
  }
}
