import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createClient, SupabaseClient, type AuthError, type User } from '@supabase/supabase-js';
import { readOAuthClientClaims, type OAuthClientClaims } from './access-token';
import { upsertProfile, claimTreeInvitations, createPersonalTreeIfNeeded, ensureContactsSpace, findTreeKind, getProfile, setPrimaryTree, updateProfileSettings as updateProfileSettingsQuery } from '@wongsorn-labs/atlas-lineage-db';

/**
 * Supabase answers 4xx when it refuses the credentials: that is the caller's 401. Anything
 * else (rate limit, outage, no response) is not about them and stays a server error.
 */
function authFailure(error: AuthError | null, fallback: string): Error {
  const status = error?.status ?? 0;
  if (status >= 400 && status < 500 && status !== 429) return new UnauthorizedException(error!.message);
  return new Error(error?.message ?? fallback);
}

@Injectable()
export class AuthService {
  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
    );
  }

  /**
   * Joins the trees this email was invited to. Runs before the personal tree is made, so
   * an invited person's first sign-in lands in the family's tree. Only a verified email
   * counts: otherwise anyone could sign up with an invited address and take its place.
   */
  private async claimInvitations(user: User) {
    if (!user.email || !user.email_confirmed_at) return;
    await claimTreeInvitations(user.id, user.email);
  }

  /** What the web app knows about the signed-in user. Sessions from before contacts spaces existed get theirs here. */
  private async sessionUser(user: User) {
    const profile = await getProfile(user.id);
    return {
      id: user.id,
      email: user.email,
      defaultCountry: profile?.defaultCountry ?? null,
      primaryTreeId: profile?.primaryTreeId ?? null,
      contactsTreeId: profile ? await ensureContactsSpace(user.id) : null,
    };
  }

  async signIn(email: string, password: string) {
    const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) throw authFailure(error, 'Sign-in failed');
    await upsertProfile(data.user.id, data.user.email!);
    await this.claimInvitations(data.user);
    await createPersonalTreeIfNeeded(data.user.id);
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
      user: await this.sessionUser(data.user),
    };
  }

  async refreshSession(refreshToken: string) {
    const { data, error } = await this.supabase.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) throw authFailure(error, 'Refresh failed');
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
    };
  }

  async exchangeOAuthSession(accessToken: string, refreshToken: string) {
    // A connected app's tokens must not become a web session, which can do more than the MCP server offers.
    if (readOAuthClientClaims(accessToken)) throw new UnauthorizedException('Invalid or expired session');
    const { data, error } = await this.supabase.auth.getUser(accessToken);
    if (error || !data.user) {
      console.error('[oauth/session] getUser failed', { message: error?.message, status: error?.status, code: error?.code });
      throw new UnauthorizedException('Invalid or expired session');
    }
    await upsertProfile(data.user.id, data.user.email!);
    await this.claimInvitations(data.user);
    await createPersonalTreeIfNeeded(data.user.id);
    return {
      accessToken,
      refreshToken,
      user: await this.sessionUser(data.user),
    };
  }

  async signOut(accessToken: string) {
    await this.supabase.auth.admin.signOut(accessToken);
  }

  /** The user a connected app such as Claude acts for. Refuses a web session's token. */
  async getOAuthClientUser(accessToken: string): Promise<OAuthClientClaims & { userId: string }> {
    const claims = readOAuthClientClaims(accessToken);
    if (!claims) throw new UnauthorizedException('Invalid or expired token');
    const { data, error } = await this.supabase.auth.getUser(accessToken);
    if (error || !data.user) throw authFailure(error, 'Token check failed');
    return { ...claims, userId: data.user.id };
  }

  async getUser(accessToken: string) {
    if (readOAuthClientClaims(accessToken)) return null;
    const { data, error } = await this.supabase.auth.getUser(accessToken);
    if (error || !data.user) return null;
    return this.sessionUser(data.user);
  }

  async updateProfileSettings(userId: string, input: { defaultCountry?: string | null; primaryTreeId?: number | null }) {
    let current = await getProfile(userId);

    if (input.primaryTreeId !== undefined) {
      if (input.primaryTreeId !== null && (await findTreeKind(input.primaryTreeId)) === 'contacts') {
        throw new BadRequestException('A contacts space cannot be the primary tree');
      }
      const updated = await setPrimaryTree(userId, input.primaryTreeId);
      if (!updated) throw new NotFoundException('Tree not found or not a member');
      current = updated;
    }
    if (input.defaultCountry !== undefined) {
      current = await updateProfileSettingsQuery(userId, input.defaultCountry);
    }
    return current;
  }
}
