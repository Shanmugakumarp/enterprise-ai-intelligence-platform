import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';

import { AppModule } from '../../src/app/app.module.js';
import { createApp } from '../../src/app/create-app.js';
import { SENT_ID, testConfig } from '../http/app.js';

interface FakeAiService {
  url: string;
  server: Server;
  /** `X-Correlation-Id` of every request received. */
  correlationIds: (string | undefined)[];
}

/** A stand-in AI service answering `/health/ready` with `status`, or never when null. */
async function fakeAiService(status: number | null): Promise<FakeAiService> {
  const correlationIds: (string | undefined)[] = [];
  const server = createServer((req, res) => {
    const header = req.headers['x-correlation-id'];
    correlationIds.push(Array.isArray(header) ? header.join(',') : header);
    if (status === null) return;
    res.writeHead(req.url === '/health/ready' ? status : 404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, server, correlationIds };
}

describe('GET /api/v1/health with the real dependency checks', () => {
  let app: INestApplication | undefined;
  let aiService: Server | undefined;

  afterEach(async () => {
    await app?.close();
    aiService?.closeAllConnections();
    aiService?.close();
    app = undefined;
    aiService = undefined;
  });

  async function getHealth(env: Record<string, string>, correlationId?: string) {
    const config = testConfig({ API_HEALTH_CHECK_TIMEOUT_MS: '500', ...env });
    app = await createApp(config, AppModule.forRoot(config));
    await app.init();
    const call = request(app.getHttpServer()).get('/api/v1/health');
    return correlationId === undefined ? call : call.set('X-Correlation-Id', correlationId);
  }

  it('reports both dependencies down when nothing listens on their ports', async () => {
    const response = await getHealth({});

    expect(response.body).toEqual({
      status: 'down',
      components: { api: 'up', ai_service: 'down', database: 'down' },
    });
  });

  it('reports the AI service up when its readiness probe answers 200', async () => {
    const fake = await fakeAiService(200);
    aiService = fake.server;

    const response = await getHealth({ API_AI_SERVICE_URL: fake.url });

    expect(response.body).toMatchObject({ components: { ai_service: 'up' } });
  });

  it("forwards the request's correlation ID to the AI service", async () => {
    const fake = await fakeAiService(200);
    aiService = fake.server;

    await getHealth({ API_AI_SERVICE_URL: fake.url }, SENT_ID);

    expect(fake.correlationIds).toEqual([SENT_ID]);
  });

  it('reports the AI service down when its readiness probe answers 503', async () => {
    const fake = await fakeAiService(503);
    aiService = fake.server;

    const response = await getHealth({ API_AI_SERVICE_URL: fake.url });

    expect(response.body).toMatchObject({ components: { ai_service: 'down' } });
  });

  it('reports the AI service down when it accepts the connection but never answers', async () => {
    const fake = await fakeAiService(null);
    aiService = fake.server;
    const started = performance.now();

    const response = await getHealth({ API_AI_SERVICE_URL: fake.url });

    expect(performance.now() - started).toBeLessThan(3000);
    expect(response.body).toMatchObject({ components: { ai_service: 'down' } });
  });

  it.runIf(process.env['TEST_DATABASE_URL'])(
    'reports the database up against a live PostgreSQL (TEST_DATABASE_URL)',
    async () => {
      const response = await getHealth({ API_DATABASE_URL: process.env['TEST_DATABASE_URL']! });

      expect(response.body).toMatchObject({ components: { database: 'up' } });
    },
  );
});
