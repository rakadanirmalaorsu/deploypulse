const Deployment = require('../models/Deployment');
const Service = require('../models/Service');
const asyncHandler = require('../utils/asyncHandler');
const { findOwned, pick, paging } = require('../utils/ownership');

const FIELDS = ['version', 'environment', 'status', 'commitSha', 'deployedBy', 'notes', 'startedAt', 'finishedAt'];

// GET /api/deployments?service=&environment=&status=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { service, environment, status } = req.query;
  const filter = { user: req.user._id };
  if (service) filter.service = service;
  if (environment) filter.environment = environment;
  if (status) filter.status = status;

  const { page, limit, skip } = paging(req.query);
  const [items, total] = await Promise.all([
    Deployment.find(filter).sort('-startedAt').skip(skip).limit(limit).populate('service', 'name'),
    Deployment.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});

exports.create = asyncHandler(async (req, res) => {
  // The service must exist AND belong to this user
  await findOwned(Service, req.body.service, req.user._id, 'Service');
  const deployment = await Deployment.create({ ...pick(req.body, FIELDS), service: req.body.service, user: req.user._id });
  await deployment.populate('service', 'name');
  res.status(201).json({ success: true, data: deployment });
});

// PUT is mostly used to move a deploy from in_progress -> success / failed / rolled_back
exports.update = asyncHandler(async (req, res) => {
  const deployment = await findOwned(Deployment, req.params.id, req.user._id, 'Deployment');
  Object.assign(deployment, pick(req.body, FIELDS));
  await deployment.save();
  await deployment.populate('service', 'name');
  res.json({ success: true, data: deployment });
});

exports.remove = asyncHandler(async (req, res) => {
  const deployment = await findOwned(Deployment, req.params.id, req.user._id, 'Deployment');
  await deployment.deleteOne();
  res.json({ success: true, message: 'Deployment deleted' });
});
