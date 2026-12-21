/**
 * Readiness of the Python AI service, from its unauthenticated `/health/ready` probe
 * (docs/api/authentication.md, "Other callers"). The signed internal client arrives with
 * EAIP-014, together with this folder's Nest module.
 */
import { CORRELATION_HEADER, currentCorrelationId } from '../shared/correlation.js';
import type { HealthCheck } from '../shared/health-check.js';

export function aiServiceHealthCheck(baseUrl: URL): HealthCheck {
  const probe = new URL('/health/ready', baseUrl);
  return async (signal) => {
    const correlationId = currentCorrelationId();
    const response = await fetch(probe, {
      signal,
      redirect: 'error',
      headers: correlationId === undefined ? {} : { [CORRELATION_HEADER]: correlationId },
    });
    // The body is the probe's own status object; only the status code matters here.
    await response.body?.cancel();
    return response.ok;
  };
}
