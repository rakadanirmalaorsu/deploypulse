const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/** Runs after express-validator rules; returns 400 with field errors if any rule failed. */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const details = errors.array().map((e) => ({ field: e.path, message: e.msg }));
  return next(new AppError('Validation failed', 400, details));
}

module.exports = validate;
