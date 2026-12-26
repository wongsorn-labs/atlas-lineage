import { APP_VERSION } from '@wongsorn-labs/atlas-lineage-shared';
import { markReleasesSeen, startTrackingVersion, unseenReleases, type Release } from './releaseNotes';

const release = (version: string): Release => ({ version, date: '2026-12-26', notes: [{ en: version, th: version }] });
const releases = ['0.10.0', '0.9.1', '0.9.0'].map(release);
const versions = () => unseenReleases(releases, '0.10.0').map((r) => r.version);

describe('releaseNotes', () => {
  beforeEach(() => localStorage.clear());

  it('shows a new user nothing', () => {
    startTrackingVersion();
    expect(localStorage.getItem('seenVersion')).toBe(APP_VERSION);
  });

  it('shows someone from before versions were tracked only the current release', () => {
    localStorage.setItem('hadSession', '1');
    startTrackingVersion();
    expect(versions()).toEqual(['0.10.0']);
  });

  it('shows every release since the version last seen', () => {
    localStorage.setItem('seenVersion', '0.9.0');
    startTrackingVersion();
    expect(versions()).toEqual(['0.10.0', '0.9.1']);
  });

  it('shows nothing once seen', () => {
    localStorage.setItem('seenVersion', '0.9.0');
    markReleasesSeen();
    expect(unseenReleases([release(APP_VERSION)])).toEqual([]);
  });
});
