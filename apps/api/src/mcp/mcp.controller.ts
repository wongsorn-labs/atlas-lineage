import { All, Controller, Get, Header, Req, Res, UseGuards } from '@nestjs/common';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import type { Request, Response } from 'express';
import { McpAuthGuard, type McpRequest } from './mcp-auth.guard';
import { McpDataService } from './mcp-data.service';
import { createAtlasMcpServer } from './mcp-server';
import { mcpResourceUrl } from './resource-url';

/** The MCP server people add to Claude as a custom connector. Each request stands alone, as serverless needs. */
@Controller('mcp')
export class McpController {
  private readonly handle;

  constructor(data: McpDataService) {
    const onerror = (error: Error) => console.error('[mcp]', error);
    this.handle = toNodeHandler(
      createMcpHandler(({ authInfo }) => createAtlasMcpServer(data, authInfo?.extra?.userId as string), { onerror }),
      { onerror },
    );
  }

  /** RFC 9728: tells the client that Supabase Auth is where to sign in. */
  @Get('oauth-protected-resource')
  @Header('Cache-Control', 'no-store')
  metadata(@Req() req: Request) {
    return {
      resource: mcpResourceUrl(req),
      authorization_servers: [new URL('/auth/v1', process.env.SUPABASE_URL).href],
      // Not `openid`: Supabase cannot issue ID tokens while the project signs with a shared secret.
      scopes_supported: ['email'],
      bearer_methods_supported: ['header'],
      resource_name: 'Atlas Lineage',
    };
  }

  @All()
  @UseGuards(McpAuthGuard)
  serve(@Req() req: McpRequest, @Res() res: Response) {
    return this.handle(req, res, req.method === 'POST' ? req.body : undefined);
  }
}
