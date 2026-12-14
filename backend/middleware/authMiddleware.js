'use strict';

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { ApiError } = require('./errorHandler');

/**
 * Verifies the Bearer JWT token attached to protected admin API requests.
 */
function authenticateAdmin(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required. Missing Bearer token.'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new ApiError(401, 'Authentication required. Empty token.'));
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    req.admin = decoded;
    return next();
  } catch {
    return next(new ApiError(401, 'Invalid or expired authentication token.'));
  }
}

module.exports = {
  authenticateAdmin
};
