'use strict';

const circulationService = require('../services/circulationService');

async function listIssues(req, res, next) {
  try {
    const issues = await circulationService.listIssues({
      status: req.query.status,
      search: req.query.search
    });
    res.json({ success: true, issues });
  } catch (err) {
    next(err);
  }
}

async function issueBook(req, res, next) {
  try {
    const issue = await circulationService.issueBook(req.body || {});
    res.status(201).json({ success: true, issue });
  } catch (err) {
    next(err);
  }
}

async function returnBook(req, res, next) {
  try {
    const result = await circulationService.returnBook(req.params.issueId, req.body?.returnDate);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { listIssues, issueBook, returnBook };
