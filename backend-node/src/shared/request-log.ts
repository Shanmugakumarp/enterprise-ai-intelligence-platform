import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { CORRELATION_HEADER } from './correlation.js';

const logger = new Logger('HTTP');

/**
 * Logs method, path, status, and duration of every request once its connection is done with it.
 * The query string is not logged: it may carry user input. `status` is null when the client went
 * away before the response was complete.
 */
export function requestLogMiddleware(req: Request, res: Response, next: NextFunction): void {
  const started = performance.now();
  const { method, path } = req;
  res.on('close', () => {
    logger.log('request completed', {
      method,
      path,
      status: res.writableFinished ? res.statusCode : null,
      duration_ms: Math.round((performance.now() - started) * 10) / 10,
      // 'close' may fire outside the request's async context, so pass the ID explicitly.
      correlation_id: res.getHeader(CORRELATION_HEADER),
    });
  });
  next();
}
