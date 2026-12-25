import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthInfo } from '@modelcontextprotocol/server';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service';
import { mcpMetadataUrl } from './resource-url';

export type McpRequest = Request & { auth?: AuthInfo };

/** Accepts only a token Supabase issued to a connected app. A 401 tells the app where to start signing in. */
@Injectable()
export class McpAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<McpRequest>();
    const token = /^Bearer (\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    try {
      if (!token) throw new UnauthorizedException('Missing access token');
      const { userId, clientId, expiresAt } = await this.authService.getOAuthClientUser(token);
      req.auth = { token, clientId, scopes: [], expiresAt, extra: { userId } };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        const reason = token ? 'error="invalid_token", ' : '';
        http.getResponse<Response>().setHeader(
          'WWW-Authenticate', `Bearer ${reason}scope="email", resource_metadata="${mcpMetadataUrl(req)}"`,
        );
      }
      throw error;
    }
  }
}
