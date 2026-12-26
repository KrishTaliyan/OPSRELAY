import mongoose from 'mongoose';
import { ACTION_STATUS, HANDOFF_STATUS, INCIDENT_STATUSES, SEVERITIES } from '../config/constants.js';
import { Handoff } from '../models/Handoff.js';
import { Incident } from '../models/Incident.js';
import { IncidentActivity } from '../models/IncidentActivity.js';
import { User } from '../models/User.js';
import { presentIncident, presentPerson, refId } from '../utils/present.js';
import { slaStateFilter } from '../utils/sla.js';
import { SUMMARY_FIELDS, presentHandoffSummary } from './handoff.service.js';
import { listServices } from './service.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE = { status: { $ne: 'RESOLVED' } };
/** Handoffs whose action items are still live work. */
const IN_FLIGHT = { $in: [HANDOFF_STATUS.PUBLISHED, HANDOFF_STATUS.ACKNOWLEDGED] };
const NOT_DONE = { $ne: ACTION_STATUS.COMPLETED };

const PEOPLE = [
  { path: 'outgoingEngineerId', select: 'name' },
  { path: 'incomingEngineerId', select: 'name' },
];

/** Calendar days ending today in `timezone`, as YYYY-MM-DD. */
export function lastDays(days, timezone, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const todayUtc = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: days }, (_, index) =>
    new Date(todayUtc - (days - 1 - index) * DAY_MS).toISOString().slice(0, 10),
  );
}

async function countPerDay(field, since, timezone) {
  const rows = await Incident.aggregate([
    { $match: { [field]: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { date: `$${field}`, format: '%Y-%m-%d', timezone } },
        count: { $sum: 1 },
      },
    },
  ]);
  return new Map(rows.map((row) => [row._id, row.count]));
}

async function getTrend(days, timezone, now) {
  // One spare day covers the offset between UTC and the viewer's time zone.
  const since = new Date(now.getTime() - (days + 1) * DAY_MS);
  const [created, resolved] = await Promise.all([
    countPerDay('createdAt', since, timezone),
    countPerDay('resolvedAt', since, timezone),
  ]);
  return lastDays(days, timezone, now).map((date) => ({
    date,
    created: created.get(date) ?? 0,
    resolved: resolved.get(date) ?? 0,
  }));
}

async function countBy(field, values, match) {
  const rows = await Incident.aggregate([
    { $match: match },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  return values.map((key) => ({ key, count: counts.get(key) ?? 0 }));
}

async function getActiveIncidents(now) {
  const documents = await Incident.aggregate([
    { $match: ACTIVE },
    { $addFields: { severityRank: { $indexOfArray: [SEVERITIES, '$severity'] } } },
    // Most severe first, then whichever deadline comes soonest.
    { $sort: { severityRank: 1, slaDeadlineAt: 1 } },
    { $limit: 8 },
  ]);
  await Incident.populate(documents, [
    { path: 'serviceId', select: 'name slug isActive' },
    { path: 'reporterId', select: 'name' },
    { path: 'assigneeId', select: 'name' },
  ]);
  return documents.map((incident) => presentIncident(incident, now));
}

const findHandoffs = (filter, sort) =>
  Handoff.find(filter).select(SUMMARY_FIELDS).sort(sort).limit(5).populate(PEOPLE).lean();

async function getMyActionItems(userId) {
  const rows = await Handoff.aggregate([
    { $match: { status: IN_FLIGHT, 'actionItems.ownerId': userId } },
    { $unwind: '$actionItems' },
    { $match: { 'actionItems.ownerId': userId, 'actionItems.status': NOT_DONE } },
    // Items without a due date sort last instead of first.
    { $addFields: { hasNoDueDate: { $eq: [{ $ifNull: ['$actionItems.dueAt', null] }, null] } } },
    { $sort: { hasNoDueDate: 1, 'actionItems.dueAt': 1, 'actionItems.createdAt': 1 } },
    { $limit: 6 },
    { $project: { title: 1, status: 1, actionItem: '$actionItems' } },
  ]);
  return rows.map((row) => ({
    id: String(row.actionItem._id),
    description: row.actionItem.description,
    status: row.actionItem.status,
    dueAt: row.actionItem.dueAt,
    handoff: { id: String(row._id), title: row.title, status: row.status },
  }));
}

/** Who currently owns outstanding work: active incidents plus open handoff actions. */
async function getWorkload() {
  const [incidents, actions] = await Promise.all([
    Incident.aggregate([
      { $match: { ...ACTIVE, assigneeId: { $ne: null } } },
      { $group: { _id: '$assigneeId', count: { $sum: 1 } } },
    ]),
    Handoff.aggregate([
      { $match: { status: IN_FLIGHT } },
      { $unwind: '$actionItems' },
      { $match: { 'actionItems.status': NOT_DONE } },
      { $group: { _id: '$actionItems.ownerId', count: { $sum: 1 } } },
    ]),
  ]);

  const workload = new Map();
  const entry = (id) => {
    const key = String(id);
    if (!workload.has(key)) workload.set(key, { activeIncidents: 0, openActionItems: 0 });
    return workload.get(key);
  };
  incidents.forEach(({ _id, count }) => (entry(_id).activeIncidents = count));
  actions.forEach(({ _id, count }) => (entry(_id).openActionItems = count));

  const users = await User.find({ _id: { $in: [...workload.keys()] } }).select('name').lean();
  const total = (row) => row.activeIncidents + row.openActionItems;
  return {
    openActionItemCount: actions.reduce((sum, row) => sum + row.count, 0),
    engineers: users
      .map((user) => ({ id: String(user._id), name: user.name, ...workload.get(String(user._id)) }))
      .sort((a, b) => total(b) - total(a))
      .slice(0, 6),
  };
}

export async function getOverview({ days, timezone }, user) {
  const now = new Date();
  const userId = new mongoose.Types.ObjectId(user.id);
  const incomingFilter = { status: HANDOFF_STATUS.PUBLISHED, incomingEngineerId: userId };

  const [
    bySeverity,
    byStatus,
    slaBreaches,
    unassigned,
    pendingHandoffs,
    incomingUnacknowledged,
    trend,
    activeIncidents,
    services,
    awaiting,
    incoming,
    recentlyPublished,
    myActionItems,
    workload,
  ] = await Promise.all([
    countBy('severity', SEVERITIES, ACTIVE),
    countBy('status', INCIDENT_STATUSES, {}),
    Incident.countDocuments({ $and: [ACTIVE, slaStateFilter('BREACHED', now)] }),
    Incident.countDocuments({ ...ACTIVE, assigneeId: null }),
    Handoff.countDocuments({ status: HANDOFF_STATUS.PUBLISHED }),
    Handoff.countDocuments(incomingFilter),
    getTrend(days, timezone, now),
    getActiveIncidents(now),
    listServices({ isActive: true }),
    findHandoffs({ status: HANDOFF_STATUS.PUBLISHED }, { publishedAt: 1 }),
    findHandoffs(incomingFilter, { publishedAt: 1 }),
    findHandoffs({ status: { $ne: HANDOFF_STATUS.DRAFT } }, { publishedAt: -1 }),
    getMyActionItems(userId),
    getWorkload(),
  ]);

  const count = (rows, key) => rows.find((row) => row.key === key).count;
  const resolvedIncidents = count(byStatus, 'RESOLVED');
  return {
    generatedAt: now,
    kpis: {
      activeIncidents: bySeverity.reduce((sum, row) => sum + row.count, 0),
      unassignedIncidents: unassigned,
      criticalIncidents: count(bySeverity, 'CRITICAL'),
      slaBreaches,
      resolvedIncidents,
      pendingHandoffs,
      incomingUnacknowledged,
      openActionItems: workload.openActionItemCount,
    },
    charts: { bySeverity, byStatus, trend },
    activeIncidents,
    services: services.map(({ id, name, health, activeIncidentCount }) => ({
      id,
      name,
      health,
      activeIncidentCount,
    })),
    handoffs: {
      awaiting: awaiting.map(presentHandoffSummary),
      incoming: incoming.map(presentHandoffSummary),
      recentlyPublished: recentlyPublished.map(presentHandoffSummary),
    },
    myActionItems,
    workload: workload.engineers,
  };
}

/** The newest incident and handoff events, merged into one feed. */
export async function getActivity({ limit }) {
  const [incidentEvents, handoffEvents] = await Promise.all([
    IncidentActivity.find()
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .populate('actorId', 'name')
      .populate('incidentId', 'incidentNumber')
      .lean(),
    Handoff.aggregate([
      { $match: { status: { $ne: HANDOFF_STATUS.DRAFT } } },
      { $sort: { updatedAt: -1 } },
      // Every event also touches updatedAt, so the newest `limit` events are within these handoffs.
      { $limit: limit },
      { $unwind: '$events' },
      { $sort: { 'events.createdAt': -1 } },
      { $limit: limit },
      { $lookup: { from: 'users', localField: 'events.actorId', foreignField: '_id', as: 'actor' } },
      { $project: { title: 1, event: '$events', actor: { $first: '$actor' } } },
    ]),
  ]);

  return [
    ...incidentEvents.map((activity) => ({
      id: refId(activity),
      type: activity.type,
      message: activity.message,
      actor: presentPerson(activity.actorId),
      subject: {
        kind: 'incident',
        id: refId(activity.incidentId),
        label: activity.incidentId?.incidentNumber ?? 'Incident',
      },
      createdAt: activity.createdAt,
    })),
    ...handoffEvents.map((row) => ({
      id: String(row.event._id),
      type: row.event.type,
      message: row.event.description,
      actor: presentPerson(row.actor),
      subject: { kind: 'handoff', id: String(row._id), label: row.title },
      createdAt: row.event.createdAt,
    })),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}
