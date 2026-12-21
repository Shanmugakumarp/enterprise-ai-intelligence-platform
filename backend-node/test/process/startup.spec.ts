import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const root = new URL('../../', import.meta.url);

interface Exit {
  code: number;
  stdout: string;
  stderr: string;
}

/** Runs the built entry point with exactly `env` (plus PATH), and waits for it to exit. */
async function start(env: Record<string, string>): Promise<Exit> {
  try {
    await run(process.execPath, ['dist/main.js'], {
      cwd: root,
      env: { PATH: process.env['PATH'] ?? '', ...env },
      timeout: 10_000,
    });
  } catch (error) {
    const failed = error as Exit & { code: number | string };
    if (typeof failed.code === 'number') return failed;
    throw error;
  }
  throw new Error('expected the process to exit with a failure');
}

describe('startup with invalid configuration', () => {
  beforeAll(async () => {
    await run(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'], {
      cwd: root,
    });
  }, 60_000);

  it('exits 1 and names a missing variable', async () => {
    const result = await start({ API_AI_SERVICE_URL: 'http://127.0.0.1:1' });

    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    const entry = JSON.parse(result.stderr) as Record<string, unknown>;
    expect(entry).toMatchObject({
      level: 'fatal',
      message: 'invalid configuration',
      problems: [{ variable: 'API_DATABASE_URL', message: 'is required' }],
    });
  });

  it('exits 1 and names an invalid variable without printing its secret value', async () => {
    const result = await start({
      API_DATABASE_URL: 'mysql://eaip_api:s3cr3t-pa55@db.internal/eaip',
      API_AI_SERVICE_URL: 'http://127.0.0.1:1',
    });

    expect(result.code).toBe(1);
    expect(result.stderr).toContain('API_DATABASE_URL');
    expect(result.stderr + result.stdout).not.toContain('s3cr3t-pa55');
    expect(result.stderr + result.stdout).not.toContain('db.internal');
  });
});
