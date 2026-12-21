/**
 * JSON log lines, one object per line, each carrying the current request's correlation ID.
 *
 * Nest's ConsoleLogger does the JSON formatting (`error` and `fatal` to stderr, the rest to
 * stdout); this subclass only adds `correlation_id`.
 */
import { ConsoleLogger, type LogLevel } from '@nestjs/common';

import type { LogLevelName } from './config.js';
import { currentCorrelationId } from './correlation.js';

const NEST_LEVELS: Record<LogLevelName, LogLevel[]> = {
  debug: ['debug', 'log', 'warn', 'error', 'fatal'],
  info: ['log', 'warn', 'error', 'fatal'],
  warn: ['warn', 'error', 'fatal'],
  error: ['error', 'fatal'],
};

export class AppLogger extends ConsoleLogger {
  constructor(level: LogLevelName) {
    super({ json: true, flattenParams: true, logLevels: NEST_LEVELS[level] });
  }

  protected override stringifyJsonLogObject(entry: Record<string, unknown>): string {
    // A param passed explicitly (e.g. by a callback that ran outside the request's async
    // context), even null, wins over the ambient one.
    if (!Object.hasOwn(entry, 'correlation_id')) {
      entry['correlation_id'] = currentCorrelationId() ?? null;
    }
    return super.stringifyJsonLogObject(entry);
  }
}
