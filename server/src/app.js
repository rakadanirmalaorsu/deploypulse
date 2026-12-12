const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const authRoutes = require('./routes/authRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const deploymentRoutes = require('./routes/deploymentRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const metricsRoutes = require('./routes/metricsRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// The Express app is built separately from server.js so tests can import it
// without opening a port or connecting to a real database.
const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/deployments', deploymentRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/metrics', metricsRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
