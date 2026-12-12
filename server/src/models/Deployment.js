const mongoose = require('mongoose');
const { ENVIRONMENTS, DEPLOY_STATUSES } = require('./constants');

const FINISHED = ['success', 'failed', 'rolled_back'];

const deploymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    version: { type: String, required: true, trim: true, maxlength: 40 },
    environment: { type: String, enum: ENVIRONMENTS, required: true },
    status: { type: String, enum: DEPLOY_STATUSES, default: 'in_progress' },
    commitSha: { type: String, trim: true, maxlength: 40, default: '' },
    deployedBy: { type: String, trim: true, maxlength: 60, default: '' },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// When a deploy reaches a final status, record when it finished.
deploymentSchema.pre('save', function setFinishedAt() {
  if (FINISHED.includes(this.status) && !this.finishedAt) this.finishedAt = new Date();
  if (this.status === 'in_progress') this.finishedAt = undefined;
});

// Duration in minutes (null while still running)
deploymentSchema.virtual('durationMinutes').get(function duration() {
  if (!this.finishedAt || !this.startedAt) return null;
  return Math.round(((this.finishedAt - this.startedAt) / 60000) * 10) / 10;
});

module.exports = mongoose.model('Deployment', deploymentSchema);
