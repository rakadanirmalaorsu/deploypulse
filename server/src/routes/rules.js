const { param, query } = require('express-validator');

// Small reusable validation helpers
const idParam = param('id').isMongoId().withMessage('Invalid id');
const mongoIdQuery = (field) => query(field).optional().isMongoId().withMessage(`Invalid ${field} id`);
const pageQuery = [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 50 })];

module.exports = { idParam, mongoIdQuery, pageQuery };
