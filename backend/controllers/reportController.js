'use strict';

const reportService = require('../services/reportService');

async function dashboard(_req, res, next) {
  try {
    const data = await reportService.getDashboardSummary();
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

async function report(req, res, next) {
  try {
    const records = await reportService.getReportByType(req.params.type);
    res.json({ success: true, type: req.params.type, records });
  } catch (err) {
    next(err);
  }
}

module.exports = { dashboard, report };
