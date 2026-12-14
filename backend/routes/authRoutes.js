'use strict';

const express = require('express');
const authController = require('../controllers/authController');
const { authenticateAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', authController.login);
router.post('/logout', authenticateAdmin, authController.logout);
router.get('/me', authenticateAdmin, authController.me);

module.exports = router;
