/**
 * RFC 9457 problem details for every error response (docs/api/README.md "Errors").
 *
 * Bodies carry a stable `code` from the catalogue and the request's `correlation_id`. They never
 * carry exception text from outside a route handler (framework messages echo the path or parts
 * of a malformed body), stack traces, or rejected input.
 */
import { STATUS_CODES } from 'node:http';

import {
  BadRequestException,
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import { CORRELATION_HEADER } from './correlation.js';

export const PROBLEM_TYPE =
  'https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform' +
  '/blob/main/docs/api/README.md#errors';

// Catalogue codes for statuses with a single code. A status missing here is answered as
// `500 internal_error`, so an error response never carries a code outside the catalogue.
// Statuses with several codes (409, 422) need an explicit code when a feature first returns one.
const CODES: Readonly<Record<number, string>> = {
  400: 'validation_failed',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  405: 'method_not_allowed',
  413: 'payload_too_large',
  415: 'unsupported_media_type',
  500: 'internal_error',
  503: 'upstream_unavailable',
  504: 'upstream_timeout',
};

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

/** A Standard Schema validation issue (structurally `StandardSchemaV1.Issue`). */
interface SchemaIssue {
  readonly message: string;
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;
}

/** Thrown by the global StandardSchemaValidationPipe; becomes `400 validation_failed`. */
export class ValidationFailedException extends BadRequestException {
  readonly fieldErrors: readonly FieldError[];

  constructor(issues: readonly SchemaIssue[]) {
    super();
    // Only location and message: the rejected value may hold secrets or document text.
    this.fieldErrors = issues.map((issue) => ({
      field:
        issue.path
          ?.map((segment) => String(typeof segment === 'object' ? segment.key : segment))
          .join('.') || '(root)',
      message: issue.message,
    }));
  }
}

/**
 * Methods registered for `path`, as Express would list them in `Allow`. Reads the Express 5
 * router stack; `Layer#match()` is not in @types/express, so it is narrowed at runtime and an
 * Express upgrade that drops it turns 405 back into 404 (the 405 test catches that).
 */
function allowedMethods(req: Request): string[] {
  const methods = new Set<string>();
  for (const layer of req.app.router.stack) {
    if (layer.route === undefined || !('match' in layer) || typeof layer.match !== 'function') {
      continue;
    }
    // `match()` returns the match details, or false.
    if (!layer.match(req.path)) continue;
    for (const { method } of layer.route.stack) {
      // `route.all()` handlers have no method; Express answers HEAD with the GET handler.
      if (typeof method !== 'string') continue;
      methods.add(method.toUpperCase());
      if (method === 'get') methods.add('HEAD');
    }
  }
  return [...methods];
}

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    if (res.headersSent) {
      this.logger.error('error after the response started', exception);
      res.end();
      return;
    }

    let status = 500;
    let detail: string | undefined;
    let errors: readonly FieldError[] | undefined;

    if (exception instanceof ValidationFailedException) {
      status = 400;
      errors = exception.fieldErrors;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      // `req.route` is set only once Express matched a route, so the message comes from a
      // handler, guard, or pipe written in this codebase, not from the framework.
      if (req.route !== undefined && exception.message !== STATUS_CODES[status]) {
        detail = exception.message;
      }
      if (status === 404 && req.route === undefined) {
        const allow = allowedMethods(req);
        if (allow.length > 0) {
          status = 405;
          res.setHeader('Allow', allow.join(', '));
        }
      }
    }

    if (CODES[status] === undefined) {
      this.logger.error(`no catalogue code for status ${status}`);
      status = 500;
      detail = undefined;
    }
    if (status === 500) {
      this.logger.error('unhandled error', exception);
    }

    res
      .status(status)
      .type('application/problem+json')
      .json({
        type: PROBLEM_TYPE,
        title: STATUS_CODES[status],
        status,
        code: CODES[status],
        correlation_id: res.getHeader(CORRELATION_HEADER),
        ...(detail === undefined ? {} : { detail }),
        ...(errors === undefined ? {} : { errors }),
      });
  }
}
