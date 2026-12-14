'use strict';

const mysql = require('mysql2/promise');

/**
 * Database Configuration Module (config/db.js)
 *
 * Strictly uses environment variables for MySQL / TiDB Cloud credentials.
 * - Uses mysql2/promise connection pooling when MySQL mode is active.
 * - Automatically enables strict TLS/SSL certificate verification (TLSv1.2+)
 *   for TiDB Cloud (*.tidbcloud.com, port 4000) or non-local production hosts,
 *   unless explicitly disabled via DB_SSL=false.
 * - Fails loudly when MySQL is configured/requested with invalid or unreachable
 *   settings instead of silently falling back to in-memory storage.
 */

let pool = null;

function isLocalHost(host) {
  const normalized = String(host || '').trim().toLowerCase();
  return normalized === '127.0.0.1' || normalized === 'localhost' || normalized === '::1';
}

function isPlaceholderValue(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return (
    normalized === 'your-cloud-mysql-host' ||
    normalized === 'your-db-user' ||
    normalized === 'your-db-password' ||
    normalized.startsWith('your-')
  );
}

function getDataMode() {
  if (process.env.NODE_ENV === 'test' && process.env.TEST_MYSQL !== 'true') {
    return 'mock-in-memory';
  }

  const explicitMode = String(process.env.DATA_MODE || '').trim().toLowerCase();
  if (explicitMode) {
    if (explicitMode === 'mysql') return 'mysql';
    if (explicitMode === 'mock' || explicitMode === 'mock-in-memory') return 'mock-in-memory';
    throw new Error(`Invalid DATA_MODE "${process.env.DATA_MODE}". Expected "mysql" or "mock-in-memory".`);
  }

  const hasAnyDbVar = Boolean(
    (process.env.DB_HOST || '').trim() ||
    (process.env.DB_USER || '').trim() ||
    (process.env.DB_NAME || '').trim() ||
    (process.env.DB_PASSWORD || '').trim()
  );

  return hasAnyDbVar ? 'mysql' : 'mock-in-memory';
}

function shouldUseTls(host, port) {
  const dbSsl = String(process.env.DB_SSL || '').trim().toLowerCase();
  if (dbSsl === 'false' || dbSsl === '0') return false;
  if (dbSsl === 'true' || dbSsl === '1') return true;

  const normalizedHost = String(host || '').trim().toLowerCase();
  if (normalizedHost.endsWith('.tidbcloud.com') || normalizedHost.includes('tidbcloud')) {
    return true;
  }
  if (Number(port) === 4000) {
    return true;
  }
  if (process.env.NODE_ENV === 'production' && !isLocalHost(normalizedHost)) {
    return true;
  }

  return false;
}

function buildTlsConfig() {
  const rejectUnauthorized = String(process.env.DB_SSL_REJECT_UNAUTHORIZED || '').trim().toLowerCase() !== 'false';
  const sslConfig = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized
  };

  if (process.env.DB_SSL_CA) {
    sslConfig.ca = process.env.DB_SSL_CA.replace(/\\n/g, '\n');
  }

  return sslConfig;
}

function validateDatabaseConfig() {
  if (getDataMode() !== 'mysql') {
    return null;
  }

  const host = (process.env.DB_HOST || '').trim();
  const rawPort = (process.env.DB_PORT || '').trim();
  const port = rawPort ? Number(rawPort) : undefined;
  const user = (process.env.DB_USER || '').trim();
  const password = process.env.DB_PASSWORD;
  const database = (process.env.DB_NAME || '').trim();

  const missing = [];
  if (!host) missing.push('DB_HOST');
  if (!user) missing.push('DB_USER');
  if (!database) missing.push('DB_NAME');
  if (missing.length) {
    throw new Error(
      `MySQL mode is active, but required environment variable(s) are missing: ${missing.join(', ')}.`
    );
  }

  if (rawPort && (!Number.isInteger(port) || port <= 0 || port > 65535)) {
    throw new Error(`Invalid DB_PORT "${rawPort}". Expected a valid TCP port (e.g., 4000 for TiDB Cloud or 3306 for MySQL).`);
  }

  if (isPlaceholderValue(host) || isPlaceholderValue(user)) {
    throw new Error(
      'MySQL environment variables contain placeholder values (e.g., "your-cloud-mysql-host"). Set real TiDB/MySQL credentials.'
    );
  }

  if (process.env.RENDER && isLocalHost(host)) {
    throw new Error(
      `DB_HOST cannot be "${host}" on Render. Set DB_HOST to your TiDB Cloud host (e.g., gateway01.*.tidbcloud.com).`
    );
  }

  const useTls = shouldUseTls(host, port);

  return {
    host,
    ...(port ? { port } : {}),
    user,
    password: password ?? '',
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 10000,
    dateStrings: true,
    decimalNumbers: true,
    ...(useTls ? { ssl: buildTlsConfig() } : {}),
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL
      ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
      : isLocalHost(host)
  };
}

function getDbConfig() {
  try {
    return validateDatabaseConfig();
  } catch {
    return null;
  }
}

function isDatabaseConfigured() {
  return getDbConfig() !== null;
}

function getPool() {
  const config = getDbConfig();
  if (!config) {
    return null;
  }

  if (!pool) {
    pool = mysql.createPool(config);
  }

  return pool;
}

async function query(sql, params = [], conn = null) {
  if (conn) {
    const [rows] = await conn.query(sql, params);
    return rows;
  }

  const activePool = getPool();
  if (!activePool) {
    throw new Error('MySQL connection pool is not configured.');
  }

  const [rows] = await activePool.query(sql, params);
  return rows;
}

async function withTransaction(fn) {
  const activePool = getPool();
  if (!activePool) {
    throw new Error('MySQL connection pool is not configured.');
  }

  const conn = await activePool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function testConnection() {
  let config;
  try {
    config = validateDatabaseConfig();
  } catch (err) {
    return { connected: false, error: err.message };
  }

  if (!config) {
    return { connected: false, error: 'Database environment variables are not configured.' };
  }

  const activePool = getPool();
  try {
    await activePool.query('SELECT 1 AS ok');
    return { connected: true, error: null };
  } catch (err) {
    return { connected: false, error: err.message };
  }
}

async function closePool() {
  if (pool) {
    const activePool = pool;
    pool = null;
    await activePool.end();
  }
}

module.exports = {
  getDataMode,
  shouldUseTls,
  validateDatabaseConfig,
  getDbConfig,
  isDatabaseConfigured,
  getPool,
  query,
  withTransaction,
  testConnection,
  closePool
};
