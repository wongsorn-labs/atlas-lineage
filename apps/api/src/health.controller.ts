import { Controller, Get } from '@nestjs/common';
import { APP_VERSION } from '@wongsorn-labs/atlas-lineage-shared';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: APP_VERSION,
      // Vercel sets this on every deployment; null when running locally.
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    };
  }
}
