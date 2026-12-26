import { HANDOFF_STATUS } from '../config/constants.js';
import { Handoff } from '../models/Handoff.js';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOURS_PER_BLOCK = 3;

/** The middle value. One incident left open over a weekend would distort an average. */
export function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const ratio = (part, whole) => (whole ? part / whole : null);
const isMet = (incident) => incident.resolvedAt <= incident.slaDeadlineAt;

function summarise(incidents, handoffs, from, to) {
  const within = (date) => date !== null && date >= from && date < to;
  const resolved = incidents.filter((incident) => within(incident.resolvedAt));
  const published = handoffs.filter((handoff) => within(handoff.publishedAt));
  const checks = published.map((handoff) => handoff.continuity).filter(Boolean);
  const sum = (key) => checks.reduce((total, check) => total + check[key], 0);

  return {
    reported: incidents.filter((incident) => within(incident.createdAt)).length,
    resolved: resolved.length,
    medianAcknowledgeMs: median(
      incidents
        .filter((incident) => within(incident.acknowledgedAt))
        .map((incident) => incident.acknowledgedAt - incident.createdAt),
    ),
    medianResolveMs: median(resolved.map((incident) => incident.resolvedAt - incident.createdAt)),
    slaMetRatio: ratio(resolved.filter(isMet).length, resolved.length),
    handoffs: published.length,
    medianAcceptMs: median(
      published
        .filter((handoff) => handoff.acknowledgedAt)
        .map((handoff) => handoff.acknowledgedAt - handoff.publishedAt),
    ),
    continuityRatio: ratio(sum('passed'), sum('total')),
  };
}

async function summariseServices(incidents, from) {
  const rows = new Map();
  for (const incident of incidents) {
    const isReported = incident.createdAt >= from;
    const isResolved = incident.resolvedAt !== null && incident.resolvedAt >= from;
    if (!isReported && !isResolved) continue;
    const key = String(incident.serviceId);
    if (!rows.has(key)) rows.set(key, { reported: 0, resolved: [] });
    if (isReported) rows.get(key).reported += 1;
    if (isResolved) rows.get(key).resolved.push(incident);
  }
  const services = await Service.find({ _id: { $in: [...rows.keys()] } }).select('name').lean();
  return services
    .map(({ _id, name }) => {
      const { reported, resolved } = rows.get(String(_id));
      return {
        id: String(_id),
        name,
        reported,
        resolved: resolved.length,
        medianResolveMs: median(resolved.map((incident) => incident.resolvedAt - incident.createdAt)),
        slaMetRatio: ratio(resolved.filter(isMet).length, resolved.length),
      };
    })
    .sort((a, b) => b.reported - a.reported || a.name.localeCompare(b.name));
}

/** Reported incidents by weekday (Monday first) and three-hour block, on the viewer's clock. */
async function countByHour(from, timezone) {
  const rows = await Incident.aggregate([
    { $match: { createdAt: { $gte: from } } },
    {
      $group: {
        _id: {
          day: { $isoDayOfWeek: { date: '$createdAt', timezone } },
          block: { $floor: { $divide: [{ $hour: { date: '$createdAt', timezone } }, HOURS_PER_BLOCK] } },
        },
        count: { $sum: 1 },
      },
    },
  ]);
  const grid = Array.from({ length: 7 }, () => Array(24 / HOURS_PER_BLOCK).fill(0));
  for (const { _id, count } of rows) grid[_id.day - 1][_id.block] = count;
  return grid;
}

/** Incidents that were handed over more than once: the ones shifts keep passing along. */
async function findPassedAround(from) {
  const rows = await Handoff.aggregate([
    { $match: { status: { $ne: HANDOFF_STATUS.DRAFT }, publishedAt: { $gte: from } } },
    { $unwind: '$incidentSnapshots' },
    { $group: { _id: '$incidentSnapshots.incidentId', handoffs: { $sum: 1 } } },
    { $match: { handoffs: { $gte: 2 } } },
    { $sort: { handoffs: -1, _id: 1 } },
    { $limit: 5 },
  ]);
  const incidents = await Incident.find({ _id: { $in: rows.map((row) => row._id) } })
    .select('incidentNumber title severity status')
    .lean();
  const byId = new Map(incidents.map((incident) => [String(incident._id), incident]));
  return rows
    .filter((row) => byId.has(String(row._id)))
    .map((row) => {
      const { incidentNumber, title, severity, status } = byId.get(String(row._id));
      return { id: String(row._id), incidentNumber, title, severity, status, handoffs: row.handoffs };
    });
}

/** How the last `days` went, next to the same number of days before that. */
export async function getInsights({ days, timezone }) {
  const now = new Date();
  // Just past the present, so something recorded this very millisecond still counts.
  const end = new Date(now.getTime() + 1);
  const from = new Date(now.getTime() - days * DAY_MS);
  const previousFrom = new Date(from.getTime() - days * DAY_MS);

  const [incidents, handoffs, reportedByHour, passedAround] = await Promise.all([
    Incident.find({ $or: [{ createdAt: { $gte: previousFrom } }, { resolvedAt: { $gte: previousFrom } }] })
      .select('serviceId createdAt acknowledgedAt resolvedAt slaDeadlineAt')
      .lean(),
    Handoff.find({ status: { $ne: HANDOFF_STATUS.DRAFT }, publishedAt: { $gte: previousFrom } })
      .select('publishedAt acknowledgedAt continuity.passed continuity.total')
      .lean(),
    countByHour(from, timezone),
    findPassedAround(from),
  ]);

  return {
    days,
    generatedAt: now,
    current: summarise(incidents, handoffs, from, end),
    previous: summarise(incidents, handoffs, previousFrom, from),
    services: await summariseServices(incidents, from),
    reportedByHour,
    passedAround,
  };
}
