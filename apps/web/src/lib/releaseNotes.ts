import { APP_VERSION } from '@wongsorn-labs/atlas-lineage-shared';
import notes from '../releaseNotes.json';
import { hadSession } from './sessionHint';

export interface Release {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  notes: { en: string; th: string }[];
}

const KEY = 'seenVersion';
/** Stored for someone who used the app before it kept track of versions. */
const UNKNOWN = 'unknown';

/** Newest first. A release that changed nothing for users is not in it. */
export const RELEASES: Release[] = notes.releases;

function isNewer(a: string, b: string): boolean {
  return a.localeCompare(b, 'en', { numeric: true }) > 0;
}

/**
 * Notes on the version a browser starts with, so that a new user is not shown
 * "what's new". Must run before anything calls rememberSession.
 */
export function startTrackingVersion(): void {
  if (localStorage.getItem(KEY) == null) localStorage.setItem(KEY, hadSession() ? UNKNOWN : APP_VERSION);
}

/** The releases this browser moved past since the user last closed "what's new". */
export function unseenReleases(releases = RELEASES, current = APP_VERSION): Release[] {
  const seen = localStorage.getItem(KEY);
  if (seen == null) return [];
  if (seen === UNKNOWN) return releases.filter((release) => release.version === current);
  return releases.filter((release) => isNewer(release.version, seen));
}

export function markReleasesSeen(): void {
  localStorage.setItem(KEY, APP_VERSION);
}
