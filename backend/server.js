'use strict';

const path = require('path');
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const { isDatabaseConfigured, testConnection } = require('./config/db');
const { initializeDatabase } = require('./config/seed');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1);

// Core middleware
app.use(cors({
  origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Redirect root directly to Admin Login (which forwards authenticated users to dashboard)
app.get(['/', '/index.html'], (_req, res) => {
  res.redirect('/login.html');
});

// Serve static frontend files cleanly when accessed via Express
app.use(express.static(path.resolve(__dirname, '../frontend')));

// Health & readiness endpoint
app.get('/api/health', async (_req, res) => {
  const configured = isDatabaseConfigured();
  const dbStatus = configured ? await testConnection() : { connected: false, error: null };
  res.json({
    success: true,
    service: 'Smart Library Management System API',
    environment: env.nodeEnv,
    dataMode: configured ? 'mysql' : 'mock-in-memory',
    databaseConnected: dbStatus.connected,
    ...(dbStatus.error ? { databaseError: dbStatus.error } : {}),
    timestamp: new Date().toISOString()
  });
});

// API root overview
app.get('/api', (_req, res) => {
  res.json({
    success: true,
    message: 'Smart Library Management System REST API is running.',
    health: '/api/health'
  });
});

// Mount domain REST API routes
app.use('/api', apiRoutes);

// Error handling middleware
app.use('/api', notFoundHandler);
app.use(errorHandler);

async function startServer() {
  if (isDatabaseConfigured()) {
    try {
      const init = await initializeDatabase();
      console.log(`MySQL connected and initialized (database: ${init.database})`);
    } catch (err) {
      console.error(`Failed to connect or initialize MySQL: ${err.message}`);
      process.exit(1);
    }
  } else {
    console.log('MySQL environment variables not set; running in mock-in-memory mode.');
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`SmartLib API server listening on http://0.0.0.0:${env.port}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
