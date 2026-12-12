const Incident = require('../models/Incident');
const Service = require('../models/Service');
const Deployment = require('../models/Deployment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { findOwned, pick, paging } = require('../utils/ownership');

const FIELDS = ['title', 'description', 'severity', 'status', 'detectedAt'];

// If a deployment is linked, it must belong to the same user AND the same service.
async function checkLinkedDeployment(deploymentId, serviceId, userId) {
  if (!deploymentId) return null;
  const dep = await findOwned(Deployment, deploymentId, userId, 'Linked deployment');
  if (String(dep.service) !== String(serviceId)) {
    throw new AppError('Linked deployment belongs to a different service', 400);
  }
  return dep._id;
}

// GET /api/incidents?service=&severity=&status=&active=true&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { service, severity, status, active } = req.query;
  const filter = { user: req.user._id };
  if (service) filter.service = service;
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (active === 'true') filter.status = { $ne: 'resolved' };

  const { page, limit, skip } = paging(req.query);
  const [items, total] = await Promise.all([
    Incident.find(filter)
      .sort('-detectedAt')
      .skip(skip)
      .limit(limit)
      .populate('service', 'name')
      .populate('deployment', 'version environment'),
    Incident.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});

exports.getOne = asyncHandler(async (req, res) => {
  const incident = await findOwned(Incident, req.params.id, req.user._id, 'Incident');
  await incident.populate([{ path: 'service', select: 'name' }, { path: 'deployment', select: 'version environment status' }]);
  res.json({ success: true, data: incident });
});

exports.create = asyncHandler(async (req, res) => {
  await findOwned(Service, req.body.service, req.user._id, 'Service');
  const deployment = await checkLinkedDeployment(req.body.deployment, req.body.service, req.user._id);
  const incident = await Incident.create({
    ...pick(req.body, FIELDS),
    service: req.body.service,
    deployment,
    user: req.user._id,
    updates: [{ message: 'Incident opened', status: req.body.status || 'open' }],
  });
  res.status(201).json({ success: true, data: incident });
});

exports.update = asyncHandler(async (req, res) => {
  const incident = await findOwned(Incident, req.params.id, req.user._id, 'Incident');
  const previousStatus = incident.status;
  Object.assign(incident, pick(req.body, FIELDS));
  if (req.body.deployment !== undefined) {
    incident.deployment = await checkLinkedDeployment(req.body.deployment, incident.service, req.user._id);
  }
  // Every status change is recorded in the timeline automatically
  if (req.body.status && req.body.status !== previousStatus) {
    incident.updates.push({ message: `Status changed from ${previousStatus} to ${req.body.status}`, status: req.body.status });
  }
  await incident.save();
  res.json({ success: true, data: incident });
});

// POST /api/incidents/:id/updates  { message, status? }  -> add a timeline entry
exports.addUpdate = asyncHandler(async (req, res) => {
  const incident = await findOwned(Incident, req.params.id, req.user._id, 'Incident');
  const { message, status } = req.body;
  incident.updates.push({ message, status: status || incident.status });
  if (status) incident.status = status;
  await incident.save();
  res.status(201).json({ success: true, data: incident });
});

exports.remove = asyncHandler(async (req, res) => {
  const incident = await findOwned(Incident, req.params.id, req.user._id, 'Incident');
  await incident.deleteOne();
  res.json({ success: true, message: 'Incident deleted' });
});
