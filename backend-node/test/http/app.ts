import { Module, type INestApplication, type Type } from '@nestjs/common';

import { AppModule } from '../../src/app/app.module.js';
import { createApp } from '../../src/app/create-app.js';
import type { HealthChecks } from '../../src/app/health.js';
import { loadConfig, type AppConfig } from '../../src/shared/config.js';

export const SENT_ID = '4f0c2a1e-8c3b-4f5e-9a51-2a8f0e6b9d10';

export const PROBLEM_TYPE =
  'https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform' +
  '/blob/main/docs/api/README.md#errors';

export function testConfig(env: Record<string, string> = {}): AppConfig {
  return loadConfig({
    // Closed local ports: nothing here is ever contacted, the checks below are fakes.
    API_DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:1/unused',
    API_AI_SERVICE_URL: 'http://127.0.0.1:1',
    API_LOG_LEVEL: 'error',
    ...env,
  });
}

export const allUp: HealthChecks = {
  ai_service: () => Promise.resolve(true),
  database: () => Promise.resolve(true),
};

/** The real app with fake health checks, plus optional test-only controllers. */
export async function buildApp(
  options: {
    config?: AppConfig;
    checks?: Partial<HealthChecks>;
    controllers?: Type[];
  } = {},
): Promise<INestApplication> {
  const config = options.config ?? testConfig();

  @Module({
    imports: [AppModule.forRoot(config, { ...allUp, ...options.checks })],
    controllers: options.controllers ?? [],
  })
  class TestRootModule {}

  const app = await createApp(config, TestRootModule);
  await app.init();
  return app;
}
