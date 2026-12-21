/** PostgreSQL connection pool (node-postgres) for the `eaip_api` login user. */
import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Pool, type QueryConfig } from 'pg';

import type { HealthCheck } from './health-check.js';
import { APP_CONFIG, type AppConfig } from './config.js';

@Injectable()
export class Database implements OnApplicationShutdown {
  private readonly logger = new Logger('Database');

  /** Opens no connection until the first query, so the API starts while PostgreSQL is down. */
  readonly pool: Pool;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.pool = new Pool({
      connectionString: config.databaseUrl.reveal(),
      max: config.dbPoolMaxSize,
    });
    // An idle client losing its connection emits 'error' on the pool; unhandled, it would
    // crash the process. The pool drops that client and connects a new one when needed.
    this.pool.on('error', (error) => {
      // The event fires in the async context of whichever request opened the connection, so
      // the ambient correlation ID would point at an unrelated request.
      this.logger.warn('idle database connection lost', {
        reason: error.name,
        correlation_id: null,
      });
    });
  }

  /**
   * `SELECT 1`. The caller stops waiting when `signal` aborts; a connection that arrives after
   * that goes straight back to the pool, and the query itself is bounded by the same timeout.
   */
  readonly healthCheck: HealthCheck = async (signal) => {
    // pg reads a per-query `query_timeout` (lib/client.js); @types/pg declares it only on the
    // client config, where it would apply to every query.
    const query: QueryConfig & { query_timeout: number } = {
      text: 'SELECT 1',
      query_timeout: this.config.healthCheckTimeoutMs,
    };
    const client = await this.pool.connect();
    if (signal.aborted) {
      client.release();
      return false;
    }
    try {
      await client.query(query);
    } catch (error) {
      // Releasing with an error destroys the connection instead of returning it to the pool.
      client.release(error instanceof Error ? error : true);
      throw error;
    }
    client.release();
    return true;
  };

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
