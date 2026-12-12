const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');

const DAY = 24 * 60 * 60 * 1000;

/**
 * Calculates DevOps metrics for one user over the last `days` days.
 * Kept separate from the controller so the logic is easy to test and reuse.
 *
 * - deploySuccessRate: successful finished deploys / all finished deploys
 * - changeFailureRate: production deploys that failed, were rolled back, or caused an incident
 * - mttrMinutes: mean time to resolve incidents (detectedAt -> resolvedAt)
 */
async function getMetrics(userId, days = 30) {
  const since = new Date(Date.now() - days * DAY);
  const chartSince = new Date(Date.now() - 13 * DAY);
  chartSince.setUTCHours(0, 0, 0, 0);

  const [deployStats, prodDeploys, incidentLinkedDeploys, mttr, openBySeverity, perDay] = await Promise.all([
    Deployment.aggregate([
      { $match: { user: userId, startedAt: { $gte: since } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Deployment.find({ user: userId, environment: 'production', startedAt: { $gte: since } }).select('_id status').lean(),
    Incident.distinct('deployment', { user: userId, deployment: { $ne: null }, detectedAt: { $gte: since } }),
    Incident.aggregate([
      { $match: { user: userId, status: 'resolved', resolvedAt: { $gte: since } } },
      { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$detectedAt'] } }, count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { user: userId, status: { $ne: 'resolved' } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Deployment.aggregate([
      { $match: { user: userId, startedAt: { $gte: chartSince } } },
      {
        $group: {
          _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt' } }, status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const byStatus = Object.fromEntries(deployStats.map((d) => [d._id, d.count]));
  const totalDeploys = deployStats.reduce((a, d) => a + d.count, 0);
  const finished = (byStatus.success || 0) + (byStatus.failed || 0) + (byStatus.rolled_back || 0);

  const linked = new Set(incidentLinkedDeploys.map(String));
  const failedProd = prodDeploys.filter((d) => ['failed', 'rolled_back'].includes(d.status) || linked.has(String(d._id))).length;

  // Build a full 14-day series so days with zero deploys still show on the chart
  const series = [];
  for (let i = 0; i < 14; i += 1) {
    const day = new Date(chartSince.getTime() + i * DAY).toISOString().slice(0, 10);
    const rows = perDay.filter((p) => p._id.day === day);
    const success = rows.filter((r) => r._id.status === 'success').reduce((a, r) => a + r.count, 0);
    const total = rows.reduce((a, r) => a + r.count, 0);
    series.push({ day, success, other: total - success, total });
  }

  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);

  return {
    windowDays: days,
    totalDeploys,
    deploysByStatus: byStatus,
    deploySuccessRate: pct(byStatus.success || 0, finished),
    changeFailureRate: pct(failedProd, prodDeploys.length),
    productionDeploys: prodDeploys.length,
    mttrMinutes: mttr[0] ? Math.round(mttr[0].avgMs / 60000) : null,
    resolvedIncidents: mttr[0]?.count || 0,
    openIncidents: Object.fromEntries(['SEV1', 'SEV2', 'SEV3', 'SEV4'].map((s) => [s, openBySeverity.find((o) => o._id === s)?.count || 0])),
    deploysPerDay: series,
  };
}

module.exports = { getMetrics };
