'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { isDatabaseConfigured, query } = require('../config/db');
const { ApiError } = require('../middleware/errorHandler');
const { getState } = require('./libraryStore');

/**
 * Authenticates an admin against stored password hashes and issues a JWT.
 */
async function loginAdmin({ username, password }) {
  const cleanIdentifier = String(username || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanIdentifier || !cleanPassword) {
    throw new ApiError(400, 'Username/email and password are required.');
  }

  let admin = null;
  if (isDatabaseConfigured()) {
    const rows = await query(
      `SELECT id, name, username, email, role, password_hash
       FROM admins
       WHERE LOWER(username) = ? OR LOWER(email) = ?
       LIMIT 1`,
      [cleanIdentifier, cleanIdentifier]
    );
    if (rows.length) {
      admin = {
        id: Number(rows[0].id),
        name: rows[0].name,
        username: rows[0].username,
        email: rows[0].email,
        role: rows[0].role,
        passwordHash: rows[0].password_hash
      };
    }
  } else {
    const { admins } = getState();
    admin = admins.find(
      (a) => a.username.toLowerCase() === cleanIdentifier || a.email.toLowerCase() === cleanIdentifier
    );
  }

  if (!admin) {
    throw new ApiError(401, 'Invalid credentials.');
  }

  const passwordValid = await bcrypt.compare(cleanPassword, admin.passwordHash);
  if (!passwordValid) {
    throw new ApiError(401, 'Invalid credentials.');
  }

  const profile = {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    email: admin.email,
    role: admin.role
  };

  const token = jwt.sign(profile, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

  return { token, admin: profile };
}

async function getAdminProfile(adminId) {
  let admin = null;
  if (isDatabaseConfigured()) {
    const rows = await query(
      `SELECT id, name, username, email, role FROM admins WHERE id = ? LIMIT 1`,
      [Number(adminId)]
    );
    if (rows.length) {
      admin = {
        id: Number(rows[0].id),
        name: rows[0].name,
        username: rows[0].username,
        email: rows[0].email,
        role: rows[0].role
      };
    }
  } else {
    const { admins } = getState();
    admin = admins.find((a) => a.id === Number(adminId));
  }

  if (!admin) {
    throw new ApiError(404, 'Admin account not found.');
  }

  return {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    email: admin.email,
    role: admin.role
  };
}

module.exports = {
  loginAdmin,
  getAdminProfile
};
