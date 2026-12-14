'use strict';

const fineService = require('../services/fineService');

async function list(req, res, next) {
  try {
    const data = await fineService.listFines({ status: req.query.status });
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

async function updateRate(req, res, next) {
  try {
    const result = await fineService.updateFineRate(req.body?.finePerDay);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function pay(req, res, next) {
  try {
    const fine = await fineService.payFine(req.params.id, req.body?.paymentMethod);
    res.json({ success: true, fine });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, updateRate, pay };
