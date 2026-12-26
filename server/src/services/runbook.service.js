import { Runbook } from '../models/Runbook.js';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { invalidReference, notFound } from '../utils/errors.js';
import { paginate, toSearchRegex } from '../utils/http.js';
import { presentPerson, presentServiceRef, refId } from '../utils/present.js';

const presentSummary = (runbook) => ({
  id: refId(runbook),
  title: runbook.title,
  description: runbook.description,
  service: presentServiceRef(runbook.serviceId),
  isSample: runbook.isSample,
  updatedAt: runbook.updatedAt,
});

export async function listRunbooks({ page, limit, search, serviceId }) {
  const filter = {};
  if (serviceId) filter.serviceId = serviceId;
  if (search) {
    const pattern = toSearchRegex(search);
    filter.$or = [{ title: pattern }, { description: pattern }, { symptoms: pattern }];
  }
  const [runbooks, total] = await Promise.all([
    Runbook.find(filter)
      .select('title description serviceId isSample updatedAt')
      .sort({ title: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('serviceId', 'name slug isActive')
      .lean(),
    Runbook.countDocuments(filter),
  ]);
  return { items: runbooks.map(presentSummary), pagination: paginate({ page, limit, total }) };
}

export async function getRunbook(id) {
  const runbook = await Runbook.findById(id)
    .populate('serviceId', 'name slug isActive')
    .populate('createdById', 'name')
    .lean();
  if (!runbook) throw notFound('Runbook');

  const relatedIncidents = await Incident.find({ serviceId: refId(runbook.serviceId) })
    .select('incidentNumber title severity status createdAt')
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();

  return {
    ...presentSummary(runbook),
    symptoms: runbook.symptoms,
    possibleCauses: runbook.possibleCauses,
    investigationSteps: runbook.investigationSteps,
    mitigationSteps: runbook.mitigationSteps,
    verificationSteps: runbook.verificationSteps,
    createdBy: presentPerson(runbook.createdById),
    createdAt: runbook.createdAt,
    relatedIncidents: relatedIncidents.map(({ _id, ...incident }) => ({ id: String(_id), ...incident })),
  };
}

async function assertServiceExists(serviceId) {
  if (!(await Service.exists({ _id: serviceId }))) {
    throw invalidReference('serviceId', 'The selected service does not exist.');
  }
}

export async function createRunbook(input, actor) {
  await assertServiceExists(input.serviceId);
  const runbook = await Runbook.create({ ...input, createdById: actor.id });
  return getRunbook(runbook._id);
}

export async function updateRunbook(id, changes) {
  if (changes.serviceId) await assertServiceExists(changes.serviceId);
  const runbook = await Runbook.findByIdAndUpdate(id, { $set: changes }, { runValidators: true });
  if (!runbook) throw notFound('Runbook');
  return getRunbook(id);
}
