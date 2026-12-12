const router = require('express').Router();
const protect = require('../middleware/auth');
const { summary } = require('../controllers/metricsController');

router.get('/', protect, summary);

module.exports = router;
