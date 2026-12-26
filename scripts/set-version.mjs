#!/usr/bin/env node
// Called by semantic-release's prepare step (.releaserc.json) with the new
// version. Writes it to every workspace package.json and to APP_VERSION, which
// the user menu and GET /api/health show. Also files the unreleased user-facing
// notes under that version, for "What's new".
import { readFileSync, writeFileSync } from 'node:fs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+/.test(version ?? '')) {
  console.error(`usage: set-version.mjs <semver>, got "${version}"`);
  process.exit(1);
}

const packageFiles = [
  'package.json',
  'apps/api/package.json',
  'apps/web/package.json',
  'apps/e2e/package.json',
  'packages/db/package.json',
  'packages/shared/package.json',
];
for (const file of packageFiles) {
  const pkg = JSON.parse(readFileSync(file, 'utf8'));
  pkg.version = version;
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
}

const versionFile = 'packages/shared/src/version.ts';
const source = readFileSync(versionFile, 'utf8');
const updated = source.replace(/APP_VERSION = '[^']*'/, `APP_VERSION = '${version}'`);
if (updated === source && !source.includes(`'${version}'`)) {
  console.error(`APP_VERSION not found in ${versionFile}`);
  process.exit(1);
}
writeFileSync(versionFile, updated);

const notesFile = 'apps/web/src/releaseNotes.json';
const { unreleased, releases } = JSON.parse(readFileSync(notesFile, 'utf8'));
if (unreleased.length > 0) {
  releases.unshift({ version, date: new Date().toISOString().slice(0, 10), notes: unreleased });
  writeFileSync(notesFile, `${JSON.stringify({ unreleased: [], releases }, null, 2)}\n`);
}
console.log(`Set version ${version} in ${packageFiles.length} package.json files and ${versionFile}`);
