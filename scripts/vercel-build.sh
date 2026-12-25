#!/bin/bash
# Vercel "Build Command" (wired up in vercel.json; it lives here because Vercel
# caps that field at 256 characters).
#
# Nothing applies migrations on deploy: they are applied to the production
# database by hand. So a production build first checks that the database has
# every table, column and enum value the code uses, and fails if one is missing.
# The previous deployment then keeps serving. Apply the migration and redeploy.

set -euo pipefail

pnpm --filter @wongsorn-labs/atlas-lineage-shared build
pnpm --filter @wongsorn-labs/atlas-lineage-db build

if [ "${VERCEL_ENV:-}" = "production" ]; then
  node packages/db/dist/check-schema.js
fi

pnpm --filter @wongsorn-labs/atlas-lineage-api build
pnpm --filter @wongsorn-labs/atlas-lineage-web build
