const mongoose = require('mongoose');
const { SEVERITIES, INCIDENT_STATUSES } = require('./constants');

// One entry in the incident timeline, e.g. "Rolled back to v1.4.2"
const updateSchema = new mongoose.Schema(
  {
    message: { type: String, required: true, trim: true, maxlength: 500 },
    status: { type: String, enum: INCIDENT_STATUSES },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const incidentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    // Optional: the deployment suspected of causing this incident
    deployment: { type: mongoose.Schema.Types.ObjectId, ref: 'Deployment' },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: INCIDENT_STATUSES, default: 'open' },
    detectedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
    updates: [updateSchema],
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// Keep resolvedAt in sync with status
incidentSchema.pre('save', function syncResolvedAt() {
  if (this.status === 'resolved' && !this.resolvedAt) this.resolvedAt = new Date();
  if (this.status !== 'resolved') this.resolvedAt = undefined;
});

// Time to resolve in minutes (null while open)
incidentSchema.virtual('minutesToResolve').get(function ttr() {
  if (!this.resolvedAt) return null;
  return Math.round((this.resolvedAt - this.detectedAt) / 60000);
});

module.exports = mongoose.model('Incident', incidentSchema);
