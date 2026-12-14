'use strict';

const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticateAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateAdmin);
router.get('/dashboard', reportController.dashboard);
router.get('/reports/:type', reportController.report);

module.exports = router;
