# Atlas Lineage

A genealogy app for remembering the people you know. Each person has a
nickname (the only required field), an optional photo, and custom fields the
group's owner defines. Four views show the same people: a hierarchy list around
any person, a family chart (SVG, pan/zoom), a map by birth coordinates, and a
timeline of the groups you knew people through (school friends, club, teachers)
by year. Supports multi-tenant family trees with owner/editor/viewer roles,
Google/email sign-in, English and Thai, and a light/dark theme.

## Tech stack

- **API**: NestJS + PostgreSQL via Drizzle ORM (`apps/api`, `packages/db`)
- **Web**: React 19 + Vite, Tailwind CSS v4, Base UI (`apps/web`)
- **Shared**: Zod schemas and TypeScript types (`packages/shared`)
- **Auth**: Supabase (email/password + Google OAuth), httpOnly cookie sessions
- **Map**: react-leaflet + OpenStreetMap tiles (light/dark via CSS filter, theme-aware)
- **E2E**: Playwright (`apps/e2e`)

## Quick start

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # fill in DATABASE_URL, ENCRYPTION_KEY, etc.
pnpm db:migrate
pnpm dev                                  # API on :3001, web on :5173
```

## Common commands

```bash
pnpm build       # build the web app for production
pnpm test        # run all unit/integration tests
pnpm test:e2e    # Playwright e2e (starts both servers automatically)
pnpm db:generate # generate a migration from schema changes
pnpm db:migrate  # apply migrations
```

## Documentation

- [`CLAUDE.md`](./CLAUDE.md) — architecture, environment setup, commit conventions, full command reference
- [`openspec/specs/`](./openspec/specs/) — capability specs describing current system behavior (source of truth when they disagree with prose docs)

## Data credits

- **Points of Thai districts and subdistricts** (`packages/shared/src/thaiPlaces/`): derived from [Thailand - Subnational Administrative Boundaries](https://data.humdata.org/dataset/cod-ab-tha), Royal Thai Survey Department and OCHA, [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/), as carried by the npm package [thai-geolocate](https://www.npmjs.com/package/thai-geolocate) (MIT). Changed: one point is kept for each area, not its outline.
- **Names of Thai districts and subdistricts**: [@nakorncode/thai-geo-db](https://www.npmjs.com/package/@nakorncode/thai-geo-db) (MIT).
