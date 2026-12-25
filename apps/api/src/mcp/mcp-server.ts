import { HttpException } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/server';
import { APP_VERSION } from '@wongsorn-labs/atlas-lineage-shared';
import { z } from 'zod';
import type { McpDataService } from './mcp-data.service';

const INSTRUCTIONS = `Atlas Lineage is where the user keeps the people they know: relatives, old friends, coworkers.
- A Family holds one lineage. People who belong to no Family are the user's contacts.
- A timeline group, such as a school or a workplace, says how and in which years the user knew someone. Only the user sees it.
- Many people are remembered by a clue, not a name: search_people also looks in birth places, custom details and group names.
- Everything here is read-only. To add or change someone, the user opens the app.`;

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;
const id = (what: string) => z.number().int().positive().describe(what);
const year = (what: string) => z.number().int().optional().describe(what);

/** Known problems are told to Claude in words; anything else is logged and kept out of the answer. */
async function answer(work: Promise<unknown>) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(await work) }] };
  } catch (error) {
    const expected = error instanceof HttpException;
    if (!expected) console.error('[mcp] tool failed', error);
    const text = expected ? error.message : 'Atlas Lineage could not answer. Try again later.';
    return { isError: true, content: [{ type: 'text' as const, text }] };
  }
}

/** The tools of one request, bound to the user it was authenticated as. */
export function createAtlasMcpServer(data: McpDataService, userId: string): McpServer {
  if (!userId) throw new Error('An MCP request reached the server without a user');
  const server = new McpServer({ name: 'atlas-lineage', title: 'Atlas Lineage', version: APP_VERSION }, { instructions: INSTRUCTIONS });

  server.registerTool('list_families', {
    title: 'List Families and groups',
    description: "Lists the user's Families with their size and the user's role, how many contacts they have, and the names of their timeline groups. Use it for an overview, or to find a familyId or group name.",
    annotations: READ_ONLY,
  }, () => answer(data.listFamilies(userId)));

  server.registerTool('search_people', {
    title: 'Search people',
    description: 'Finds people across all of the user\'s Families and contacts. The query is matched as one piece of text against nickname, full name, birth place, custom details and timeline group names, so search one clue at a time. Leave it out to list everyone. Each result says what matched; use get_person for the rest.',
    inputSchema: z.object({
      query: z.string().trim().max(200).optional().describe('One clue, such as a name, a home town, a workplace or a school'),
      familyId: id('Only people of this Family').optional(),
      contactsOnly: z.boolean().optional().describe('Only people who belong to no Family'),
      group: z.string().trim().max(60).optional().describe('Only people known through a timeline group whose name contains this'),
      limit: z.number().int().min(1).max(100).default(25),
      offset: z.number().int().min(0).default(0).describe('How many results to skip, for the next page'),
    }),
    annotations: READ_ONLY,
  }, (filter) => answer(data.searchPeople(userId, filter)));

  server.registerTool('get_person', {
    title: 'Get a person',
    description: 'Everything recorded about one person: dates, birth place, notes, custom details, and the groups and years the user knew them through.',
    inputSchema: z.object({ personId: id('A person id from search_people') }),
    annotations: READ_ONLY,
  }, ({ personId }) => answer(data.getPerson(userId, personId)));

  server.registerTool('get_relatives', {
    title: 'Get relatives',
    description: 'The relatives of one person within a Family, up to grandparents, grandchildren and in-laws. `relation` and `thaiTerm` say what each relative is to that person; `generation` is negative for older generations. Contacts have none.',
    inputSchema: z.object({
      personId: id('A person id from search_people'),
      familyId: id('The Family to look in, when the person is shown in more than one').optional(),
    }),
    annotations: READ_ONLY,
  }, ({ personId, familyId }) => answer(data.getRelatives(userId, personId, familyId)));

  server.registerTool('get_timeline', {
    title: 'Get the timeline',
    description: 'Who the user knew through which group and in which years, by group. Use it for questions such as "who did I work with in 2018?".',
    inputSchema: z.object({
      group: z.string().trim().max(60).optional().describe('Only groups whose name contains this'),
      fromYear: year('Only periods that had not ended before this year'),
      toYear: year('Only periods that had started by this year'),
    }),
    annotations: READ_ONLY,
  }, (filter) => answer(data.getTimeline(userId, filter)));

  return server;
}
