# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Atlas Lineage is a genealogy app for remembering the people you know. A person has a nickname (the only required field), an optional photo and group-defined custom fields, and is shown in five views: a hierarchy list, a family chart, a Leaflet map by birth coordinates, a timeline of the groups you knew people through (one private timeline per user, across every Family), and a filterable list of everyone. The stack is a pnpm monorepo with a NestJS REST API backed by **PostgreSQL** via Drizzle ORM, and a React + Vite frontend.

## Workspace Layout

```
packages/shared   – TypeScript types, a few Zod request schemas, shared limits, and the kinship / hierarchy logic
packages/db       – Drizzle ORM schema, queries, and AES-256-GCM field encryption
apps/api          – NestJS REST API (port 3001)
apps/web          – React 19 + Vite SPA (port 5173)
apps/e2e          – Playwright end-to-end tests
api/index.ts      – Vercel serverless entry point (wraps NestJS app)
```

## Commands

All commands are run from the repo root unless noted.

```bash
# Install dependencies
pnpm install

# Run API + web concurrently
pnpm dev

# Build web for production
pnpm build

# Run all unit/integration tests (db → api → web order)
pnpm test

# Run a single package's tests
pnpm --filter @wongsorn-labs/atlas-lineage-api test
pnpm --filter @wongsorn-labs/atlas-lineage-web test
pnpm --filter @wongsorn-labs/atlas-lineage-db  test

# Run a single test file (e.g. within apps/api)
cd apps/api && pnpm exec jest src/persons/persons.service.spec.ts

# Run with coverage
pnpm test:cov

# Run all unit + e2e tests
pnpm test:all

# Type-check every package (web's *.test files are excluded by its tsconfig)
pnpm typecheck

# End-to-end tests only (starts both servers automatically)
pnpm test:e2e

# Prod smoke e2e: drives the deployed build at PROD_URL (default
# https://atlas-lineage.vercel.app) over the real network. GitHub Actions runs it
# after every production deploy, daily, and on PRs that change the suite. No account is
# needed: production only offers Google sign-in, so signed-in tests use a
# mocked session and data (apps/e2e/tests/prod/mock-data-api.ts) and never
# touch real family-tree data.
pnpm test:e2e:prod

# Database migrations
pnpm db:generate   # generate SQL from schema changes
pnpm db:migrate    # apply migrations
pnpm db:check      # fail if DATABASE_URL lacks a table, column or enum value the code uses
```

## Environment Setup

Create `apps/api/.env` (start from `apps/api/.env.example`):

| Variable         | Description                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`   | PostgreSQL connection string, e.g. `postgresql://user:pass@localhost:5432/atlas_lineage`                                            |
| `ENCRYPTION_KEY` | 64-char hex string (32 bytes) for AES-256-GCM. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `PORT`           | API port, default `3001`.                                                                                                           |
| `CORS_ORIGIN`    | Comma-separated allowed origins for CORS. Defaults to `http://localhost:5173` when unset.                                           |

> **Supabase variables.** The API reads `SUPABASE_URL` and `SUPABASE_SECRET_KEY`; the web app reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. (The e2e config once passed `SUPABASE_SERVICE_ROLE_KEY` / `VITE_SUPABASE_ANON_KEY`, so the API refused to start under e2e; keep the names in step with the code.)

> **Google OAuth prerequisite:** for `signInWithGoogle` to complete (see `apps/web/src/pages/AuthCallbackPage.tsx`), the Supabase project must have Google enabled under **Authentication → Providers**, and `${origin}/auth/callback` must be allowlisted per environment under **Authentication → URL Configuration** (e.g. `http://localhost:5173/auth/callback` for local dev, plus the Vercel preview/prod origins). This is dashboard configuration, not code.

## Architecture

### Data flow

```
packages/shared  ──►  packages/db  ──►  apps/api  ──►  apps/web
(types + logic)        (queries)          (NestJS)        (React + TanStack Query)
```

- **`packages/shared`** is the single source of truth for TypeScript types (`Person`, `Relationship`, `RelationshipType`), the kinship and hierarchy logic (`family.ts`, used by the API and the web app), group-name normalisation, and shared limits (`PHOTO_MAX_CHARS`, `PHOTO_DATA_URL_PATTERN`, period year range). It holds only the Zod schemas that more than one place needs: tree forms (web) and period/group requests (API). Person and relationship request bodies are validated by `class-validator` DTOs in `apps/api`, and the person form defines its own Zod schema; keep the two in step by hand.
- **`packages/db`** exports plain functions (`findAllPersons`, `createPerson`, etc.) used directly by NestJS services. The Drizzle client is a singleton in `src/client.ts`; it reads `DATABASE_URL` (PostgreSQL) at import time. Schema lives in `src/schema.ts` (see Database schema below). Migrations live in `drizzle/`; never edit one that has been applied, add a new one (`0012` exists because `0001` left the tree id counter behind its seeded row).
- **`apps/api`** uses NestJS modules (`AuthModule`, `TreesModule`, `PersonsModule`, `RelationshipsModule`, `FieldDefinitionsModule`, `PeriodsModule`, `GroupsModule`, `TimelineModule`, `CalendarModule`, `OAuthModule`, `McpModule`). Services call `packages/db` functions; controllers handle HTTP. All routes are prefixed `/api`. Validation is done with `class-validator` DTOs and a global `ValidationPipe`. A global `HttpExceptionFilter` normalises error responses to `{ statusCode, message }`.
- **`apps/web`** fetches all data through `src/api/client.ts` (a thin `fetch` wrapper). TanStack Query hooks in `src/hooks/` own cache invalidation. `App.tsx` calls `usePersons` and `useRelationships` for the map and chart; the hierarchy, timeline, person card and top bar load the rest through their own hooks (`useHierarchy`, `usePeriods`, `useGroups`, `useFieldDefinitions`).

### Database schema

Managed by Drizzle ORM against PostgreSQL (`drizzle-orm/node-postgres`).

```
profiles          – id (Supabase user id, PK), email, display_name, avatar_url,
                    default_country (ISO 3166-1 alpha-3, nullable), primary_tree_id, created_at
family_trees      – id (serial PK), name, description, owner_id (FK→profiles), kind (family|contacts),
                    deleted_at (soft delete),
                    created_at, updated_at
tree_members      – id (serial PK), tree_id (FK→family_trees cascade), user_id (FK→profiles cascade),
                    role (owner|editor|viewer), created_at
tree_invitations  – email invites for people with no profile yet: tree_id (FK cascade), email (lower-cased,
                    unique per tree), role, invited_by; claimed into tree_members on that email's first
                    verified sign-in (AuthService, before the personal tree is made)
persons           – id (serial PK), tree_id (FK→family_trees cascade), name, nickname, gender (enum:
                    male|female|unspecified, nullable), birth/death year-month-day-time (all nullable),
                    birth_lat, birth_lng, birth_place (encrypted), notes (encrypted),
                    attributes (encrypted JSON of custom field values), job_title (encrypted),
                    contact_channels (encrypted JSON list of {type, value, label}: phones, emails, social accounts),
                    photo (encrypted JPEG data URL),
                    created_at, updated_at
relationships     – id (serial PK), tree_id, person_id (FK→persons cascade), related_person_id (FK→persons
                    cascade), type, side (paternal|maternal, nullable), created_at
person_trees      – cross-tree share requests: person_id, tree_id, status (pending|approved), requested_by
calendar_feeds    – a user's private calendar link: user_id (PK, FK→profiles cascade), token_hash (unique, for lookup),
                    token (encrypted, to show the link again), remind_days_before, language
field_definitions – per-tree custom fields: tree_id, key (unique per tree), label, category,
                    value_type (text|number|date|longtext), visibility (members|restricted), created_by
knowledge_groups  – a user's timeline groups: owner_id (FK→profiles cascade), name, key (lower-cased,
                    whitespace-collapsed; unique per owner), sort_order, tree_id (old scope, nullable),
                    parent_id (FK→knowledge_groups set null; set on a subgroup, one level only)
knowledge_periods – "this user knew this person in this group": owner_id, person_id, group_id (FK
                    cascade), from_year, to_year (null = ongoing), tree_id (old scope, nullable)
```

**Families and contacts.** A Family (`family_trees.kind = 'family'`) holds one lineage only. Someone who belongs to none, such as a coworker, goes in the user's contacts space: one private tree per user with `kind = 'contacts'` (`ensureContactsSpace`; its id is `contactsTreeId` on `/api/auth/me`). It reuses the person queries and encryption, but it never appears in `GET /api/trees` and refuses members, invitations, links, relationships, deletion and being the primary tree. Every query that lists Families must filter on `kind`. `movePerson` moves someone between a Family and contacts with their details, custom fields and periods; it refuses anyone with relationships or links.

`profiles.default_country` drives `MapView`'s initial center/zoom (`apps/web/src/lib/countries.ts` maps the code to `{ center, zoom }`, falling back to a world view; when unset, the map frames everyone who has a pin instead) — set via the Settings dialog (user menu → Settings), which calls `PATCH /api/auth/profile`.

### Field encryption

`birthPlace`, `notes`, `photo`, `jobTitle` and the whole `attributes` and `contactChannels` JSON blobs on every `Person` are encrypted at rest using AES-256-GCM (`packages/db/src/crypto.ts`). The encrypted format is `"iv:authTag:ciphertext"` (all hex). `encryptField` / `decryptField` are called inside every query function in `packages/db/src/queries/persons.ts`. Null and empty-string inputs are stored as SQL NULL without encryption. The `ENCRYPTION_KEY` env var must be present whenever the db package reads or writes data.

### API endpoints

| Method | Path                                  | Description                                  |
| ------ | ------------------------------------- | -------------------------------------------- |
| GET    | `/api/health`                         | Health check → `{ status: 'ok', timestamp, version, commit }` |
| GET    | `/api/auth/me`                        | Current session → `{ id, email, defaultCountry, contactsTreeId, … }` |
| PATCH  | `/api/auth/profile`                   | Update `defaultCountry` (ISO 3166-1 alpha-3 or `null`) |
| GET    | `/api/persons`                        | List the tree's persons (restricted custom fields hidden from viewers) |
| GET    | `/api/persons/:id`                    | Get person by id                             |
| POST   | `/api/persons`                        | Create person (`nickname` required, ≤60 chars) |
| PATCH  | `/api/persons/:id`                    | Update person                                |
| DELETE | `/api/persons/:id`                    | Delete person                                |
| POST   | `/api/persons/:id/move-to-contacts`   | Move a Family's person to the caller's contacts (409 with relationships or links) |
| POST   | `/api/persons/:id/move-to-family`     | Move a contact to a Family: `{ familyId }` or `{ newFamilyName }` |
| GET    | `/api/relationships`                  | List the tree's relationships                |
| GET    | `/api/relationships/person/:personId` | Relationships for a person                   |
| POST   | `/api/relationships`                  | Create relationship                          |
| DELETE | `/api/relationships/:id`              | Delete relationship                          |
| GET    | `/api/relationships/hierarchy`        | Kinship list around `rootId` with Thai kinship labels (up to three hops) |
| GET    | `/api/field-definitions`              | List the tree's custom fields (owner-only writes: POST, PATCH `/:id`, DELETE `/:id`) |
| GET    | `/api/timeline/people`                | Everyone the user may put on their timeline: all their Families and contacts |
| GET    | `/api/calendar/birthdays/:token.ics`  | The birthday calendar a calendar app subscribes to. No session: the token is the key |
| GET    | `/api/calendar/feed`                  | The user's own calendar link, `{ feed }` or `{ feed: null }` (also PUT `{ remindDaysBefore, language }`, DELETE, POST `/replace-link`) |
| GET    | `/api/periods`                        | List the user's own "known through" periods (also POST, PATCH `/:id`, DELETE `/:id`) |
| GET    | `/api/groups`                         | List the user's own timeline groups |
| POST   | `/api/groups`                         | Create a subgroup: `{ name, parentId, periodIds? }`, moving those periods out of the parent |
| PATCH  | `/api/groups/order`                   | Save the whole group order (`{ groupIds }`, every group exactly once) |
| PATCH  | `/api/groups/:id`                     | Rename (renaming onto an existing name merges the groups), set `sortOrder`, or set `parentId` (null takes it out of its group) |
| DELETE | `/api/groups/:id`                     | Delete an empty group (409 while it still has periods) |

`/api/timeline`, `/api/periods` and `/api/groups` belong to the signed-in user and take no `treeId`; a period whose person the user can no longer see is hidden, not deleted. Every other route above takes `treeId` as a query parameter (or in the body for POST). Tree, member and person-link routes live under `/api/trees` and `/api/person-links` (`trees.controller.ts`, `person-links.controller.ts`); this table is not exhaustive for those. Members: `GET /api/trees/:treeId/members` (any member; pending invitations only for owners), and owner-only `POST /api/trees/:treeId/invitations` (`{ email, role }`: adds an existing account at once, otherwise stores an invitation and sends a Supabase invite email, best-effort), `DELETE /api/trees/:treeId/invitations/:id`, `PATCH`/`DELETE /api/trees/:treeId/members/:userId`. The tree's creator (`family_trees.owner_id`) and the caller's own membership cannot be changed or removed. JSON bodies up to 300 kB are accepted so a photo data URL reaches validation.

### MCP server (Claude connector)

`/api/mcp` is a remote MCP server (`apps/api/src/mcp/`, `@modelcontextprotocol/server` v2, stateless) that people add to Claude as a custom connector: `https://atlas-lineage.vercel.app/api/mcp`. Five tools read (`list_families`, `search_people`, `get_person`, `get_relatives`, `get_timeline`; never a photo) and two write (`add_person`, `update_person`). Nothing deletes, or changes relationships or the timeline. `McpDataService` takes everyone from `findTimelinePeople(userId)`, so a tool shows only people that user can see, without the custom fields their role hides; keep new tools on that path. Writes go through `PersonsService` after `assertCanEditFamily`, because the role check of the other routes lives in `TreeMemberGuard`, which an MCP call does not pass. `search_people` and the web app share `packages/shared/src/personSearch.ts`.

Supabase Auth is the OAuth 2.1 server. Claude gets a 401 naming `/api/mcp/oauth-protected-resource`, registers itself with Supabase, and Supabase sends the user to `/oauth/consent` (`ConsentPage.tsx`). That page answers through `/api/oauth/authorizations/:id`, because the session is an httpOnly cookie that Supabase's browser SDK cannot read. A token issued to a connected app carries a `client_id` claim (`apps/api/src/auth/access-token.ts`): the MCP server accepts only those, and every other route refuses them, so a connected app can do only what these tools offer. When that changes, update the consent page's text too.

> **Supabase prerequisite (dashboard, not code):** **Authentication → OAuth Server**: enable it, set the authorization path to `/oauth/consent` and allow dynamic client registration. The consent address is built from **URL Configuration → Site URL**, which must be the app's own origin. Without this, Claude cannot sign in.

The API uses zod 4 for the tool schemas (the MCP SDK needs it); `packages/shared` and the web app are on zod 3.

### Map rendering

`MapView` uses `react-leaflet`. Only persons with non-null `birthLat`/`birthLng` are shown. `PersonPins` groups people whose labelled pins would overlap at the current zoom (`lib/mapPins.ts`, pure and unit-tested) and regroups on zoom; `PersonPin` draws one pin (its DOM is built with `textContent`, never an HTML string, because names are user input). `RelationshipLines` draws Leaflet `Polyline` elements between pins, not raw coordinates. The Leaflet default icon path fix (deleting `_getIconUrl` and calling `L.Icon.Default.mergeOptions`) is required because Vite breaks the bundled image paths — this is intentional, not a bug.

### Views

`App.tsx` switches between five views with `ViewSwitcher` (a floating pill; labelled tabs along the bottom below `sm`, so views and the panel end 64px above the edge there): the map (`MapView`), the family chart (`FamilyChart`), the hierarchy list (`HierarchyView`, default), the timeline (`TimelineView`) and the people list (`PeopleView`, filter box plus group picker). Choosing a person in any view opens `PersonCard` in a side panel (a bottom sheet on phones); its delete actions are in the card's "more" menu. The chart and map read `persons`/`relationships` from `App.tsx`.

**Birthdays.** `BirthdaysDialog` (the cake button in the top bar) lists the next birthday of everyone in all Families and contacts, from `packages/shared/src/birthdays.ts`, which the calendar feed uses too. `apps/api/src/calendar/birthday-ics.ts` writes the iCalendar file: one event per person and year, so the title can say the age. The feed reads only names and dates (`findBirthdayPeople`), never the encrypted columns; keep notes and contact details out of it, because anyone with the link can read it.

**Contact channels.** `packages/shared/src/contactChannels.ts` holds the types, limits and phone matching, and `contactHref`, the only place a stored value becomes a link (never `javascript:`). `contactChannels` on a PATCH is the whole list. The card's age is `apps/web/src/lib/age.ts`.

**Family chart.** `FamilyChart` is a hand-rolled SVG renderer (no charting library) with pan/zoom controls — `apps/web/src/lib/familyTreeLayout.ts` computes the layout (generation via longest parent chain, barycenter ordering, partner-adjacency pulling, line anchors and heights; `splitLinked` keeps people with no relationship out, and the chart lists them in a strip below) independent of rendering, and is unit-tested (`familyTreeLayout.test.ts`). Avatar initials/colors are shared between the DOM `Avatar` component and the SVG nodes via `apps/web/src/lib/avatarStyle.ts` (`getInitials`, `getAvatarColors`) so both views render the same person consistently.

**Home page.** Anyone not signed in gets `LandingPage` (`apps/web/src/pages/LandingPage.tsx`) instead of the app. Its search and views are the real components, run by `components/landing/SampleTreeProvider.tsx` on the invented people in `sampleTree.ts` with a pre-filled query cache (one tree id per language) and the `viewer` role, so they make no API calls. `PersonPanel` with `sample` shows the card without its editing actions. A view that starts using a new query needs that query's data added there. The page is public: never put a real person in `sampleTree.ts`. Its motion is `components/landing/usePlayback.ts` (self-playing search and views) plus one `prefers-reduced-motion: no-preference` block at the end of `app.css`, scoped to `.landing-*` so it never reaches the app.

### Relationship direction

`RelationshipForm` asks what the *chosen* person is to the card's person, so `PersonCard` saves the chosen person as `personId`.

A `Relationship` row's `type` describes **`personId`'s role toward `relatedPersonId`** — e.g. `{personId: A, relatedPersonId: B, type: 'parent'}` means A is B's parent (see `familyTreeLayout.ts`'s `parent`/`child` handling, and `RelationshipForm`'s `currentPerson` → `personId` binding). There is no reciprocal row auto-created. When rendering a relationship on a person card, the `type` must be inverted (`parent`↔`child`; `sibling`/`spouse`/`partner` are symmetric) whenever the card's `person` is the row's `personId` side rather than its `relatedPersonId` side — otherwise the badge reads backwards (e.g. a parent's own card would label their child as "Parent"). Use `INVERSE_TYPE` from `@wongsorn-labs/atlas-lineage-shared` (`family.ts`); `PersonCard` and `buildHierarchy` both do.

### UI stack

The web frontend uses **Tailwind CSS v4** for styling and **Base UI** (`@base-ui/react`) primitives (via a local shadcn/ui-style component library under `apps/web/src/components/ui/`) — Dialog and Select/Combobox are built on `@floating-ui/react` under the hood, giving auto-flip/auto-size popup positioning for free. Forms use **React Hook Form** with Zod resolvers (tree forms import their schemas from `packages/shared`; the person form defines its own). The `@` alias maps to `apps/web/src/` in both Vite and Vitest configs.

**Not Radix UI.** The project used Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-select`) until it was replaced by Base UI. Radix's outside-press detection doesn't recognize a Base UI portal as "inside" its own dialog — nesting one library's Select inside the other's Dialog closes the dialog before a selection commits — so Dialog and Select/Combobox must stay on the same primitives library. If you're adding a new overlay-style component (dropdown menu, tooltip, popover, toast), build it on `@base-ui/react` to match.

Tailwind v4 custom-property gotcha: `bg-[--foo]` (bracket syntax) silently generates an **empty rule** — it does not resolve to `var(--foo)`. Use the parens shorthand instead: `bg-(--foo)`. This applies to any arbitrary-value utility referencing a bare CSS custom property (`bg-`, `text-`, `border-`, `ring-`, `ring-offset-`, `shadow-`, `z-`, ...).

**Design tokens** live in `apps/web/src/styles/app.css` and follow the **Tinysoy UI** design system (Wongsorn Labs; Nova style, Edamame palette, IBM Plex Sans + IBM Plex Sans Thai). The shadcn-style semantic tokens (`--background`, `--foreground`, `--card`, `--primary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1…5`, `--sidebar`) are the source of truth and are exposed to Tailwind via `@theme inline` (`bg-primary`, `text-muted-foreground`, `ring-ring/50`, …). Prefer these over the legacy names: `--bg-*`, `--text-*`, `--gold`, `--teal`, `--coral` remain only as **aliases** (`--gold` = `primary`, `--teal` = `chart-2`, `--coral` = `chart-3`) so older components follow the palette; do not add new uses. Nova rules: 32px controls, flat surfaces (a 10% `foreground` ring instead of shadows; `shadow-md` only for floating layers), `radius-lg` buttons/inputs, `radius-xl` cards/dialogs, focus = `border-ring` + 3px `ring/50` halo, pressed = 1px down. The dark block (`:root[data-theme="dark"]`, plus an OS-`prefers-color-scheme` fallback) redefines the same properties — components never need their own dark-mode variants. `ThemeContext` (`apps/web/src/contexts/ThemeContext.tsx`) owns the toggle, persists to `localStorage`, and sets `data-theme` on `<html>`; `index.html` sets it pre-hydration to avoid a flash of the wrong theme. `.font-display` maps to the same Plex Sans stack (no serif). `MapView` uses keyless OpenStreetMap tiles (CARTO's CDN now requires an API key); in dark mode a `.map-dark` CSS filter inverts only the tile pane.

**Dialogs** are capped at the screen height and scroll. `lib/scrollLock.ts` keeps the page behind them still on iOS, where Base UI's own lock does not hold; a scroller inside a dialog needs `overscroll-contain`. Text fields and native selects are `text-base md:text-sm`, because iOS zooms the page in on anything under 16px. A form's buttons go in `DialogFooter` (last in the form), which stays pinned while the rest scrolls. `PersonForm` keeps optional fields in sections that open when they hold an error; `BirthPlaceFields` picks a Thai province, district and subdistrict and pins the finest one (no geocoding service).

**Thai places.** `packages/shared/src/thaiPlaces.ts` reads, writes and pins "subdistrict, district, province" text for the form and the MCP server. The names and points are one generated file per province in `thaiPlaces/`, loaded on demand and kept out of the PWA precache; refresh them with `scripts/build-thai-places.mjs`, which also names the sources.

**Overlay z-index** is a named scale in `app.css` (`--z-dropdown`, `--z-topbar`, `--z-overlay`, `--z-dialog`, `--z-popover`, `--z-tooltip`, `--z-toast`) — components reference it by name (`z-(--z-dialog)`) instead of a hand-picked number. Add a new tier there rather than guessing a magic number when building a new overlay.

### Top bar & layout

There is no sidebar. `TopBar.tsx` is the single header on every screen size: group switcher, person search (inline on desktop, behind an icon on phones; results show only while typing), birthdays. Search and the people view share `apps/web/src/lib/personSearch.ts`, which matches nickname, full name, birth place, job title, contact channels, custom-field values and group names and reports what matched, and a user menu. Group management (including the Members panel, `MembersDialog`), custom fields, link requests, settings and sign-out live in that menu as named rows (`TreeMenu`, `ui/menu-row.tsx`: give a new action a label, not just an icon); adding a person is a floating button, or a button in the bar below `sm`. The people view starts on the open Family and can switch to contacts or both. Adding a person asks whether they are in this Family or a contact. Views fill the area below the 56px bar (`main` is `absolute top-14`). Destructive actions go through the shared `ConfirmDialog` (`apps/web/src/components/ui/confirm-dialog.tsx`) rather than a native `confirm()`.

The timeline needs about 720px for its year axis, so below the `md` breakpoint it renders each group as a year-sorted list instead. Subgroups (`groupTree`, `groupLabel` in `packages/shared/src/groups.ts`) are lanes inside their group's lane, and someone in a subgroup counts as in the group. Groups are reordered by drag handle (`@dnd-kit`; keyboard works too) and saved with one `PATCH /api/groups/order`.

Full-height containers (the app root in `App.tsx`) use `h-dvh`, not `h-screen` — `100vh` on mobile Safari/Chrome includes the address-bar area, which can push fixed-height content below the actually-visible viewport. `h-dvh` tracks the real visible viewport instead.

### i18n

The app supports English (`en`) and Thai (`th`) via `react-i18next`. Locale files live in `apps/web/src/i18n/locales/`. The active language is persisted to `localStorage` under the key `lang`. Every string goes in **both** `en.json` and `th.json`; do not pass default text to `t()` (a default hides a missing key and shows one language inside the other). Relationship labels in the hierarchy and person card use Thai kinship terms when the language is Thai (`kinshipLabel` in `packages/shared/src/family.ts`) and the `relationship.types.*` names otherwise.

### PWA

The web app is a PWA via `vite-plugin-pwa`. `src/pwa/appUpdate.ts` registers the service worker and looks for a new version hourly and when the app is shown again. A new worker takes over at once, so any reload opens the new version, but the open page is never reloaded by itself: `UpdateNotice` asks the user. The manifest is defined in `apps/web/vite.config.ts` with app name "Atlas Lineage", theme color `#1e40af`, and 192×512 icons.

### Release notes ("What's new")

`WhatsNewDialog` opens once after an update with the notes of every version since the one last seen (`localStorage` `seenVersion`, `src/lib/releaseNotes.ts`). The notes are written by hand in `apps/web/src/releaseNotes.json`: **a PR that changes something users notice adds a short `{ en, th }` entry to `unreleased`**, in everyday words. Leave `releases` alone: `scripts/set-version.mjs` moves the entries there under the new version when semantic-release runs. A release without entries shows no dialog.

### Testing conventions

- **API & DB**: Jest + ts-jest. Test files use the `.spec.ts` suffix. NestJS services are tested with `@nestjs/testing`; the db module is mocked with `jest.mock`.
- **Web**: Vitest + React Testing Library + jsdom. MSW (`src/test/mocks/`) intercepts fetch calls. Setup file: `src/test/setup.ts`.
- **E2E**: Playwright. Tests live in `apps/e2e/tests/`. The config starts a mock Supabase Auth server (`mock-supabase-server.js`), the API and the web dev server, and `global-setup.ts` runs migrations against `DATABASE_URL` (default: the docker-compose database). Each test logs in as the mock user, works in that user's first tree (creating one if there is none) and empties its people, relationships and groups first, so **point `DATABASE_URL` at a scratch database**. Run with `DATABASE_URL=… ENCRYPTION_KEY=… pnpm test:e2e` (set `PLAYWRIGHT_CHROMIUM_PATH` if Chromium is pre-installed). CI runs it on every PR (`Build & E2E Tests` in `test.yml`): it covers sign-in, the MCP connector, people, relationships, custom fields, photos and the timeline.
- **Prod smoke E2E**: `apps/e2e/playwright.prod.config.ts` runs `apps/e2e/tests/prod/*.spec.ts` against the deployed prod build (no webServer/globalSetup). The health check, login page and anonymous-access tests hit the real API. Production only offers Google sign-in, which a test cannot complete, so signed-in tests use a mocked session, tree, persons and relationships from `tests/prod/mock-data-api.ts` (installed through the `mockDataStore`/`signedInPage` fixtures in `tests/prod/fixtures.ts`), and every other `/api` call is refused. The suite therefore does not cover real sign-in or the database. `.github/workflows/e2e-prod.yml` runs it daily and on PRs that change the suite. `tests/prod/` is excluded from the regular `playwright.config.ts` run via `testIgnore`. They drive the top-bar UI (nickname field, people found by search, sign-out in the user menu); the mock also answers the hierarchy endpoint.


## Spec-Driven Development (OpenSpec)

This repo uses [OpenSpec](https://github.com/Fission-AI/OpenSpec) for spec-driven development. Capability specs describing current system behavior live in `openspec/specs/<capability>/spec.md` (appearance, authentication, custom-fields, family-tree-management, field-encryption, localization, map-visualization, navigation, person-management, pwa-support, relationship-management, timeline, landing-page, mcp-connector, birthdays). These specs are the baseline source of truth for behavior — treat `CLAUDE.md`'s architecture prose as a secondary summary, and the specs as canonical when they disagree.

`openspec/capabilities.yaml` is a status tracker layered on top of the specs (implementation status, linked GitHub issues) that OpenSpec itself doesn't capture — see "Capability status" below.

Workflow for new work:
1. `/opsx:propose "<idea>"` (or `openspec new change <name>`) to start a change — writes `openspec/changes/<name>/proposal.md` plus delta specs under `specs/**/*.md` using `## ADDED/MODIFIED/REMOVED/RENAMED Requirements`.
2. Implement against `design.md`/`tasks.md` if generated.
3. `openspec archive <name>` folds the delta specs into `openspec/specs/` and moves the change to `openspec/changes/archive/`.
4. Update `openspec/capabilities.yaml`: add new capabilities, bump `requirements` counts, and flip `status` (`implemented`/`gap`/`in-progress`/`planned`) to match what was just archived. This step is manual — the OpenSpec CLI has no hook to do it automatically.

Run `openspec validate --all` after editing any spec (requirements need SHALL/MUST language and at least one `#### Scenario:` block each). Slash commands live under `.claude/commands/opsx/`; skills under `.claude/skills/`.

### Capability status

`openspec/capabilities.yaml` tracks, per capability: requirement count, `status`, and any linked GitHub issues/notes for known gaps. As of the last update all 15 capabilities are `implemented`; known limitations are written in each entry's `notes`. Role enforcement on the persons and relationships endpoints, once tracked as a gap in issue #9, is wired and tested (`tree-member.guard.spec.ts`).

The app is deployed on **Vercel** (`vercel.json`):

- **Build**: `scripts/vercel-build.sh` builds shared, db, API and web (output from `apps/web/dist`). Migrations are not run on deploy: apply them to production by hand first. A production build runs `db:check` against the production database and fails when something the code uses is missing, so the previous deployment keeps serving. It does not see migrations that add no table, column or enum value (RLS, indexes, data fixes).
- **API**: `api/index.ts` is the serverless function entry. It bootstraps NestJS once per cold start and caches the app instance for warm invocations. Memory: 1 024 MB, max duration: 10 s. Drizzle migration files (`packages/db/drizzle/**`) are bundled via `includeFiles`.
- **Routing**: `/api/*` rewrites to `api/index`; all other paths rewrite to `index.html`.

## Branching and releases

Same flow as money-spending-board: one trunk, `main`, short-lived branches into it, and a version cut automatically by semantic-release. There is no `develop` branch (it was used until July 2026 and retired).

```mermaid
flowchart LR
  B[short-lived branch<br/>feature/... fix/...] -->|PR: CI + commitlint + Vercel preview| M[main]
  M -->|Test workflow passes| S[Release workflow<br/>semantic-release]
  S -->|feat / fix / perf| R["chore(release): X.Y.Z commit<br/>tag vX.Y.Z + GitHub Release + CHANGELOG"]
  R --> P[Vercel production deploy]
  S -->|docs / chore / ci / test / refactor / style| N[no release, no production deploy]
```

1. **Branch** off the latest `main` with a short kebab-case name that says what changes: `feature/…`, `fix/…`, `docs/…`, `refactor/…`, `test/…`, `chore/…`, `ci/…` (e.g. `feature/people-search-filter`, `fix/map-strictmode-crash`). Sessions that must use a `claude/` prefix still follow it with a descriptive name.
2. **Open a PR to `main`.** `test.yml` runs the tests and checks every commit message with commitlint; Vercel builds a preview.
3. **Merge** once CI is green.
4. **Release (automatic).** When `test.yml` passes on the push to `main`, `.github/workflows/release.yml` runs semantic-release (`.releaserc.json`). If the new commits include `feat` (minor), `fix`/`perf` (patch) or a `BREAKING CHANGE` (major; minor while below 1.0), it sets the version in every `package.json` and `APP_VERSION` (`scripts/set-version.mjs` → `packages/shared/src/version.ts`), files the unreleased notes of `releaseNotes.json` under the version, updates `CHANGELOG.md`, tags `vX.Y.Z`, publishes a GitHub Release and pushes `chore(release): X.Y.Z [skip ci]` to `main`.
5. **Production deploys only that release commit.** `vercel.json`'s `ignoreCommand` runs `scripts/vercel-ignore-build.sh`, which skips every other production build. A commit that fails CI, or that doesn't bump the version (`docs:`, `chore:`, `ci:`, `test:`, `refactor:`, `style:`), never reaches production on its own, so use `feat:`/`fix:`/`perf:` for anything users should get. Previews always build, and manual/CLI redeploys (no git commit message) still go through.

Don't bump versions by hand. The user menu and `GET /api/health` show `APP_VERSION` and the Vercel commit (`VERCEL_GIT_COMMIT_SHA`). semantic-release pushes to `main` with `GITHUB_TOKEN`, so a ruleset on `main` must let GitHub Actions bypass it. It needs Node 22.14+ (semantic-release 25; 26 needs Node 26).

**Hotfix:** `fix/...` branch → PR → merge; the patch release and production deploy follow automatically.

## CI/CD

GitHub Actions (`.github/workflows/test.yml`):

- **Triggers**: push to `main`, `master`, `claude/**`; pull requests targeting `main` or `master`.
- **Runtime**: Node 22, pnpm 10.
- **`Unit & Integration Tests` job**: install → commitlint on PR commits → test DB with coverage → test API with coverage → test Web with coverage → upload coverage artifacts (14-day retention).
- **`Build & E2E Tests` job**: install → Vercel's `buildCommand` → Playwright against a throwaway PostgreSQL 16 service (all migrations are applied to it first). The release waits for both jobs.

## Commit Conventions

This repo enforces [Conventional Commits](https://www.conventionalcommits.org/) via **commitlint** and **lefthook**.

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Type** (required): `feat`, `fix`, `test`, `refactor`, `docs`, `perf`, `chore`, `ci`, `style`

**Scope** (required): `api`, `web`, `db`, `e2e`, `shared`, or the package/area affected

**Subject** (required): Imperative, lowercase, no period, ≤50 chars

**Examples:**

```bash
feat(api): add person search endpoint
fix(web): correct map marker positioning on mobile
test(db): add encryption edge cases
refactor(shared): simplify Zod schema validation
docs(web): update i18n locale keys
ci: update GitHub Actions workflow
```

**Enforcement:** Commits not matching the pattern are rejected by the `commit-msg` lefthook. A `pre-push` hook runs `pnpm typecheck` and `pnpm test` (skip once with `git push --no-verify`). Use `git commit -m "type(scope): message"`.

## Agent Workflow Conventions

- **UI changes**: Whenever a change touches `apps/web` UI (components, pages, styles), capture a before/after screenshot pair and send both to the user for comparison. Prefer driving the real app (dev servers + a browser, or a throwaway Playwright script) over describing the change in words only — seed the same test data for both captures so the comparison is apples-to-apples. Clean up any throwaway script/spec file afterward; don't commit it.
- **Service/flow changes**: Whenever a change alters a service's control flow, request/data flow, or architecture (e.g. new API call sequence, changed auth flow, restructured data pipeline), produce a before/after diagram (e.g. Mermaid) illustrating the flow difference, in addition to the code diff.

## Agent-Specific Guidance

- **Claude Code** (claude.ai/code): See this file (CLAUDE.md)
- **VS Code Copilot**: See copilot-instructions.md
- **Other AI Agents**: See AGENTS.md (shared guidelines)
