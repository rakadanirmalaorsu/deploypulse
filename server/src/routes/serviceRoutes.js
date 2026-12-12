const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const { idParam } = require('./rules');
const ctrl = require('../controllers/serviceController');

const rules = (optional = false) => {
  const req = (c) => (optional ? c.optional() : c);
  return [
    req(body('name').trim().notEmpty().withMessage('Service name is required'))
      .matches(/^[a-zA-Z0-9-_]+$/).withMessage('Service name can only contain letters, numbers, - and _')
      .isLength({ max: 60 }),
    body('description').optional().trim().isLength({ max: 300 }),
    body('team').optional().trim().isLength({ max: 60 }),
    body('repoUrl').optional({ values: 'falsy' }).trim().isURL().withMessage('Repo URL must be a valid URL'),
  ];
};

router.use(protect);
router.get('/', ctrl.list);
router.post('/', rules(), validate, ctrl.create);
router.put('/:id', idParam, rules(true), validate, ctrl.update);
router.delete('/:id', idParam, validate, ctrl.remove);

module.exports = router;
