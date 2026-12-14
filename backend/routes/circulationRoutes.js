'use strict';

const express = require('express');
const circulationController = require('../controllers/circulationController');
const { authenticateAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateAdmin);
router.get('/issues', circulationController.listIssues);
router.post('/issues', circulationController.issueBook);
router.post('/returns/:issueId', circulationController.returnBook);

module.exports = router;
