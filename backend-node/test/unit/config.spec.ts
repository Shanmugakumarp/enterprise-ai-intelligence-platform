import { inspect } from 'node:util';

import { describe, expect, it } from 'vitest';

import { ConfigError, loadConfig, Secret } from '../../src/shared/config.js';

const SECRET_URL = 'postgresql://eaip_api:s3cr3t-pa55@db.internal:5432/eaip';

const validEnv = {
  API_DATABASE_URL: SECRET_URL,
  API_AI_SERVICE_URL: 'http://ai:8000',
};

function configErrorFor(env: Record<string, string | undefined>): ConfigError {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new Error('expected loadConfig to throw ConfigError');
}

describe('loadConfig', () => {
  it('applies documented defaults when only required variables are set', () => {
    const config = loadConfig(validEnv);

    expect(config).toEqual({
      port: 3000,
      logLevel: 'info',
      databaseUrl: expect.any(Secret),
      dbPoolMaxSize: 10,
      aiServiceUrl: new URL('http://ai:8000'),
      healthCheckTimeoutMs: 2000,
      jsonBodyLimitBytes: 1_048_576,
    });
    expect(config.databaseUrl.reveal()).toBe(SECRET_URL);
  });

  it('keeps the database URL out of serialised, inspected, and stringified config', () => {
    const config = loadConfig(validEnv);

    for (const rendered of [
      JSON.stringify(config),
      inspect(config, { depth: Infinity }),
      String(config.databaseUrl),
    ]) {
      expect(rendered).not.toContain('s3cr3t-pa55');
    }
  });

  it('names a missing required variable', () => {
    const error = configErrorFor({ API_AI_SERVICE_URL: 'http://ai:8000' });

    expect(error.problems.map((problem) => problem.variable)).toEqual(['API_DATABASE_URL']);
    expect(error.message).toContain('API_DATABASE_URL');
  });

  it('names an invalid database URL without echoing any part of it', () => {
    const value = 'mysql://eaip_api:s3cr3t-pa55@db.internal/eaip';

    const error = configErrorFor({ ...validEnv, API_DATABASE_URL: value });

    expect(error.problems.map((problem) => problem.variable)).toEqual(['API_DATABASE_URL']);
    const rendered = JSON.stringify({ message: error.message, problems: error.problems });
    expect(rendered).not.toContain('s3cr3t-pa55');
    expect(rendered).not.toContain('db.internal');
    expect(rendered).not.toContain('mysql');
  });

  it('reports every invalid variable at once, by name', () => {
    const error = configErrorFor({
      ...validEnv,
      API_PORT: '70000',
      API_LOG_LEVEL: 'chatty',
      API_AI_SERVICE_URL: 'ftp://ai',
      API_JSON_BODY_LIMIT_BYTES: '-1',
    });

    expect(error.problems.map((problem) => problem.variable).toSorted()).toEqual([
      'API_AI_SERVICE_URL',
      'API_JSON_BODY_LIMIT_BYTES',
      'API_LOG_LEVEL',
      'API_PORT',
    ]);
  });

  it('rejects a non-integer number instead of truncating it', () => {
    const error = configErrorFor({ ...validEnv, API_HEALTH_CHECK_TIMEOUT_MS: '1.5' });

    expect(error.problems.map((problem) => problem.variable)).toEqual([
      'API_HEALTH_CHECK_TIMEOUT_MS',
    ]);
  });

  it('reads overrides', () => {
    const config = loadConfig({
      ...validEnv,
      API_PORT: '8080',
      API_LOG_LEVEL: 'debug',
      API_DB_POOL_MAX_SIZE: '4',
      API_HEALTH_CHECK_TIMEOUT_MS: '500',
      API_JSON_BODY_LIMIT_BYTES: '2048',
    });

    expect(config).toMatchObject({
      port: 8080,
      logLevel: 'debug',
      dbPoolMaxSize: 4,
      healthCheckTimeoutMs: 500,
      jsonBodyLimitBytes: 2048,
    });
  });
});
