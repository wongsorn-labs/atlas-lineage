import { Client, StreamableHTTPClientTransport, UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { test, expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';
import { API_URL, E2E_TEST_EMAIL, E2E_TEST_PASSWORD } from '../e2e.config';
import { clearDatabase, createPeriod, createPerson, getContactsTreeId, loginTestUser } from './helpers';

const CALLBACK = 'http://localhost:5999/callback';

/** Holds what Claude would keep for one connection: its registration, the PKCE verifier and the tokens. */
class MemoryProvider implements OAuthClientProvider {
  private client: Awaited<ReturnType<OAuthClientProvider['clientInformation']>>;
  private verifier = '';
  saved: Awaited<ReturnType<OAuthClientProvider['tokens']>>;
  authorizationUrl: URL | null = null;
  readonly redirectUrl = CALLBACK;
  readonly clientMetadata = { client_name: 'Claude', redirect_uris: [CALLBACK], token_endpoint_auth_method: 'none' };
  clientInformation() { return this.client; }
  saveClientInformation(client: NonNullable<typeof this.client>) { this.client = client; }
  tokens() { return this.saved; }
  saveTokens(tokens: NonNullable<typeof this.saved>) { this.saved = tokens; }
  redirectToAuthorization(url: URL) { this.authorizationUrl = url; }
  saveCodeVerifier(verifier: string) { this.verifier = verifier; }
  codeVerifier() { return this.verifier; }
}

const connectTo = (provider: OAuthClientProvider) =>
  new StreamableHTTPClientTransport(new URL(`${API_URL}/mcp`), { authProvider: provider });

/** Connects as Claude does up to the sign-in page, and opens that page. */
async function startConnecting(page: Page) {
  const provider = new MemoryProvider();
  const transport = connectTo(provider);
  await expect(new Client({ name: 'e2e', version: '1' }).connect(transport)).rejects.toThrow(UnauthorizedError);
  await page.goto(provider.authorizationUrl!.href);
  return { provider, transport };
}

/** Presses a button on the consent page and returns the address the app is sent back to. */
async function answerConsent(page: Page, context: BrowserContext, button: string) {
  await context.route(`${CALLBACK}*`, (route) => route.fulfill({ body: 'done' }));
  await page.getByRole('button', { name: button, exact: true }).click();
  await page.waitForURL(`${CALLBACK}*`);
  return new URL(page.url()).searchParams;
}

async function seed(request: APIRequestContext) {
  await loginTestUser(request);
  const treeId = await clearDatabase(request);
  await createPerson(request, treeId, 'Ada');
  const win = await createPerson(request, await getContactsTreeId(request), 'Win');
  await createPeriod(request, win.id, 'KBank office', 2016, 2019);
}

test('an app signs in through the consent page and then finds, adds and edits people', async ({ page, context, playwright }) => {
  const setup = await playwright.request.newContext();
  await seed(setup);

  // The browser has no session yet, so the consent page asks for one first.
  const { provider, transport } = await startConnecting(page);
  await page.getByLabel(/email/i).fill(E2E_TEST_EMAIL);
  await page.getByLabel(/password/i).fill(E2E_TEST_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Let Claude see and edit/ })).toBeVisible();
  await expect(page.getByText('localhost:5999')).toBeVisible();
  const back = await answerConsent(page, context, 'Allow');
  await transport.finishAuth(back);

  const client = new Client({ name: 'e2e', version: '1' });
  await client.connect(connectTo(provider));
  const call = async (name: string, args: Record<string, unknown>) =>
    JSON.parse(((await client.callTool({ name, arguments: args })).content as { text: string }[])[0].text);
  const { people } = await call('search_people', { query: 'kbank' });
  expect(people).toMatchObject([{ nickname: 'Win', contact: true, matchedOn: 'known through: KBank office' }]);

  const added = await call('add_person', { nickname: 'Fah', birthPlace: 'เชียงใหม่', notes: 'Met at a wedding', contacts: [{ type: 'line', value: 'fah.cm' }] });
  expect(added).toMatchObject({ nickname: 'Fah', contact: true });
  const edited = await call('update_person', { personId: added.id, birthYear: 1990 });
  expect(edited).toMatchObject({ born: { year: 1990 }, contacts: [{ type: 'line', value: 'fah.cm' }], birthPlace: 'เชียงใหม่', notes: 'Met at a wedding' });
  await client.close();

  // The app's token works through the MCP server and opens nothing else.
  const token = provider.saved!.access_token;
  const asWebSession = await setup.get(`${API_URL}/trees`, { headers: { Cookie: `access_token=${token}` } });
  expect(asWebSession.status()).toBe(401);
  await setup.dispose();
});

test('refusing sends the app back without access', async ({ page, context }) => {
  await loginTestUser(context.request);
  await startConnecting(page);
  const back = await answerConsent(page, context, "Don't allow");
  expect(back.get('error')).toBe('access_denied');
  expect(back.get('code')).toBeNull();
});
