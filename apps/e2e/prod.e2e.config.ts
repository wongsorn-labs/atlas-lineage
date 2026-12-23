// Config for the prod smoke suite (tests/prod, playwright.prod.config.ts).
// This suite drives the already-deployed production build at PROD_URL
// directly, over the real network. No local servers are started and no
// account or credentials are needed.
export const PROD_URL = process.env.PROD_URL ?? 'https://atlas-lineage.vercel.app';
