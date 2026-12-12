const AppError = require('./AppError');

/**
 * Finds a document by id that belongs to the logged-in user, or throws 404.
 * Using 404 (not 403) means we don't reveal that another user's record exists.
 */
async function findOwned(Model, id, userId, label) {
  const doc = await Model.findOne({ _id: id, user: userId });
  if (!doc) throw new AppError(`${label} not found`, 404);
  return doc;
}

const pick = (obj, keys) => keys.reduce((acc, k) => (obj[k] !== undefined ? { ...acc, [k]: obj[k] } : acc), {});

const paging = (query, max = 50) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), max);
  return { page, limit, skip: (page - 1) * limit };
};

module.exports = { findOwned, pick, paging };
