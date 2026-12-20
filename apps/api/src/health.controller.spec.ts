import { APP_VERSION } from '@wongsorn-labs/atlas-lineage-shared';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const original = process.env.VERCEL_GIT_COMMIT_SHA;
  afterEach(() => {
    if (original === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
    else process.env.VERCEL_GIT_COMMIT_SHA = original;
  });

  it('reports the app version and a null commit when not on Vercel', () => {
    delete process.env.VERCEL_GIT_COMMIT_SHA;
    expect(new HealthController().check()).toEqual({
      status: 'ok',
      timestamp: expect.any(String),
      version: APP_VERSION,
      commit: null,
    });
  });

  it('reports the short deployed commit on Vercel', () => {
    process.env.VERCEL_GIT_COMMIT_SHA = 'bc5a1ea0123456789abcdef';
    expect(new HealthController().check().commit).toBe('bc5a1ea');
  });
});
