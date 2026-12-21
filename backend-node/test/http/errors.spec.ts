import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Post,
  type INestApplication,
} from '@nestjs/common';
import request, { type Response } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { buildApp, PROBLEM_TYPE, SENT_ID } from './app.js';

const searchSchema = z.object({
  query: z.string().min(1).max(20),
  top_k: z.number().int().min(1).max(50).default(8),
});

@Controller('test')
class ProbeController {
  @Post('search')
  search(@Body({ schema: searchSchema }) body: z.infer<typeof searchSchema>) {
    return { query: body.query, top_k: body.top_k };
  }

  @Get('boom')
  boom(): never {
    throw new Error('password=hunter2 leaked in an exception message');
  }

  @Get('missing')
  missing(): never {
    throw new NotFoundException('Document not found');
  }

  @Get('conflict')
  conflict(): never {
    throw new ConflictException();
  }
}

function expectProblem(response: Response, status: number, code: string): Record<string, unknown> {
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
  const body = response.body as Record<string, unknown>;
  expect(body).toMatchObject({ type: PROBLEM_TYPE, status, code });
  expect(body['title']).toEqual(expect.any(String));
  expect(body['correlation_id']).toBe(response.headers['x-correlation-id']);
  return body;
}

describe('error responses', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await buildApp({ controllers: [ProbeController] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers an unknown route with 404 not_found carrying the sent correlation ID', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/nope')
      .set('X-Correlation-Id', SENT_ID);

    const body = expectProblem(response, 404, 'not_found');
    expect(body['correlation_id']).toBe(SENT_ID);
  });

  it('keeps the detail of a not-found raised by a handler', async () => {
    const response = await request(app.getHttpServer()).get('/test/missing');

    const body = expectProblem(response, 404, 'not_found');
    expect(body['detail']).toBe('Document not found');
  });

  it('answers a known path with the wrong method with 405 and an Allow header', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/health');

    expectProblem(response, 405, 'method_not_allowed');
    expect(response.headers['allow']).toBe('GET, HEAD');
  });

  it('maps an invalid body to 400 validation_failed with field errors and no echoed input', async () => {
    const response = await request(app.getHttpServer())
      .post('/test/search')
      .send({ query: 'x'.repeat(21), top_k: 0 });

    const body = expectProblem(response, 400, 'validation_failed');
    const errors = body['errors'] as { field: string; message: string }[];
    expect(errors.map((error) => error.field).toSorted()).toEqual(['query', 'top_k']);
    expect(errors.every((error) => error.message.length > 0)).toBe(true);
    expect(response.text).not.toContain('x'.repeat(21));
  });

  it('passes a valid body through the schema, defaults applied', async () => {
    const response = await request(app.getHttpServer()).post('/test/search').send({ query: 'q' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ query: 'q', top_k: 8 });
  });

  it('maps malformed JSON to 400 validation_failed', async () => {
    const response = await request(app.getHttpServer())
      .post('/test/search')
      .set('Content-Type', 'application/json')
      .send('{not json');

    expectProblem(response, 400, 'validation_failed');
  });

  it('maps an unexpected exception to 500 internal_error without leaking its message', async () => {
    const response = await request(app.getHttpServer()).get('/test/boom');

    const body = expectProblem(response, 500, 'internal_error');
    expect(body).not.toHaveProperty('detail');
    expect(response.text).not.toContain('hunter2');
    expect(response.text).not.toContain('ProbeController');
  });

  it('never emits a code outside the catalogue: a status without one becomes 500', async () => {
    const response = await request(app.getHttpServer()).get('/test/conflict');

    expectProblem(response, 500, 'internal_error');
  });
});
