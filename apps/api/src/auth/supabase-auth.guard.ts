import {
  CanActivate, ExecutionContext, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import type { Request } from 'express';
import { readOAuthClientClaims, readSessionToken } from './access-token';

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & { user?: { id: string; email: string } }>();
    const token = readSessionToken(req);
    if (!token) throw new UnauthorizedException('Missing access token');
    // A connected app may use only what /api/mcp offers. Its token must not open the rest of the API.
    if (readOAuthClientClaims(token)) throw new UnauthorizedException('Invalid or expired token');

    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
    );
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) throw new UnauthorizedException('Invalid or expired token');

    req.user = { id: data.user.id, email: data.user.email! };
    return true;
  }
}
