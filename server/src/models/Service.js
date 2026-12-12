const mongoose = require('mongoose');

// A service is one deployable app or microservice, e.g. "payments-api".
const serviceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, lowercase: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    team: { type: String, trim: true, maxlength: 60, default: '' },
    repoUrl: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

// Service names are unique per user (two users can both have "auth-api")
serviceSchema.index({ user: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Service', serviceSchema);
