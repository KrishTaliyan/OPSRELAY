export const HEALTH = Object.freeze({
  OUTAGE: 'OUTAGE',
  DEGRADED: 'DEGRADED',
  OPERATIONAL: 'OPERATIONAL',
});

/**
 * Derives service health from the severities of its *active* incidents.
 * This reflects manually recorded incidents only; OpsRelay receives no telemetry.
 */
export function deriveServiceHealth(activeSeverities) {
  if (activeSeverities.includes('CRITICAL')) return HEALTH.OUTAGE;
  if (activeSeverities.includes('HIGH') || activeSeverities.includes('MEDIUM')) return HEALTH.DEGRADED;
  return HEALTH.OPERATIONAL;
}
