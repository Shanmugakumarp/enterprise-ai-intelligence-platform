/**
 * Service configuration, read from `API_`-prefixed environment variables at startup.
 *
 * A missing or invalid value stops the service before it accepts requests. Error messages name
 * the variable and the rule it broke, never the value: `API_DATABASE_URL` carries a password.
 */
import { inspect } from 'node:util';

import { z } from 'zod';

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;
export type LogLevelName = (typeof LOG_LEVELS)[number];

/** Nest injection token for the loaded `AppConfig`. */
export const APP_CONFIG = Symbol('APP_CONFIG');

/**
 * A secret string that renders as `[REDACTED]` in JSON, `util.inspect` (and so Nest's logger),
 * and string conversion. Only `reveal()` returns the value; call it where the value is used.
 */
export class Secret {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  reveal(): string {
    return this.#value;
  }

  toJSON(): string {
    return '[REDACTED]';
  }

  toString(): string {
    return '[REDACTED]';
  }

  [inspect.custom](): string {
    return 'Secret([REDACTED])';
  }
}

export interface AppConfig {
  readonly port: number;
  readonly logLevel: LogLevelName;
  /** postgres:// URL for the `eaip_api` login user. */
  readonly databaseUrl: Secret;
  readonly dbPoolMaxSize: number;
  /** Base URL of the Python AI service (internal network). */
  readonly aiServiceUrl: URL;
  /** Upper bound for each dependency check in `GET /api/v1/health`. */
  readonly healthCheckTimeoutMs: number;
  readonly jsonBodyLimitBytes: number;
}

export interface ConfigProblem {
  readonly variable: string;
  readonly message: string;
}

export class ConfigError extends Error {
  constructor(readonly problems: readonly ConfigProblem[]) {
    super(`Invalid configuration: ${problems.map((p) => `${p.variable} ${p.message}`).join('; ')}`);
    this.name = 'ConfigError';
  }
}

const REQUIRED = { error: 'is required' };

function integer(defaultValue: number, min: number, max: number) {
  const rule = { error: `must be an integer between ${min} and ${max}` };
  return z
    .string(REQUIRED)
    .regex(/^\d+$/, rule)
    .transform(Number)
    .pipe(z.number().int().min(min, rule).max(max, rule))
    .default(defaultValue);
}

function url(protocols: readonly string[]) {
  const rule = `must be a URL with scheme ${protocols.map((p) => p.slice(0, -1)).join(' or ')}`;
  return z
    .string(REQUIRED)
    .refine((value) => protocols.includes(URL.parse(value)?.protocol ?? ''), {
      error: rule,
    });
}

const schema = z.object({
  API_PORT: integer(3000, 1, 65_535),
  API_LOG_LEVEL: z
    .enum(LOG_LEVELS, { error: `must be one of ${LOG_LEVELS.join(', ')}` })
    .default('info'),
  API_DATABASE_URL: url(['postgres:', 'postgresql:']),
  API_DB_POOL_MAX_SIZE: integer(10, 1, 100),
  API_AI_SERVICE_URL: url(['http:', 'https:']),
  API_HEALTH_CHECK_TIMEOUT_MS: integer(2000, 100, 30_000),
  API_JSON_BODY_LIMIT_BYTES: integer(1_048_576, 1024, 10_485_760),
});

export function loadConfig(env: Readonly<Record<string, string | undefined>>): AppConfig {
  const result = schema.safeParse(env, { reportInput: false });
  if (!result.success) {
    throw new ConfigError(
      result.error.issues.map((issue) => ({
        variable: String(issue.path[0]),
        message: issue.message,
      })),
    );
  }
  const values = result.data;
  return {
    port: values.API_PORT,
    logLevel: values.API_LOG_LEVEL,
    databaseUrl: new Secret(values.API_DATABASE_URL),
    dbPoolMaxSize: values.API_DB_POOL_MAX_SIZE,
    aiServiceUrl: new URL(values.API_AI_SERVICE_URL),
    healthCheckTimeoutMs: values.API_HEALTH_CHECK_TIMEOUT_MS,
    jsonBodyLimitBytes: values.API_JSON_BODY_LIMIT_BYTES,
  };
}
