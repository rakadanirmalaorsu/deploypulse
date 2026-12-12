const router = require('express').Router();
const { body, query } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const { idParam, mongoIdQuery, pageQuery } = require('./rules');
const { ENVIRONMENTS, DEPLOY_STATUSES } = require('../models/constants');
const ctrl = require('../controllers/deploymentController');

const rules = (optional = false) => {
  const req = (c) => (optional ? c.optional() : c);
  return [
    ...(optional ? [] : [body('service').isMongoId().withMessage('A valid service is required')]),
    req(body('version').trim().notEmpty().withMessage('Version is required')).isLength({ max: 40 }),
    req(body('environment')).isIn(ENVIRONMENTS).withMessage(`Environment must be one of: ${ENVIRONMENTS.join(', ')}`),
    body('status').optional().isIn(DEPLOY_STATUSES).withMessage(`Status must be one of: ${DEPLOY_STATUSES.join(', ')}`),
    body('commitSha').optional({ values: 'falsy' }).trim().matches(/^[0-9a-fA-F]{7,40}$/).withMessage('Commit SHA must be 7-40 hex characters'),
    body('deployedBy').optional().trim().isLength({ max: 60 }),
    body('notes').optional().trim().isLength({ max: 500 }),
    body('startedAt').optional({ values: 'falsy' }).isISO8601().withMessage('startedAt must be a valid date'),
    body('finishedAt').optional({ values: 'falsy' }).isISO8601().withMessage('finishedAt must be a valid date')
      .custom((value, { req: r }) => !r.body.startedAt || new Date(value) >= new Date(r.body.startedAt))
      .withMessage('finishedAt cannot be before startedAt'),
  ];
};

router.use(protect);
router.get(
  '/',
  [
    mongoIdQuery('service'),
    query('environment').optional().isIn(ENVIRONMENTS).withMessage('Invalid environment filter'),
    query('status').optional().isIn(DEPLOY_STATUSES).withMessage('Invalid status filter'),
    ...pageQuery,
  ],
  validate,
  ctrl.list
);
router.post('/', rules(), validate, ctrl.create);
router.put('/:id', idParam, rules(true), validate, ctrl.update);
router.delete('/:id', idParam, validate, ctrl.remove);

module.exports = router;
