import type { Request } from 'express';

/**
 * This server's public address as the client typed it: the metadata's `resource` must equal
 * it, and it differs between production, previews and local. Vercel sets the forwarded headers.
 */
export function mcpResourceUrl(req: Request): string {
  const first = (header: string) => req.get(header)?.split(',')[0].trim();
  const protocol = first('x-forwarded-proto') ?? req.protocol;
  const host = first('x-forwarded-host') ?? req.get('host');
  return `${protocol}://${host}/api/mcp`;
}

export const mcpMetadataUrl = (req: Request) => `${mcpResourceUrl(req)}/oauth-protected-resource`;
