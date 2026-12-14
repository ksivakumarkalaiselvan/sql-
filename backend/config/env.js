'use strict';

const crypto = require('crypto');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Generate an ephemeral secret per process when JWT_SECRET is not provided in .env
// so no sensitive secret is ever hardcoded in source control.
const ephemeralDevSecret = crypto.randomBytes(32).toString('hex');

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jwtSecret: process.env.JWT_SECRET || ephemeralDevSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  finePerDay: Number(process.env.FINE_PER_DAY) >= 0 ? Number(process.env.FINE_PER_DAY) : 10
};

module.exports = env;
