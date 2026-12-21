/**
 * Readiness of the Python AI service, from its unauthenticated `/health/ready` probe
 * (docs/api/authentication.md, "Other callers"). The signed internal client arrives with
 * EAIP-014.
 */
import type { HealthCheck } from '../app/health.js';

export function aiServiceHealthCheck(baseUrl: URL): HealthCheck {
  const probe = new URL('/health/ready', baseUrl);
  return async (signal) => {
    const response = await fetch(probe, { signal, redirect: 'error' });
    // The body is the probe's own status object; only the status code matters here.
    await response.body?.cancel();
    return response.ok;
  };
}
