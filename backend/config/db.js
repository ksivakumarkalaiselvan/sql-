'use strict';

const mysql = require('mysql2/promise');

/**
 * Database Configuration Module (config/db.js)
 *
 * Strictly uses environment variables for MySQL credentials.
 * Uses mysql2/promise connection pooling when DB_* variables are configured,
 * and returns null in test mode (unless TEST_MYSQL=true) or when unconfigured.
 */

let pool = null;

function getDbConfig() {
  if (process.env.NODE_ENV === 'test' && process.env.TEST_MYSQL !== 'true') {
    return null;
  }

  const host = (process.env.DB_HOST || '').trim();
  const port = process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined;
  const user = (process.env.DB_USER || '').trim();
  const password = process.env.DB_PASSWORD;
  const database = (process.env.DB_NAME || '').trim();

  if (!host || !user || !database) {
    return null;
  }

  // On Render or with example placeholders, fall back cleanly to in-memory mode
  const isPlaceholderHost = host === 'your-cloud-mysql-host' || host.startsWith('your-');
  if (isPlaceholderHost || (process.env.RENDER && (host === '127.0.0.1' || host === 'localhost'))) {
    return null;
  }

  return {
    host,
    ...(port ? { port } : {}),
    user,
    password: password ?? '',
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 8000,
    dateStrings: true,
    decimalNumbers: true,
    ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL
      ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
      : (host === '127.0.0.1' || host === 'localhost')
  };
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
  const activePool = getPool();
  if (!activePool) {
    return { connected: false, error: 'Database environment variables are not configured.' };
  }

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
  getDbConfig,
  isDatabaseConfigured,
  getPool,
  query,
  withTransaction,
  testConnection,
  closePool
};
