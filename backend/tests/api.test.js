'use strict';

process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const app = require('../server');
const { resetState } = require('../services/libraryStore');
const { getDataMode, validateDatabaseConfig } = require('../config/db');

/**
 * Invokes the Express application in-process with a lightweight mock req/res pair.
 */
function dispatch(method, url, { body = null, token = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = {};
    req.socket = {};

    if (token) {
      req.headers.authorization = `Bearer ${token}`;
    }

    if (body !== null) {
      const serialized = JSON.stringify(body);
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(serialized));
      // express.json() reads the stream or skips if req.body is pre-populated
      req.body = body;
      req._body = true;
    }

    const headers = {};
    let finished = false;
    const res = {
      statusCode: 200,
      headersSent: false,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      getHeader(k) { return headers[k.toLowerCase()]; },
      removeHeader(k) { delete headers[k.toLowerCase()]; },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        if (finished) return;
        finished = true;
        this.headersSent = true;
        resolve({ status: this.statusCode, body: payload });
      },
      send(payload) {
        if (finished) return;
        finished = true;
        this.headersSent = true;
        resolve({ status: this.statusCode, body: payload });
      },
      end(payload) {
        if (finished) return;
        finished = true;
        this.headersSent = true;
        resolve({ status: this.statusCode, body: payload });
      }
    };

    try {
      app(req, res, (err) => {
        if (err) reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}

test.beforeEach(() => {
  resetState();
});

test('Health check and authentication guard', async () => {
  const health = await dispatch('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);
  assert.equal(health.body.dataMode, 'mock-in-memory');
  assert.equal(health.body.databaseConfigured, false);
  assert.equal(health.body.databaseConnected, false);
  assert.equal(health.body.tlsEnabled, false);

  const unauthBooks = await dispatch('GET', '/api/books');
  assert.equal(unauthBooks.status, 401);

  const badLogin = await dispatch('POST', '/api/auth/login', {
    body: { username: 'admin', password: 'wrong-password' }
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await dispatch('POST', '/api/auth/login', {
    body: { username: 'admin', password: process.env.DEMO_ADMIN_PASSWORD || 'admin123' }
  });
  assert.equal(goodLogin.status, 200);
  assert.ok(goodLogin.body.token);

  const me = await dispatch('GET', '/api/auth/me', { token: goodLogin.body.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.admin.username, 'admin');
});

test('Book CRUD, search, category filter, and active-loan deletion guard', async () => {
  const { body: { token } } = await dispatch('POST', '/api/auth/login', {
    body: { username: 'admin', password: process.env.DEMO_ADMIN_PASSWORD || 'admin123' }
  });

  const created = await dispatch('POST', '/api/books', {
    token,
    body: {
      isbn: '978-1491950357',
      name: 'Building Microservices',
      author: 'Sam Newman',
      category: 'Architecture',
      publisher: "O'Reilly Media",
      totalQuantity: 3,
      availableQuantity: 3
    }
  });
  assert.equal(created.status, 201);
  const newBookId = created.body.book.id;

  const filtered = await dispatch('GET', '/api/books?category=Architecture&search=Newman', { token });
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.books.length, 1);

  const updated = await dispatch('PUT', `/api/books/${newBookId}`, {
    token,
    body: {
      isbn: '978-1491950357',
      name: 'Building Microservices (2nd Ed)',
      author: 'Sam Newman',
      category: 'Architecture',
      publisher: "O'Reilly Media",
      totalQuantity: 4,
      availableQuantity: 4
    }
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.book.totalQuantity, 4);

  // Book #101 has an active loan in seed data and cannot be deleted
  const blockedDelete = await dispatch('DELETE', '/api/books/101', { token });
  assert.equal(blockedDelete.status, 400);

  const deleted = await dispatch('DELETE', `/api/books/${newBookId}`, { token });
  assert.equal(deleted.status, 200);
});

test('Student CRUD, borrowing history, and active-loan deletion guard', async () => {
  const { body: { token } } = await dispatch('POST', '/api/auth/login', {
    body: { username: 'admin', password: process.env.DEMO_ADMIN_PASSWORD || 'admin123' }
  });

  const created = await dispatch('POST', '/api/students', {
    token,
    body: {
      name: 'Ananya Rao',
      registerNumber: 'REG2025CS088',
      department: 'Computer Science',
      year: '2nd Year',
      email: 'ananya.rao@college.edu',
      phone: '9880011223'
    }
  });
  assert.equal(created.status, 201);
  const studentId = created.body.student.id;

  const history = await dispatch('GET', '/api/students/201/history', { token });
  assert.equal(history.status, 200);
  assert.ok(history.body.history.length >= 2);

  // Student #201 has active loans and cannot be deleted
  const blockedDelete = await dispatch('DELETE', '/api/students/201', { token });
  assert.equal(blockedDelete.status, 400);

  const deleted = await dispatch('DELETE', `/api/students/${studentId}`, { token });
  assert.equal(deleted.status, 200);
});

test('Issue, availability guard, return, fine payment, and all 6 reports', async () => {
  const { body: { token } } = await dispatch('POST', '/api/auth/login', {
    body: { username: 'admin', password: process.env.DEMO_ADMIN_PASSWORD || 'admin123' }
  });

  // Book #105 has availableQuantity: 0 in seed data -> must block issuing
  const blockedIssue = await dispatch('POST', '/api/issues', {
    token,
    body: { studentId: 205, bookId: 105, issueDate: '2026-12-01', dueDate: '2026-12-10' }
  });
  assert.equal(blockedIssue.status, 400);

  // Issue available book #103 to student #205
  const issued = await dispatch('POST', '/api/issues', {
    token,
    body: { studentId: 205, bookId: 103, issueDate: '2026-12-01', dueDate: '2026-12-05' }
  });
  assert.equal(issued.status, 201);
  const issueId = issued.body.issue.id;

  // Return 4 days late -> should compute 4 overdue days and ₹40 fine
  const returned = await dispatch('POST', `/api/returns/${issueId}`, {
    token,
    body: { returnDate: '2026-12-09' }
  });
  assert.equal(returned.status, 200);
  assert.equal(returned.body.overdueDays, 4);
  assert.equal(returned.body.fineAmount, 40);

  // Update configurable fine rate to 15/day
  const rateUpdate = await dispatch('PUT', '/api/fines/config', {
    token,
    body: { finePerDay: 15 }
  });
  assert.equal(rateUpdate.status, 200);
  assert.equal(rateUpdate.body.finePerDay, 15);

  const finesRes = await dispatch('GET', '/api/fines?status=Pending', { token });
  assert.equal(finesRes.status, 200);
  assert.ok(finesRes.body.fines.length >= 1);

  const payRes = await dispatch('POST', `/api/fines/${finesRes.body.fines[0].id}/pay`, {
    token,
    body: { paymentMethod: 'UPI' }
  });
  assert.equal(payRes.status, 200);
  assert.equal(payRes.body.fine.status, 'Paid');

  // Verify dashboard & all 6 report endpoints
  const dash = await dispatch('GET', '/api/dashboard', { token });
  assert.equal(dash.status, 200);
  assert.ok(dash.body.stats.totalBooks > 0);

  const reportTypes = [
    'total-books',
    'student-borrowing',
    'issued-books',
    'returned-books',
    'overdue-books',
    'fine-collection'
  ];
  for (const rType of reportTypes) {
    const rep = await dispatch('GET', `/api/reports/${rType}`, { token });
    assert.equal(rep.status, 200);
    assert.ok(Array.isArray(rep.body.records));
  }
});

test('Explicit MySQL mode, TiDB Cloud TLS config, and fail-loud validation', async () => {
  const savedEnv = { ...process.env };
  const restoreEnv = () => {
    for (const k of Object.keys(process.env)) {
      if (!(k in savedEnv)) delete process.env[k];
    }
    Object.assign(process.env, savedEnv);
  };

  try {
    process.env.NODE_ENV = 'production';
    delete process.env.TEST_MYSQL;
    delete process.env.DATA_MODE;
    delete process.env.RENDER;
    delete process.env.DB_SSL;
    delete process.env.DB_SSL_REJECT_UNAUTHORIZED;

    // 1. TiDB Cloud host + port 4000 enables strict TLSv1.2+ automatically
    process.env.DB_HOST = 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com';
    process.env.DB_PORT = '4000';
    process.env.DB_USER = '2abc.root';
    process.env.DB_PASSWORD = 'example-password';
    process.env.DB_NAME = 'smart_library_db';

    assert.equal(getDataMode(), 'mysql');
    const tidbConfig = validateDatabaseConfig();
    assert.equal(tidbConfig.host, 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com');
    assert.equal(tidbConfig.port, 4000);
    assert.equal(tidbConfig.database, 'smart_library_db');
    assert.deepEqual(tidbConfig.ssl, {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true
    });

    // 2. Partial DB config fails loudly instead of silently falling back
    delete process.env.DB_USER;
    assert.equal(getDataMode(), 'mysql');
    assert.throws(() => validateDatabaseConfig(), /missing: DB_USER/i);

    // 3. Localhost DB_HOST on Render fails loudly
    process.env.RENDER = 'true';
    process.env.DB_HOST = '127.0.0.1';
    process.env.DB_USER = 'root';
    assert.throws(() => validateDatabaseConfig(), /cannot be "127\.0\.0\.1" on Render/i);

    // 4. Health check returns 503 when MySQL mode is active with invalid config
    process.env.NODE_ENV = 'test';
    process.env.TEST_MYSQL = 'true';
    process.env.DATA_MODE = 'mysql';
    delete process.env.DB_USER;
    const degradedHealth = await dispatch('GET', '/api/health');
    assert.equal(degradedHealth.status, 503);
    assert.equal(degradedHealth.body.success, false);
    assert.equal(degradedHealth.body.dataMode, 'mysql');
    assert.equal(degradedHealth.body.databaseConnected, false);
    assert.match(degradedHealth.body.databaseError, /DB_USER/);
  } finally {
    restoreEnv();
  }
});
