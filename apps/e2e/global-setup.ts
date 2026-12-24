import { execSync } from 'child_process';
import { resolve } from 'path';
import { DATABASE_URL } from './e2e.config';

export default async function globalSetup() {
  // db:check fails when schema.ts has something that no migration creates.
  for (const command of ['pnpm db:migrate', 'pnpm db:check']) {
    execSync(command, {
      cwd: resolve(__dirname, '../..'),
      env: { ...process.env, DATABASE_URL },
      stdio: 'inherit',
    });
  }
}
