'use strict';

const path = require('path');
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const {
  getDataMode,
  validateDatabaseConfig,
  getDbConfig,
  testConnection
} = require('./config/db');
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
  let mode;
  let configError = null;
  try {
    mode = getDataMode();
  } catch (err) {
    mode = 'invalid';
    configError = err.message;
  }

  let dbConfig = null;
  if (mode === 'mysql') {
    try {
      dbConfig = validateDatabaseConfig();
    } catch (err) {
      configError = err.message;
    }
  } else {
    dbConfig = getDbConfig();
  }

  const dbStatus = mode === 'mysql' && dbConfig
    ? await testConnection()
    : { connected: false, error: configError };

  const healthy = mode === 'mock-in-memory' || (mode === 'mysql' && dbStatus.connected);

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: 'Smart Library Management System API',
    environment: env.nodeEnv,
    dataMode: mode,
    databaseConfigured: Boolean(dbConfig),
    databaseConnected: dbStatus.connected,
    tlsEnabled: Boolean(dbConfig && dbConfig.ssl),
    ...(dbConfig ? { database: dbConfig.database } : {}),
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
  let mode;
  try {
    mode = getDataMode();
  } catch (err) {
    console.error(`Startup configuration error: ${err.message}`);
    process.exit(1);
  }

  if (mode === 'mysql') {
    let config;
    try {
      config = validateDatabaseConfig();
    } catch (err) {
      console.error(`Startup database configuration error: ${err.message}`);
      process.exit(1);
    }

    console.log(
      `MySQL mode active (host: ${config.host}, port: ${config.port || 3306}, database: ${config.database}, tls: ${config.ssl ? 'enabled' : 'disabled'}).`
    );

    try {
      const init = await initializeDatabase();
      console.log(`MySQL connected and initialized (database: ${init.database})`);
    } catch (err) {
      console.error(
        `FATAL: Failed to connect or initialize MySQL (${config.host}:${config.port || 3306}/${config.database}): [${err.code || 'DB_ERROR'}] ${err.message}`
      );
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
