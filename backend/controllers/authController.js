'use strict';

const authService = require('../services/authService');

async function login(req, res, next) {
  try {
    const result = await authService.loginAdmin(req.body || {});
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

function logout(_req, res) {
  res.json({ success: true, message: 'Logged out successfully.' });
}

async function me(req, res, next) {
  try {
    const admin = await authService.getAdminProfile(req.admin.id);
    res.json({ success: true, admin });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, logout, me };
