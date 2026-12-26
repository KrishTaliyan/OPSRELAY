import { describe, expect, it } from 'vitest';
import { createSlaSnapshot, evaluateSla } from '../src/utils/sla.js';

const MINUTE = 60_000;
const createdAt = new Date('2026-01-01T00:00:00Z');
const after = (minutes, extraMs = 0) => new Date(createdAt.getTime() + minutes * MINUTE + extraMs);

// A 100 minute target makes the 20% boundary fall exactly at minute 80.
const incident = { slaTargetMinutes: 100, slaDeadlineAt: after(100), resolvedAt: null };

describe('createSlaSnapshot', () => {
  it.each([
    ['CRITICAL', 30],
    ['HIGH', 120],
    ['MEDIUM', 480],
    ['LOW', 1440],
  ])('gives %s incidents a %i minute target', (severity, minutes) => {
    expect(createSlaSnapshot(severity, createdAt)).toEqual({
      slaTargetMinutes: minutes,
      slaDeadlineAt: after(minutes),
    });
  });
});

describe('evaluateSla for active incidents', () => {
  it.each([
    ['just created', after(0), 'ON_TRACK'],
    ['1 ms more than 20% left', after(80, -1), 'ON_TRACK'],
    ['exactly 20% left', after(80), 'AT_RISK'],
    ['1 ms left', after(100, -1), 'AT_RISK'],
    ['exactly at the deadline', after(100), 'BREACHED'],
    ['long after the deadline', after(500), 'BREACHED'],
  ])('%s is %s', (_label, now, state) => {
    expect(evaluateSla(incident, now)).toMatchObject({ state, isResolved: false });
  });

  it('reports the time left, and negative time once overdue', () => {
    expect(evaluateSla(incident, after(40)).remainingMs).toBe(60 * MINUTE);
    expect(evaluateSla(incident, after(130)).remainingMs).toBe(-30 * MINUTE);
  });
});

describe('evaluateSla for resolved incidents', () => {
  it.each([
    ['before the deadline', after(50), 'MET'],
    ['exactly at the deadline', after(100), 'MET'],
    ['1 ms after the deadline', after(100, 1), 'BREACHED'],
  ])('resolved %s is %s', (_label, resolvedAt, state) => {
    expect(evaluateSla({ ...incident, resolvedAt }, after(9999))).toMatchObject({ state, isResolved: true });
  });

  it('does not change as time passes', () => {
    const resolved = { ...incident, resolvedAt: after(50) };
    expect(evaluateSla(resolved, after(60)).remainingMs).toBe(evaluateSla(resolved, after(9999)).remainingMs);
  });
});
