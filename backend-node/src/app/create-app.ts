import { StandardSchemaValidationPipe, type DynamicModule, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import type { AppConfig } from '../shared/config.js';
import { correlationIdMiddleware } from '../shared/correlation.js';
import { AppLogger } from '../shared/logger.js';
import { ProblemFilter, ValidationFailedException } from '../shared/problem.js';
import { requestLogMiddleware } from '../shared/request-log.js';

/**
 * Builds the HTTP application around `rootModule` (production: `AppModule.forRoot`) without
 * listening. Order matters: Express runs middleware in registration order, and Nest adds its
 * routes at `init()`, after everything registered here.
 */
export async function createApp(
  config: AppConfig,
  rootModule: Type | DynamicModule,
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(rootModule, {
    bodyParser: false,
    logger: new AppLogger(config.logLevel),
  });
  app.use(correlationIdMiddleware);
  app.use(requestLogMiddleware);
  app.useBodyParser('json', { limit: config.jsonBodyLimitBytes });
  app.useGlobalFilters(new ProblemFilter());
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) => new ValidationFailedException(issues),
    }),
  );
  return app;
}
