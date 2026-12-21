/**
 * Resolves true when a dependency answers. `signal` aborts when the check's time is up; the
 * check should stop its work then. A rejection counts as down.
 */
export type HealthCheck = (signal: AbortSignal) => Promise<boolean>;
