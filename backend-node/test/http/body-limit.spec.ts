import { Body, Controller, Post, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { buildApp, PROBLEM_TYPE, SENT_ID, testConfig } from './app.js';

const noteSchema = z.object({ text: z.string() });

@Controller('test')
class EchoController {
  @Post('notes')
  create(@Body({ schema: noteSchema }) body: z.infer<typeof noteSchema>) {
    return { length: body.text.length };
  }
}

describe('JSON body size limit', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await buildApp({
      config: testConfig({ API_JSON_BODY_LIMIT_BYTES: '1024' }),
      controllers: [EchoController],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects a body over the configured limit with 413 payload_too_large', async () => {
    const response = await request(app.getHttpServer())
      .post('/test/notes')
      .set('X-Correlation-Id', SENT_ID)
      .send({ text: 'a'.repeat(2000) });

    expect(response.status).toBe(413);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toEqual({
      type: PROBLEM_TYPE,
      title: 'Payload Too Large',
      status: 413,
      code: 'payload_too_large',
      correlation_id: SENT_ID,
    });
  });

  it('accepts a body under the limit', async () => {
    const response = await request(app.getHttpServer())
      .post('/test/notes')
      .send({ text: 'a'.repeat(900) });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ length: 900 });
  });
});
