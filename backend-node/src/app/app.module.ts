import { Module, type DynamicModule } from '@nestjs/common';

import { aiServiceHealthCheck } from '../ai-gateway/ai-service-health.js';
import { APP_CONFIG, type AppConfig } from '../shared/config.js';
import { Database } from '../shared/database.js';
import { HEALTH_CHECKS, HealthController, type HealthChecks } from './health.js';

/** Root module. Feature modules (docs/architecture/components.md) are imported here. */
@Module({})
export class AppModule {
  /** `healthChecks` replaces the real database and AI-service checks in tests. */
  static forRoot(config: AppConfig, healthChecks?: HealthChecks): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController],
      providers: [
        { provide: APP_CONFIG, useValue: config },
        Database,
        healthChecks === undefined
          ? {
              provide: HEALTH_CHECKS,
              inject: [Database],
              useFactory: (database: Database): HealthChecks => ({
                ai_service: aiServiceHealthCheck(config.aiServiceUrl),
                database: database.healthCheck,
              }),
            }
          : { provide: HEALTH_CHECKS, useValue: healthChecks },
      ],
    };
  }
}
