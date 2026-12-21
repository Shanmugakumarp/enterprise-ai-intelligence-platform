/** `GET /api/v1/health` (openapi-public `getHealth`, schema `Health`). */
import { Controller, Get, Inject, Logger } from '@nestjs/common';

import { APP_CONFIG, type AppConfig } from '../shared/config.js';

/**
 * Resolves true when the dependency answers. `signal` aborts when the check's time is up; the
 * check should stop its work then. A rejection counts as down.
 */
export type HealthCheck = (signal: AbortSignal) => Promise<boolean>;

export interface HealthChecks {
  readonly ai_service: HealthCheck;
  readonly database: HealthCheck;
}

export const HEALTH_CHECKS = Symbol('HEALTH_CHECKS');

type ComponentStatus = 'up' | 'down';

export interface Health {
  readonly status: 'ok' | 'degraded' | 'down';
  readonly components: Readonly<Record<'api' | keyof HealthChecks, ComponentStatus>>;
}

@Controller('api/v1/health')
export class HealthController {
  private readonly logger = new Logger('HealthController');

  constructor(
    @Inject(HEALTH_CHECKS) private readonly checks: HealthChecks,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * Always 200: the body carries the verdict. `ok` when every dependency is up, `down` when none
   * is, `degraded` in between. `api` is up by definition, since it is answering.
   */
  @Get()
  async getHealth(): Promise<Health> {
    const [aiService, database] = await Promise.all([
      this.probe('ai_service'),
      this.probe('database'),
    ]);
    const dependencies = [aiService, database];
    const status = dependencies.every((s) => s === 'up')
      ? 'ok'
      : dependencies.every((s) => s === 'down')
        ? 'down'
        : 'degraded';
    return { status, components: { api: 'up', ai_service: aiService, database } };
  }

  private async probe(component: keyof HealthChecks): Promise<ComponentStatus> {
    const signal = AbortSignal.timeout(this.config.healthCheckTimeoutMs);
    const timedOut = new Promise<'timeout'>((resolve) => {
      signal.addEventListener('abort', () => resolve('timeout'), { once: true });
    });
    try {
      const result = await Promise.race([this.checks[component](signal), timedOut]);
      if (result === true) return 'up';
      this.logger.warn('health check failed', {
        component,
        reason: result === 'timeout' ? 'timeout' : 'unavailable',
      });
    } catch (error) {
      // Only the error's class: driver messages can quote hosts or connection details.
      this.logger.warn('health check failed', {
        component,
        reason: error instanceof Error ? error.name : 'unknown',
      });
    }
    return 'down';
  }
}
