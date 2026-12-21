/** Entry point: validate configuration, then serve. Run with `npm start` after `npm run build`. */
import { AppModule } from './app/app.module.js';
import { createApp } from './app/create-app.js';
import { ConfigError, loadConfig, type AppConfig } from './shared/config.js';
import { AppLogger } from './shared/logger.js';

function readConfig(): AppConfig | undefined {
  try {
    return loadConfig(process.env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    // Problems name the variable and the rule only, never the value.
    new AppLogger('error').fatal('invalid configuration', { problems: error.problems });
    return undefined;
  }
}

const config = readConfig();
if (config === undefined) {
  // exitCode rather than exit(): stderr may be an asynchronous pipe that has not drained yet.
  process.exitCode = 1;
} else {
  const app = await createApp(config, AppModule.forRoot(config));
  app.enableShutdownHooks();
  await app.listen(config.port);
}
