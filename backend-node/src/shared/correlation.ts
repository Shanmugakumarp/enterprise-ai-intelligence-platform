/**
 * Correlation IDs (docs/api/README.md "Correlation IDs").
 *
 * The incoming `X-Correlation-Id` is kept when it is a UUID and replaced with a new v4 UUID
 * otherwise, so callers cannot inject arbitrary text into logs. The ID is returned on every
 * response and held in an AsyncLocalStorage for the rest of the request, which is how log lines
 * deep inside a request see it without passing it around.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';

export const CORRELATION_HEADER = 'X-Correlation-Id';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const storage = new AsyncLocalStorage<string>();

/** The current request's correlation ID, or undefined outside a request. */
export function currentCorrelationId(): string | undefined {
  return storage.getStore();
}

/** Express middleware; registered first, ahead of the body parser and every Nest route. */
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.get(CORRELATION_HEADER);
  const id = incoming !== undefined && UUID.test(incoming) ? incoming.toLowerCase() : randomUUID();
  res.setHeader(CORRELATION_HEADER, id);
  storage.run(id, next);
}
