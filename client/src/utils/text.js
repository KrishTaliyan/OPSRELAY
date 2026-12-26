import { ACTION_STATUS, INCIDENT_STATUS, SEVERITY } from '../lib/options.js';

const LABELS = { ...SEVERITY, ...INCIDENT_STATUS, ...ACTION_STATUS };
const PATTERN = new RegExp(`\\b(${Object.keys(LABELS).join('|')})\\b`, 'g');

/** Audit messages store exact values such as IN_PROGRESS. Shows them the way the interface does. */
export const humanizeMessage = (message) => message.replace(PATTERN, (value) => LABELS[value]);
