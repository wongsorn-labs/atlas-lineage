import { Injectable, Logger } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Sends the "you've been invited" email through Supabase Auth's admin invite, which also
 * creates the auth user. The link signs them in at `redirectTo` (the web app's
 * /auth/callback, which must be in Supabase's redirect allowlist). Best-effort: an
 * existing auth user, a rate limit or a missing key all leave the invitation in place,
 * to be claimed when that email next signs in.
 */
@Injectable()
export class InvitationMailerService {
  private readonly logger = new Logger(InvitationMailerService.name);
  private client: SupabaseClient | null = null;

  private getClient(): SupabaseClient | null {
    if (this.client) return this.client;
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) return null;
    this.client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return this.client;
  }

  async sendInvite(email: string, redirectTo?: string): Promise<boolean> {
    const client = this.getClient();
    if (!client) return false;
    try {
      const { error } = await client.auth.admin.inviteUserByEmail(email, redirectTo ? { redirectTo } : undefined);
      if (error) {
        this.logger.warn(`invite email not sent: ${error.message}`);
        return false;
      }
      return true;
    } catch (err) {
      this.logger.warn(`invite email not sent: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }
}
