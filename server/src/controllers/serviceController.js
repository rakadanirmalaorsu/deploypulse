const Service = require('../models/Service');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { findOwned, pick } = require('../utils/ownership');

const FIELDS = ['name', 'description', 'team', 'repoUrl'];

// GET /api/services  -> each service with its latest production deploy and open incident count
exports.list = asyncHandler(async (req, res) => {
  const services = await Service.find({ user: req.user._id }).sort('name').lean();
  const ids = services.map((s) => s._id);

  const [lastDeploys, openIncidents] = await Promise.all([
    Deployment.aggregate([
      { $match: { service: { $in: ids }, environment: 'production' } },
      { $sort: { startedAt: -1 } },
      { $group: { _id: '$service', version: { $first: '$version' }, status: { $first: '$status' }, startedAt: { $first: '$startedAt' } } },
    ]),
    Incident.aggregate([
      { $match: { service: { $in: ids }, status: { $ne: 'resolved' } } },
      { $group: { _id: '$service', count: { $sum: 1 } } },
    ]),
  ]);

  const deployMap = new Map(lastDeploys.map((d) => [String(d._id), d]));
  const incidentMap = new Map(openIncidents.map((i) => [String(i._id), i.count]));

  const data = services.map((s) => {
    const open = incidentMap.get(String(s._id)) || 0;
    const last = deployMap.get(String(s._id)) || null;
    // Simple health rule: open incident = degraded; failed last prod deploy = at risk
    let health = 'healthy';
    if (last && ['failed', 'rolled_back'].includes(last.status)) health = 'at_risk';
    if (open > 0) health = 'degraded';
    return { ...s, lastProductionDeploy: last, openIncidents: open, health };
  });

  res.json({ success: true, data });
});

exports.create = asyncHandler(async (req, res) => {
  const service = await Service.create({ ...pick(req.body, FIELDS), user: req.user._id });
  res.status(201).json({ success: true, data: service });
});

exports.update = asyncHandler(async (req, res) => {
  const service = await findOwned(Service, req.params.id, req.user._id, 'Service');
  Object.assign(service, pick(req.body, FIELDS));
  await service.save();
  res.json({ success: true, data: service });
});

// A service with history cannot be deleted by accident.
exports.remove = asyncHandler(async (req, res) => {
  const service = await findOwned(Service, req.params.id, req.user._id, 'Service');
  const [deploys, incidents] = await Promise.all([
    Deployment.countDocuments({ service: service._id }),
    Incident.countDocuments({ service: service._id }),
  ]);
  if ((deploys || incidents) && req.query.force !== 'true') {
    throw new AppError(
      `Service has ${deploys} deployment(s) and ${incidents} incident(s). Delete with ?force=true to remove them too.`,
      409
    );
  }
  await Promise.all([
    Deployment.deleteMany({ service: service._id }),
    Incident.deleteMany({ service: service._id }),
    service.deleteOne(),
  ]);
  res.json({ success: true, message: 'Service deleted' });
});
