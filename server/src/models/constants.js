// Allowed values shared by models, validation rules and the frontend.
module.exports = {
  ENVIRONMENTS: ['development', 'staging', 'production'],
  DEPLOY_STATUSES: ['in_progress', 'success', 'failed', 'rolled_back'],
  SEVERITIES: ['SEV1', 'SEV2', 'SEV3', 'SEV4'], // SEV1 = most critical
  INCIDENT_STATUSES: ['open', 'investigating', 'monitoring', 'resolved'],
};
