## Why

The user wants to ask Claude about the people they know. Claude can use an outside service only through a remote MCP server that signs each person in with OAuth.

## What Changes

- A remote MCP server at `/api/mcp` with five tools that read (Families and groups, people search, one person, their relatives, the timeline) and two that add and edit people.
- Sign-in uses the existing Atlas Lineage account: Supabase Auth acts as the OAuth 2.1 server, and a new consent page at `/oauth/consent` shows which app is asking and what it can do.
- Tokens issued to a connected app work only on the MCP server. The rest of the API refuses them.
- People search moves from the web app to `packages/shared`, so Claude and the app find the same people.

## Not Changing

- Nothing can be deleted through Claude, and relationships, photos and the timeline are changed only in the app.
- Nobody sees a person or custom field they cannot already see in the app. Photos are not sent.

## Impact

- `apps/api`: `mcp` and `oauth` modules, auth guard. `apps/web`: consent page, return after Google sign-in. `apps/e2e`: OAuth endpoints in the mock Supabase server.
- No database migration.
- Supabase dashboard: enable the OAuth server, set its authorization path to `/oauth/consent`, allow dynamic client registration.
