/** Display names for API values, and the options offered by selects. */
export const SEVERITY = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

export const INCIDENT_STATUS = {
  OPEN: 'Open',
  ACKNOWLEDGED: 'Acknowledged',
  INVESTIGATING: 'Investigating',
  MONITORING: 'Monitoring',
  RESOLVED: 'Resolved',
};

export const ENVIRONMENT = { PRODUCTION: 'Production', STAGING: 'Staging', DEVELOPMENT: 'Development' };

export const HANDOFF_STATUS = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  ACKNOWLEDGED: 'Acknowledged',
  COMPLETED: 'Completed',
};

export const ACTION_STATUS = { PENDING: 'Pending', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' };
export const SLA_STATE = { ON_TRACK: 'On track', AT_RISK: 'At risk', BREACHED: 'Breached', MET: 'Met' };
export const HEALTH = { OPERATIONAL: 'Operational', DEGRADED: 'Degraded', OUTAGE: 'Outage' };
export const ROLE = { ADMIN: 'Administrator', ENGINEER: 'Engineer', VIEWER: 'Viewer' };

export const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const toPersonOptions = (people = []) => people.map(({ id, name }) => ({ value: id, label: name }));
