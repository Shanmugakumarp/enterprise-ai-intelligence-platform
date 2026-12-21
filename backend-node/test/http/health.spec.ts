import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';

import type { HealthCheck } from '../../src/shared/health-check.js';
import { buildApp, testConfig } from './app.js';

const down: HealthCheck = () => Promise.resolve(false);

describe('GET /api/v1/health', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function getHealth(...args: Parameters<typeof buildApp>) {
    app = await buildApp(...args);
    return request(app.getHttpServer()).get('/api/v1/health');
  }

  it('is ok when every component is up', async () => {
    const response = await getHealth();

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/^application\/json/);
    expect(response.body).toEqual({
      status: 'ok',
      components: { api: 'up', ai_service: 'up', database: 'up' },
    });
  });

  it('is degraded when the database is down', async () => {
    const response = await getHealth({ checks: { database: down } });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'degraded',
      components: { api: 'up', ai_service: 'up', database: 'down' },
    });
  });

  it('is degraded when the AI service is down', async () => {
    const response = await getHealth({ checks: { ai_service: down } });

    expect(response.body).toEqual({
      status: 'degraded',
      components: { api: 'up', ai_service: 'down', database: 'up' },
    });
  });

  it('is down when every dependency is down', async () => {
    const response = await getHealth({ checks: { ai_service: down, database: down } });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'down',
      components: { api: 'up', ai_service: 'down', database: 'down' },
    });
  });

  it('reports a check that throws as down instead of failing the request', async () => {
    const response = await getHealth({
      checks: { database: () => Promise.reject(new Error('connection refused')) },
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'degraded',
      components: { database: 'down' },
    });
  });

  it('reports a check that does not answer within the timeout as down, and aborts it', async () => {
    let signal: AbortSignal | undefined;
    const hanging: HealthCheck = (received) => {
      signal = received;
      return new Promise<boolean>(() => {});
    };
    const started = performance.now();

    const response = await getHealth({
      config: testConfig({ API_HEALTH_CHECK_TIMEOUT_MS: '200' }),
      checks: { ai_service: hanging },
    });

    expect(performance.now() - started).toBeLessThan(2000);
    expect(response.body).toMatchObject({
      status: 'degraded',
      components: { ai_service: 'down', database: 'up' },
    });
    expect(signal?.aborted).toBe(true);
  });
});
