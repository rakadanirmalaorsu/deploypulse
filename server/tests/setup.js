const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;

// Each test file gets a fresh in-memory MongoDB, so tests never touch real data.
// If MONGO_URI_TEST is set, that database is used instead (useful in CI).
async function connect() {
  process.env.JWT_SECRET = 'test-secret';
  process.env.NODE_ENV = 'test';
  let uri = process.env.MONGO_URI_TEST;
  if (!uri) {
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri();
  }
  await mongoose.connect(uri, { dbName: `jt_test_${Date.now()}_${Math.random().toString(36).slice(2, 7)}` });
}

async function clear() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

async function close() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

module.exports = { connect, clear, close };
