import { Body, Controller, Logger, Post, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { buildApp, SENT_ID, testConfig } from './app.js';

const noteSchema = z.object({ text: z.string() });

@Controller('test')
class NotesController {
  private readonly logger = new Logger('NotesController');

  @Post('notes')
  create(@Body({ schema: noteSchema }) body: z.infer<typeof noteSchema>) {
    this.logger.log('note received', { length: body.text.length });
    return {};
  }
}

describe('JSON logs', () => {
  let app: INestApplication;
  let lines: Record<string, unknown>[];

  beforeAll(async () => {
    app = await buildApp({
      config: testConfig({ API_LOG_LEVEL: 'info' }),
      controllers: [NotesController],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    lines = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      lines.push(JSON.parse(String(chunk)) as Record<string, unknown>);
      return true;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stamps a handler log line, written after the body was parsed, with the correlation ID', async () => {
    await request(app.getHttpServer())
      .post('/test/notes')
      .set('X-Correlation-Id', SENT_ID)
      .send({ text: 'hello' });

    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'log',
        message: 'note received',
        context: 'NotesController',
        length: 5,
        correlation_id: SENT_ID,
      }),
    );
  });

  it('writes one request line with method, path, status, and duration, without the query string', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health?token=s3cr3t')
      .set('X-Correlation-Id', SENT_ID);

    // The line is written on the response's 'close' event, which may trail the client's read.
    await vi.waitFor(() => {
      const requestLines = lines.filter((line) => line['message'] === 'request completed');
      expect(requestLines).toEqual([
        expect.objectContaining({
          method: 'GET',
          path: '/api/v1/health',
          status: 200,
          duration_ms: expect.any(Number),
          correlation_id: SENT_ID,
        }),
      ]);
    });
    expect(JSON.stringify(lines)).not.toContain('s3cr3t');
  });
});
