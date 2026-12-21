import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp, SENT_ID } from './app.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('X-Correlation-Id', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('echoes a valid incoming UUID', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Correlation-Id', SENT_ID);

    expect(response.headers['x-correlation-id']).toBe(SENT_ID);
  });

  it('normalises an upper-case UUID to lower case', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Correlation-Id', SENT_ID.toUpperCase());

    expect(response.headers['x-correlation-id']).toBe(SENT_ID);
  });

  it('generates a v4 UUID when the header is missing', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health');

    expect(response.headers['x-correlation-id']).toMatch(UUID_V4);
  });

  it('replaces a value that is not a UUID, so callers cannot inject text into logs', async () => {
    const forged = `${SENT_ID} forged-log-line`;

    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Correlation-Id', forged);

    expect(response.headers['x-correlation-id']).toMatch(UUID_V4);
    expect(response.headers['x-correlation-id']).not.toBe(SENT_ID);
  });

  it('gives each request without an ID its own', async () => {
    const server = app.getHttpServer();

    const first = await request(server).get('/api/v1/health');
    const second = await request(server).get('/api/v1/health');

    expect(first.headers['x-correlation-id']).not.toBe(second.headers['x-correlation-id']);
  });
});
