const router = require('express').Router();
const { body, query } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const { idParam, mongoIdQuery, pageQuery } = require('./rules');
const { SEVERITIES, INCIDENT_STATUSES } = require('../models/constants');
const ctrl = require('../controllers/incidentController');

const rules = (optional = false) => {
  const req = (c) => (optional ? c.optional() : c);
  return [
    ...(optional ? [] : [body('service').isMongoId().withMessage('A valid service is required')]),
    req(body('title').trim().notEmpty().withMessage('Title is required')).isLength({ max: 120 }),
    req(body('severity')).isIn(SEVERITIES).withMessage(`Severity must be one of: ${SEVERITIES.join(', ')}`),
    body('status').optional().isIn(INCIDENT_STATUSES).withMessage(`Status must be one of: ${INCIDENT_STATUSES.join(', ')}`),
    body('description').optional().trim().isLength({ max: 1000 }),
    body('deployment').optional({ values: 'null' }).isMongoId().withMessage('Invalid linked deployment id'),
    body('detectedAt').optional({ values: 'falsy' }).isISO8601().withMessage('detectedAt must be a valid date'),
  ];
};

router.use(protect);
router.get(
  '/',
  [
    mongoIdQuery('service'),
    query('severity').optional().isIn(SEVERITIES).withMessage('Invalid severity filter'),
    query('status').optional().isIn(INCIDENT_STATUSES).withMessage('Invalid status filter'),
    ...pageQuery,
  ],
  validate,
  ctrl.list
);
router.get('/:id', idParam, validate, ctrl.getOne);
router.post('/', rules(), validate, ctrl.create);
router.put('/:id', idParam, rules(true), validate, ctrl.update);
router.post(
  '/:id/updates',
  idParam,
  body('message').trim().notEmpty().withMessage('Update message is required').isLength({ max: 500 }),
  body('status').optional().isIn(INCIDENT_STATUSES).withMessage('Invalid status'),
  validate,
  ctrl.addUpdate
);
router.delete('/:id', idParam, validate, ctrl.remove);

module.exports = router;
