const asyncHandler = require('../utils/asyncHandler');
const { getMetrics } = require('../services/metricsService');

// GET /api/metrics?days=30
exports.summary = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);
  res.json({ success: true, data: await getMetrics(req.user._id, days) });
});
