import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { OAuthConsentRequest } from '@wongsorn-labs/atlas-lineage-shared';

interface SupabaseAuthorization {
  redirect_url?: string;
  redirect_uri?: string;
  client?: { name?: string };
  user?: { email?: string };
}

/** Anyone can register an app, so an address the browser would run as code is refused. */
function webAddress(address: string | undefined): URL {
  const url = address && URL.canParse(address) ? new URL(address) : null;
  if (!url || !['https:', 'http:'].includes(url.protocol)) {
    throw new BadRequestException('This app has no valid web address to return to');
  }
  return url;
}

/**
 * Supabase Auth is the OAuth server. Its browser SDK needs the user's session in the page,
 * which this app keeps in an httpOnly cookie, so the consent calls go through here.
 */
@Injectable()
export class OAuthService {
  async getRequest(id: string, accessToken: string): Promise<OAuthConsentRequest> {
    const details = await this.call(id, accessToken);
    // Already allowed earlier: Supabase answers with the way back instead of the details.
    if (details.redirect_url) return { redirectUrl: webAddress(details.redirect_url).href };
    return {
      clientName: details.client?.name || 'Unknown app',
      redirectHost: webAddress(details.redirect_uri).host,
      email: details.user?.email ?? null,
    };
  }

  async decide(id: string, action: 'approve' | 'deny', accessToken: string): Promise<{ redirectUrl: string }> {
    const result = await this.call(id, accessToken, action);
    return { redirectUrl: webAddress(result.redirect_url).href };
  }

  private async call(id: string, accessToken: string, action?: 'approve' | 'deny'): Promise<SupabaseAuthorization> {
    if (!/^[\w-]+$/.test(id)) throw new NotFoundException('This request has expired or was already answered');
    const url = new URL(`/auth/v1/oauth/authorizations/${id}${action ? '/consent' : ''}`, process.env.SUPABASE_URL).href;
    const res = await fetch(url, {
      method: action ? 'POST' : 'GET',
      headers: {
        apikey: process.env.SUPABASE_SECRET_KEY!,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      ...(action ? { body: JSON.stringify({ action }) } : {}),
    });
    if (res.ok) return (await res.json()) as SupabaseAuthorization;
    console.error('[oauth] Supabase refused the authorization', { status: res.status, body: await res.text() });
    if (res.status >= 400 && res.status < 500 && res.status !== 429) {
      throw new NotFoundException('This request has expired or was already answered');
    }
    throw new BadGatewayException('Could not reach the sign-in service');
  }
}
